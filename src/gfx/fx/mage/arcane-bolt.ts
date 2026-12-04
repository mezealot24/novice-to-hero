// ✨ ศรมนต์ (Arcane Barrage): an arcane orb in flight, point at (0, 0) = the orb's heart, flying right.
// Not an arrow: a round glass orb with a white-hot heart, two tilted rings of light spinning round it, a
// double helix of mana winding behind and rune glyphs shed into the trail. The orb + ring look follows pixelfx's
// arcane/arcane-orb (itself adapted from Sprite Fusion's energy orb, MIT, Hugo Duprez), shrunk to a missile.
// Supports palette variants: ARCANE_VIOLET (base), SIPHON_EMERALD (branch A), STARFALL_GOLD (branch B).
import { Rng, TAU, WHITE, cycle, fit } from '../../../vendor/pixelfx/core/index.js'
import { glyph } from '../../../vendor/pixelfx/fx/arcane/_lib.js'
import { ARCANE_VIOLET } from './_pal'
import type { MagePainter } from './_painter'

export interface ArcaneBoltOpts {
  palette?: string[]
  seed?: number
}

const D = 0.3, RAD = 6

export const meta = {
  name: 'Arcane orb missile',
  desc: 'A small arcane orb with spinning rings of light, a winding mana helix behind it and rune glyphs falling off the trail.',
  tags: ['mage', 'arcane', 'projectile', 'orb', 'directional', 'loop'],
  size: [80, 40] as number[],
  origin: [62, 20] as number[],
  duration: D,
  loop: true,
  fps: 30,
  bg: 'dark',
  options: { palette: ARCANE_VIOLET, seed: 13 },
}

// a ring tilted in depth (sy) and rolled in the picture (rot); near = the half in front of the orb
function ring(p: MagePainter, C: number[], ph: number, r: number, sy: number, rot: number, turn: number, near: boolean) {
  const cr = Math.cos(rot), sr = Math.sin(rot)
  const pos = (g: number) => {
    const lx = Math.cos(g) * r, ly = Math.sin(g) * r * sy
    return [lx * cr - ly * sr, lx * sr + ly * cr]
  }
  const n = Math.ceil(r * TAU * 1.4)
  for (let j = 0; j < n; j++) {
    const g = (j / n) * TAU
    if (Math.sin(g) > 0 !== near) continue
    const [x, y] = pos(g)
    p.dot(x, y, near ? C[5] : C[3], near ? 0.75 : 0.45)
  }
  // one bead racing round, with a short tail along the ring
  const g0 = ph * TAU * turn
  for (let k = 0; k < 5; k++) {
    const g = g0 - Math.sign(turn) * k * 0.22
    if (Math.sin(g) > 0 !== near) continue
    const [x, y] = pos(g)
    p.dot(x, y, k === 0 ? WHITE : k < 2 ? C[6] : C[5], 1 - k * 0.17)
    if (k === 0) p.glow(x, y, near ? 5 : 3, C[6], near ? 0.45 : 0.2)
  }
}

export function draw(p: MagePainter, t: number, o: ArcaneBoltOpts): void {
  const C = fit(o.palette ?? ARCANE_VIOLET, 8) as number[]
  const ph = t / D, seed = o.seed ?? 13

  // the light it throws around itself
  p.glow(0, 0, 15, C[3], 0.22)
  p.glowLine(-30, 0, 0, 0, 5, C[3], 0.1)

  // double helix of mana winding behind the orb (two strands, half a turn apart), thinning out
  for (const s0 of [0, Math.PI]) {
    for (let d = 4; d < 48; d += 0.35) {
      const u = d / 48
      const amp = 4.2 * (1 - u * 0.55)
      const y = Math.sin(d * 0.2 - ph * TAU * 2 + s0) * amp
      const front = Math.cos(d * 0.2 - ph * TAU * 2 + s0) > 0
      const a = (1 - u) ** 1.2
      if (a < 0.06) continue
      const c = u < 0.2 ? (front ? C[7] : C[5]) : front ? C[6] : C[3]
      p.dot(-d, y, c, a * (front ? 1 : 0.55))
      if (front && u < 0.55) p.dot(-d, y + (y > 0 ? -1 : 1), C[4], a * 0.7)
    }
  }

  // rune glyphs shed into the trail: they drift back, sink a little and dither out
  cycle(t, D, 3, seed, (g: Rng) => g.range(0.18, 0.26), (age: number, life: number, r: Rng) => {
    const u = age / life
    const x = -8 - u * r.range(26, 34)
    const y = r.sign() * r.range(1, 6) + u * 3 + 2
    glyph(p, r.int(0, 7), x, y, u < 0.3 ? C[7] : C[5], (1 - u) * 0.9, C[2])
  })
  // sparkle motes
  cycle(t, D, 7, seed + 7, (g: Rng) => g.range(0.1, 0.18), (age: number, life: number, r: Rng) => {
    const u = age / life
    const x = -4 - u * r.range(18, 40)
    const y = r.sign() * r.range(3, 10) * (0.4 + u)
    p.dot(x, y, u < 0.4 ? WHITE : C[6], 1 - u)
    if (u < 0.3) p.glow(x, y, 3, C[6], 0.3)
  })

  // far halves of the rings, then the orb, then the near halves
  ring(p, C, ph, 11, 0.32, 0.55, 1, false)
  ring(p, C, ph, 10, 0.38, -0.75, -1, false)

  // the orb: smoky glass thickening to the rim, a hot heart, a bright rim, a highlight top-left
  p.ring(0, 0, RAD + 1.2, 1, C[1], 0.9)
  p.disc(0, 0, RAD, (d: number) => (d > 0.8 ? C[4] : d > 0.5 ? C[3] : C[2]), (d: number) => 0.75 + 0.25 * d)
  // the swirl: two arms turning round the heart
  for (const s0 of [0, Math.PI])
    for (let u = 0.15; u <= 0.9; u += 0.05) {
      const g = ph * TAU * 2 + s0 + u * 3.2, rr = u * RAD * 0.9
      p.dot(Math.cos(g) * rr, Math.sin(g) * rr, u < 0.4 ? C[7] : C[5], u < 0.7 ? 1 : 0.6)
    }
  const pulse = 0.85 + 0.15 * Math.sin(ph * TAU * 2)
  p.circle(0, 0, 1.6 * pulse + 0.4, C[6])
  p.dot(0, 0, WHITE)
  p.ring(0, 0, RAD + 0.3, 1, C[5])
  for (let g = 3.6; g < 4.6; g += 0.12) p.dot(Math.cos(g) * (RAD - 1.6), Math.sin(g) * (RAD - 1.6), C[7])
  p.dot(-2, -3, WHITE)
  // a 4-point glint turning on the heart
  const gl = Math.round(1.5 + 1.5 * Math.sin(ph * TAU * 2))
  for (let k = 1; k <= gl; k++) {
    const a = 1 - k / (gl + 1)
    p.dot(RAD + 1 + k, 0, C[7], a); p.dot(0, RAD + 1 + k, C[7], a); p.dot(0, -RAD - 1 - k, C[7], a)
  }
  p.glow(0, 0, 8, C[5], 0.22 * pulse)

  ring(p, C, ph, 11, 0.32, 0.55, 1, true)
  ring(p, C, ph, 10, 0.38, -0.75, -1, true)
}
