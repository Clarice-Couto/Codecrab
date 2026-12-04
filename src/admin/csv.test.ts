import { describe, expect, it } from 'vitest';
import { completedAt, formatRecife, toCsv } from './csv';

describe('csv', () => {
  it('usa ; e BOM, e escapa aspas e separadores', () => {
    const out = toCsv(['nome', 'obs'], [['Ana; Lima', 'diz "oi"']]);
    expect(out.startsWith('\uFEFF')).toBe(true);
    expect(out).toContain('nome;obs\r\n"Ana; Lima";"diz ""oi"""');
  });

  it('neutraliza fórmulas', () => {
    expect(toCsv(['x'], [['=HYPERLINK("x")']])).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it('data no fuso de Recife', () => {
    expect(formatRecife(new Date('2026-12-05T17:03:22Z'))).toBe('05/12/2026 14:03:22');
  });

  it('conclusão = última etapa ativa feita', () => {
    const done = { a: new Date('2026-12-05T12:00:00Z'), b: new Date('2026-12-05T15:00:00Z'), z: new Date('2026-12-05T18:00:00Z') };
    expect(completedAt(done, ['a', 'b'])?.toISOString()).toBe('2026-12-05T15:00:00.000Z');
    expect(completedAt(done, ['a', 'c'])).toBeNull();
    expect(completedAt(done, [])).toBeNull();
  });
});
