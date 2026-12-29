import { Vector3, MathUtils } from 'three'
import type { Body } from './contracts'
export const FOV = 47
const tan = Math.tan(MathUtils.degToRad(FOV * 0.5))
export const HOME = 18
export function random(seed: number) {
  let n = Math.imul(seed, 811) + 27
  return () => {
    n = (1664525 * n + 1013904223) >>> 0
    return n / 4294967296
  }
}
export interface Placement {
  position: Vector3
  radius: number
}
export function mobile(w: number, h: number) {
  return w < 740 && h > w * 0.95
}
export function sheetWidth(w: number) {
  return w <= 690 ? w * 0.49 : w < 910 ? Math.max(350, w * 0.46) : Math.min(Math.max(430, w * 0.368), 635)
}
const phone: [number, number, number][] = [
  [0.461, 0.46, 0.51],
  [0.171, 0.685, 0.272],
  [0.758, 0.237, 0.269],
  [0.164, 0.22, 0.19],
  [0.796, 0.753, 0.218],
  [0.695, 0.623, 0.081],
  [0.865, 0.533, 0.105],
  [0.055, 0.316, 0.066],
  [0.527, 0.79, 0.091],
  [0.416, 0.287, 0.098],
]
export function layout(bodies: Body[], width: number, height: number) {
  const aspect = width / height,
    compact = mobile(width, height)
  const scale = compact ? Math.min(aspect, 0.775) : Math.min(1, Math.pow(aspect / 1.46, 0.89))
  const taken: { x: number; y: number; d: number; z: number }[] = []
  const placements: Placement[] = []
  const rand = random(3543)
  for (const [i, body] of bodies.entries()) {
    const base = body.appearance?.view
    const view = compact ? phone[i] : base
    const r = 1.52 + (i === 0 ? 0.19 : rand() * 0.32)
    const trial = (x: number, y: number, d: number) => {
      let z = 2 * r * Math.sqrt(1 / (4 * d * d * tan * tan) + 0.25)
      return { x, y, d, z }
    }
    const anchor = view ? trial(view[0], view[1], view[2] * scale) : null
    if (anchor && compact && height < 690) {
      if (i === 2) anchor.y = Math.max(anchor.y, 110 / height + 0.5 * anchor.d)
      if (i === 3) anchor.y = Math.max(anchor.y, 106 / height + 0.5 * anchor.d)
      if (i === 4) anchor.y = Math.min(anchor.y, 1 - 110 / height - 0.5 * anchor.d)
    }
    let pt = anchor
    if (i >= 5) {
      const minZoom = 40
      // Gate each candidate against the home view, the distant view, and the
      // path between the two. Coordinates are normalised by viewport height.
      const margin = (p: ReturnType<typeof trial>) => {
        let score = Infinity
        for (const dz of [0, 13, 26, minZoom, 53]) {
          const f = p.z / (dz + p.z),
            x = 0.5 + (p.x - 0.5) * f,
            y = 0.5 + (p.y - 0.5) * f,
            r = 0.5 * p.d * f
          const side = width * Math.min(x, 1 - x)
          const bar = compact ? 104 : height < 620 ? 50 : height < 825 ? 76 : 88
          const mapTop = compact ? 158 : height < 620 ? 99 : height < 825 ? 132 : 153
          const reserved = dz === minZoom && Math.abs(x - 0.5) * width < 211 + r * height ? mapTop : bar
          const bottom = compact ? (Math.abs(x - 0.5) > 0.25 ? 117 : 82) : height < 620 ? 62 : 91
          const controls = (1 - x) * width < (compact ? 48 : 72) && Math.abs(y - 0.5) * height < 106
          score = Math.min(
            score,
            side / height - r - 0.005,
            y - reserved / height - r,
            1 - y - bottom / height - r,
            controls ? -0.15 : Infinity,
          )
          for (const q of taken) {
            const g = q.z / (dz + q.z)
            const dx = (x - 0.5 - (q.x - 0.5) * g) * aspect,
              dy = y - 0.5 - (q.y - 0.5) * g
            const edge = Math.hypot(dx, dy) - r - 0.5 * q.d * g
            score = Math.min(score, edge / (dz === 0 || dz === minZoom ? 1 : 0.77))
          }
        }
        return score
      }
      const diameter =
        anchor?.d ?? (0.013 + Math.pow(rand(), 2) * 0.032) * Math.sqrt(scale) * (i < 10 ? 1.26 : 1)
      const adjust = random(i * 123 + 840)
      if (!anchor || margin(anchor) < 0.007) {
        let best = -Infinity
        for (let j = 0; j < 245; j++) {
          const near = anchor && j < 184
          const span = 0.24 * (j / 184) ** 0.65
          const x = near ? anchor.x + ((adjust() - 0.5) * span) / aspect : 0.024 + 0.952 * adjust()
          const y = near ? anchor.y + (adjust() - 0.5) * span : 0.098 + 0.784 * adjust()
          const trialPoint = trial(x, y, diameter)
          let score = margin(trialPoint)
          if (anchor)
            score = Math.min(0.019, score) - Math.hypot((x - anchor.x) * aspect, y - anchor.y) * 0.12
          if (score > best) {
            pt = trialPoint
            best = score
          }
        }
      }
    }
    let { x, y, d, z } = pt!
    taken.push({ x, y, d, z })
    const pos = new Vector3((x - 0.5) * 2 * tan * aspect * z, (0.5 - y) * 2 * tan * z, HOME - z)
    placements.push({ position: pos, radius: r })
  }
  return placements
}
export function destination(w: number, h: number, immersive: boolean, reading = false) {
  if (immersive) return { x: 0.5, y: 0.5, r: Math.min(h * 0.394, w * 0.421) }
  if (mobile(w, h) && reading) return { x: 0.5, y: 0.174, r: Math.min(w * 0.26, h * 0.099) }
  if (mobile(w, h)) return { x: 0.5, y: 0.251, r: Math.min(w * 0.344, h * 0.161) }
  const available = w - sheetWidth(w) - Math.max(26, 0.045 * w)
  return { x: (available / w) * 0.52, y: 0.496, r: Math.min(available * 0.423, h * 0.378) }
}
export function distanceForRadius(r: number, height: number, screenRadius: number) {
  return r * Math.hypot(1, height / (2 * tan * screenRadius))
}
