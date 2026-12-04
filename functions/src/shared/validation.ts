export const NAME_MAX = 80;

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function isValidName(name: string): boolean {
  const n = normalizeName(name);
  return n.length >= 2 && n.length <= NAME_MAX;
}

export function firstName(name: string): string {
  return normalizeName(name).split(' ')[0] ?? '';
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const e = normalizeEmail(email);
  return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
}

/**
 * Telefone brasileiro → "+55DDNNNNNNNNN". Aceita com ou sem 55, com máscara.
 * Retorna null se não parecer um número válido (DDD + 8 ou 9 dígitos).
 */
export function normalizePhoneBR(phone: string): string | null {
  let d = phone.replace(/\D/g, '');
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  if (d[0] === '0') return null;
  return `+55${d}`;
}

/** Máscara visual enquanto a pessoa digita: (81) 99999-9999 */
export function maskPhoneBR(input: string): string {
  const d = input.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
