import * as T from 'three'
import type { Appearance, Body, Projected } from './contracts'
import type { Library } from './resources'
import { materialSet } from './materials'
import { brokenCrust } from './fracture'
import { asteroids, field, tendrils } from './orbits'
import { random, type Placement } from './layout'
const defaultLook: Appearance = {
  style: 'earth',
  tint: '#8dcfff',
  seed: 1,
  art: 'Земля в естественных цветах.',
}
const dummy = new T.Object3D()
const U = new T.Vector3(),
  V = new T.Vector3()
const spinX = new T.Quaternion(),
  spinY = new T.Quaternion()
const right = new T.Vector3(1, 0, 0),
  up = new T.Vector3(0, 1, 0)
const smooth = T.MathUtils.damp
const opacity = (c: string, a: number) =>
  new T.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: a,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
export class GeometryPool {
  spheres = [12, 24, 48, 96, 160, 240].map((n) => new T.SphereGeometry(1, n, Math.ceil(n * 0.6)))
  dispose() {
    this.spheres.forEach((g) => g.dispose())
  }
}
function satellites(look: Appearance, rock: T.Texture) {
  const group = new T.Group(),
    rand = random(look.seed),
    mode = look.decoration
  if (!mode) return group
  const tech = mode === 'stations',
    debris = mode === 'debris'
  group.rotation.z = look.tilt || -0.25
  group.rotation.x = debris ? -0.31 : tech ? 0.48 : 0.38
  const tint = look.tint
  if (!debris && !tech) {
    group.add(look.style === 'venom' ? tendrils(look) : field(look))
    return group
  }
  if (tech) {
    const radii = [
      [1.228, 0.0067, 0.53],
      [1.251, 0.0026, 0.57],
      [1.36, 0.0045, 0.44],
      [1.404, 0.0018, 0.35],
    ]
    for (const [r, s, a] of radii) {
      const ring = new T.Mesh(new T.RingGeometry(r, r + s, 192, 1, 0, Math.PI * 2), opacity(tint, a))
      ring.rotation.x = Math.PI * 0.5
      group.add(ring)
    }
  }
  const count = debris ? 315 : 146
  const mesh = debris
    ? asteroids(look, rock, count)
    : new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), count)
  let c = new T.Color()
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2
    const d = debris ? 1.11 + rand() ** 2 * 0.52 : i % 3 === 0 ? 1.36 : 1.233
    dummy.position.set(Math.cos(a) * d, (rand() - 0.5) * (debris ? 0.34 : 0.005), Math.sin(a) * d)
    if (debris) {
      let s = 0.003 + rand() ** 6 * (look.style === 'shards' ? 0.054 : 0.032)
      dummy.rotation.set(rand() * 4, rand() * 3, rand() * 4)
      dummy.scale.set(s, s * (0.4 + rand()), s * (0.28 + rand() * 0.99))
    } else {
      const big = tech && i % 15 === 0
      dummy.rotation.set(0, -a, 0)
      dummy.scale.set(big ? 0.027 : 0.011, big ? 0.015 : 0.009, big ? 0.08 : 0.012 + rand() * 0.04)
      c.set(rand() < 0.22 ? '#f4fbff' : tint).multiplyScalar(0.18 + rand() * 0.88)
    }
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    if (!debris) mesh.setColorAt(i, c)
  }
  group.add(mesh)
  if (debris) return group
  // Assemble the hulls, masts, radiator wings and windows in a single batch.
  if (tech) {
    const parts: [number, number, number, number, number, number, number, string][] = []
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI * 0.25 + rand() * 0.26
      const d = i % 2 === 0 ? 1.36 : 1.233
      const scale = i % 3 === 0 ? 1 : 0.69
      const part = (x: number, y: number, z: number, w: number, h: number, l: number, color: string) =>
        parts.push([a, d + x * scale, y * scale, z * scale, w * scale, h * scale, l * scale, color])
      part(0, 0, 0, 0.064, 0.053, 0.11, '#7c96a7')
      part(0, 0.015, 0, 0.072, 0.016, 0.073, '#daedef')
      part(0, 0.048, 0, 0.021, 0.057, 0.021, '#90a6b7')
      part(0, 0.087, 0, 0.005, 0.047, 0.005, '#e8e2e1')
      part(0, 0.11, 0, 0.011, 0.011, 0.011, tint)
      part(0, 0, 0, 0.012, 0.011, 0.36, '#afcfe3')
      for (const side of [-1, 1]) {
        part(0, 0, side * 0.044, 0.07, 0.057, 0.012, '#35516b')
        part(0, -0.01, side * 0.018, 0.071, 0.008, 0.024, tint)
        for (let j = 0; j < 3; j++) {
          const z = side * (0.086 + j * 0.039)
          part(0, 0, z, 0.006, 0.092, 0.035, '#36678f')
          part(0, 0.045, z, 0.007, 0.005, 0.035, '#b4defb')
          part(0, -0.045, z, 0.007, 0.004, 0.035, tint)
        }
        part(0, 0, side * 0.182, 0.01, 0.01, 0.009, '#e2f7ff')
      }
    }
    const stations = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), parts.length)
    parts.forEach(([a, d, y, z, w, h, l, col], i) => {
      dummy.rotation.set(0, -a, 0)
      dummy.position.set(Math.cos(a) * d - Math.sin(a) * z, y, Math.sin(a) * d + Math.cos(a) * z)
      dummy.scale.set(w, h, l)
      dummy.updateMatrix()
      stations.setMatrixAt(i, dummy.matrix)
      stations.setColorAt(i, c.set(col))
    })
    group.add(stations)
  }
  // Compensate for oblique perspective in exactly the same way as the globe.
  for (const obj of group.children) {
    const material = (obj as T.Mesh).material as T.Material
    material.onBeforeCompile = (program) => {
      program.vertexShader = program.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
     vec3 origin=modelViewMatrix[3].xyz;
     mvPosition.xy+=(mvPosition.z-origin.z)*origin.xy/min(origin.z,-.2);
     gl_Position=projectionMatrix*mvPosition;`,
      )
    }
  }
  return group
}
export class Planet {
  root = new T.Group()
  pivot = new T.Group()
  axis = new T.Group()
  ring: T.Group
  look: Appearance
  mats: ReturnType<typeof materialSet>
  globe: T.Mesh
  clouds: T.Mesh
  air: T.Mesh
  private fragments?: T.BufferGeometry
  private core?: T.Mesh
  speed: T.Vector2 = new T.Vector2()
  light = new T.Vector3()
  screen: Projected
  position = new T.Vector3()
  radius = 1
  brightness = 1
  id: string
  private lod = -1
  private turn = 0
  private distance = 0
  private sphere = new T.Sphere()
  fading = 0
  constructor(
    body: Body,
    private lib: Library,
    private pool: GeometryPool,
  ) {
    this.id = body.id
    this.look = body.appearance ?? defaultLook
    const { seed, longitude, tilt } = this.look
    this.mats = materialSet(this.look, lib)
    this.globe = new T.Mesh(pool.spheres[0], this.mats.cheap)
    this.clouds = new T.Mesh(pool.spheres[0], this.mats.clouds)
    this.clouds.scale.setScalar(1.006)
    this.air = new T.Mesh(pool.spheres[0], this.mats.atmosphere)
    this.air.scale.setScalar(1.117)
    if (this.mats.magma) {
      this.core = new T.Mesh(pool.spheres[3], this.mats.magma)
      this.core.scale.setScalar(0.734)
      this.axis.add(this.core)
    }
    this.ring = satellites(this.look, lib.maps.rock)
    this.axis.rotation.order = 'ZXY'
    this.axis.rotation.z = tilt || 0
    this.axis.rotation.x = (seed % 6) * 0.021 + 0.31
    this.axis.rotation.y = -Math.PI * 0.5 - ((longitude ?? seed * 27) * Math.PI) / 180
    this.axis.add(this.globe, this.clouds, this.air)
    this.pivot.add(this.axis, this.ring)
    this.root.add(this.pivot)
    this.screen = { id: this.id, x: 0, y: 0, r: 0, z: 0, visible: false, dim: 1 }
    this.light
      .set(
        seed % 3 === 0 ? 0.68 : -0.7,
        0.55 + Math.sin(seed) * 0.19,
        this.id === '616' ? 0.246 : seed % 3 === 0 ? 0.075 : 0.24,
      )
      .normalize()
    this.root.name = body.id
  }
  place({ position, radius }: Placement) {
    this.radius = radius
    this.position.copy(position)
    this.root.position.copy(position)
    this.root.scale.setScalar(radius)
  }
  rotate(dx: number, dy: number, camera: T.Camera) {
    V.copy(right).applyQuaternion(camera.quaternion)
    U.copy(up).applyQuaternion(camera.quaternion)
    spinX.setFromAxisAngle(V, dy)
    spinY.setFromAxisAngle(U, dx)
    this.pivot.quaternion.premultiply(spinX).premultiply(spinY).normalize()
  }
  project(camera: T.PerspectiveCamera, frustum: T.Frustum, w: number, h: number) {
    const p = this.root.position,
      r = this.root.scale.x,
      s = this.screen
    this.sphere.center.copy(p)
    this.sphere.radius = r * (this.look.decoration ? 1.72 : 1.13)
    s.visible = frustum.intersectsSphere(this.sphere)
    this.distance = camera.position.distanceTo(p)
    if (!s.visible) {
      this.root.visible = false
      return s
    }
    const view = U.copy(p).applyMatrix4(camera.matrixWorldInverse)
    s.z = -view.z
    const f = h * camera.projectionMatrix.elements[5] * 0.5
    s.r = (r * f) / Math.sqrt(Math.max(s.z * s.z - r * r, 0.004))
    const k = U.copy(p).project(camera)
    s.x = (k.x + 1) * w * 0.5
    s.y = (1 - k.y) * h * 0.5
    if (s.z <= 0 || this.distance < r * 0.97) s.visible = false
    this.root.visible = s.visible
    return s
  }
  update(
    time: number,
    dt: number,
    quality: number,
    lit: boolean,
    focus: boolean,
    fade: number,
    scan: number,
    camera: T.Camera,
    hovered: boolean,
    immersive: boolean,
  ) {
    let s = this.screen
    const far = s.r < 21
    const u = this.mats.uniforms
    const dir = 1 + (this.look.seed % 8) * 0.073
    if (this.speed.lengthSq() > 0.0000003) {
      this.rotate(this.speed.x * dt, this.speed.y * dt, camera)
      this.speed.multiplyScalar(Math.exp(-dt * 6.4))
    }
    this.turn = time * (0.0067 * dir)
    this.axis.rotation.y =
      -Math.PI * 0.5 - ((this.look.longitude ?? this.look.seed * 27) * Math.PI) / 180 + this.turn
    this.brightness = smooth(this.brightness, lit ? 1 : 0.138, 8, dt || 0.016)
    s.dim = this.brightness
    const vanish = fade > 0.99 && immersive
    if (!s.visible || vanish) {
      this.root.visible = false
      s.visible = false
      return
    }
    const tier = quality === 0 ? 3 : quality === 1 ? 4 : 5
    const lod = Math.min(tier, s.r < 8 ? 0 : s.r < 22 ? 1 : s.r < 55 ? 2 : s.r < 120 ? 3 : s.r < 255 ? 4 : 5)
    const full = lod >= (quality === 0 ? 3 : 2)
    if (this.lod !== lod) {
      this.lod = lod
      if (this.core) {
        if (full && !this.fragments) this.fragments = brokenCrust(this.look.seed)
        this.core.visible = full
      }
      this.globe.geometry = full && this.fragments ? this.fragments : this.pool.spheres[lod]
      this.clouds.geometry = this.air.geometry = this.pool.spheres[Math.max(1, lod - 1)]
    }
    this.globe.material = full ? this.mats.surface : this.mats.cheap
    this.air.visible = lod >= 1
    this.clouds.visible = full && !this.core
    this.ring.visible = !far && quality > 0
    this.ring.rotation.y = time * (this.look.decoration === 'stations' ? 0.048 : 0.012)
    this.ring.rotation.order = 'ZXY'
    const tex = this.lib.surface(quality, focus || s.r > 238)
    u.dayMap.value = tex.earth
    u.cloudMap.value = tex.clouds
    u.geoMap.value = tex.relief
    u.drift.value = (this.look.seed - 1) * 0.062 + time * 0.00169
    u.sun.value.copy(this.light)
    u.sun.value.x += Math.sin(time * 0.026 + this.look.seed) * 0.104
    u.sun.value.z += Math.sin(time * 0.052 + this.look.seed) * 0.071
    u.sun.value.normalize()
    u.shine.value =
      this.brightness *
      (hovered ? 1.12 : 1) *
      (1 - fade * 0.87) *
      (1 - 0.69 * T.MathUtils.smoothstep(this.distance, 26, 142))
    u.detail.value = quality > 0 ? T.MathUtils.smoothstep(s.r, 58, 196) : 0
    u.clock.value = time
    u.scan.value = scan
    if (this.ring.visible) {
      const a = (1 - fade) * this.brightness
      for (const obj of this.ring.children) {
        const mat = (obj as T.Mesh).material as T.Material
        if (mat instanceof T.ShaderMaterial) {
          mat.uniforms.clock.value = time
          mat.uniforms.shine.value = a
          continue
        }
        if (mat.userData.alpha == null) mat.userData.alpha = mat.opacity
        mat.opacity = mat.userData.alpha * a
        if (a < 0.999) mat.transparent = true
      }
    }
  }
  dispose() {
    const m = this.mats
    this.fragments?.dispose()
    m.magma?.dispose()
    ;[m.surface, m.clouds, m.atmosphere, m.cheap].forEach((mat) => mat.dispose())
    this.ring.children.forEach((obj) => {
      const child = obj as T.Mesh
      child.geometry.dispose()
      ;(child.material as T.Material).dispose()
      if (child instanceof T.InstancedMesh) child.dispose()
    })
  }
}
