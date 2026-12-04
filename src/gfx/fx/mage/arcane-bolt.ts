// ✨ ศรมนต์ (Arcane Barrage): directional pixel magic bolt flying right, point at (0, 0).
// Supports palette variants: ARCANE_VIOLET (base), SIPHON_EMERALD (branch A), STARFALL_GOLD (branch B).
import { Rng, TAU, cycle, fit } from '../../../vendor/pixelfx/core/index.js'
import { ARCANE_VIOLET } from './_pal'

export interface ArcaneBoltOpts {
  palette?: string[]
  seed?: number
}

interface Painter {
  dot(x: number, y: number, c: number, a?: number): void
  line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void
  poly(pts: number[][], c: number, a?: number): void
  blendPx(sx: number, sy: number, c: number, a: number): void
  each(x0: number, y0: number, x1: number, y1: number, fn: (lx: number, ly: number, sx: number, sy: number) => void): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
  glowLine(x0: number, y0: number, x1: number, y1: number, r: number, c: number, k?: number): void
}

export const meta = {
  name: 'Arcane bolt',
  desc: 'Directional crystalline arcane bolt with shimmering mana trail and rune motes.',
  tags: ['mage', 'arcane', 'projectile', 'directional', 'loop'],
  size: [92, 28] as number[],
  origin: [80, 14] as number[],
  duration: 0.3,
  loop: true,
  fps: 30,
  bg: 'dark',
  options: { palette: ARCANE_VIOLET, seed: 13 },
}

export function draw(p: Painter, t: number, o: ArcaneBoltOpts): void {
  const C = fit(o.palette ?? ARCANE_VIOLET, 8) as number[]
  const D = meta.duration, ph = t / D, seed = o.seed ?? 13

  // tapering energy ribbon behind the arrowhead
  const X1 = -8, X0 = -76
  p.each(X0, -6, X1, 6, (lx, ly, sx, sy) => {
    const u = (X1 - lx) / (X1 - X0)
    const w = 3.2 * (1 - u) ** 0.85 + 0.5 + 0.7 * Math.sin(u * 12 - ph * TAU * 2) * (1 - u * 0.6)
    const v = Math.abs(ly) / w
    if (v >= 1) return
    const a = (1 - v * v) * (1 - u) ** 1.35
    if (a < 0.05) return
    p.blendPx(sx, sy, v < 0.3 && u < 0.35 ? C[7] : v < 0.65 ? C[5] : C[4], a * 0.75)
  })
  p.glowLine(-64, 0, -4, 0, 7, C[4], 0.22)

  // rune sparks streaming behind
  cycle(t, D, 8, seed, (g: Rng) => g.range(0.12, 0.2), (age: number, life: number, r: Rng) => {
    const u = age / life
    const x = -6 - u * r.range(48, 66)
    const y = r.sign() * r.range(2, 8)
    p.dot(x, y, u < 0.35 ? C[7] : C[5], 1 - u)
  })

  // crystalline arcane bolt head
  p.poly([[-12, -4], [0, 0], [-12, 4], [-9, 0]], C[6], 0.95)
  p.line(-11, -3, 0, 0, C[7], 1)
  p.line(-11, 3, 0, 0, C[5], 0.9)
  p.line(-9, 0, 0, 0, C[7], 1)
  p.dot(-1, 0, C[7], 1)
  p.glow(-4, 0, 11, C[5], 0.26)
}
