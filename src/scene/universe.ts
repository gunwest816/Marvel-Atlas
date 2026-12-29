import * as T from 'three'
import { defaults, type Hooks, type Body, type SceneState, type Projected } from './contracts'
import { Navigation } from './navigation'
import { Library } from './resources'
import { Planet, GeometryPool } from './planet'
import { Environment, Paths } from './environment'
import { Film } from './film'
import { Transit } from './transit'
import { Study } from './study'
import type { StudyModel } from './lens'
import { layout, HOME, FOV, mobile, distanceForRadius } from './layout'
type Press = { x: number; y: number; pan: boolean; distance: number; body?: Planet; stamp: number }

const { clamp } = T.MathUtils
const tmp = new T.Matrix4()
export class Universe {
  readonly gl: T.WebGLRenderer
  readonly scene = new T.Scene()
  readonly nav = new Navigation()
  readonly planets = new Map<string, Planet>()
  private lib: Library
  private pool = new GeometryPool()
  private env?: Environment
  private paths = new Paths()
  private film = new Film()
  private transit = new Transit()
  private jumpFrom = ''
  private study?: Study
  private stableSince = 0
  private lastPreview = ''
  display(model: StudyModel | null) {
    if (!this.env || this.disposed || this.study?.model === model) return
    this.study?.dispose()
    this.study = undefined
    this.lastPreview = ''
    if (model) {
      this.nav.finish()
      this.nav.stop()
      this.touches.clear()
      this.canvas.classList.remove('dragging', 'planet-hover')
      this.study = new Study(model, this.bodies, this.lib, this.pool, this.env)
    } else this.scene.add(this.env.root)
  }
  private hull = new T.Frustum()
  private pointer = new T.Vector2(-500, -500)
  private touches = new Map<number, Press>()
  private width = 1
  private height = 1
  private ratio = 1
  private maxRatio = 1
  private last = 0
  private elapsed = 0
  private runtime = 0
  private samples = 0
  private recorded = 0
  private slow = 0
  private fast = 0
  private game = false
  private disposed = false
  private ready = false
  private loop = 0
  private scan = 0
  private compareBlend = 0
  private layoutKey = ''
  private interrupt = new AbortController()
  private focusId: string | null = null
  private filters: Set<string> | null = null
  private current: SceneState = {
    mode: 'explore',
    target: null,
    pair: ['616', '1610'],
    matches: null,
    edges: [],
    settings: defaults,
    immersive: false,
    reading: false,
    pauseControls: false,
  }
  private frame: Projected[] = []
  private useFilm = true
  private pair = [new T.Vector3(), new T.Vector3()]
  private hardware = false
  constructor(
    public canvas: HTMLCanvasElement,
    private bodies: Body[],
    private hooks: Hooks,
  ) {
    this.gl = new T.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    })
    this.gl.setClearColor(0x030508)
    const ctx = this.gl.getContext(),
      info = ctx.getExtension('WEBGL_debug_renderer_info')
    const gpu = info ? ctx.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''
    this.hardware = !/swiftshader|software|llvmpipe|basic render/i.test(gpu)
    this.lib = new Library(this.gl)
  }
  async build() {
    let n = 0
    const step = () => this.hooks.load(++n, 11)
    this.hooks.load(n, 11)
    await Promise.all([this.lib.init(step), document.fonts.ready.then(step)])
    if (this.disposed) return
    this.env = new Environment(this.lib)
    this.scene.add(this.env.root, this.paths.lines)
    step()
    this.bodies.forEach((body) => {
      const p = new Planet(body, this.lib, this.pool)
      this.planets.set(body.id, p)
      this.frame.push(p.screen)
      this.scene.add(p.root)
    })
    this.ready = true
    this.resize(true)
    this.bind()
    this.applyState()
    step()
    this.tick(performance.now(), 0.016)
    await new Promise(requestAnimationFrame)
    if (this.disposed) return
    step()
    this.last = performance.now()
    this.run()
  }
  /** Обложка главы. Один кадр тем же рендерером, без второго контекста WebGL. */
  drawCover(id: string, canvas: HTMLCanvasElement) {
    const body = this.bodies.find((b) => b.id === id)
    const context = canvas.getContext('2d')
    const gl = this.gl
    if (!this.ready || this.disposed || !context || !body || gl.getContext().isContextLost()) return
    const size = canvas.width
    const p = new Planet(body, this.lib, this.pool)
    const scene = new T.Scene()
    const camera = new T.PerspectiveCamera(42, 1, 0.1, 15)
    camera.position.z = 3.33
    camera.updateMatrixWorld()
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    scene.add(p.root)
    p.light.z += 0.12
    p.project(camera, frustum, size, size)
    p.update(8, 0.016, 1, true, false, 0, 3, camera, false, false)
    const rt = new T.WebGLRenderTarget(size, size)
    const last = gl.getRenderTarget()
    const color = gl.getClearColor(new T.Color()),
      alpha = gl.getClearAlpha()
    try {
      gl.setRenderTarget(rt)
      gl.setClearColor(0x000000, 1)
      gl.render(scene, camera)
      const pixels = new Uint8Array(size * size * 4)
      gl.readRenderTargetPixels(rt, 0, 0, size, size, pixels)
      const frame = context.createImageData(size, size)
      const width = 4 * size
      for (let i = 0; i < size; i++)
        frame.data.set(pixels.subarray(i * width, (i + 1) * width), (size - i - 1) * width)
      context.putImageData(frame, 0, 0)
      canvas.dataset.rendered = id
    } finally {
      gl.setRenderTarget(last)
      gl.setClearColor(color, alpha)
      p.dispose()
      rt.dispose()
    }
  }
  start(skip = false) {
    if (this.game) return
    this.game = true
    if (!skip) this.nav.intro()
  }
  configure(state: SceneState) {
    const last = this.current
    this.current = state
    if (!this.ready) return
    if (state.target !== last.target || state.mode !== last.mode) this.scan = -1
    if (state.settings.quality !== last.settings.quality) this.resize(true)
    if (state.pauseControls) this.nav.stop()
    this.applyState()
  }
  private applyState() {
    const s = this.current
    this.filters = s.matches ? new Set(s.matches) : null
    this.nav.reduced = s.settings.reduced
    this.nav.flightStyle = s.settings.flight
    const from = this.nav.target
    if (this.nav.reduced || !this.nav.flightStyle) this.nav.finish()
    this.nav.set(s.mode, s.target ? this.planets.get(s.target) : undefined, s.immersive, s.reading)
    if (from && this.nav.target && from !== this.nav.target && this.nav.jumping) {
      this.jumpFrom = from.id
      this.transit.set(from.look.tint, this.nav.target.look.tint)
    }
    this.refreshLines()
  }
  private refreshLines() {
    const s = this.current
    this.paths.set(
      this.planets,
      s.edges,
      s.mode === 'map' || s.mode === 'variants',
      s.mode === 'map' ? this.focusId : null,
    )
  }
  private resize = (force = false) => {
    if (!this.ready) return
    const w = Math.max(1, this.canvas.clientWidth),
      h = Math.max(1, this.canvas.clientHeight)
    if (!force && this.width === w && this.height === h) return
    this.width = w
    this.height = h
    let q = this.current.settings.quality
    const factor = [0.76, 1, 1.23, 1.72][q]
    this.maxRatio = Math.max(
      0.52,
      Math.min(
        [1, 1.3, 1.65, 2.15][q],
        factor * devicePixelRatio,
        Math.sqrt([1160000, 2050000, 3430000, 6280000][q] / (w * h)),
      ),
    )
    if (!this.hardware && q < 3) this.maxRatio = Math.min(1, this.maxRatio)
    this.ratio = this.maxRatio
    this.gl.setPixelRatio(this.ratio)
    this.gl.setSize(w, h, false)
    this.useFilm = this.hardware || q === 3
    const key = (w / h).toFixed(4) + (mobile(w, h) ? 'p' : 'l')
    if (key !== this.layoutKey) {
      this.layoutKey = key
      const places = layout(this.bodies, w, h)
      this.bodies.forEach(({ id }, i) => this.planets.get(id)!.place(places[i]))
      this.paths.updateGeometry()
    }
    this.nav.resize(w, h, [...this.planets.values()])
  }
  private run = () => {
    this.loop = requestAnimationFrame(this.run)
    const now = performance.now()
    if (document.hidden || this.current.bookOpen || this.study?.model.paused) {
      this.samples = 0
      this.recorded = 0
      this.last = now
      return
    }
    const dt = Math.min(0.108, (now - this.last) / 1000)
    // A paused timeline is a still shot. Continue presenting it at a low
    // cadence so textures can finish loading, and wake on any interaction.
    if (this.study && !this.study.model.chart) {
      const m = this.study.model
      const preview = [
        m.progress,
        m.outcome,
        m.pair[0],
        m.pair[1],
        m.vantage,
        m.yaw,
        m.pitch,
        m.zoom,
        m.viewport.width,
        m.viewport.height,
        this.current.settings.quality,
      ].join('|')
      if (preview !== this.lastPreview) {
        this.lastPreview = preview
        this.stableSince = now
      } else if (now - this.stableSince > 700 && !this.current.settings.fps) {
        if (dt < 0.1) return
        this.samples = 0
        this.recorded = 0
      }
    }
    if (
      this.current.settings.reduced &&
      !this.nav.animated &&
      dt < 0.04 &&
      !this.nav.keys.size &&
      !this.touches.size
    )
      return
    this.last = now
    this.tick(now, dt)
  }
  private compare(p: Planet, index: number, t: number) {
    const w = this.width,
      h = this.height
    if (index < 0 || t === 0) {
      p.root.position.copy(p.position)
      return
    }
    const phone = mobile(w, h)
    const r = Math.min(0.143 * h, w * 0.157)
    const f = h / (2 * Math.tan((FOV * Math.PI) / 360))
    const d = distanceForRadius(p.radius, h, r)
    const y = phone ? 0.285 : 0.282
    this.pair[index].set(((index === 0 ? -0.239 : 0.239) * w * d) / f, ((0.5 - y) * h * d) / f, HOME - d)
    p.root.position.lerpVectors(p.position, this.pair[index], t)
  }
  private tick(now: number, dt: number) {
    const state = this.current,
      settings = state.settings,
      rig = this.nav
    const c = rig.camera
    const compare = state.mode === 'compare',
      detail = state.mode === 'detail'
    this.runtime += dt
    if (!settings.reduced) this.elapsed += dt
    if (this.study) {
      this.lib.tick(now)
      this.study.update(dt, this.width, this.height, this.ratio, settings)
      this.film.draw(this.gl, this.study.scene, this.study.camera, settings.quality >= 2 && this.useFilm)
      this.measure(now)
      return
    }
    rig.update(dt)
    if (this.scan < 0 && detail && rig.progress > 0.74) this.scan = 0.00001
    if (this.scan > 0) this.scan += dt
    let sweep = settings.reduced || this.scan <= 0 || this.scan > 1.46 ? 3 : 1.26 - this.scan * 1.785
    this.compareBlend = settings.reduced
      ? Number(compare)
      : T.MathUtils.damp(this.compareBlend, Number(compare), 7.2, dt)
    if (this.compareBlend < 0.001) this.compareBlend = 0
    if (this.compareBlend > 0.999) this.compareBlend = 1
    this.hull.setFromProjectionMatrix(tmp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse))
    this.env!.update(c, this.elapsed, this.ratio, settings.dust, settings.quality, rig.focus)
    this.lib.tick(now)
    const oldWorld = rig.jumping && rig.progress < 0.33
    for (const p of this.planets.values()) {
      const index = state.pair.indexOf(p.id)
      this.compare(p, index, this.compareBlend)
      const sc = p.project(c, this.hull, this.width, this.height)
      const focused =
        (detail && (oldWorld ? p.id === this.jumpFrom : state.target === p.id)) || (compare && index >= 0)
      const light = !this.filters || this.filters.has(p.id) || focused
      const fade = focused ? 0 : rig.focus
      const obscure =
        !focused && fade > 0.25 && (sc.z < 3.2 * p.radius || fade > 0.84 || sc.r > this.height * 0.37)
      if (obscure || (!focused && compare && this.compareBlend > 0.3)) sc.visible = false
      p.update(
        this.elapsed,
        dt,
        settings.quality,
        light,
        focused,
        fade,
        detail && focused ? sweep : 3,
        c,
        this.focusId === p.id,
        state.immersive,
      )
    }
    this.paths.update(
      this.elapsed,
      rig.inFocus
        ? 0
        : state.mode === 'map' || state.mode === 'variants'
          ? 1.32
          : settings.streams
            ? 0.55
            : 0,
    )
    const over =
      this.game && !this.touches.size && !state.pauseControls && !rig.animated && !rig.inFocus
        ? (this.hit(this.pointer.x, this.pointer.y)?.id ?? null)
        : null
    if (over !== this.focusId) {
      this.focusId = over
      this.hooks.hover(over)
      if (state.mode === 'map') this.refreshLines()
      this.canvas.classList.toggle('planet-hover', !!over)
    }
    this.film.draw(this.gl, this.scene, c, settings.quality >= 2 && this.useFilm)
    if (rig.jumping) this.transit.draw(this.gl, rig.progress, rig.pose.x, rig.pose.y)
    this.hooks.frame(this.frame, rig.progress, rig.scale)
    this.measure(now)
  }
  private measure(now: number) {
    const settings = this.current.settings
    if (this.game) {
      this.samples++
      if (!this.recorded) this.recorded = now
      if (now - this.recorded >= 1060) {
        const fps = Math.round((this.samples * 1000) / (now - this.recorded))
        this.hooks.stats(fps, this.ratio, this.lib.level)
        this.samples = 0
        this.recorded = now
        if (!settings.reduced && this.runtime > 3.2 && this.hardware) {
          this.slow = fps < 47 ? this.slow + 1 : 0
          this.fast = fps >= 58 ? this.fast + 1 : 0
          if (this.slow >= 2 || this.fast >= 5) {
            const old = this.ratio
            this.ratio = clamp(old + (this.slow ? -0.125 : 0.065), this.maxRatio * 0.65, this.maxRatio)
            if (Math.abs(old - this.ratio) > 0.02) this.gl.setPixelRatio(this.ratio)
            this.slow = this.fast = 0
          }
        }
      }
    }
  }
  private hit(x: number, y: number, touch = false) {
    let best: Planet | undefined,
      score = Infinity
    for (const p of this.planets.values()) {
      const sc = p.screen
      if (!sc.visible || sc.z <= 0) continue
      const d = Math.hypot(x - sc.x, y - sc.y)
      if (d > Math.max(sc.r * 1.025, touch ? 19 : 8)) continue
      const a = d < sc.r ? sc.z * 0.001 : 1 + d
      if (a < score) {
        score = a
        best = p
      }
    }
    return best
  }
  private bind() {
    const el = this.canvas,
      opts = { signal: this.interrupt.signal }
    const clear = () => {
      this.touches.clear()
      this.nav.stop()
      el.classList.remove('dragging')
      this.pointer.set(-400, -400)
    }
    window.addEventListener('resize', () => this.resize(), opts)
    window.addEventListener('blur', clear, opts)
    document.addEventListener(
      'visibilitychange',
      () => {
        this.samples = 0
        this.recorded = 0
        if (document.hidden) clear()
      },
      opts,
    )
    el.addEventListener('contextmenu', (e) => e.preventDefault(), opts)
    el.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.game || this.current.pauseControls) return
        el.setPointerCapture(e.pointerId)
        const x = e.clientX,
          y = e.clientY
        const hit = this.nav.target ?? this.hit(x, y, e.pointerType !== 'mouse')
        if (hit) hit.speed.setScalar(0)
        this.touches.set(e.pointerId, {
          x,
          y,
          pan: e.button === 2,
          distance: 0,
          body: hit,
          stamp: performance.now(),
        })
        this.pointer.set(x, y)
        if (this.touches.size > 1) for (const press of this.touches.values()) press.distance = 100
      },
      opts,
    )
    el.addEventListener(
      'pointermove',
      (e) => {
        const a = this.touches.get(e.pointerId)
        const x = e.clientX,
          y = e.clientY
        this.pointer.set(x, y)
        if (!a) return
        let dx = x - a.x,
          dy = y - a.y
        const now = performance.now()
        if (this.touches.size > 1) {
          const b = Array.from(this.touches.values()).find((t) => t !== a)!
          const delta = Math.hypot(x - b.x, y - b.y) - Math.hypot(a.x - b.x, a.y - b.y)
          this.nav.zoomBy(-delta * 3.8)
          if (!this.nav.inFocus) this.nav.drag(dx * 0.39, dy * 0.39, true)
        } else {
          a.distance += Math.hypot(dx, dy)
          if (a.distance > 3) {
            el.classList.add('dragging')
            if (this.nav.inFocus && a.body) {
              const size = Math.max(60, a.body.screen.r)
              dx /= size
              dy /= size
              a.body.rotate(dx, dy, this.nav.camera)
              if (!this.nav.reduced)
                a.body.speed
                  .set(dx, dy)
                  .multiplyScalar(450 / Math.max(8, now - a.stamp))
                  .clampLength(0, 2.6)
            } else this.nav.drag(dx, dy, a.pan)
          }
        }
        a.x = x
        a.y = y
        a.stamp = now
      },
      opts,
    )
    el.addEventListener(
      'pointerup',
      (e) => {
        const a = this.touches.get(e.pointerId)
        this.touches.delete(e.pointerId)
        if (!this.touches.size) el.classList.remove('dragging')
        if (!a || this.nav.inFocus || a.pan || a.distance > 5) return
        const p = a.body ?? this.hit(e.clientX, e.clientY, e.pointerType !== 'mouse')
        if (p) this.hooks.select(p.id)
      },
      opts,
    )
    el.addEventListener(
      'pointerleave',
      () => {
        this.pointer.set(-800, -800)
      },
      opts,
    )
    el.addEventListener('pointercancel', clear, opts)
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        if (!this.game || this.current.pauseControls) return
        this.nav.zoomBy(clamp(e.deltaY * (e.deltaMode ? 16 : 1), -380, 380), this.hit(e.clientX, e.clientY))
      },
      { passive: false, ...opts },
    )
    const input = (e: KeyboardEvent) => {
      if (
        !this.game ||
        this.current.pauseControls ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target instanceof HTMLElement && e.target.matches('input,textarea,select,[contenteditable]'))
      )
        return
      if (['KeyW', 'KeyS', 'KeyQ', 'KeyE', 'KeyD', 'KeyA', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        this.nav.key(e.code, e.type === 'keydown')
      }
    }
    window.addEventListener('keydown', input, opts)
    window.addEventListener('keyup', input, opts)
  }
  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.loop)
    this.interrupt.abort()
    this.study?.dispose()
    this.planets.forEach((p) => p.dispose())
    this.paths.dispose()
    this.pool.dispose()
    this.lib.dispose()
    this.env?.dispose()
    this.transit.dispose()
    this.film.dispose()
    this.gl.dispose()
  }
}
