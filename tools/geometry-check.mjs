import { layout, FOV, HOME } from '../src/scene/layout.ts'
import fs from 'node:fs'
const visuals = JSON.parse(fs.readFileSync('src/data/visuals.json', 'utf8'))
const worlds = JSON.parse(fs.readFileSync('src/data/worlds.json', 'utf8')).map((w) => ({
  id: w.id,
  appearance: visuals[w.id],
}))
for (const [w, h] of [
  [1440, 900],
  [1920, 1080],
  [1280, 720],
  [1366, 768],
  [2560, 1080],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 740],
  [320, 568],
  [844, 390],
  [568, 320],
  [740, 360],
]) {
  let z = HOME + 40
  const tan = Math.tan((FOV * Math.PI) / 360),
    planets = layout(worlds, w, h)
  for (const p of planets) {
    const offset = Math.max(
      (Math.abs(p.position.x) + p.radius) / ((w / h) * 0.89),
      (Math.abs(p.position.y) + p.radius) / 0.745,
    )
    z = Math.max(z, p.position.z + offset / tan)
  }
  const points = planets.map(({ position: p, radius: r }, i) => {
    const d = z - p.z,
      f = h / (2 * tan)
    return {
      id: worlds[i].id,
      x: w * 0.5 + (p.x * f) / d,
      y: h * 0.5 - (p.y * f) / d,
      r: (r * f) / Math.sqrt(d * d - r * r),
    }
  })
  let overlap = [],
    block = []
  for (const [i, a] of points.entries()) {
    if (
      a.y < (h < 620 && w > h ? 97 : h < 825 && w >= 740 ? 127 : 153) &&
      Math.abs(a.x - w * 0.5) < Math.min(w * 0.5, 210)
    )
      block.push(a.id)
    for (const b of points.slice(i + 1)) {
      let d = Math.hypot(a.x - b.x, a.y - b.y) - (a.r + b.r)
      if (d < 0) overlap.push(a.id + '+' + b.id + '/' + Math.round(d))
    }
  }
  if (overlap.length > 0) process.exitCode = 1
  console.log(w, h, Math.round(z), overlap.length, overlap.slice(0, 8), 'topControls', block)
}
