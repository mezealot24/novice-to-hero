// ⚗️ 3x3 Elemental Fusion Burst (Skill 2 Primer x Ult Detonator):
// Twin swirling ribbons converge at the target center -> starburst flash + double shockwave + spark burst.
// Palette selects reaction hue (VAPOR_ROSE, OVERLOAD_PLASMA, SUPERCONDUCT_CYAN, CINDER_FIRE, ORB_VOLT, FROST_CRYSTAL).
import { Lights, P, Particles, Rng, TAU, WHITE, ease, fit, seg, smooth } from '../../../vendor/pixelfx/core/index.js'
import { OVERLOAD_PLASMA } from './_pal'

export interface ElementalFusionOpts {
  palette?: string[]
  seed?: number
}

interface Painter {
  dot(x: number, y: number, c: number, a?: number): void
  line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
  glowLine(x0: number, y0: number, x1: number, y1: number, r: number, c: number, k?: number): void
  ring(cx: number, cy: number, r: number, w: number, c: number, a?: number): void
}

export const meta = {
  name: 'Elemental fusion',
  desc: 'Twin elemental spirals converge into a starburst explosion with double shockwave rings.',
  tags: ['mage', 'fusion', 'reaction', 'ult', 'one-shot'],
  size: [204, 152] as number[],
  origin: [102, 116] as number[],
  duration: 0.75,
  loop: false,
  fps: 20,
  bg: 'dark',
  options: { palette: OVERLOAD_PLASMA, seed: 73 },
}

const BANG_T = 0.16
const CY = -42

export function create(o: ElementalFusionOpts = {}) {
  const C = fit(o.palette ?? OVERLOAD_PLASMA, 8) as number[]
  const R = new Rng(o.seed ?? 73)
  const lights = new Lights()
  const ps = new Particles({ rng: R, ground: () => 2, sparks: [C[7], C[6], C[5], C[4]] })

  for (let i = 0; i < 36; i++) {
    const a = R.range(0, TAU), sp = R.range(75, 200)
    ps.spawn(P.SPARK, R.range(-4, 4), CY + R.range(-4, 4), Math.cos(a) * sp, Math.sin(a) * sp * 0.7, R.range(0.16, 0.34), i % 4 === 0 ? WHITE : C[6], 1, BANG_T + R.range(0, 0.04))
  }
  lights.add(0, CY, 64, C[5], 0.85, 0.34)
  let t = 0

  return {
    update(dt: number) {
      t += dt
      ps.update(dt)
      lights.update(dt)
    },
    draw(p: Painter) {
      // twin converging helices before BANG_T
      const pre = seg(t, 0, BANG_T)
      if (pre > 0 && t < BANG_T + 0.08) {
        const fadePre = 1 - smooth(BANG_T, BANG_T + 0.08, t)
        const rad = 54 * (1 - ease.inQuad(pre))
        for (let arm = 0; arm < 2; arm++) {
          const a0 = pre * TAU * 1.4 + arm * Math.PI
          for (let i = 0; i < 16; i++) {
            const u = i / 16
            const th = a0 - u * 1.3
            const rr = rad + u * 18
            p.dot(Math.cos(th) * rr, CY + Math.sin(th) * rr * 0.45, i < 4 ? WHITE : C[5], fadePre * (1 - u * 0.7))
          }
        }
      }

      // fusion starburst + shock rings
      const fl = seg(t, BANG_T - 0.02, BANG_T + 0.03) * (1 - smooth(BANG_T + 0.06, BANG_T + 0.3, t))
      if (fl > 0.02) {
        const rays = 8
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * TAU + 0.2
          const len = (i % 2 === 0 ? 46 : 30) * (0.4 + 0.6 * ease.outCubic(seg(t, BANG_T, BANG_T + 0.16)))
          p.glowLine(0, CY, Math.cos(a) * len, CY + Math.sin(a) * len * 0.75, 5, C[5], 0.55 * fl)
          p.line(0, CY, Math.cos(a) * len, CY + Math.sin(a) * len * 0.75, i % 2 === 0 ? WHITE : C[6], fl)
        }
        p.glow(0, CY, 44, C[5], 0.7 * fl)
      }

      const rk = ease.outQuart(seg(t, BANG_T, BANG_T + 0.46)), rf = 1 - smooth(BANG_T + 0.16, 0.7, t)
      if (rk > 0 && rf > 0.02) {
        p.ring(0, CY, 14 + 62 * rk, 3, C[5], rf * 0.85)
        p.ring(0, CY, 8 + 42 * rk, 2, WHITE, rf * 0.65)
        const gx = 16 + 74 * rk
        for (let i = 0; i < 96; i++) {
          const th = (i / 96) * TAU
          p.dot(Math.cos(th) * gx, Math.sin(th) * gx * 0.22, i % 3 === 0 ? C[7] : C[4], rf * 0.85)
        }
      }

      ps.draw(p, 'front')
      lights.draw(p)
    },
  }
}
