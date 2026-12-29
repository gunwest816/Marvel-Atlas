import * as T from 'three'
import type { Body, Settings } from './contracts'
import type { Environment } from './environment'
import type { Library } from './resources'
import type { GeometryPool } from './planet'
import type { StudyModel } from './lens'
import { Constellation } from './constellation'
import { Incursion } from './incursion'

/** A second scene in the existing render loop. The dome, textures, film
 * buffers, planet geometry and WebGL context are shared with the atlas. */
export class Study {
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(43, 1, 0.044, 1650)
  private chart?: Constellation
  private collision?: Incursion
  private elapsed = 0
  constructor(
    public model: StudyModel,
    private bodies: Body[],
    private lib: Library,
    private pool: GeometryPool,
    private env: Environment,
  ) {
    this.camera.position.set(0, 0, 12)
    this.scene.add(env.root)
  }
  update(dt: number, w: number, h: number, ratio: number, s: Settings) {
    const v = this.model,
      cam = this.camera,
      box = v.viewport
    const dome = !!v.chart
    if (!s.reduced && !v.paused) this.elapsed += dt
    const x = box.left + box.width * 0.5,
      y = box.top + box.height * 0.5
    const orbit = v.vantage === 'orbit'
    const unit = Math.max(
      1,
      dome
        ? Math.min(box.width * 0.177, box.height * 0.216)
        : (orbit
            ? Math.min(box.width / 7.68, box.height / 3.61) *
              (1 +
                0.21 *
                  Math.min(0.9, v.progress) *
                  (v.outcome === 'repulse' ? 1 - T.MathUtils.smoothstep(v.progress, 0.81, 1) : 1))
            : Math.min(box.width / 5.26, box.height / 4.4)) * v.zoom,
    )
    cam.zoom = (unit * 24 * Math.tan((cam.fov * Math.PI) / 360)) / h
    cam.setViewOffset(w, h, w * 0.5 - x, h * 0.5 - y, w, h)
    cam.updateMatrixWorld()
    const t = dome ? this.elapsed : s.reduced ? 0 : v.progress * 52
    this.env.update(cam, t, ratio, s.dust, s.quality, dome ? 0.92 : 1.12)
    for (const rift of this.env.rifts) rift.visible = false
    if (v.chart) {
      if (this.collision) {
        this.collision.dispose()
        this.collision = undefined
      }
      if (this.chart?.data.id !== v.chart.id) {
        this.chart?.dispose()
        this.chart = new Constellation(v.chart)
        this.scene.add(this.chart.root)
      }
      this.chart.update(v, cam, this.elapsed, dt, ratio, w, h, s.quality, s.reduced)
    } else {
      if (this.chart) {
        this.chart.dispose()
        this.chart = undefined
      }
      const key = v.pair.join('/')
      if (this.collision?.key !== key) {
        this.collision?.dispose()
        this.collision = new Incursion(
          key,
          v.pair.map((id) => this.bodies.find((b) => b.id === id)!),
          this.lib,
          this.pool,
        )
        this.scene.add(this.collision.root)
      }
      this.collision.update(v, cam, w, h, unit, s.quality, dt, s.reduced)
    }
  }
  dispose() {
    this.chart?.dispose()
    this.collision?.dispose()
    this.scene.remove(this.env.root)
  }
}
