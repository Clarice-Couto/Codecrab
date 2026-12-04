import type { ComponentChildren } from 'preact';

const W = 340; // largura do corpo (perto da largura real no celular: pouca distorção)
const H = 80; // altura do corpo
const R = 22; // raio externo dos cantos
const K = 13; // raio do encaixe
const S = 1; // metade do traço (2px)

/**
 * Contorno da peça: encaixe recortado no topo (notch) e dente embaixo (knob),
 * para as etapas parecerem se encaixar umas nas outras.
 */
function piecePath(notch: boolean, knob: boolean) {
  const x0 = S;
  const y0 = S + K; // espaço acima reservado (mantém as peças alinhadas)
  const x1 = W - S;
  const y1 = y0 + H;
  const cx = W / 2;
  const top = notch ? `H ${cx - K} a ${K} ${K} 0 0 0 ${2 * K} 0 ` : '';
  const bottom = knob ? `H ${cx + K} a ${K} ${K} 0 0 1 ${-2 * K} 0 ` : '';
  return [
    `M ${x0 + R} ${y0}`,
    top,
    `H ${x1 - R} a ${R} ${R} 0 0 1 ${R} ${R}`,
    `V ${y1 - R} a ${R} ${R} 0 0 1 ${-R} ${R}`,
    bottom,
    `H ${x0 + R} a ${R} ${R} 0 0 1 ${-R} ${-R}`,
    `V ${y0 + R} a ${R} ${R} 0 0 1 ${R} ${-R} Z`,
  ].join(' ');
}

export const PIECE_VIEWBOX = `0 0 ${W} ${H + 2 * K + 2 * S}`;

export function PuzzlePiece({
  fill,
  notch,
  knob,
  children,
  class: cls = '',
}: {
  fill: string;
  notch: boolean;
  knob: boolean;
  children: ComponentChildren;
  class?: string;
}) {
  return (
    <div class={`piece ${cls}`}>
      <svg class="piece__shape" viewBox={PIECE_VIEWBOX} preserveAspectRatio="none" aria-hidden="true">
        <path d={piecePath(notch, knob)} fill={fill} stroke="var(--ink)" stroke-width={2 * S} vector-effect="non-scaling-stroke" />
      </svg>
      <div class="piece__content">{children}</div>
    </div>
  );
}
