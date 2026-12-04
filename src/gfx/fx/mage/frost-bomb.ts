// ❄️ Frost Bomb (Skill 2: mg_frostbomb):
// mode 'burst' (one-shot, 0.65 s): jagged frost crystals erupting from the floor + icy shock ring + shards.
// mode 'core' (looping, 0.8 s): floating expanding crystal time-bomb core for ★ ไทม์บอมบ์น้ำแข็ง.
import { Lights, P, Particles, Rng, TAU, WHITE, ease, fit, seg, smooth } from '../../../vendor/pixelfx/core/index.js'
import { FROST_CRYSTAL } from './_pal'

export interface FrostBombOpts {
  palette?: string[]
  mode?: 'burst' | 'core'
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
  name: 'Frost bomb',
  desc: 'Erupting frost crystals and a pulsing delayed crystal bomb core.',
  tags: ['mage', 'ice', 'frost', 'primer', 'crystal'],
  size: [148, 132] as number[],
  origin: [74, 114] as number[],
  duration: 0.8,
  loop: false,
  fps: 20,
  bg: 'dark',
  options: { palette: FROST_CRYSTAL, mode: 'burst', seed: 59 },
}

function drawShard(p: Painter, bx: number, by: number, w: number, h: number, tilt: number, C: number[], a: number) {
  const tx = bx + tilt, ty = by - h
  const pts = [
    [bx - w, by],
    [bx - w * 0.45, by - h * 0.62],
    [tx, ty],
    [bx + w * 0.45, by - h * 0.55],
    [bx + w, by],
  ]
  p.poly(pts, C[4], a * 0.9)
  p.line(bx, by, tx, ty, C[7], a)
  p.line(bx - w, by, tx, ty, C[6], a * 0.85)
  p.line(bx + w, by, tx, ty, C[2], a * 0.8)
}

export function create(o: FrostBombOpts = {}) {
  const isCore = o.mode === 'core'
  const C = fit(o.palette ?? FROST_CRYSTAL, 8) as number[]
  const R = new Rng(o.seed ?? 59)
  const lights = new Lights()
  const ps = new Particles({ rng: R, ground: () => 2, sparks: [C[7], C[6], C[5], C[4]] })

  if (!isCore) {
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI / 2 + R.range(-1.15, 1.15), sp = R.range(70, 175)
      ps.spawn(P.SPARK, R.range(-18, 18), -R.range(4, 24), Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.16, 0.34), i % 3 === 0 ? WHITE : C[6], 1, 0.03 + R.range(0, 0.08))
    }
    lights.add(0, -28, 52, C[5], 0.6, 0.35)
  }

  let t = 0

  return {
    update(dt: number) {
      t += dt
      if (!isCore) {
        ps.update(dt)
        lights.update(dt)
      }
    },
    draw(p: Painter) {
      if (isCore) {
        const ph = (t % meta.duration) / meta.duration
        const pulse = 0.5 + 0.5 * Math.sin(ph * TAU * 2)
        const cy = -44 + Math.sin(ph * TAU) * 3
        const r = 16 + 4 * pulse
        const oct = [
          [0, cy - r],
          [r * 0.72, cy - r * 0.32],
          [r * 0.62, cy + r * 0.52],
          [0, cy + r],
          [-r * 0.62, cy + r * 0.52],
          [-r * 0.72, cy - r * 0.32],
        ]
        p.poly(oct, C[4], 0.85)
        for (let i = 0; i < oct.length; i++) {
          const [x0, y0] = oct[i], [x1, y1] = oct[(i + 1) % oct.length]
          p.line(x0, y0, x1, y1, C[7], 0.95)
        }
        p.line(0, cy - r, 0, cy + r, WHITE, 0.85)
        p.line(-r * 0.7, cy, r * 0.7, cy, C[6], 0.75)
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + ph * TAU
          p.dot(Math.cos(a) * (r + 10), cy + Math.sin(a) * (r + 10) * 0.6, C[7], 0.9)
        }
        p.glow(0, cy, 32, C[5], 0.3 + 0.15 * pulse)
        return
      }

      const pop = ease.outBack(seg(t, 0, 0.16))
      const fade = 1 - smooth(0.35, 0.62, t)
      if (fade > 0.02 && pop > 0) {
        drawShard(p, -34, 0, 9, 44 * pop, -6, C, fade)
        drawShard(p, 34, 0, 9, 46 * pop, 6, C, fade)
        drawShard(p, -16, 0, 10, 62 * pop, -3, C, fade)
        drawShard(p, 16, 0, 10, 58 * pop, 3, C, fade)
        drawShard(p, 0, 0, 13, 78 * pop, 0, C, fade)

        const rk = ease.outQuart(seg(t, 0.04, 0.45)), rf = 1 - smooth(0.24, 0.5, t)
        if (rk > 0 && rf > 0.02) {
          const rx = 14 + 54 * rk
          for (let i = 0; i < 80; i++) {
            const th = (i / 80) * TAU
            p.dot(Math.cos(th) * rx, Math.sin(th) * rx * 0.25, i % 3 === 0 ? WHITE : C[5], rf)
          }
          p.ring(0, -18, 12 + 32 * rk, 2, C[6], rf * 0.55)
        }
        p.glow(0, -24, 36, C[5], 0.42 * fade)
      }
      ps.draw(p, 'front')
      lights.draw(p)
    },
  }
}
