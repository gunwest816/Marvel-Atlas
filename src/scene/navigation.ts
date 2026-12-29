import * as T from 'three'
import type { Planet } from './planet'
import type { Mode } from './contracts'
import { destination, distanceForRadius, HOME, FOV } from './layout'

interface Pose {
  pos: T.Vector3
  rot: T.Quaternion
  x: number
  y: number
}
interface Flight {
  start: Pose
  end: Pose
  elapsed: number
  seconds: number
  arc: T.Vector3
  initial: number
  final: number
  jump: boolean
}
const copy = (a: Pose): Pose => ({ pos: a.pos.clone(), rot: a.rot.clone(), x: a.x, y: a.y })
const HOME_CENTER = new T.Vector3(0, 0, HOME),
  ZERO = new T.Vector3()
const home = (): Pose => ({ pos: HOME_CENTER.clone(), rot: new T.Quaternion(), x: 0.5, y: 0.5 })
const { clamp, damp } = T.MathUtils
const move = new T.Vector3(),
  aux = new T.Vector3(),
  euler = new T.Euler(0, 0, 0, 'YXZ'),
  mat = new T.Matrix4(),
  up = new T.Vector3(0, 1, 0)
const forward = new T.Vector3(0, 0, 1),
  spin = new T.Quaternion()
const ease = (t: number) => t * t * t * (10 + t * (-15 + 6 * t))
export class Navigation {
  camera = new T.PerspectiveCamera(FOV, 1, 0.034, 1650)
  w = 1
  h = 1
  pose = home()
  previous: Pose | null = null
  flight: Flight | null = null
  mode: Mode = 'explore'
  target?: Planet
  immersive = false
  reading = false
  zoom = 1
  targetZoom = 1
  keys = new Set<string>()
  speed = new T.Vector3()
  impulse = new T.Vector3()
  delta = new T.Vector2()
  reduced = false
  flightStyle = 2
  get jumping() {
    return !!this.flight?.jump
  }
  finish() {
    if (!this.flight) return
    this.flight.elapsed = this.flight.seconds
    this.update(0)
  }
  focus = 0
  progress = 1
  planets: Planet[] = []
  returnMode: Mode = 'explore'
  get scale() {
    return this.target
      ? this.zoom
      : Math.min(
          99,
          Math.max(
            0.01,
            (this.planets[0]?.position.distanceTo(HOME_CENTER) ?? HOME) /
              (this.pose.pos.distanceTo(this.planets[0]?.position ?? ZERO) || 1),
          ),
        )
  }
  get inFocus() {
    return this.mode === 'detail' || this.mode === 'compare'
  }
  get animated() {
    return !!this.flight
  }
  get wide() {
    let z = HOME + 40
    const tan = Math.tan((FOV * Math.PI) / 360)
    for (const p of this.planets) {
      const offset = Math.max(
        (Math.abs(p.position.x) + p.radius) / ((this.w / this.h) * 0.89),
        (Math.abs(p.position.y) + p.radius) / 0.745,
      )
      z = Math.max(z, p.position.z + offset / tan)
    }
    return { ...home(), pos: new T.Vector3(0, 0, z) }
  }
  resize(w: number, h: number, planets: Planet[]) {
    const resized = w !== this.w || h !== this.h
    this.w = w
    this.h = h
    this.planets = planets
    if (!resized) return
    if (this.inFocus) {
      this.pose = this.target ? this.closePose(this.target) : home()
      this.flight = null
      this.focus = 1
      this.progress = 1
    }
    if (this.previous)
      this.previous = this.returnMode === 'map' || this.returnMode === 'variants' ? this.wide : home()
    if (this.mode === 'map' || this.mode === 'variants') {
      this.pose = this.wide
      this.flight = null
      this.progress = 1
    }
    this.apply()
  }
  private apply() {
    const c = this.camera,
      { x, y, rot, pos } = this.pose
    c.quaternion.copy(rot)
    c.position.copy(pos)
    const { w, h } = this
    c.setViewOffset(w, h, (0.5 - x) * w, (0.5 - y) * h, w, h)
    c.updateMatrixWorld()
  }
  closePose(target: Planet) {
    let { x, y, r } = destination(this.w, this.h, this.immersive, this.reading)
    const pos = target.position.clone()
    const rot = this.previous?.rot.clone() ?? new T.Quaternion()
    const towards = (this.previous?.pos.clone() ?? home().pos).sub(pos)
    if (towards.lengthSq() < 0.001) towards.set(0, 0, 1)
    towards.normalize()
    if (Math.abs(towards.y) > 0.995) towards.x += 0.035
    const end = pos.clone().addScaledVector(towards, distanceForRadius(target.radius, this.h, r * this.zoom))
    mat.lookAt(end, pos, up)
    rot.setFromRotationMatrix(mat)
    return { pos: end, rot, x, y }
  }
  private glide(end: Pose, seconds: number, final: number, bend = 0, jump = false) {
    this.stop()
    const start = copy(this.pose)
    const length = start.pos.distanceTo(end.pos)
    const arc = new T.Vector3(0.5, 0.28, 0)
      .applyQuaternion(this.pose.rot)
      .multiplyScalar(Math.min(5, length * 0.24) * bend)
    this.flight = {
      start,
      end,
      jump: jump && !this.reduced && this.flightStyle === 2,
      seconds:
        this.reduced || !this.flightStyle
          ? 0
          : this.flightStyle === 1
            ? Math.min(0.52, seconds)
            : jump
              ? 3.6
              : seconds,
      arc,
      elapsed: 0,
      initial: this.focus,
      final,
    }
    this.progress = 0
    if (!this.flight.seconds) this.finish()
  }
  intro() {
    if (this.reduced || this.mode !== 'explore') return
    this.pose.pos.set(-2, 0.48, HOME + 20)
    this.glide(home(), 1.74, 0, 0.4)
  }
  stop() {
    this.speed.setScalar(0)
    this.impulse.setScalar(0)
    this.delta.setScalar(0)
    this.keys.clear()
  }
  set(mode: Mode, target: Planet | undefined, immersive: boolean, reading: boolean) {
    if (
      this.mode === mode &&
      this.target === target &&
      this.immersive === immersive &&
      this.reading === reading
    )
      return
    const was = this.inFocus,
      last = this.target,
      oldMode = this.mode
    const adjusting = this.reading !== reading
    this.immersive = immersive
    this.reading = reading
    this.mode = mode
    this.target = mode === 'detail' ? target : undefined
    this.zoom = this.targetZoom = 1
    if (this.inFocus && !was) {
      this.previous = copy(this.pose)
      this.returnMode = oldMode
    }
    if (this.target)
      this.glide(
        this.closePose(this.target),
        last === target ? (adjusting ? 0.35 : 0.64) : 1.78,
        1,
        last === target ? 0 : 1,
        !!last && last !== target,
      )
    else if (this.mode === 'compare') this.glide(home(), 0.72, 1)
    else if (was) {
      const dest =
        mode === this.returnMode
          ? this.previous
          : mode === 'map' || mode === 'variants'
            ? this.wide
            : this.previous
      this.glide(dest ?? home(), 1.39, 0, -0.6)
      this.previous = null
    } else if (mode === 'map' || mode === 'variants') this.glide(this.wide, 1.22, 0)
    else if (oldMode === 'map' || oldMode === 'variants') this.glide(home(), 1.02, 0)
  }
  reset(all = false) {
    if (this.inFocus) {
      this.zoom = this.targetZoom = 1
      if (this.target) this.glide(this.closePose(this.target), 0.6, 1)
      return
    }
    this.glide(all ? this.wide : home(), 1.15, 0)
  }
  key(code: string, down: boolean) {
    if (!down) {
      this.keys.delete(code)
      return
    }
    if (this.inFocus) return
    if (this.flight) this.cancel()
    this.keys.add(code)
  }
  cancel() {
    if (this.inFocus) return
    this.flight = null
    this.focus = 0
    this.progress = 1
    this.pose.x = this.pose.y = 0.5
  }
  drag(dx: number, dy: number, pan: boolean) {
    if (this.inFocus) return
    this.cancel()
    if (pan) {
      let d = this.nearest()
      const scale = clamp(0.95 * d, 2, 74) / this.h
      this.impulse.add(move.set(-dx * scale, dy * scale, 0).applyQuaternion(this.pose.rot))
    } else {
      let k = 1.62 / Math.max(465, this.h)
      this.delta.x -= dx * k
      this.delta.y -= dy * k
    }
  }
  private nearest() {
    let d = 500
    for (const p of this.planets) d = Math.min(d, p.position.distanceTo(this.pose.pos) - p.radius)
    return Math.max(0.87, d)
  }
  zoomBy(delta: number, point?: Planet) {
    if (this.mode === 'compare') return
    if (this.target) {
      this.targetZoom = clamp(this.targetZoom * Math.exp(-delta * 0.00125), 0.39, 1.86)
      return
    }
    this.cancel()
    let amount = clamp(delta * 0.0016, -0.85, 0.85)
    const d = clamp(this.nearest(), 2, 87)
    if (point && amount < 0) {
      move.copy(this.pose.pos).sub(point.position).normalize()
      this.impulse.addScaledVector(
        move,
        amount * clamp(point.position.distanceTo(this.pose.pos) - point.radius * 1.12, 1.5, d * 2),
      )
    } else {
      const normal = this.pose.rot.angleTo(new T.Quaternion()) < 0.004
      if (normal && delta > 0 && this.pose.pos.z >= HOME) {
        const end = this.wide.pos.z
        if (this.pose.pos.z >= end - 0.03 && Math.abs(this.pose.pos.x) + Math.abs(this.pose.pos.y) < 0.1)
          return
        const t = clamp((amount * d) / Math.max(1, end - this.pose.pos.z), 0, 1)
        this.impulse.add(move.copy(this.wide.pos).sub(this.pose.pos).multiplyScalar(t))
        this.impulse.z = Math.min(this.impulse.z, Math.max(0, end - this.pose.pos.z))
      } else this.impulse.add(move.set(0, 0, amount * d).applyQuaternion(this.pose.rot))
    }
  }
  private collide() {
    for (const p of this.planets) {
      const offset = aux.subVectors(this.pose.pos, p.position),
        min = p.radius * 1.34
      if (offset.lengthSq() < min * min)
        this.pose.pos.copy(p.position).addScaledVector(offset.normalize(), min)
    }
    this.pose.pos.clampLength(0, 530)
  }
  update(dt: number) {
    if (this.flight) {
      const f = this.flight
      f.elapsed += dt
      const raw = f.seconds === 0 ? 1 : Math.min(1, f.elapsed / f.seconds),
        t = f.jump ? ease(clamp((raw - 0.15) / 0.71, 0, 1)) : ease(raw)
      this.progress = raw
      this.pose.pos.lerpVectors(f.start.pos, f.end.pos, t).addScaledVector(f.arc, Math.sin(Math.PI * t))
      this.pose.rot.slerpQuaternions(f.start.rot, f.end.rot, t)
      this.pose.x = T.MathUtils.lerp(f.start.x, f.end.x, t)
      this.pose.y = T.MathUtils.lerp(f.start.y, f.end.y, t)
      if (f.jump) {
        // Pull back along the local camera axis before crossing the rift.
        const retreat = 1.8 * Math.sin(Math.PI * Math.min(1, raw / 0.46)) ** 2
        const brake = 2.4 * Math.sin(Math.PI * clamp((raw - 0.47) / 0.53, 0, 1)) ** 2
        this.pose.pos.addScaledVector(aux.set(0, 0, 1).applyQuaternion(this.pose.rot), retreat + brake)
        const bank = Math.sin(2 * Math.PI * raw) * Math.sin(Math.PI * raw)
        this.pose.rot.multiply(spin.setFromAxisAngle(forward, 0.32 * bank))
      }
      this.focus = T.MathUtils.lerp(f.initial, f.final, t)
      if (raw >= 1) {
        this.pose = copy(f.end)
        this.flight = null
      }
    } else if (this.target) {
      if (Math.abs(this.zoom - this.targetZoom) > 1e-5) {
        this.zoom = this.reduced ? this.targetZoom : damp(this.zoom, this.targetZoom, 11, dt)
        this.pose = this.closePose(this.target)
      }
    } else if (!this.inFocus) {
      const k = this.keys,
        axis = (a: string, b: string) => Number(k.has(a)) - Number(k.has(b))
      const lerp = this.reduced ? 1 : 1 - Math.exp(-13 * dt)
      if (this.delta.lengthSq() > 1e-12) {
        euler.setFromQuaternion(this.pose.rot, 'YXZ')
        euler.y += this.delta.x * lerp
        euler.x = clamp(euler.x + this.delta.y * lerp, -1.56, 1.56)
        euler.z = 0
        this.pose.rot.setFromEuler(euler)
        this.delta.multiplyScalar(1 - lerp)
      }
      const rate =
        clamp(this.nearest() * 0.79, 3.4, 64) * (k.has('ShiftLeft') || k.has('ShiftRight') ? 3.4 : 1)
      move
        .set(axis('KeyD', 'KeyA'), axis('KeyQ', 'KeyE'), axis('KeyS', 'KeyW'))
        .normalize()
        .applyQuaternion(this.pose.rot)
        .multiplyScalar(rate)
      this.speed.lerp(move, lerp)
      this.pose.pos.addScaledVector(this.speed, dt).addScaledVector(this.impulse, lerp)
      this.impulse.multiplyScalar(1 - lerp)
      this.collide()
    }
    this.apply()
  }
}
