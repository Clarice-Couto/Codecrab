import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ApiReq } from './http.js';

export interface FounderPayload {
  name: string;
  email: string;
  exp: number;
}

function secret(): string {
  const pass = process.env.FOUNDER_PASS;
  if (!pass) throw new Error('FOUNDER_PASS não configurada na Vercel.');
  return pass;
}

function participantSecret(): string {
  return process.env.FOUNDER_PASS || process.env.DATABASE_URL || process.env.POSTGRES_URL || 'crabquest-dev';
}

function sign(data: string, key: string): string {
  return createHmac('sha256', key).update(data).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function verifyFounderPass(input: string): boolean {
  return safeEqual(input, secret());
}

export function issueFounderToken(name: string, email: string): string {
  const payload: FounderPayload = {
    name,
    email: email.trim().toLowerCase(),
    exp: Date.now() + 36 * 60 * 60 * 1000, // 36h cobre véspera + evento
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body, secret())}`;
}

export function requireFounder(req: ApiReq): FounderPayload | null {
  const raw = req.headers.authorization;
  const header = Array.isArray(raw) ? raw[0] : raw;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig || !safeEqual(sig, sign(body, secret()))) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as FounderPayload;
    if (!payload.name || !payload.email || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function issueParticipantToken(pid: string, code: string): string {
  return sign(`${pid}:${code}`, participantSecret());
}

export function verifyParticipantToken(pid: string, code: string, token: string): boolean {
  if (!token) return false;
  return safeEqual(token, sign(`${pid}:${code}`, participantSecret()));
}
