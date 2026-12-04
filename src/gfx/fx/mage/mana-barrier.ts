// 🐍 Medusa Mana Barrier (docs/design/mage-rework-v1.md §5):
// mode 'ripple' (one-shot, 0.48 s): hex rune barrier snap + expanding hex ripple + mana motes (cracked = red fracture + sparks).
// mode 'loop' (ambient, 0.8 s): softly breathing translucent rotating hex rune halo around the mage.
import { Lights, P, Particles, Rng, TAU, WHITE, ease, fit, seg, smooth } from '../../../vendor/pixelfx/core/index.js'
import { BARRIER_CRACK, BARRIER_TEAL } from './_pal'

export interface ManaBarrierOpts {
  palette?: string[]
  mode?: 'ripple' | 'loop'
  cracked?: boolean
  seed?: number
}

interface Painter {
  dot(x: number, y: number, c: number, a?: number): void
  line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void
  poly(pts: number[][], c: number, a?: number): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
  ring(cx: number, cy: number, r: number, w: number, c: number, a?: number): void
}

export const meta = {
  name: 'Mana barrier',
  desc: 'Hexagonal teal mana barrier with ripple, fracture alert, and ambient rune loop.',
  tags: ['mage', 'barrier', 'mana', 'shield', 'hex'],
  size: [112, 112] as number[],
  origin: [56, 56] as number[],
  duration: 0.8,
  loop: false,
  fps: 20,
  bg: 'dark',
  options: { palette: BARRIER_TEAL, mode: 'ripple', cracked: false, seed: 19 },
}

function hexPts(r: number, rot = -Math.PI / 6): number[][] {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU + rot
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
}

export function create(o: ManaBarrierOpts = {}) {
  const isLoop = o.mode === 'loop'
  const cracked = !!o.cracked
  const C = fit(o.palette ?? (cracked ? BARRIER_CRACK : BARRIER_TEAL), 8) as number[]
  const R = new Rng(o.seed ?? 19)
  const lights = new Lights()
  const ps = new Particles({ rng: R, ground: () => Infinity, sparks: [C[7], C[6], C[5], C[4]] })

  if (!isLoop) {
    for (let i = 0; i < (cracked ? 16 : 12); i++) {
      const a = R.range(0, TAU), sp = R.range(45, 110)
      ps.spawn(P.SPARK, Math.cos(a) * 16, Math.sin(a) * 16, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.12, 0.24), i < 4 ? WHITE : C[6], 1, 0.03 + R.range(0, 0.03))
    }
    lights.add(0, 0, 40, C[5], 0.5, 0.24)
  }

  let t = 0

  return {
    update(dt: number) {
      t += dt
      if (!isLoop) {
        ps.update(dt)
        lights.update(dt)
      }
    },
    draw(p: Painter) {
      if (isLoop) {
        const ph = (t % meta.duration) / meta.duration
        const pulse = 0.5 + 0.5 * Math.sin(ph * TAU)
        const r = 27 + 2 * pulse
        const rot = -Math.PI / 6 + ph * (TAU / 6)
        const outer = hexPts(r, rot)
        const inner = hexPts(r * 0.85, rot)
        p.poly(inner, C[2], 0.14 + 0.06 * pulse)
        for (let i = 0; i < 6; i++) {
          const [x0, y0] = outer[i], [x1, y1] = outer[(i + 1) % 6]
          const [ix0, iy0] = inner[i], [ix1, iy1] = inner[(i + 1) % 6]
          p.line(x0, y0, x1, y1, C[4], 0.5 + 0.2 * pulse)
          p.line(ix0, iy0, ix1, iy1, C[5], 0.32 + 0.16 * pulse)
          p.dot(x0, y0, C[7], 0.7)
        }
        p.glow(0, 0, 26, C[4], 0.16 + 0.08 * pulse)
        return
      }

      const snap = ease.outBack(seg(t, 0, 0.14))
      const fade = 1 - smooth(0.24, 0.46, t)
      if (fade > 0.02 && snap > 0) {
        const r = 18 + 14 * snap
        const outer = hexPts(r), inner = hexPts(r * 0.84)
        p.poly(inner, C[3], fade * 0.28)
        for (let i = 0; i < 6; i++) {
          const [x0, y0] = outer[i], [x1, y1] = outer[(i + 1) % 6]
          const [ix0, iy0] = inner[i], [ix1, iy1] = inner[(i + 1) % 6]
          p.line(x0, y0, x1, y1, i % 3 === 0 ? C[7] : C[5], fade)
          p.line(ix0, iy0, ix1, iy1, C[4], fade * 0.85)
          p.dot(x0, y0, WHITE, fade * 0.9)
        }
        if (cracked) {
          p.line(-14, -18, 4, 2, WHITE, fade)
          p.line(4, 2, -6, 16, C[6], fade * 0.95)
          p.line(4, 2, 18, -8, C[5], fade * 0.9)
        } else {
          p.line(-r * 0.42, -r * 0.24, r * 0.2, -r * 0.52, WHITE, fade * 0.72)
        }
        const pk = ease.outQuart(seg(t, 0.02, 0.38)), pf = 1 - smooth(0.18, 0.42, t)
        if (pk > 0 && pf > 0.02) {
          const rip = hexPts(20 + 26 * pk)
          for (let i = 0; i < 6; i++) {
            const [x0, y0] = rip[i], [x1, y1] = rip[(i + 1) % 6]
            p.line(x0, y0, x1, y1, C[5], pf * 0.8)
          }
          p.ring(0, 0, 22 + 24 * pk, 2, C[4], pf * 0.45)
        }
        p.glow(0, 0, 28, C[5], 0.36 * fade)
      }
      ps.draw(p, 'front')
      lights.draw(p)
    },
  }
}
