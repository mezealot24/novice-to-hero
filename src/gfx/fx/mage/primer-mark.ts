// 🌋🌩️🧊 Primer mark (Skill 2 Primers on a monster): a ground ring under the monster's feet in the element's colours.
// mode 'loop' (0.8 s, repeats): ember = flame licks rising off the ring · volt = arcs crawling along it ·
//   frost = ice shards standing on it. Reads "this monster carries a Primer" at a glance.
// mode 'pop' (0.4 s, one-shot): the ring flares outward (the Primer just did something / was consumed).
import { TAU, WHITE, ease, fit, seg, smooth } from '../../../vendor/pixelfx/core/index.js'
import { CINDER_FIRE } from './_pal'

export type PrimerKind = 'ember' | 'volt' | 'frost'

export interface PrimerMarkOpts {
  palette?: string[]
  kind?: PrimerKind
  mode?: 'loop' | 'pop'
}

interface Painter {
  dot(x: number, y: number, c: number, a?: number): void
  line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void
  poly(pts: number[][], c: number, a?: number): void
  ellipse(cx: number, cy: number, rx: number, ry: number, c: number, a?: number): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
}

export const meta = {
  name: 'Primer mark',
  desc: 'Element ring at a monster’s feet: rising flame licks, crawling sparks or standing ice shards; pop mode flares it outward.',
  tags: ['mage', 'primer', 'mark', 'status', 'loop'],
  size: [88, 72] as number[],
  origin: [44, 58] as number[],
  duration: 0.8,
  loop: true,
  fps: 20,
  bg: 'dark',
  options: { palette: CINDER_FIRE, kind: 'ember', mode: 'loop' },
}

const RX = 26, RY = 7

export function create(o: PrimerMarkOpts = {}) {
  const C = fit(o.palette ?? CINDER_FIRE, 8) as number[]
  const kind: PrimerKind = o.kind ?? 'ember'
  const pop = o.mode === 'pop'
  let t = 0
  const D = meta.duration

  /** A point on the floor ring (y up is negative). */
  const at = (a: number, s = 1) => [Math.cos(a) * RX * s, Math.sin(a) * RY * s] as const

  function ring(p: Painter, s: number, a: number, rot: number) {
    // dashed ellipse: 24 segments, every other one bright
    for (let i = 0; i < 24; i++) {
      const a0 = rot + (i / 24) * TAU, a1 = rot + ((i + 0.7) / 24) * TAU
      const [x0, y0] = at(a0, s), [x1, y1] = at(a1, s)
      p.line(x0, y0, x1, y1, i % 2 ? C[4] : C[6], a)
    }
  }

  function loopBody(p: Painter) {
    const ph = (t % D) / D
    const pulse = 0.5 + 0.5 * Math.sin(ph * TAU)
    p.ellipse(0, 0, RX, RY, C[2], 0.22 + 0.08 * pulse)
    ring(p, 1, 0.8 + 0.15 * pulse, ph * TAU * (kind === 'volt' ? 1 : 0.5))
    p.glow(0, -2, 18, C[4], 0.12 + 0.06 * pulse)
    if (kind === 'ember') {
      // 6 flame licks: each rises and shrinks over one loop, staggered
      for (let i = 0; i < 6; i++) {
        const u = (ph + i / 6) % 1
        const a = (i / 6) * TAU + 0.3
        const [bx, by] = at(a)
        const h = 4 + 9 * Math.sin(u * Math.PI)
        const w = 2.2 * (1 - u * 0.6)
        const sway = Math.sin(u * 7 + i) * 1.5
        p.poly([[bx - w, by], [bx + w, by], [bx + sway, by - h]], u < 0.5 ? C[6] : C[5], 0.85)
        p.dot(bx + sway * 1.4, by - h - 3 - u * 8, u < 0.4 ? C[7] : C[5], 1 - u)
      }
    } else if (kind === 'volt') {
      // two arcs crawl round the ring + flickering sparks
      for (let k = 0; k < 2; k++) {
        const a0 = ph * TAU * 2 + k * Math.PI
        let [px, py] = at(a0)
        for (let j = 1; j <= 5; j++) {
          const a = a0 + j * 0.22
          const [qx, qy] = at(a, 1 + ((j * 37 + k * 11 + Math.floor(ph * 16)) % 5 - 2) * 0.06)
          const jy = ((j + k + Math.floor(ph * 20)) % 3 - 1) * 3
          p.line(px, py, qx, qy + jy, j % 2 ? WHITE : C[6], 0.95)
          px = qx; py = qy + jy
        }
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + Math.floor(ph * 8) * 0.9
        const [x, y] = at(a, 1.05)
        p.dot(x, y - 2 - (i % 2) * 4, C[7], (Math.floor(ph * 10) + i) % 2 ? 1 : 0.3)
      }
    } else {
      // 5 ice shards standing on the ring, slow glint sweeping across them
      for (let i = 0; i < 5; i++) {
        const a = Math.PI + (i / 4) * Math.PI // back half first, then they read as a crown
        const [bx, by] = at(a + 0.25)
        const h = 7 + ((i * 3) % 4) * 2
        const glint = Math.max(0, 1 - Math.abs(((ph * 1.4) % 1.4) - i / 5) * 6)
        p.poly([[bx - 2.5, by], [bx + 2.5, by], [bx + 0.5, by - h]], glint > 0.3 ? C[7] : C[5], 0.9)
        p.line(bx - 0.5, by - 1, bx + 0.5, by - h + 2, WHITE, 0.5 + 0.5 * glint)
      }
      for (let i = 0; i < 3; i++) {
        const u = (ph + i / 3) % 1
        p.dot(-14 + i * 14, -4 - u * 14, C[6], 1 - u)
      }
    }
  }

  function popBody(p: Painter) {
    const k = ease.outQuart(seg(t, 0, 0.3))
    const f = 1 - smooth(0.12, 0.4, t)
    if (f <= 0.02) return
    ring(p, 1 + 0.9 * k, f, t * 4)
    ring(p, 1 + 0.45 * k, f * 0.7, -t * 4)
    p.glow(0, -6, 22 + 10 * k, C[5], 0.45 * f)
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU
      const [x, y] = at(a, 1 + 1.1 * k)
      const up = kind === 'ember' ? 14 * k : kind === 'volt' ? 6 * k : 10 * k
      p.dot(x, y - up, i % 3 ? C[6] : WHITE, f)
    }
  }

  return {
    update(dt: number) { t += dt },
    draw(p: Painter) { if (pop) popBody(p); else loopBody(p) },
  }
}
