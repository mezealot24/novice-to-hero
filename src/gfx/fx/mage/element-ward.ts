// ⚡🔥❄️ Element wards on the Mage (passives Static Mirage / Molten Mantle / Glacial Aegis), origin = hero feet.
// kind 'static'  loop: three charge motes orbit the body, snapping arcs between them now and then.
// kind 'molten'  loop: a lava ring at the feet with flame licks and embers climbing the robe.
// kind 'glacial' loop: a faceted ice shell around the hero with a glint sweeping over it.
// mode 'raise' (glacial only): the shell crystallises from the ground up.  mode 'shatter': the shell bursts into shards.
// mode 'flare' (any kind): one quick pulse of the ward (it just retaliated / gained power).
import { Lights, P, Particles, Rng, TAU, WHITE, ease, fit, seg, smooth } from '../../../vendor/pixelfx/core/index.js'
import { FROST_CRYSTAL } from './_pal'

export type WardKind = 'static' | 'molten' | 'glacial'

export interface ElementWardOpts {
  palette?: string[]
  kind?: WardKind
  mode?: 'loop' | 'raise' | 'shatter' | 'flare'
  seed?: number
}

interface Painter {
  dot(x: number, y: number, c: number, a?: number): void
  line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void
  poly(pts: number[][], c: number, a?: number): void
  ellipse(cx: number, cy: number, rx: number, ry: number, c: number, a?: number): void
  disc(cx: number, cy: number, r: number, c: number, a: number): void
  ring(cx: number, cy: number, r: number, w: number, c: number, a?: number): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
}

export const meta = {
  name: 'Element ward',
  desc: 'Mage elemental wards: orbiting static motes, a molten foot ring, or a faceted ice shell (raise / shatter / flare modes).',
  tags: ['mage', 'ward', 'aura', 'shield', 'loop'],
  size: [104, 104] as number[],
  origin: [52, 92] as number[],
  duration: 0.8,
  loop: true,
  fps: 20,
  bg: 'dark',
  options: { palette: FROST_CRYSTAL, kind: 'glacial', mode: 'loop', seed: 23 },
}

const CY = -30 // body centre above the feet
/** Ice shell outline: a tall faceted dome (x, y) around the body, feet at y = 0. */
const SHELL: number[][] = [[-24, 0], [-28, -18], [-26, -40], [-16, -58], [0, -66], [16, -58], [26, -40], [28, -18], [24, 0]]

export function create(o: ElementWardOpts = {}) {
  const C = fit(o.palette ?? FROST_CRYSTAL, 8) as number[]
  const kind: WardKind = o.kind ?? 'glacial'
  const mode = o.mode ?? 'loop'
  const R = new Rng(o.seed ?? 23)
  const lights = new Lights()
  const ps = new Particles({ rng: R, ground: () => 2, sparks: [C[7], C[6], C[5], C[4]] })
  if (mode === 'shatter') {
    for (let i = 0; i < 22; i++) {
      const [x, y] = SHELL[i % SHELL.length]
      const a = Math.atan2(y - CY, x), sp = R.range(70, 150)
      ps.spawn(P.SPARK, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 40, R.range(0.25, 0.5), i % 4 === 0 ? WHITE : C[6], 1, 0.05)
    }
    lights.add(0, CY, 50, C[6], 0.8, 0.3)
  } else if (mode === 'flare' || mode === 'raise') {
    for (let i = 0; i < 12; i++) {
      const a = R.range(0, TAU), sp = R.range(40, 90)
      ps.spawn(P.SPARK, Math.cos(a) * 18, CY + Math.sin(a) * 24, Math.cos(a) * sp, Math.sin(a) * sp - (kind === 'molten' ? 50 : 0), R.range(0.15, 0.3), i % 4 === 0 ? WHITE : C[6], 1, 0.04)
    }
    lights.add(0, CY, 40, C[5], 0.55, 0.25)
  }
  let t = 0
  const D = meta.duration

  function shellAt(p: Painter, a: number, grow = 1, glintAt = -1) {
    const pts = SHELL.map(([x, y]) => [x, y * grow])
    p.poly(pts, C[3], a * 0.2)
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]
      p.line(x0, y0, x1, y1, i % 2 ? C[5] : C[6], a * 0.9)
      // facet lines toward the core
      if (i > 0) p.line(x0, y0, x0 * 0.5, y0 * 0.75 + CY * 0.25 * grow, C[4], a * 0.35)
      p.dot(x0, y0, C[7], a)
    }
    if (glintAt >= 0) {
      const gx = -28 + glintAt * 56
      p.line(gx - 6, -60 * grow, gx + 4, -6 * grow, WHITE, a * 0.45)
    }
  }

  function staticLoop(p: Painter, ph: number) {
    const motes: number[][] = []
    for (let i = 0; i < 3; i++) {
      const a = ph * TAU + (i / 3) * TAU
      const x = Math.cos(a) * 24, y = CY + Math.sin(a) * 10 + Math.sin(a * 2 + i) * 6
      const front = Math.sin(a) > 0
      motes.push([x, y])
      p.glow(x, y, 9, C[5], front ? 0.7 : 0.35)
      p.disc(x, y, 2, front ? WHITE : C[6], front ? 1 : 0.7)
      p.dot(x - Math.sin(a) * 3, y, C[6], 0.7)
      p.dot(x - Math.sin(a) * 6, y, C[4], 0.4)
    }
    // an arc snaps between two motes twice per loop
    const f = Math.floor(ph * 8)
    if (f === 1 || f === 5) {
      const [ax, ay] = motes[f === 1 ? 0 : 1], [bx, by] = motes[f === 1 ? 1 : 2]
      const mx = (ax + bx) / 2 + (f === 1 ? 4 : -4), my = (ay + by) / 2 - 6
      p.line(ax, ay, mx, my, WHITE, 0.95); p.line(mx, my, bx, by, WHITE, 0.95)
      p.line(ax, ay + 1, mx, my + 1, C[6], 0.6); p.line(mx, my + 1, bx, by + 1, C[6], 0.6)
    }
  }

  function moltenLoop(p: Painter, ph: number) {
    const pulse = 0.5 + 0.5 * Math.sin(ph * TAU)
    p.ellipse(0, -1, 28, 6, C[3], 0.35 + 0.1 * pulse)
    p.ellipse(0, -1, 20, 4, C[5], 0.3 + 0.15 * pulse)
    for (let i = 0; i < 8; i++) {
      const u = (ph + i / 8) % 1, a = (i / 8) * TAU
      const bx = Math.cos(a) * 26, by = Math.sin(a) * 5 - 1
      const h = 5 + 10 * Math.sin(u * Math.PI)
      p.poly([[bx - 2.5, by], [bx + 2.5, by], [bx + Math.sin(u * 6 + i) * 2, by - h]], u < 0.45 ? C[6] : C[4], 0.8)
    }
    // embers climbing the sides of the robe
    for (let i = 0; i < 4; i++) {
      const u = (ph * 1.3 + i / 4) % 1
      const side = i % 2 ? 1 : -1
      p.dot(side * (16 + Math.sin(u * 9 + i) * 3), -4 - u * 52, u < 0.5 ? C[7] : C[5], 1 - u)
    }
  }

  return {
    update(dt: number) {
      t += dt
      ps.update(dt)
      lights.update(dt)
    },
    draw(p: Painter) {
      if (mode === 'loop') {
        const ph = (t % D) / D
        if (kind === 'static') staticLoop(p, ph)
        else if (kind === 'molten') moltenLoop(p, ph)
        else shellAt(p, 0.8 + 0.15 * Math.sin(ph * TAU), 1, ph)
        return
      }
      if (mode === 'raise') {
        const g = ease.outCubic(seg(t, 0, 0.3)), f = 0.55 + 0.45 * (1 - smooth(0.25, 0.45, t))
        shellAt(p, f, Math.max(0.05, g), seg(t, 0.15, 0.45))
        p.glow(0, -66 * g, 10, C[7], 0.5 * (1 - seg(t, 0.25, 0.45)))
      } else if (mode === 'shatter') {
        const k = ease.outQuart(seg(t, 0, 0.3)), f = 1 - smooth(0.05, 0.35, t)
        if (f > 0.02) {
          for (let i = 0; i < SHELL.length - 1; i++) {
            const [x0, y0] = SHELL[i], [x1, y1] = SHELL[i + 1]
            const mx = (x0 + x1) / 2, my = (y0 + y1) / 2
            const dx = mx * 0.7 * k, dy = (my - CY) * 0.7 * k - 10 * k
            p.line(x0 + dx, y0 + dy, x1 + dx, y1 + dy, i % 2 ? C[6] : WHITE, f)
          }
          p.glow(0, CY, 34, C[6], 0.4 * f)
        }
      } else {
        // flare: the ward's own loop look, brighter, plus a ring
        const k = ease.outQuart(seg(t, 0, 0.3)), f = 1 - smooth(0.1, 0.4, t)
        if (f > 0.02) {
          p.ring(0, CY, 20 + 20 * k, 2, C[6], f * 0.8)
          p.glow(0, CY, 30, C[5], 0.45 * f)
          if (kind === 'molten') moltenLoop(p, t / D)
          else if (kind === 'static') staticLoop(p, t / D)
          else shellAt(p, f, 1, t / 0.4)
        }
      }
      ps.draw(p, 'front')
      lights.draw(p)
    },
  }
}
