// ✨ ศรมนต์ impact: an arcane orb bursts on the target, (0, 0) = the point of impact.
// A white hero frame, a 4-point star flare, a ring of light that rushes out carrying rune glyphs, and sparkle
// motes thrown wide that dither out. One-shot, honours o.palette (base violet / siphon emerald / starfall gold).
import { Rng, TAU, WHITE, ease, fit, seg } from '../../../vendor/pixelfx/core/index.js'
import { glyph } from '../../../vendor/pixelfx/fx/arcane/_lib.js'
import { ARCANE_VIOLET } from './_pal'
import type { MagePainter } from './_painter'

export interface ArcaneBurstOpts {
  palette?: string[]
  seed?: number
}

const D = 0.5

export const meta = {
  name: 'Arcane burst',
  desc: 'An arcane orb bursting: white flash, star flare, a ring of runes rushing out, sparkle motes dithering away.',
  tags: ['mage', 'arcane', 'impact', 'burst', 'runes'],
  size: [84, 84] as number[],
  origin: [42, 42] as number[],
  duration: D,
  loop: false,
  fps: 30,
  bg: 'dark',
  options: { palette: ARCANE_VIOLET, seed: 5 },
}

export function draw(p: MagePainter, t: number, o: ArcaneBurstOpts): void {
  if (t >= D) return
  const C = fit(o.palette ?? ARCANE_VIOLET, 8) as number[]
  const seed = o.seed ?? 5

  // hero frame + core flash
  const fl = 1 - seg(t, 0, 0.12)
  if (fl > 0) {
    p.circle(0, 0, 7 * ease.outQuad(fl) + 1, t < 0.04 ? WHITE : C[7])
    p.circle(0, 0, 4 * fl, WHITE)
    p.glow(0, 0, 20, C[6], 0.7 * fl)
  }

  // 4-point star flare: long horizontal/vertical spikes, short diagonals, shrinking fast
  const sf = 1 - ease.outQuad(seg(t, 0, 0.3))
  if (sf > 0) {
    const L = 20 * sf, l = 7 * sf
    for (let k = 1; k <= L; k++) {
      const a = 1 - k / (L + 1), c = k < L * 0.35 ? WHITE : C[6]
      p.dot(k, 0, c, a); p.dot(-k, 0, c, a); p.dot(0, k * 0.8, c, a); p.dot(0, -k * 0.8, c, a)
    }
    for (let k = 1; k <= l; k++) {
      const a = (1 - k / (l + 1)) * 0.8
      p.dot(k, k, C[5], a); p.dot(-k, k, C[5], a); p.dot(k, -k, C[5], a); p.dot(-k, -k, C[5], a)
    }
  }

  // the ring rushing out, thinning to a dotted edge, runes riding it
  const rq = seg(t, 0.02, 0.4)
  if (rq > 0 && rq < 1) {
    const r = 4 + 20 * ease.outQuart(rq), a = 1 - ease.inQuad(rq)
    p.ring(0, 0, r, rq < 0.4 ? 2 : 1, rq < 0.25 ? C[7] : C[5], a)
    if (rq < 0.5) p.ring(0, 0, r - 2, 1, C[4], a * 0.6)
    p.glowRing(0, 0, r, 4, C[5], 0.3 * a)
    for (let i = 0; i < 6; i++) {
      const g = (i * TAU) / 6 + 0.3 + rq * 0.8
      const gr = r + 4 + rq * 4
      glyph(p, i * 5 + 2, Math.cos(g) * gr, Math.sin(g) * gr + 2, rq < 0.35 ? WHITE : C[6], a, C[2])
    }
  }

  // sparkle motes thrown wide: each slows, sinks a touch and dithers out
  const R = new Rng(seed)
  for (let i = 0; i < 14; i++) {
    const ang = R.range(0, TAU), sp = R.range(22, 40), life = R.range(0.25, D - 0.02), dl = R.range(0, 0.05)
    const q = seg(t, dl, dl + life)
    if (q <= 0 || q >= 1) continue
    const d = sp * ease.outCubic(q), x = Math.cos(ang) * d, y = Math.sin(ang) * d + q * q * 6
    const big = i % 4 === 0
    p.dot(x, y, q < 0.3 ? WHITE : C[6], 1 - q)
    if (big && q < 0.7) {
      p.dot(x + 1, y, C[5], 1 - q); p.dot(x - 1, y, C[5], 1 - q); p.dot(x, y + 1, C[5], 1 - q); p.dot(x, y - 1, C[5], 1 - q)
      p.glow(x, y, 4, C[6], 0.35 * (1 - q))
    }
  }
}
