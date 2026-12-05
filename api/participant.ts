import { randomInt, randomUUID } from 'node:crypto';
import { issueParticipantToken, verifyParticipantToken } from './_lib/auth.js';
import { dbQuery } from './_lib/db.js';
import { getSearchParams, readJson, sendError, sendJson, type ApiReq, type ApiRes } from './_lib/http.js';
import { sendCodeEmail } from './_lib/mailer.js';
import { generateCode, isValidCode, normalizeCode } from '../functions/src/shared/code.js';
import type { Stage } from '../functions/src/shared/progress.js';
import {
  firstName,
  isValidEmail,
  isValidName,
  NAME_MAX,
  normalizeEmail,
  normalizeName,
  normalizePhoneBR,
} from '../functions/src/shared/validation.js';

export const PRIVACY_VERSION = '2026-12-04';

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export default async function handler(req: ApiReq, res: ApiRes) {
  try {
    if (req.method === 'GET') {
      const q = getSearchParams(req);
      const pid = q.get('pid') ?? '';
      const code = normalizeCode(q.get('code') ?? '');
      const rawTok = req.headers['x-participant-token'];
      const token = Array.isArray(rawTok) ? rawTok[0] : (rawTok ?? '');
      if (!pid || !isValidCode(code) || !verifyParticipantToken(pid, code, token)) {
        return sendError(res, 403, 'permission-denied', 'Sessão inválida.');
      }

      const [stagesRes, marksRes] = await Promise.all([
        dbQuery<{ stages: Stage[] }>(`SELECT stages FROM config_stages WHERE id = 'stages'`),
        dbQuery<{ stage_id: string; at: string }>(`SELECT stage_id, at FROM marks WHERE pid = $1 AND undone = FALSE`, [pid]),
      ]);
      const done: Record<string, string> = {};
      for (const row of marksRes.rows) {
        done[row.stage_id] = new Date(row.at).toISOString();
      }
      return sendJson(res, 200, { stages: stagesRes.rows[0]?.stages ?? [], done });
    }

    if (req.method === 'POST') {
      const body = await readJson(req);
      const action = str(body.action);

      if (action === 'recover') {
        const email = normalizeEmail(str(body.email));
        const code = normalizeCode(str(body.code));
        if (!isValidEmail(email) || !isValidCode(code)) {
          return sendError(res, 400, 'invalid-argument', 'Confere o e-mail e o código.');
        }
        const r = await dbQuery<{ pid: string; code: string; first_name: string }>(
          `SELECT pid, code, first_name FROM participants WHERE email = $1 AND code = $2 LIMIT 1`,
          [email, code],
        );
        const row = r.rows[0];
        if (!row) {
          return sendError(res, 404, 'not-found', 'E-mail e código não batem. Não lembra o código? Procura um founder.');
        }
        return sendJson(res, 200, {
          pid: row.pid,
          code: row.code,
          firstName: row.first_name,
          token: issueParticipantToken(row.pid, row.code),
        });
      }

      // Cadastro (register)
      const name = normalizeName(str(body.name)).slice(0, NAME_MAX);
      const email = normalizeEmail(str(body.email));
      const phone = normalizePhoneBR(str(body.phone));
      const errors: Record<string, string> = {};
      if (!isValidName(name)) errors.name = 'Coloca teu nome (pelo menos 2 letras).';
      if (!isValidEmail(email)) errors.email = 'Esse e-mail não parece válido.';
      if (!phone) errors.phone = 'Coloca o WhatsApp com DDD.';
      if (body.consent !== true) errors.consent = 'Pra participar, precisa aceitar a política de privacidade.';
      if (Object.keys(errors).length) {
        return sendError(res, 400, 'invalid-argument', 'Confere os campos.', errors);
      }

      const existing = await dbQuery(`SELECT 1 FROM participants WHERE email = $1 LIMIT 1`, [email]);
      if (existing.rowCount) {
        return sendError(res, 409, 'already-exists', 'Esse e-mail já está na trilha.');
      }

      const pid = randomUUID();
      const fName = firstName(name);
      const optIn = body.optIn === true;

      for (let i = 0; i < 12; i++) {
        const code = generateCode(randomInt);
        try {
          await dbQuery(
            `INSERT INTO participants (pid, name, first_name, email, phone, code, consent_at, consent_version, opt_in, opt_in_at, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, NOW(), $7, $8, CASE WHEN $8 THEN NOW() ELSE NULL END, NOW())`,
            [pid, name, fName, email, phone, code, PRIVACY_VERSION, optIn],
          );
          const emailSent = await sendCodeEmail(email, fName, code);
          return sendJson(res, 200, {
            pid,
            code,
            firstName: fName,
            token: issueParticipantToken(pid, code),
            emailSent,
          });
        } catch (err) {
          const pgErr = err as { code?: string; constraint?: string };
          if (pgErr.code === '23505') {
            if (pgErr.constraint?.includes('email')) {
              return sendError(res, 409, 'already-exists', 'Esse e-mail já está na trilha.');
            }
            continue; // colisão rara no código de 4 caracteres: sorteia outro
          }
          throw err;
        }
      }

      return sendError(res, 503, 'unavailable', 'Não consegui gerar teu código. Tenta de novo.');
    }

    return sendError(res, 405, 'method-not-allowed', 'Método não permitido.');
  } catch (err) {
    console.error('api/participant error:', err);
    return sendError(res, 500, 'internal', (err as Error).message || 'Erro no servidor.');
  }
}
