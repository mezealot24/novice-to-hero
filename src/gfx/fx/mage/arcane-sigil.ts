// ✨ ศรมนต์ cast: a small arcane sigil flares open at the staff tip, (0, 0) = its centre. A double ring of light
// with rune glyphs riding it and a turning triangle-star inside snaps open, spins and folds away.
// One-shot, honours o.palette (base violet / siphon emerald / starfall gold).
import { TAU, WHITE, ease, fit, seg } from '../../../vendor/pixelfx/core/index.js'
import { glyph } from '../../../vendor/pixelfx/fx/arcane/_lib.js'
import { ARCANE_VIOLET } from './_pal'
import type { MagePainter } from './_painter'

export interface ArcaneSigilOpts {
  palette?: string[]
}

const D = 0.5, R = 13

export const meta = {
  name: 'Arcane sigil',
  desc: 'A small arcane sigil that snaps open at the caster\'s hand: double ring, riding runes, a turning star, then folds away.',
  tags: ['mage', 'arcane', 'cast', 'circle', 'sigil'],
  size: [44, 44] as number[],
  origin: [22, 22] as number[],
  duration: D,
  loop: false,
  fps: 30,
  bg: 'dark',
  options: { palette: ARCANE_VIOLET },
}

export function draw(p: MagePainter, t: number, o: ArcaneSigilOpts): void {
  if (t >= D) return
  const C = fit(o.palette ?? ARCANE_VIOLET, 8) as number[]
  const open = ease.outBack(seg(t, 0, 0.12)), close = seg(t, 0.3, D), a = 1 - ease.inQuad(close)
  const r = R * open * (1 - 0.35 * close)
  if (r < 1) return
  const spin = t * TAU * 0.9

  // hero frame: a white pop where the spell leaves the staff
  if (t < 0.06) {
    p.circle(0, 0, 5 * (1 - t / 0.06) + 2, WHITE)
    p.glow(0, 0, 14, C[6], 0.6)
  }
  p.glow(0, 0, r + 6, C[4], 0.28 * a)

  // the rings: outer bright, inner dim, a dotted band between where the runes ride
  p.ring(0, 0, r, 1, C[5], a)
  p.ring(0, 0, r - 5, 1, C[4], a * 0.85)
  const n = Math.ceil(r * TAU)
  for (let j = 0; j < n; j += 2) {
    const g = (j / n) * TAU - spin * 0.5
    p.dot(Math.cos(g) * (r + 2), Math.sin(g) * (r + 2), C[3], a * 0.7)
  }
  // runes riding the band between the rings
  for (let i = 0; i < 6; i++) {
    const g = spin + (i * TAU) / 6, rr = r - 2.5
    glyph(p, i * 3 + 1, Math.cos(g) * rr, Math.sin(g) * rr + 2, i % 2 ? C[7] : C[6], a * open, C[2])
  }
  // the turning star: two triangles spinning opposite ways
  const ri = (r - 5) * 0.92
  for (const [dir, col] of [[1, C[6]], [-1, C[5]]] as const) {
    const pts: number[][] = []
    for (let k = 0; k < 3; k++) {
      const g = -dir * spin * 1.4 + (k * TAU) / 3 + (dir < 0 ? Math.PI : 0) - Math.PI / 2
      pts.push([Math.cos(g) * ri, Math.sin(g) * ri])
    }
    for (let k = 0; k < 3; k++) p.line(pts[k][0], pts[k][1], pts[(k + 1) % 3][0], pts[(k + 1) % 3][1], col, a * 0.9)
  }
  // the heart
  p.circle(0, 0, 1.6, C[7], a)
  p.dot(0, 0, WHITE, a)
  p.glowRing(0, 0, r, 3, C[5], 0.22 * a)
}
