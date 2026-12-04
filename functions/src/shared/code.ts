/**
 * Código pessoal: 4 caracteres, sem ambíguos (sem O/0, I/1, L).
 * 31 símbolos → 31^4 = 923.521 combinações.
 */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;

/** Gera um código com a fonte de aleatoriedade recebida (crypto no servidor). */
export function generateCode(randomInt: (max: number) => number): string {
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return out;
}

/** Normaliza o que o founder digitou: maiúsculas, sem espaços/traços. */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '');
}

export function isValidCode(code: string): boolean {
  if (code.length !== CODE_LENGTH) return false;
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return false;
  return true;
}
