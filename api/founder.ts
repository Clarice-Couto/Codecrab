import { issueFounderToken, requireFounder, verifyFounderPass } from './_lib/auth.js';
import { dbQuery, withTx } from './_lib/db.js';
import { getSearchParams, readJson, sendError, sendJson, type ApiReq, type ApiRes } from './_lib/http.js';
import { isValidCode, normalizeCode } from '../functions/src/shared/code.js';
import type { Stage } from '../functions/src/shared/progress.js';
import { isValidEmail, normalizeEmail, normalizeName } from '../functions/src/shared/validation.js';

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export default async function handler(req: ApiReq, res: ApiRes) {
  try {
    if (req.method === 'POST') {
      const body = await readJson(req);
      const action = str(body.action);

      if (action === 'login') {
        const name = normalizeName(str(body.name)).slice(0, 60);
        const emailRaw = normalizeEmail(str(body.email));
        const pass = str(body.password);
        if (name.length < 2) return sendError(res, 400, 'invalid-argument', 'Informe seu nome (pelo menos 2 letras).');
        if (!verifyFounderPass(pass)) return sendError(res, 403, 'permission-denied', 'Senha de founder incorreta.');
        const email = isValidEmail(emailRaw)
          ? emailRaw
          : `${name.toLowerCase().replace(/[^a-z0-9]+/g, '.') || 'founder'}@codecrab.local`;
        const token = issueFounderToken(name, email);
        return sendJson(res, 200, { token, founder: { uid: email, name, email } });
      }

      const founder = requireFounder(req);
      if (!founder) return sendError(res, 403, 'permission-denied', 'Sessão de founder expirada ou inválida.');

      if (action === 'mark') {
        const code = normalizeCode(str(body.code));
        const pid = str(body.pid);
        const stageId = str(body.stageId);
        const clientAt = str(body.clientAt) || new Date().toISOString();
        if (!isValidCode(code) || !pid || !stageId) {
          return sendError(res, 400, 'invalid-argument', 'Dados da marcação inválidos.');
        }

        const [stagesRes, partRes] = await Promise.all([
          dbQuery<{ stages: Stage[] }>(`SELECT stages FROM config_stages WHERE id = 'stages'`),
          dbQuery<{ pid: string }>(`SELECT pid FROM participants WHERE code = $1 AND pid = $2 LIMIT 1`, [code, pid]),
        ]);
        const stages = stagesRes.rows[0]?.stages ?? [];
        if (!stages.some((s) => s.id === stageId && s.active)) {
          return sendError(res, 400, 'failed-precondition', 'Etapa inexistente ou inativa.');
        }
        if (!partRes.rowCount) {
          return sendError(res, 404, 'not-found', 'Participante não encontrado para esse código.');
        }

        const markId = `${code}_${stageId}`;
        await dbQuery(
          `INSERT INTO marks (mark_id, pid, code, stage_id, by_email, by_name, at, client_at, undone, undone_by, undone_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7::timestamptz, FALSE, NULL, NULL)
           ON CONFLICT (mark_id) DO UPDATE SET
             by_email = EXCLUDED.by_email,
             by_name = EXCLUDED.by_name,
             at = NOW(),
             client_at = EXCLUDED.client_at,
             undone = FALSE,
             undone_by = NULL,
             undone_at = NULL`,
          [markId, pid, code, stageId, founder.email, founder.name, clientAt],
        );
        return sendJson(res, 200, { ok: true, id: markId });
      }

      if (action === 'undo') {
        const markId = str(body.id);
        if (!markId) return sendError(res, 400, 'invalid-argument', 'Marcação inválida.');
        await withTx(async (tx) => {
          const upd = await tx.query<{ pid: string; code: string; stage_id: string }>(
            `UPDATE marks SET undone = TRUE, undone_by = $2, undone_at = NOW()
             WHERE mark_id = $1 RETURNING pid, code, stage_id`,
            [markId, founder.email],
          );
          const row = upd.rows[0];
          if (row) {
            await tx.query(
              `INSERT INTO audit_logs (type, actor, pid, mark_id, code, stage_id) VALUES ('undo', $1, $2, $3, $4, $5)`,
              [founder.email, row.pid, markId, row.code, row.stage_id],
            );
          }
        });
        return sendJson(res, 200, { ok: true });
      }

      return sendError(res, 400, 'invalid-argument', 'Ação inválida.');
    }

    if (req.method === 'GET') {
      const founder = requireFounder(req);
      if (!founder) return sendError(res, 403, 'permission-denied', 'Sessão de founder expirada ou inválida.');

      const q = getSearchParams(req);
      const action = q.get('action') ?? 'sync';

      if (action === 'find') {
        const raw = (q.get('email') ?? q.get('q') ?? '').trim();
        if (raw.length < 2) return sendJson(res, 200, { found: null, matches: [] });
        const exact = normalizeEmail(raw);
        const r = isValidEmail(exact)
          ? await dbQuery<{ pid: string; code: string; first_name: string; name: string; email: string }>(
              `SELECT pid, code, first_name, name, email FROM participants WHERE email = $1 LIMIT 1`,
              [exact],
            )
          : await dbQuery<{ pid: string; code: string; first_name: string; name: string; email: string }>(
              `SELECT pid, code, first_name, name, email FROM participants
               WHERE email ILIKE $1 OR name ILIKE $1
               ORDER BY created_at DESC LIMIT 5`,
              [`%${raw}%`],
            );
        const matches = r.rows.map((row) => ({
          pid: row.pid,
          code: row.code,
          firstName: row.first_name,
          name: row.name,
          email: row.email,
        }));
        if (matches[0]) {
          await dbQuery(`INSERT INTO audit_logs (type, actor, pid) VALUES ('rescue', $1, $2)`, [founder.email, matches[0].pid]);
        }
        return sendJson(res, 200, { found: matches[0] ?? null, matches });
      }

      // action === 'sync': lista códigos + etapas feitas + últimas marcações deste founder
      const [partsRes, marksRes, myMarksRes] = await Promise.all([
        dbQuery<{ pid: string; code: string; first_name: string }>(`SELECT pid, code, first_name FROM participants`),
        dbQuery<{ code: string; stage_id: string; at: string }>(`SELECT code, stage_id, at FROM marks WHERE undone = FALSE`),
        dbQuery<{
          mark_id: string;
          pid: string;
          code: string;
          stage_id: string;
          by_email: string;
          by_name: string;
          at: string;
          client_at: string;
          undone: boolean;
        }>(
          `SELECT mark_id, pid, code, stage_id, by_email, by_name, at, client_at, undone
           FROM marks WHERE by_email = $1 ORDER BY client_at DESC LIMIT 40`,
          [founder.email],
        ),
      ]);

      const doneByCode = new Map<string, Record<string, string>>();
      for (const m of marksRes.rows) {
        let map = doneByCode.get(m.code);
        if (!map) {
          map = {};
          doneByCode.set(m.code, map);
        }
        map[m.stage_id] = new Date(m.at).toISOString();
      }

      const codes = partsRes.rows.map((p) => ({
        code: p.code,
        pid: p.pid,
        firstName: p.first_name,
        done: doneByCode.get(p.code) ?? {},
      }));

      const myMarks = myMarksRes.rows.map((m) => ({
        id: m.mark_id,
        pid: m.pid,
        code: m.code,
        stageId: m.stage_id,
        by: m.by_email,
        byName: m.by_name,
        at: m.at,
        clientAt: m.client_at,
        undone: m.undone,
      }));

      return sendJson(res, 200, { codes, myMarks });
    }

    return sendError(res, 405, 'method-not-allowed', 'Método não permitido.');
  } catch (err) {
    console.error('api/founder error:', err);
    return sendError(res, 500, 'internal', (err as Error).message || 'Erro no servidor.');
  }
}
