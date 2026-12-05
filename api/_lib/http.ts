import type { IncomingMessage, ServerResponse } from 'node:http';

export type ApiReq = IncomingMessage & { body?: unknown; query?: Record<string, string | string[] | undefined> };
export type ApiRes = ServerResponse;

export function getSearchParams(req: ApiReq): URLSearchParams {
  return new URL(req.url || '/', 'http://localhost').searchParams;
}

export async function readJson<T = Record<string, unknown>>(req: ApiReq): Promise<T> {
  if (req.body && typeof req.body === 'object') return req.body as T;
  if (typeof req.body === 'string') return (req.body ? JSON.parse(req.body) : {}) as T;
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString('utf8');
  return (raw ? JSON.parse(raw) : {}) as T;
}

export function sendJson(res: ApiRes, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export function sendError(res: ApiRes, status: number, code: string, message: string, fields?: Record<string, string>) {
  sendJson(res, status, { error: { code, message, fields } });
}
