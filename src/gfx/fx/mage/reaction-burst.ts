// 🎓 Professor Elemental Reaction & Convergence (docs/design/mage-rework-v1.md §5):
// kind 'reaction': glowing elemental sigil flash + crisp ring burst above monster.
// kind 'convergence': rotating prismatic triangle connecting 3 elemental vertices + golden-violet burst.
import { Lights, P, Particles, Rng, TAU, WHITE, ease, fit, seg, smooth } from '../../../vendor/pixelfx/core/index.js'
import { PRISM_REACT } from './_pal'

export interface ReactionBurstOpts {
  palette?: string[]
  kind?: 'reaction' | 'convergence'
  seed?: number
}

interface Painter {
  dot(x: number, y: number, c: number, a?: number): void
  line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void
  poly(pts: number[][], c: number, a?: number): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
  glowLine(x0: number, y0: number, x1: number, y1: number, r: number, c: number, k?: number): void
  ring(cx: number, cy: number, r: number, w: number, c: number, a?: number): void
}

export const meta = {
  name: 'Reaction burst',
  desc: 'Elemental reaction glyph flash and Professor Trinity Convergence prism.',
  tags: ['mage', 'professor', 'reaction', 'convergence', 'one-shot'],
  size: [144, 144] as number[],
  origin: [72, 92] as number[],
  duration: 0.65,
  loop: false,
  fps: 20,
  bg: 'dark',
  options: { palette: PRISM_REACT, kind: 'reaction', seed: 97 },
}

export function create(o: ReactionBurstOpts = {}) {
  const isConv = o.kind === 'convergence'
  const C = fit(o.palette ?? PRISM_REACT, 8) as number[]
  const R = new Rng(o.seed ?? 97)
  const lights = new Lights()
  const ps = new Particles({ rng: R, ground: () => Infinity, sparks: [C[7], C[6], C[5], C[4]] })

  for (let i = 0; i < (isConv ? 28 : 18); i++) {
    const a = R.range(0, TAU), sp = R.range(50, 145)
    ps.spawn(P.SPARK, 0, -24, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.14, 0.28), i % 3 === 0 ? WHITE : C[6], 1, 0.04 + R.range(0, 0.05))
  }
  lights.add(0, -24, isConv ? 58 : 42, C[5], 0.75, 0.3)
  let t = 0

  return {
    update(dt: number) {
      t += dt
      ps.update(dt)
      lights.update(dt)
    },
    draw(p: Painter) {
      const pop = ease.outBack(seg(t, 0, 0.16))
      const fade = 1 - smooth(0.3, 0.62, t)
      const cy = -24
      if (fade > 0.02 && pop > 0) {
        if (isConv) {
          const r = 34 * pop
          const rot = -Math.PI / 2 + t * 2.2
          const pts = Array.from({ length: 3 }, (_, i) => {
            const a = rot + (i / 3) * TAU
            return [Math.cos(a) * r, cy + Math.sin(a) * r]
          })
          p.poly(pts, C[3], fade * 0.28)
          for (let i = 0; i < 3; i++) {
            const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % 3]
            p.glowLine(x0, y0, x1, y1, 5, C[5], fade * 0.55)
            p.line(x0, y0, x1, y1, WHITE, fade)
            p.glow(x0, y0, 12, C[6], fade * 0.75)
          }
          p.ring(0, cy, r * 0.75, 2, C[6], fade * 0.85)
        } else {
          // diamond sigil + four-point flare
          const r = 24 * pop
          const pts = [[0, cy - r], [r * 0.7, cy], [0, cy + r], [-r * 0.7, cy]]
          p.poly(pts, C[4], fade * 0.35)
          for (let i = 0; i < 4; i++) {
            const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % 4]
            p.line(x0, y0, x1, y1, C[7], fade)
          }
          p.glowLine(-r * 1.15, cy, r * 1.15, cy, 4, C[5], fade * 0.65)
          p.glowLine(0, cy - r * 1.15, 0, cy + r * 1.15, 4, C[5], fade * 0.65)
        }
        const rk = ease.outQuart(seg(t, 0.05, 0.45)), rf = 1 - smooth(0.24, 0.56, t)
        if (rk > 0 && rf > 0.02) {
          p.ring(0, cy, 12 + (isConv ? 48 : 34) * rk, 2, C[5], rf * 0.8)
        }
        p.glow(0, cy, isConv ? 42 : 28, C[5], 0.45 * fade)
      }
      ps.draw(p, 'front')
      lights.draw(p)
    },
  }
}
