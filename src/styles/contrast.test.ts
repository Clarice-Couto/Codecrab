import { describe, expect, it } from 'vitest';

// Contraste WCAG 2.x dos pares de cor usados na interface.
function lum(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

const INK = '#1e1e1e';
const BG = '#f0f0f0';
const WHITE = '#ffffff';

// [texto, fundo, onde, texto grande (>= 18.66px bold)?]
const PAIRS: [string, string, string, boolean][] = [
  [INK, BG, 'texto padrão', false],
  ['#4a4a4a', BG, 'texto secundário', false],
  ['#b3261e', BG, 'mensagem de erro', false],
  [BG, INK, 'código no topo / botão primário', false],
  [INK, '#ffd427', 'contador {3/7}', false],
  [WHITE, '#4285f4', 'nome da etapa azul concluída (20px bold)', true],
  [WHITE, '#ea4335', 'nome da etapa vermelha concluída (20px bold)', true],
  [INK, '#f9ab00', 'etapa amarela concluída', false],
  [INK, '#34a853', 'etapa verde concluída', false],
  [INK, '#c3ecf6', 'etapa pendente azul', false],
  [INK, '#f8d8d8', 'etapa pendente vermelha', false],
  [INK, '#ffe7a5', 'etapa pendente amarela', false],
  [INK, '#ccf6c5', 'etapa pendente verde', false],
  [INK, '#ffcf00', 'vitória (amarelo CodeCrab)', false],
  ['#150d5f', '#ffcf00', 'LEVEL UP na vitória', false],
  [BG, INK, 'painel founder: texto', false],
  ['#c9c9c9', INK, 'painel founder: secundário', false],
  [INK, '#5cdb6d', 'painel founder: botão confirmar / sucesso', false],
  [INK, '#57caff', 'painel founder: ambiente azul', false],
  [INK, '#ff7daf', 'painel founder: ambiente rosa / erro', false],
  ['#5cdb6d', INK, 'painel founder: "online"', false],
  ['#ff7daf', INK, 'painel founder: "offline"', false],
];

describe('contraste AA', () => {
  it.each(PAIRS)('%s sobre %s (%s)', (fg, bg, _where, large) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(large ? 3 : 4.5);
  });
});
