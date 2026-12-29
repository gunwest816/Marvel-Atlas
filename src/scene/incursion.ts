import * as T from 'three'
import type { Body } from './contracts'
import { Planet, type GeometryPool } from './planet'
import type { Library } from './resources'
import type { StudyModel } from './lens'
import { Rift, fragments } from './rift'
import { Horizon } from './horizon'

const { clamp, smoothstep } = T.MathUtils
const tmp = new T.Matrix4(),
  startTint = new T.Vector3(0.54, 0.77, 1),
  endTint = new T.Vector3(1, 0.22, 0.056),
  repelTint = new T.Vector3(0.14, 0.72, 1)

/** Every visible state is derived from the timeline, including the cloud
 * positions, fragments and illumination. Seeking backwards is deterministic. */
export class Incursion {
  root = new T.Group()
  private hull = new T.Frustum()
  private rift = new Rift()
  private surface?: Horizon
  private observer = ''
  private globes: Planet[]
  private debris: ReturnType<typeof fragments>[]
  constructor(
    public key: string,
    bodies: Body[],
    lib: Library,
    pool: GeometryPool,
  ) {
    this.globes = bodies.map((b) => new Planet(b, lib, pool))
    this.debris = this.globes.map((g) => fragments(g.look.seed))
    this.root.add(this.rift.root, ...this.debris, ...this.globes.map((g) => g.root))
  }
  update(
    v: StudyModel,
    camera: T.PerspectiveCamera,
    w: number,
    h: number,
    unit: number,
    level: number,
    dt: number,
    reduced: boolean,
  ) {
    this.hull.setFromProjectionMatrix(
      tmp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const p = clamp(v.progress, 0, 1)
    const time = 13 + (reduced ? 0 : p * 91)
    const base = v.vantage === 'first' ? 0 : v.vantage === 'second' ? 1 : -1
    const surface = base >= 0
    const observer = surface ? this.globes[base].id : ''
    if (observer !== this.observer) {
      this.observer = observer
      this.surface?.dispose()
      this.surface = surface ? new Horizon(this.globes[base].look) : undefined
      if (this.surface) this.root.add(this.surface.root)
    }
    const destroy = (i: number) =>
      v.outcome === 'collision' ||
      (v.outcome === 'first' ? i === 0 : v.outcome === 'second' ? i === 1 : false)
    const rebound = v.outcome === 'repulse' ? smoothstep(p, 0.81, 1) : 0
    const burst = v.outcome === 'repulse' ? 0 : smoothstep(p, v.outcome === 'collision' ? 0.918 : 0.81, 1)
    const extinguish = v.outcome === 'collision' ? burst : 0
    const advance = v.outcome === 'collision' ? smoothstep(p, -0.13, 0.93) : smoothstep(p, -0.13, 1) * 0.91
    const gap = 2.49 - advance * 1.5 + rebound * 1.89
    const offset = v.viewport.height / unit
    const orbitY = Math.sin(v.pitch) * 0.72 + 0.175
    const orbitZ = Math.sin(v.yaw) * 0.89
    this.rift.update(time * 0.44, p, burst, rebound, surface, Math.max(burst, rebound * 0.82), level)
    this.surface?.update(
      time * 0.55,
      p * (1 - rebound),
      Math.sin(v.yaw) * 2,
      destroy(base) ? burst : 0,
      offset * 0.256 + 0.096,
    )
    for (let i = 0; i < 2; i++) {
      const g = this.globes[i],
        shards = this.debris[i],
        direction = i === 0 ? -1 : 1
      const decay = destroy(i) ? burst : 0
      const gone = decay > 0.987 || i === base
      const radius = (1 - decay ** 1.72) * (1 - rebound * 0.17)
      const a = advance * (1 - rebound * 0.87)
      const apparent = surface ? (0.56 + 2.25 * a ** 2 + 0.44 * a) * clamp(offset / 4.45, 0.64, 1.35) : 1
      const distance = surface ? -4.35 : orbitZ * direction
      const depthScale = (12 - distance) / 12
      if (surface) {
        const y = apparent * 0.75 - 0.096 * offset + Math.sin(v.pitch) * 0.36 + 0.14
        g.root.position.set(
          (-Math.sin(v.yaw) * 0.82 + 0.32 * direction) * depthScale,
          y * depthScale,
          distance,
        )
        g.light.set(-0.51, 0.72, 0.15).normalize()
      } else {
        const theta = Math.asin(orbitY / gap)
        g.root.position.set(
          direction * gap * Math.cos(theta) * depthScale,
          direction * orbitY * depthScale,
          distance,
        )
        g.light.set(-direction * (0.81 + 0.06 * a), 0.47, 0.195 + 0.15 * a).normalize()
      }
      const scale = depthScale * apparent
      g.root.scale.setScalar(Math.max(0.001, radius) * scale)
      g.pivot.rotation.set(-0.12 * Math.sin(v.pitch), v.yaw * 0.42 + 0.14 * direction, 0)
      g.root.visible = !gone
      if (!gone) {
        g.project(camera, this.hull, w, h)
        g.update(time, dt, level, true, true, 0, 3, camera, false, false)
        const u = g.mats.uniforms
        u.sun.value.copy(g.light)
        u.rim.value
          .copy(startTint)
          .lerp(endTint, smoothstep(p, -0.1, 0.72))
          .lerp(repelTint, rebound)
        u.incursion.value = (0.26 + 0.87 * smoothstep(p, 0.016, 0.9)) * (1 - 0.91 * rebound) + decay * 1.21
        u.shine.value = 1 - decay * 0.58
        if (decay > 0.02 || extinguish > 0.01) g.ring.visible = false
      }
      shards.visible = decay > 0.005 && i !== base
      if (shards.visible) {
        shards.position.copy(g.root.position)
        shards.scale.setScalar(scale)
        shards.material.uniforms.burst.value = decay
      }
    }
  }
  dispose() {
    this.surface?.dispose()
    this.globes.forEach((g) => g.dispose())
    for (const mesh of this.debris) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    this.rift.dispose()
    this.root.removeFromParent()
  }
}
