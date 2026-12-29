import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
process.chdir(dirname(fileURLToPath(import.meta.url)))
import sharp from 'sharp'
const w = 2048,
  h = w / 2
const pixels = Buffer.alloc(w * h * 3)
const seed = (x, y) => {
  let n = Math.imul(x, 5741983) ^ Math.imul(y, 393241)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
const f = (x) => x * x * (3 - 2 * x),
  mix = (a, b, l) => a + (b - a) * l
function n(u, v, k) {
  let a = Math.floor(u * k),
    b = Math.floor(v * k),
    x = f(u * k - a),
    y = f(v * k - b),
    p = ((a % k) + k) % k,
    q = (p + 1) % k
  return mix(mix(seed(p, b), seed(q, b), x), mix(seed(p, b + 1), seed(q, b + 1), x), y)
}
function fbm(u, v, k) {
  let s = 0,
    l = 0.5
  for (let i = 0; i < 7; i++) {
    s += l * n(u, v, k)
    k *= 2
    l *= 0.51
  }
  return s
}
function edge(u, v, k) {
  let m1 = 4,
    m2 = 5
  const a = Math.floor(u * k),
    b = Math.floor(v * k)
  for (let i = a - 1; i < a + 2; i++)
    for (let j = b - 1; j < b + 2; j++) {
      const c = ((i % k) + k) % k,
        dx = u * k - i - seed(c, j),
        dy = v * k - j - seed(c, j + 100)
      const d = dx * dx + dy * dy
      if (d < m1) {
        m2 = m1
        m1 = d
      } else if (d < m2) m2 = d
    }
  return Math.sqrt(m2) - Math.sqrt(m1)
}
const sat = (x) => Math.min(1, Math.max(0, x))
for (let j = 0; j < h; j++)
  for (let i = 0; i < w; i++) {
    let u = i / w,
      v = j / w,
      a = fbm(u, v, 8),
      b = fbm(u, v + 5, 10),
      c = fbm(u, v + 10, 19),
      x = u + (a - 0.5) * 0.091,
      y = v + (b - 0.5) * 0.084
    let big = edge(x, y, 10),
      small = edge(x, y, 27),
      p = 3 * (i + j * w)
    let lava =
      (Math.exp(-big * 80) + 0.34 * Math.exp(-big * 16)) * (0.37 + c) * sat(4 * b - 0.68) +
      0.66 * Math.exp(-small * 61) * sat(6 * c - 2.7) +
      Math.exp(-big * 6) * 0.095
    pixels[p] = Math.round(sat(lava) * 255)
    pixels[p + 1] = Math.round(sat(fbm(x, y, 9) * 1.24 - 0.09) * 255)
    let str = (x + 0.16 * y) * 100 + 19 * b + 8 * c
    pixels[p + 2] = Math.round(
      sat(0.31 * fbm(x, y, 41) + 0.87 * Math.pow(1 - Math.abs(Math.sin(str)), 3)) * 255,
    )
  }
await sharp(pixels, { raw: { width: w, height: h, channels: 3 } })
  .webp({ quality: 94, smartSubsample: true })
  .toFile('../public/space/pattern.webp')
