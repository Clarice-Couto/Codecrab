import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, generateCode, isValidCode, normalizeCode } from './code';
import { computeProgress, type Stage } from './progress';
import { firstName, isValidEmail, maskPhoneBR, normalizeEmail, normalizePhoneBR } from './validation';

describe('código pessoal', () => {
  it('não tem caracteres ambíguos', () => {
    for (const ch of 'O0I1L') expect(CODE_ALPHABET).not.toContain(ch);
    expect(new Set(CODE_ALPHABET).size).toBe(CODE_ALPHABET.length);
  });

  it('gera 4 caracteres válidos', () => {
    for (let i = 0; i < 500; i++) {
      const c = generateCode((max) => Math.floor(Math.random() * max));
      expect(c).toHaveLength(4);
      expect(isValidCode(c)).toBe(true);
    }
  });

  it('normaliza o que o founder digita', () => {
    expect(normalizeCode(' k7 p-x ')).toBe('K7PX');
    expect(isValidCode('K0PX')).toBe(false);
    expect(isValidCode('K7P')).toBe(false);
  });
});

describe('validações do cadastro', () => {
  it('e-mail', () => {
    expect(normalizeEmail('  Ana@Ex.COM ')).toBe('ana@ex.com');
    expect(isValidEmail('ana@ex.com')).toBe(true);
    expect(isValidEmail('ana@ex')).toBe(false);
  });

  it('telefone BR', () => {
    expect(normalizePhoneBR('(81) 99999-1234')).toBe('+5581999991234');
    expect(normalizePhoneBR('+55 81 3333-1234')).toBe('+558133331234');
    expect(normalizePhoneBR('99999-1234')).toBeNull();
    expect(maskPhoneBR('81999991234')).toBe('(81) 99999-1234');
  });

  it('primeiro nome', () => {
    expect(firstName('  maria   da silva ')).toBe('maria');
  });
});

describe('progresso', () => {
  const s = (id: string, active = true, order = 0): Stage => ({ id, name: id, order, active, color: 'blue' });

  it('apto = todas as etapas ativas', () => {
    const stages = [s('a', true, 1), s('b', true, 2), s('c', false, 3)];
    expect(computeProgress(stages, ['a']).apto).toBe(false);
    expect(computeProgress(stages, ['a', 'b']).apto).toBe(true);
    expect(computeProgress(stages, ['a', 'b']).total).toBe(2);
  });

  it('etapa nova ativada tira o apto', () => {
    expect(computeProgress([s('a'), s('b'), s('d')], ['a', 'b']).apto).toBe(false);
  });

  it('sem etapas ativas ninguém é apto', () => {
    expect(computeProgress([], []).apto).toBe(false);
  });
});
