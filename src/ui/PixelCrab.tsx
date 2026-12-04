/**
 * Caranguejo da CodeCrab em pixel art (16×13), desenhado como SVG para
 * ficar nítido em qualquer tamanho e não pesar nada.
 * R = vermelho, D = sombra, K = navy (olhos/boca), W = brilho do olho.
 */
const BODY = [
  'RR.R........R.RR',
  'RR.R........R.RR',
  '.RRR........RRR.',
  '..R...WK.WK..R..',
  '..R...RR.RR..R..',
  '..RRRRRRRRRRRR..',
  '.RRRRRRRRRRRRRR.',
  'RRRRRRRRRRRRRRRR',
  'RRRRRKRRRRKRRRRR',
  '.RRRRRKKKKRRRRR.',
  'R.DDDDDDDDDDDD.R',
];

const LEGS_A = ['R.R..R....R..R.R', '.R..R......R..R.'];
const LEGS_B = ['.R.R..R..R..R.R.', 'R...R......R...R'];

const COLORS: Record<string, string> = {
  R: 'var(--crab-red)',
  D: '#b81d1a',
  K: 'var(--crab-navy)',
  W: '#ffffff',
};

function pixels(rows: string[], offsetY = 0) {
  const rects = [];
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const c = rows[y][x];
      if (c !== '.') rects.push(<rect key={`${x}-${y}`} x={x} y={y + offsetY} width="1.02" height="1.02" fill={COLORS[c]} />);
    }
  }
  return rects;
}

type Mood = 'idle' | 'walk' | 'party';

export function PixelCrab({ size = 48, mood = 'idle', label }: { size?: number; mood?: Mood; label?: string }) {
  return (
    <svg
      class={`crab crab--${mood}`}
      viewBox="0 0 16 13"
      width={size}
      height={(size * 13) / 16}
      shape-rendering="crispEdges"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g class="crab__body">{pixels(BODY)}</g>
      <g class="crab__legs crab__legs--a">{pixels(LEGS_A, BODY.length)}</g>
      <g class="crab__legs crab__legs--b">{pixels(LEGS_B, BODY.length)}</g>
    </svg>
  );
}
