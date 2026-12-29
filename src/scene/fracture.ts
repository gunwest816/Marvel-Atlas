import { BufferGeometry, Float32BufferAttribute, Vector3, MathUtils } from 'three'
import { random } from './layout'

/**
 * Construct a closed 3-D crust for destroyed realities. Each plate is a
 * spherical Voronoi cell. Two bisector planes define a possible corner.
 * Subdivided faces share their old UVs, even after the plates separate.
 */
export function brokenCrust(seed: number) {
  const rand = random(seed + 400)
  const n = 34
  const cells = Array.from({ length: n }, (_, i) => {
    const a = i * 2.39996323 + seed,
      b = Math.acos(1 - (2 * (i + 0.5)) / n)
    return new Vector3(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b))
      .add(new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.16))
      .normalize()
  })
  const corners: Vector3[][] = cells.map(() => [])
  const v = new Vector3(),
    f = new Vector3(),
    g = new Vector3()
  for (let i = 0; i < n; ++i)
    for (let j = i + 1; j < n; ++j)
      for (let k = j + 1; k < n; ++k) {
        v.crossVectors(f.subVectors(cells[i], cells[j]), g.subVectors(cells[i], cells[k])).normalize()
        if (v.dot(cells[i]) < 0) v.negate()
        const d = cells[i].dot(v)
        if (cells.some((p) => p.dot(v) > d + 1e-5)) continue
        const corner = v.clone()
        corners[i].push(corner)
        corners[j].push(corner)
        corners[k].push(corner)
      }
  const pos: number[] = [],
    norm: number[] = [],
    uv: number[] = [],
    heat: number[] = []
  const y = new Vector3(0, 1, 0)
  const mid = (a: Vector3, b: Vector3) => a.clone().add(b).normalize()
  for (const [id, center] of cells.entries()) {
    const e1 = new Vector3().crossVectors(y, center).normalize()
    const e2 = new Vector3().crossVectors(center, e1)
    const angle = (v: Vector3) => Math.atan2(v.dot(e2), v.dot(e1))
    const points = corners[id].sort((a, b) => angle(a) - angle(b))
    const thrust = 0.004 + rand() ** 3 * 0.23
    const slip = new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(thrust * 0.57)
    const rotate = (rand() - 0.5) * thrust * 1.2
    const inset = 0.026 + rand() * 0.084
    const offset = center.clone().multiplyScalar(thrust).add(slip)
    const local = (p: Vector3, height: number) =>
      p
        .clone()
        .lerp(center, inset)
        .normalize()
        .multiplyScalar(height)
        .applyAxisAngle(center, rotate)
        .add(offset)
    function face(a: Vector3, b: Vector3, c: Vector3, d1 = 1, d2 = 1, d3 = 1) {
      const va = local(a, d1),
        vb = local(b, d2),
        vc = local(c, d3)
      const flat = d1 + d2 + d3 < 2.9999
      const normal = flat
        ? new Vector3().crossVectors(f.subVectors(vb, va), g.subVectors(vc, va)).normalize()
        : null
      const U = (t: Vector3) => Math.atan2(t.z, -t.x) / (2 * Math.PI)
      const start = U(a)
      for (const [raw, p, d] of [
        [a, va, d1],
        [b, vb, d2],
        [c, vc, d3],
      ] as const) {
        pos.push(p.x, p.y, p.z)
        const nn = normal || raw
        norm.push(nn.x, nn.y, nn.z)
        const u = U(raw)
        uv.push(u - Math.round(u - start), 1 - Math.acos(MathUtils.clamp(raw.y, -1, 1)) / Math.PI)
        heat.push(flat ? 0.075 + (1 - d) * 3.95 : 0)
      }
    }
    const top = (a: Vector3, b: Vector3, c: Vector3, steps: number) => {
      if (!steps) {
        face(a, b, c)
        return
      }
      const ab = mid(a, b),
        bc = mid(b, c),
        ca = mid(c, a),
        s = steps - 1
      top(a, ab, ca, s)
      top(ab, b, bc, s)
      top(bc, c, ca, s)
      top(ab, bc, ca, s)
    }
    function wall(a: Vector3, b: Vector3, steps: number) {
      if (steps) {
        const m = mid(a, b)
        wall(a, m, steps - 1)
        wall(m, b, steps - 1)
        return
      }
      const d = 0.752
      face(a, a, b, 1, d, d)
      face(a, b, b, 1, d, 1)
    }
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length]
      top(center, a, b, 3)
      wall(a, b, 3)
      face(center, b, a, 0.752, 0.752, 0.752)
    })
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(norm, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setAttribute('heat', new Float32BufferAttribute(heat, 1))
  geo.computeBoundingSphere()
  return geo
}
