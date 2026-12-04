// The slice of pixelfx's Painter (src/vendor/pixelfx/core/painter.js) the Mage-line arcane effects draw with.
export interface MagePainter {
  dot(x: number, y: number, c: number, a?: number): void
  line(x0: number, y0: number, x1: number, y1: number, c: number, a?: number): void
  circle(cx: number, cy: number, r: number, c: number, a?: number): void
  ring(cx: number, cy: number, r: number, w: number, c: number, a?: number): void
  disc(cx: number, cy: number, r: number, c: number | ((d: number) => number), a: number | ((d: number) => number)): void
  glow(x: number, y: number, r: number, c: number, k?: number): void
  glowLine(x0: number, y0: number, x1: number, y1: number, r: number, c: number, k?: number): void
  glowRing(x: number, y: number, R: number, r: number, c: number, k?: number): void
}
