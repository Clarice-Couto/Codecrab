// CSV para Excel em pt-BR: separador ";" e BOM para os acentos abrirem certo.
const SEP = ';';

function cell(v: unknown): string {
  const s = v == null ? '' : String(v);
  // Evita fórmula maliciosa (=, +, -, @) ao abrir no Excel.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(safe) || safe !== safe.trim() ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return '\uFEFF' + [header, ...rows].map((r) => r.map(cell).join(SEP)).join('\r\n') + '\r\n';
}

const dtFmt = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Recife',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Data e hora no fuso do evento: 05/12/2026 14:03:22 */
export function formatRecife(d: Date | null | undefined): string {
  return d ? dtFmt.format(d).replace(',', '') : '';
}

export function download(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Momento em que a pessoa completou todas as etapas ativas (a última delas). */
export function completedAt(done: Record<string, Date>, activeIds: string[]): Date | null {
  if (!activeIds.length || !activeIds.every((id) => done[id])) return null;
  return new Date(Math.max(...activeIds.map((id) => done[id].getTime())));
}
