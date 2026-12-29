import * as T from 'three'
import { random } from './layout'
import { color3 } from './materials'
import type { Diagram, Form, StudyModel, ScreenNode } from './lens'
const tau = Math.PI * 2,
  { sin, cos, sqrt, abs, pow } = Math
const seedFrom = (name: string) => [...name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 78)
const billboard = `
varying vec2 v;
void main(){
 v=position.xy*2.;
 vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
 center.xy+=position.xy*vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
 gl_Position=projectionMatrix*center;
}`
function star(tint: string, scale: number, core: boolean, shadow = false) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      uniforms: { tint: { value: color3(tint) }, time: { value: 0 }, intensity: { value: 1 } },
      vertexShader: billboard,
      defines: { CORE: +core, SHADOW: +shadow },
      fragmentShader: `
    varying vec2 v;uniform vec3 tint;uniform float time,intensity;
    void main(){
      float d=length(v);
      if(d>.999)discard;
      float a=atan(v.y,v.x);
      float ca=cos(a*3.+time*.36);
      float spread=exp(-d*4.)*.56+exp(-d*14.)*.71;
      vec3 col=tint*spread;
      #if CORE==1
        col*=.64;
        col+=tint*(.09*exp(-abs(d-.346)*26.)+.04*exp(-abs(d-.342)*144.));
        float axis=abs(v.y+v.x*.045);
        col+=tint*exp(-axis*236.-d*3.9)*.40;
        col+=vec3(1.,.95,.88)*exp(-d*53.)*1.55;
        #if SHADOW==1
        col*=smoothstep(.124,.159,d);
        col+=mix(tint,vec3(1.),.42)*exp(-abs(d-.144)*155.)*(.84+.18*ca);
        #endif
      #else
        float line=abs(d-.21);
        col*=.63;
        col+=tint*(.43*exp(-line*120.)+.31*exp(-line*28.))*(.85+.15*ca);
        col+=mix(vec3(1.),tint,.52)*(.82*(1.-smoothstep(.01,.21,d))+.118*exp(-d*4.));
        col+=tint*exp(-abs(v.y+.16*v.x)*92.-d*3.)*.82;
        col+=tint*(.46*exp(-abs(d-.41)*240.)*step(.63,sin(a*5.+time*.24))+.23*exp(-abs(d-.39)*170.));
        col+=vec3(1.)*exp(-d*19.);
      #endif
      gl_FragColor=vec4(col,intensity*(1.-smoothstep(.67,1.,d)));
    }`,
    }),
  )
  mesh.scale.setScalar(scale)
  return mesh
}
function cloud(form: Form, seed: number, tint: string) {
  const rng = random(seed)
  const gaussian = () => rng() + rng() + rng() - 1.5
  const count = 44000
  const points = new Float32Array(count * 3),
    attr = new Float32Array(count * 3)
  const cells = Array.from({ length: 48 }, (_, i) => {
    const d = i === 0 ? 0 : pow(rng(), 0.57) * 0.83
    const t = rng() * tau,
      u = rng() * 2 - 1,
      r = sqrt(1 - u * u)
    return {
      x: d * r * cos(t),
      y: d * r * sin(t),
      z: d * u,
      r: i === 0 ? 0.29 : 0.043 + pow(rng(), 2) * 0.213,
      a: rng() * tau,
    }
  })
  // Sample the entire form at each draw range for adaptive quality.
  for (let i = 0; i < count; i++) {
    const t = rng() * tau,
      u = rng() * 2 - 1,
      r = sqrt(1 - u * u),
      s = rng(),
      h = gaussian(),
      j = gaussian()
    let x = r * cos(t),
      y = r * sin(t),
      z = u
    let lum = 0.8,
      warmth = rng() * 0.7
    switch (form) {
      case 'hourglass': {
        const phase = u * 3.57 + (i % 5) * 1.25664
        const wall = 0.073 + pow(abs(u), 0.77) * 0.72
        const d = wall * (i % 8 === 0 ? rng() : 0.94) + h * 0.063
        const a = s > 0.38 ? phase + 0.21 * gaussian() : t
        x = cos(a) * d
        y = u * 1.08
        z = sin(a) * d
        warmth = abs(u) > 0.86 ? 0.96 : s * 0.53
        if (i % 9 === 1) {
          x = 0.82 * cos(t)
          z = 0.82 * sin(t)
          y = 0.96 * Math.sign(u) + h * 0.034
          warmth = 0.81
        }
        break
      }
      case 'network': {
        if (s > 0.87) break
        const c = cells[Math.floor(pow(rng(), 1.32) * cells.length)]
        const d = c.r * sqrt(rng())
        const a = pow(rng(), 0.7) * 0.4 + (i % 3) * 2.094 + d * 18
        const px = d * cos(a) + h * 0.046,
          py = d * sin(a) + j * 0.046
        x = c.x + px * cos(c.a) - py * 0.72 * sin(c.a)
        y = c.y + px * sin(c.a) + py * 0.72 * cos(c.a)
        z = c.z + u * d * 0.37
        if (i % 8 === 0) {
          const k = rng()
          x *= k
          y *= k
          z *= k
        }
        warmth = d < c.r * 0.4 ? 0.98 : rng() * 0.58
        break
      }
      case 'shell': {
        const d = [0.33, 0.68, 0.985][i % 3] + h * 0.019
        x *= d
        y *= d
        z *= d
        if (rng() < 0.14) {
          x *= s
          y *= s
          z *= s
        }
        warmth = i % 3 === 1 ? 0.97 : 0.13
        break
      }
      case 'spiral':
      case 'void': {
        const d = form === 'void' ? 0.39 + 0.87 * s : 0.03 + pow(s, 0.95) * 1.13
        const a = (i % 4) * 1.5708 + d * 6.2 + gaussian() * (form === 'void' ? 2.1 : 0.48)
        x = d * cos(a) + h * 0.048
        const py = d * sin(a) + j * 0.053
        const k = form === 'void' ? 0.31 : 0.68
        y = py * k + gaussian() * (0.038 + 0.08 * (1 - s))
        z = py * sqrt(1 - k * k)
        warmth = (1 - s) ** 3 + 0.25 * rng()
        break
      }
      case 'twin':
      case 'balance': {
        const sign = i % 2 ? 1 : -1
        const d = 0.46 * (s < 0.35 ? rng() : 1) + h * 0.028
        x = x * d + sign * 0.59
        y = y * d + sign * (form === 'twin' ? 0.32 : 0)
        z = z * d
        warmth = sign > 0 ? 0.96 : 0.03
        if (form === 'balance' && i % 3 === 0) {
          x *= 1.135
          y = 0.77 - abs(x) * 0.74 + h * 0.022
          z *= 0.22
        }
        break
      }
      case 'prism': {
        const q = i % 3,
          a = gaussian() * 0.019 + 0.676 * (i % 2 ? -1 : 1),
          b = (i % 7 > 1 ? 0.66 * (rng() > 0.5 ? 1 : -1) : 0.66 * u) + h * 0.024
        x = q === 0 ? u * 0.66 : q === 1 ? a : b
        y = q === 1 ? u * 0.66 : q === 2 ? a : b
        z = q === 2 ? u * 0.66 : q === 0 ? a : b
        warmth = q === 1 ? 0.88 : s * 0.44
        break
      }
      case 'infinity': {
        const pitch = sin(t * 2) * 0.54
        x = cos(t) + h * 0.144
        y = pitch + j * 0.153
        z = 0.28 * sin(t) + gaussian() * 0.12
        warmth = abs(x)
        break
      }
      case 'gateway': {
        const d = (i % 3 === 0 ? 0.58 : 0.93) + h * (s < 0.88 ? 0.064 : 0.26)
        x = d * cos(t)
        y = d * sin(t)
        z = 0.29 * sin(4 * t) + j * 0.1
        warmth = i % 3 === 0 ? 0.9 : s * 0.32
        break
      }
      case 'tree':
      case 'stream': {
        const n = (i % 13) - 6
        x = u * 1.08
        const growth = form === 'tree' ? pow(sqrt(0.5 + 0.5 * u), 3) : 0.58
        y = sin(u * 4 + n * 0.097) * 0.16 + n * 0.185 * growth + gaussian() * 0.037
        z = cos(u * 4 + n * 0.7) * 0.55 + gaussian() * 0.08
        if (form === 'stream') y += sin(u * 3.82 + n * 0.4) * 0.17
        warmth = i % 4 === 0 ? 0.98 : s * 0.4
        break
      }
      case 'crown':
      case 'flare':
      case 'phoenix': {
        const sides = form === 'flare' ? 11 : form === 'crown' ? 6 : 5
        const d =
          (0.21 + 0.86 * pow(abs(cos(t * sides * 0.5)), 1.62)) * (1 + h * 0.087) * (s < 0.52 ? rng() : 1)
        const lean = form === 'phoenix' ? d * 1.18 : 0.33 * d
        x = cos(t + lean) * d
        y = sin(t + lean) * d
        z = u * d * 0.45
        warmth = d * 0.87
        break
      }
      case 'core': {
        const d = s < 0.14 ? 1 : s * 0.71 + 0.04
        x *= d
        y *= d
        z *= d
        if (i % 3 === 0) {
          x = 0.98 * cos(t)
          y = 0.68 * sin(t)
          z = 0.44 * sin(t * 4)
        }
        break
      }
    }
    if (rng() < 0.067) {
      x += gaussian() * 0.34
      y += gaussian() * 0.34
      z += gaussian() * 0.34
      lum = 0.62
    }
    points.set([x, y, z], i * 3)
    attr.set([lum * (0.37 + pow(rng(), 4) * 2.2), warmth, rng()], i * 3)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(points, 3))
  geo.setAttribute('spark', new T.BufferAttribute(attr, 3))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      ratio: { value: 1 },
      gain: { value: 1 },
      alpha: { value: 1 },
      tint: { value: color3(tint) },
    },
    vertexShader: `
    attribute vec3 spark;
    uniform float time,ratio,gain,alpha;
    uniform vec3 tint;
    varying vec4 col;
    void main(){
     vec3 p=position;
     p+=.0085*sin(time*.39+position.zxy*5.+spark.z*11.);
     vec4 v=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*v;
     float size=spark.x;
     gl_PointSize=max(1.,ratio*(.89+size*1.56)*9./max(3.,-v.z));
     vec3 hue=mix(tint,vec3(1.,.67,.36),smoothstep(.63,1.,spark.y));
     hue=mix(hue,vec3(.8,.926,1.),smoothstep(.46,1.44,size)*.81);
     col=vec4(hue,alpha*gain*(.31+size*.45)*(.86+.14*sin(time*.87+spark.z*97.)));
    }`,
    fragmentShader: `
    varying vec4 col;
    void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(col.rgb,col.a*(exp(-d*d*34.)+.13*max(0.,1.-2.*d)));}
   `,
  })
  return new T.Points(geo, material)
}

function filament(tint: string, from: T.Vector3[], flow: boolean) {
  const geometry = new T.BufferGeometry().setFromPoints(from)
  geometry.setAttribute(
    'path',
    new T.Float32BufferAttribute(
      from.map((_, i) => i / (from.length - 1)),
      1,
    ),
  )
  return new T.Line(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { tint: { value: color3(tint) }, time: { value: 0 }, level: { value: 1 } },
      defines: { FLOW: +flow },
      vertexShader:
        'attribute float path;varying float travel;void main(){travel=path;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
      varying float travel;uniform vec3 tint;uniform float time,level;
      void main(){
        float pulse=abs(fract(travel-time*.147)-.5);
        float a=.14+.39*exp(-pulse*41.);
        #if FLOW==1
          a=(.45+1.07*exp(-pulse*69.))*smoothstep(.2,.66,travel);
        #endif
        gl_FragColor=vec4(tint,a*level);
      }`,
    }),
  )
}
const projected = new T.Vector3()
export class Constellation {
  root = new T.Group()
  private orbits = new T.Group()
  private body
  private center
  private satellites: ReturnType<typeof star>[] = []
  private lines: ReturnType<typeof filament>[] = []
  private pins: ScreenNode[] = []
  private intro = 0
  constructor(public data: Diagram) {
    this.body = cloud(data.form, seedFrom(data.id), data.tint)
    this.center = star(data.tint, 5.38, true, data.form === 'void' || data.form === 'gateway')
    this.root.add(this.body, this.center, this.orbits)
    const n = data.satellites.length
    const radiusX = 2.05,
      radiusY = 1.67
    const phase = n === 4 ? Math.PI * 0.25 : n === 3 ? Math.PI * 0.5 : n === 5 ? Math.PI * 0.1 : 0
    const position = (a: number) => new T.Vector3(radiusX * cos(a), radiusY * sin(a), sin(a + 0.42) * 0.42)
    data.satellites.forEach((link, i) => {
      const a = (i * tau) / n + phase,
        p = position(a)
      const dot = star(link.tint, 0.75, false)
      dot.position.copy(p)
      this.satellites.push(dot)
      this.pins.push({ x: 0, y: 0, radius: 1, depth: 0 })
      const curve = new T.CubicBezierCurve3(
        new T.Vector3(),
        position(a - 0.53).multiplyScalar(0.45),
        position(a + 0.23).multiplyScalar(0.7),
        p,
      )
      this.lines.push(filament(link.tint, curve.getPoints(70), true))
    })
    this.lines.push(
      filament(
        data.tint,
        Array.from({ length: 241 }, (_, i) => position((i * tau) / 240)),
        false,
      ),
    )
    for (let i = 0; i < 2; i++) {
      const ring = filament(
        i ? data.tint : '#fff7ea',
        Array.from({ length: 230 }, (_, j) => {
          const a = (tau * j) / 229
          return new T.Vector3(cos(a) * 1.35, sin(a) * 1.35, 0)
        }),
        false,
      )
      ring.rotation.set(0.94 + i * 0.39, 0, i * 1.32 - 0.49, 'ZXY')
      this.lines.push(ring)
    }
    this.orbits.add(...this.lines, ...this.satellites)
  }
  update(
    v: StudyModel,
    camera: T.PerspectiveCamera,
    time: number,
    dt: number,
    dpr: number,
    w: number,
    h: number,
    level: number,
    reduced: boolean,
  ) {
    const rect = v.viewport
    this.intro = reduced ? 1 : Math.min(1, this.intro + dt * 2.13)
    const alpha = 1 - (1 - this.intro) ** 3
    const spin = reduced ? 0 : time * 0.051
    this.body.rotation.set(
      v.pitch + 0.18 * cos(spin),
      v.yaw + 0.24 * sin(spin * 0.61) + 0.58 * (1 - alpha),
      0.11 + 0.11 * sin(spin * 0.56),
      'ZXY',
    )
    if (this.data.form === 'hourglass') {
      this.body.rotation.z = 0.32 + sin(spin) * 0.05
      this.body.rotation.y += spin * 1.17
    }
    if (this.data.form === 'prism') this.body.rotation.y += 0.57
    if (this.data.form === 'network') this.body.rotation.y += spin * 0.22
    this.body.scale.setScalar((0.79 + 0.21 * alpha) * v.zoom)
    this.center.scale.setScalar(5.38 * v.zoom)
    const u = this.body.material.uniforms
    const count = [8900, 19000, 34000, 44000][level]
    this.body.geometry.setDrawRange(0, count)
    u.ratio.value =
      dpr * Math.min(1.45, Math.max(0.77, Math.min(rect.width, rect.height) / 620)) * v.zoom ** 0.39
    u.gain.value =
      [0.87, 0.61, 0.45, 0.38][level] *
      Math.min(1.23, Math.max(0.47, Math.min(rect.width, rect.height) / 660))
    u.time.value = time
    u.alpha.value = alpha
    this.center.material.uniforms.intensity.value = alpha
    this.center.material.uniforms.time.value = time
    this.orbits.scale.set(T.MathUtils.clamp((0.84 * rect.width) / rect.height, 0.85, 1.32), 1.0, 1)
    this.orbits.rotation.set(
      v.pitch * 0.28,
      0.29 * Math.sin(v.yaw),
      Math.sin(spin * 0.42) * 0.066 + Math.sin(v.yaw * 0.67) * 0.125,
    )
    this.lines.forEach((l, i) => {
      l.material.uniforms.time.value = time + i * 0.92
      l.material.uniforms.level.value = alpha * (i > this.satellites.length ? 0.68 : 1)
      if (i > this.satellites.length) l.rotation.y = (i % 2 ? 1 : -1) * (0.16 * v.yaw + 0.21 * spin)
    })
    this.orbits.updateWorldMatrix(true, true)
    this.satellites.forEach((o, i) => {
      const pt = this.pins[i]
      o.material.uniforms.time.value = time + i * 0.5
      o.material.uniforms.intensity.value = alpha
      projected.setFromMatrixPosition(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      pt.depth = -projected.z
      pt.radius = (h * 0.5 * camera.projectionMatrix.elements[5] * 0.09) / pt.depth
      projected.applyMatrix4(camera.projectionMatrix)
      pt.x = w * (0.5 + projected.x * 0.5) - rect.left
      pt.y = h * (0.5 - projected.y * 0.5) - rect.top
    })
    v.plot(this.pins)
  }
  dispose() {
    for (const m of [this.center, this.body, ...this.satellites, ...this.lines]) {
      m.geometry.dispose()
      m.material.dispose()
    }
    this.root.removeFromParent()
  }
}
