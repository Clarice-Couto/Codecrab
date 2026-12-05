import { requireFounder } from './_lib/auth.js';
import { dbQuery, withTx } from './_lib/db.js';
import { getSearchParams, readJson, sendError, sendJson, type ApiReq, type ApiRes } from './_lib/http.js';
import { activeStages, type Stage } from '../functions/src/shared/progress.js';
import { normalizeEmail } from '../functions/src/shared/validation.js';

export default async function handler(req: ApiReq, res: ApiRes) {
  try {
    const founder = requireFounder(req);
    if (!founder) return sendError(res, 403, 'permission-denied', 'Só founders.');

    if (req.method === 'GET') {
      const action = getSearchParams(req).get('action') ?? 'live';

      if (action === 'export') {
        const [stagesRes, partsRes, marksRes] = await Promise.all([
          dbQuery<{ stages: Stage[] }>(`SELECT stages FROM config_stages WHERE id = 'stages'`),
          dbQuery<{
            pid: string;
            name: string;
            email: string;
            phone: string;
            code: string;
            opt_in: boolean;
            opt_in_at: string | null;
            created_at: string;
            consent_version: string;
          }>(
            `SELECT pid, name, email, phone, code, opt_in, opt_in_at, created_at, consent_version
             FROM participants ORDER BY created_at ASC`,
          ),
          dbQuery<{ pid: string; stage_id: string; at: string }>(`SELECT pid, stage_id, at FROM marks WHERE undone = FALSE`),
        ]);

        const doneByPid = new Map<string, Record<string, string>>();
        for (const m of marksRes.rows) {
          let map = doneByPid.get(m.pid);
          if (!map) {
            map = {};
            doneByPid.set(m.pid, map);
          }
          map[m.stage_id] = new Date(m.at).toISOString();
        }

        const rows = partsRes.rows.map((p) => ({
          name: p.name,
          email: p.email,
          phone: p.phone,
          code: p.code,
          optIn: p.opt_in,
          optInAt: p.opt_in_at,
          createdAt: p.created_at,
          consentVersion: p.consent_version,
          dates: doneByPid.get(p.pid) ?? {},
        }));

        return sendJson(res, 200, { stages: stagesRes.rows[0]?.stages ?? [], rows });
      }

      // action === 'live'
      const [stagesRes, partsRes, marksRes] = await Promise.all([
        dbQuery<{ stages: Stage[] }>(`SELECT stages FROM config_stages WHERE id = 'stages'`),
        dbQuery<{ pid: string }>(`SELECT pid FROM participants`),
        dbQuery<{ pid: string; stage_id: string; by_name: string; by_email: string; undone: boolean }>(
          `SELECT pid, stage_id, by_name, by_email, undone FROM marks`,
        ),
      ]);

      const stages = stagesRes.rows[0]?.stages ?? [];
      const active = activeStages(stages);
      const activeIds = active.map((s) => s.id);
      const perStage: Record<string, number> = Object.fromEntries(activeIds.map((id) => [id, 0]));
      const doneByPid = new Map<string, Set<string>>();
      const perFounderMap = new Map<string, number>();
      let undone = 0;

      for (const m of marksRes.rows) {
        if (m.undone) {
          undone++;
          continue;
        }
        const who = m.by_name || m.by_email;
        perFounderMap.set(who, (perFounderMap.get(who) ?? 0) + 1);
        let set = doneByPid.get(m.pid);
        if (!set) {
          set = new Set();
          doneByPid.set(m.pid, set);
        }
        set.add(m.stage_id);
        if (m.stage_id in perStage) perStage[m.stage_id]++;
      }

      let started = 0;
      let aptos = 0;
      for (const p of partsRes.rows) {
        const done = doneByPid.get(p.pid);
        if (done?.size) started++;
        if (activeIds.length && activeIds.every((id) => done?.has(id))) aptos++;
      }

      const perFounder = [...perFounderMap.entries()].sort((a, b) => b[1] - a[1]);
      return sendJson(res, 200, {
        stages,
        total: partsRes.rows.length,
        started,
        aptos,
        perStage,
        perFounder,
        undone,
      });
    }

    if (req.method === 'POST') {
      const body = await readJson<{ action?: unknown; email?: unknown }>(req);
      if (body.action !== 'delete') return sendError(res, 400, 'invalid-argument', 'Ação inválida.');
      const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
      if (!email) return sendError(res, 400, 'invalid-argument', 'Informe o e-mail.');

      const result = await withTx(async (tx) => {
        const del = await tx.query<{ pid: string }>(`DELETE FROM participants WHERE email = $1 RETURNING pid`, [email]);
        if (!del.rowCount) return null;
        await tx.query(`INSERT INTO audit_logs (type, actor, pid) VALUES ('delete', $1, $2)`, [founder.email, del.rows[0].pid]);
        return del.rows[0].pid;
      });

      if (!result) return sendError(res, 404, 'not-found', 'Nenhum cadastro com esse e-mail.');
      return sendJson(res, 200, { deleted: true });
    }

    return sendError(res, 405, 'method-not-allowed', 'Método não permitido.');
  } catch (err) {
    console.error('api/admin error:', err);
    return sendError(res, 500, 'internal', (err as Error).message || 'Erro no servidor.');
  }
}
