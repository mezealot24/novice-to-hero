// ⚡ Lightning Orb (Skill 2: mg_orb ★): hovering spinning plasma orb with crackling arcs.
// Looping: baked until 0.55 s in pixelfx.ts.
import { Rng, TAU, cycle, fit } from '../../../vendor/pixelfx/core/index.js'
import { ORB_VOLT } from './_pal'

export interface LightningOrbOpts {
  palette?: string[]
  seed?: number
}

interface Painter {
  dot(x: number, y: number, c: number, a?: number): void
  line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void
  circle(cx: number, cy: number, r: number, c: number | ((d: number) => number), a?: number): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
}

export const meta = {
  name: 'Lightning orb',
  desc: 'Hovering golden-white lightning orb with orbiting electric arcs and crackling sparks.',
  tags: ['mage', 'lightning', 'orb', 'loop'],
  size: [76, 76] as number[],
  origin: [38, 38] as number[],
  duration: 0.6,
  loop: true,
  fps: 20,
  bg: 'dark',
  options: { palette: ORB_VOLT, seed: 47 },
}

export function draw(p: Painter, t: number, o: LightningOrbOpts): void {
  const C = fit(o.palette ?? ORB_VOLT, 8) as number[]
  const D = meta.duration, ph = t / D, seed = o.seed ?? 47
  const pulse = 0.5 + 0.5 * Math.sin(ph * TAU * 2)

  // core sphere
  p.circle(0, 0, 10 + pulse * 1.2, (d: number) => (d < 0.38 ? C[7] : d < 0.72 ? C[5] : C[4]), 0.95)
  p.glow(0, 0, 22, C[4], 0.35 + 0.12 * pulse)

  // two orbiting electric rings
  for (let ring = 0; ring < 2; ring++) {
    const tilt = ring === 0 ? 0.35 : -0.45
    const a0 = ph * TAU * (ring === 0 ? 1 : -1)
    for (let i = 0; i < 24; i++) {
      const u = i / 24
      const th = a0 + u * TAU
      const lx = Math.cos(th) * 20
      const ly = Math.sin(th) * 9
      const rx = lx * Math.cos(tilt) - ly * Math.sin(tilt)
      const ry = lx * Math.sin(tilt) + ly * Math.cos(tilt)
      if (Math.sin(th * 3 + ph * TAU) > -0.25) {
        p.dot(rx, ry, i % 4 === 0 ? C[7] : C[5], 0.85)
      }
    }
  }

  // crackling outward filaments
  cycle(t, D, 6, seed, (g: Rng) => g.range(0.15, 0.25), (age: number, life: number, r: Rng) => {
    const a = r.range(0, TAU), k = 1 - age / life
    const r0 = 8, r1 = r.range(19, 28)
    const midA = a + r.range(-0.35, 0.35)
    const mx = Math.cos(midA) * ((r0 + r1) * 0.5), my = Math.sin(midA) * ((r0 + r1) * 0.5)
    p.line(Math.cos(a) * r0, Math.sin(a) * r0, mx, my, C[7], k)
    p.line(mx, my, Math.cos(a) * r1, Math.sin(a) * r1, C[5], k * 0.9)
  })
}
