import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { issueFounderToken, issueParticipantToken, requireFounder, verifyFounderPass, verifyParticipantToken } from './auth';
import type { ApiReq } from './http';

describe('api auth', () => {
  const prev = process.env.FOUNDER_PASS;

  beforeEach(() => {
    process.env.FOUNDER_PASS = 'segredo-teste-123';
  });

  afterEach(() => {
    if (prev === undefined) delete process.env.FOUNDER_PASS;
    else process.env.FOUNDER_PASS = prev;
  });

  it('usa senha padrão quando FOUNDER_PASS não está definida', () => {
    delete process.env.FOUNDER_PASS;
    expect(verifyFounderPass('codecrab2026')).toBe(true);
    expect(verifyFounderPass('outra')).toBe(false);
  });

  it('valida senha de founder com timingSafeEqual', () => {
    expect(verifyFounderPass('segredo-teste-123')).toBe(true);
    expect(verifyFounderPass('errada')).toBe(false);
    expect(verifyFounderPass('segredo-teste-124')).toBe(false);
  });

  it('emite e valida token stateless de founder', () => {
    const token = issueFounderToken('Clarice', 'ClariceCouto2007@gmail.com');
    const okReq = { headers: { authorization: `Bearer ${token}` } } as unknown as ApiReq;
    const payload = requireFounder(okReq);
    expect(payload?.name).toBe('Clarice');
    expect(payload?.email).toBe('claricecouto2007@gmail.com');

    const badReq = { headers: { authorization: `Bearer ${token}x` } } as unknown as ApiReq;
    expect(requireFounder(badReq)).toBeNull();
  });

  it('emite e valida token do participante', () => {
    const tok = issueParticipantToken('pid-123', 'K7PX');
    expect(verifyParticipantToken('pid-123', 'K7PX', tok)).toBe(true);
    expect(verifyParticipantToken('pid-123', 'K7PY', tok)).toBe(false);
    expect(verifyParticipantToken('pid-123', 'K7PX', 'invalido')).toBe(false);
  });
});
