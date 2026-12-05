import { requireFounder } from './_lib/auth.js';
import { dbQuery } from './_lib/db.js';
import { readJson, sendError, sendJson, type ApiReq, type ApiRes } from './_lib/http.js';
import type { Stage } from '../functions/src/shared/progress.js';

export default async function handler(req: ApiReq, res: ApiRes) {
  try {
    if (req.method === 'GET') {
      const r = await dbQuery<{ stages: Stage[] }>(`SELECT stages FROM config_stages WHERE id = 'stages'`);
      return sendJson(res, 200, { stages: r.rows[0]?.stages ?? [] });
    }

    if (req.method === 'PUT') {
      const founder = requireFounder(req);
      if (!founder) return sendError(res, 403, 'permission-denied', 'Só founders.');
      const body = await readJson<{ stages?: unknown }>(req);
      if (!Array.isArray(body.stages) || body.stages.length > 30) {
        return sendError(res, 400, 'invalid-argument', 'Lista de etapas inválida.');
      }
      await dbQuery(
        `INSERT INTO config_stages (id, stages, updated_at, updated_by)
         VALUES ('stages', $1::jsonb, NOW(), $2)
         ON CONFLICT (id) DO UPDATE SET stages = EXCLUDED.stages, updated_at = NOW(), updated_by = EXCLUDED.updated_by`,
        [JSON.stringify(body.stages), founder.email],
      );
      return sendJson(res, 200, { ok: true });
    }

    return sendError(res, 405, 'method-not-allowed', 'Método não permitido.');
  } catch (err) {
    console.error('api/stages error:', err);
    return sendError(res, 500, 'internal', (err as Error).message || 'Erro no servidor.');
  }
}
