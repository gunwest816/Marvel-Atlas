import * as T from 'three'
import type { Library } from './resources'
import { random } from './layout'
import { integrateGas, nebulaVolume } from './nebula'
import type { Planet } from './planet'
import type { SceneLink } from './contracts'
const v = new T.Vector3(),
  p = new T.Vector3()
function points(count: number, seed: number, dust = false, spiral = false) {
  const rng = random(seed)
  const positions = [],
    colors = [],
    mags = []
  const c = new T.Color()
  for (let i = 0; i < count; i++) {
    const f = rng()
    if (spiral) {
      const r = Math.pow(f, 1.74),
        a = (i % 3) * 2.094 + r * 4.53 + (rng() - 0.5) * 1.26
      v.set(
        Math.cos(a) * r + (rng() - 0.5) * 0.138,
        (rng() - 0.5) * (0.05 + 0.125 * (1 - r)),
        Math.sin(a) * r + (rng() - 0.5) * 0.16,
      )
    } else if (dust) {
      v.set((rng() - 0.5) * 135, (rng() - 0.5) * 97, -103 + 179 * rng())
    } else {
      let a = rng() * 6.283185,
        z = rng() * 2 - 1,
        r = Math.sqrt(1 - z * z)
      v.set(r * Math.cos(a), z, r * Math.sin(a)).multiplyScalar(320 + f * 510)
    }
    positions.push(v.x, v.y, v.z)
    const g = rng()
    c.set(
      spiral ? (f < 0.19 ? '#ffe0ad' : '#7bbaff') : g < 0.13 ? '#ffbb83' : g > 0.45 ? '#b0cfff' : '#fffdfb',
    ).convertLinearToSRGB()
    colors.push(c.r, c.g, c.b)
    mags.push(rng(), rng(), rng())
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('shade', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('mag', new T.Float32BufferAttribute(mags, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, ratio: { value: 1 }, light: { value: 1 } },
    defines: { DUST: dust ? 1 : 0, SPIRAL: spiral ? 1 : 0 },
    vertexShader: `
  attribute vec3 shade,mag;
  uniform float time,ratio,light;
  varying vec4 col;
  varying float flare;
  void main(){
   vec3 p=position;
   #if DUST==1
   p+=vec3(sin(mag.x*31.+time*.037),cos(time*.052+mag.y*7.),sin(time*.112+mag.z*4.))*.84;
   #endif
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   float m=mag.x;
   float s=.6+pow(m,5.)*2.55;
   flare=smoothstep(.978,1.,m);
   float a=(.24+mag.y*.75)*(.87+.13*sin(time*.71+mag.z*122.));
   #if DUST==1
   flare=0.;
   a*=.41*smoothstep(.8,5.,-mv.z)*(1.-smoothstep(24.,110.,-mv.z));
   s=min(7.,1.2+48.*m/max(-mv.z,1.));
   #elif SPIRAL==1
   flare=0.;s+=.7;a*=.162;
   #else
   s+=flare*(10.+26.*smoothstep(.996,1.,m));
   #endif
   gl_PointSize=max(1.,s*ratio);
   col=vec4(shade,a*light);
  }`,
    fragmentShader: `
   varying vec4 col;
   varying float flare;
   void main(){
    vec2 p=gl_PointCoord-.5;
    float d=length(p);
    float v=1.-smoothstep(.02,.51,d);
    if(flare>.01){
     vec2 e=abs(p);
     float rays=exp(-e.x*170.-e.y*11.)+exp(-e.y*225.-e.x*7.);
     v=mix(v,exp(-d*8.5)*.46+1.65*exp(-d*32.)+rays*.43,pow(flare,.18));
    }
    gl_FragColor=vec4(col.rgb,col.a*v);
   }`,
  })
  return new T.Points(geo, mat)
}
function skybox(lib: Library) {
  return new T.Mesh(
    new T.SphereGeometry(940, 40, 26),
    new T.ShaderMaterial({
      uniforms: {
        nebula: { value: lib.maps.nebula },
        milky: { value: lib.maps.milky },
        time: { value: 0 },
        light: { value: 1 },
        eye: { value: new T.Vector3() },
        densityMap: { value: nebulaVolume() },
        density: { value: 0 },
      },
      side: T.BackSide,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec3 dir;
  void main(){
   dir=position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
      fragmentShader: `
  ${integrateGas}
  uniform sampler2D nebula,milky;
  varying vec3 dir;
  uniform float time,light;
  uniform vec3 eye;
  vec3 mist(vec3 d,float z,float side){
   vec2 f=d.xy/max(.01,-d.z)*vec2(.566,-1.)*side;
   f+=.5+vec2(eye.x,-eye.y)*.00031;
   vec2 edge=abs(f-.5);
   float a=(1.-smoothstep(.413,.50,max(edge.x,edge.y)))*step(0.,-d.z);
   return texture2D(nebula,clamp(f,0.,1.)).rgb*a*z;
  }
  void main(){
   vec3 d=normalize(dir);
   vec2 sphere=vec2(atan(d.z,d.x)/6.283185+.5,asin(-d.y)/3.14159+.5);
   vec3 stars=texture2D(milky,sphere+vec2(0.,.09)).rgb;
   vec3 gas=mist(d,1.,.927)+mist(vec3(-d.z,d.y,d.x),.45,-.66)+mist(vec3(-d.x,-d.y,-d.z),.67,-.73);
   vec3 base=vec3(.007,.016,.039)+stars*1.19+gas*vec3(.79,.765,.848);
   base=cloudLayer(base,d,eye,time);
   gl_FragColor=vec4(base*light,1.);
  }`,
    }),
  )
}
/** Layers separated in world space give the dust lanes depth when flying or panning. */
function mistLayer(lib: Library, z: number, opacity: number, flip: number) {
  const plane = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: {
        tex: { value: lib.maps.nebula },
        time: { value: 0 },
        light: { value: opacity },
        flip: { value: flip },
      },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform sampler2D tex;uniform float time,light,flip;
  void main(){
   vec2 f=vec2(vUv.x,1.-vUv.y);
   vec2 p=abs(f-.5);
   f+=.0035*vec2(sin(time*.044),cos(time*.052));
   if(flip<0.) f=1.-f;
   vec3 color=texture2D(tex,f,1.3).rgb;
   float mask=1.-smoothstep(.31,.499,max(p.x,p.y));
   gl_FragColor=vec4(color,mask*light);
  }`,
    }),
  )
  plane.userData.strength = opacity
  plane.position.z = z
  plane.scale.set(-z * 2.3, -z * 1.29, 1)
  plane.rotation.z = flip > 0 ? 0.095 : -0.32
  return plane
}
function fracture() {
  const plane = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 }, light: { value: 0.7 } },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform float time,light;
   void main(){
    float x=vUv.x;float t=time*.37;
    float p=sin(x*13.+t)*.076+sin(29.*x-t*.4)*.031+sin(125.*x+t)*.009+sin(203.*x+t)*.005;
    float y=vUv.y-.46;
    float a=sin(3.14159*x);
    float dy=abs(y-p-.12*sin(x*4.+t));
    float dy2=abs(y-p*.61+.057*cos(7.*x+t));
    float line=exp(-dy*142.)*1.16+exp(-dy2*183.)*.57+exp(-dy*20.)*.4+exp(-dy*7.)*.15;
    gl_FragColor=vec4(mix(vec3(.37,.52,1.),vec3(.97,.26,.12),x),a*a*line*light);
   }`,
    }),
  )
  plane.rotation.z = 0.48
  plane.scale.set(9, 1.74, 1)
  return plane
}
export class Environment {
  root = new T.Group()
  sky
  stars = points(36000, 732)
  dust = points(2200, 629, true)
  gas
  rifts = [fracture(), fracture()]
  galaxies: ReturnType<typeof points>[] = []
  constructor(lib: Library) {
    this.sky = skybox(lib)
    this.sky.renderOrder = -999
    this.gas = [mistLayer(lib, -142, 0.29, 1), mistLayer(lib, -57, 0.14, -1)]
    this.root.add(this.sky, this.stars, this.dust, ...this.gas, ...this.rifts)
    this.rifts[0].position.set(-11, 9.8, -19)
    this.rifts[1].position.set(16, -7, -36)
    this.rifts[1].rotation.z = -0.34
    ;[
      [-43, 29, -97],
      [55, -24, -82],
      [-29, -15, 84],
      [120, 19, -41],
      [238, -104, 154],
      [-171, -22, 90],
    ].forEach(([x, y, z], i) => {
      const g = points(4100, 24 + i, false, true)
      g.position.set(x, y, z)
      g.scale.setScalar(3.8 + i * 0.47)
      g.rotation.set(0.24 + i * 0.056, 0, i * 0.8 - 0.67, 'ZXY')
      this.galaxies.push(g)
      this.root.add(g)
    })
    this.galaxies[0].position.set(-55, 31, -109)
    this.galaxies[0].scale.setScalar(6.4)
    this.galaxies[0].rotation.x = 0.48
    this.galaxies[1].scale.setScalar(6.1)
    const key = new T.DirectionalLight(0xffe4ce, 3.3)
    key.position.set(-4, 3, 2)
    this.root.add(key, new T.AmbientLight(0x93a9c2, 0.41))
  }
  update(camera: T.Camera, time: number, dpr: number, dust: boolean, level: number, focus: number) {
    this.sky.position.copy(camera.position)
    this.sky.material.uniforms.eye.value.copy(camera.position)
    this.sky.material.uniforms.density.value = level < 2 ? 0 : level === 2 ? 0.81 : 1
    this.sky.material.uniforms.time.value = time
    this.dust.visible = dust
    const l = 1 - 0.465 * focus
    this.sky.material.uniforms.light.value = l
    this.stars.geometry.setDrawRange(0, [11900, 22200, 31000, 36000][level])
    for (const galaxy of this.galaxies) {
      galaxy.rotation.y = time * 0.009
      galaxy.geometry.setDrawRange(0, level > 1 ? 4100 : 1900)
    }
    for (const o of [this.stars, this.dust, ...this.galaxies]) {
      o.material.uniforms.ratio.value = dpr
      o.material.uniforms.time.value = time
      o.material.uniforms.light.value = l
    }
    this.gas.forEach((g, i) => {
      g.visible = level > i
      g.material.uniforms.time.value = time
      g.material.uniforms.light.value = g.userData.strength * l
    })
    this.rifts.forEach((g, i) => {
      g.visible = dust && level >= 1
      g.material.uniforms.time.value = time + i
      g.material.uniforms.light.value =
        l * (0.09 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(time * 0.28 + 3 * i), 4))
    })
  }
  dispose() {
    this.sky.material.uniforms.densityMap.value.dispose()
    for (const m of [this.sky, this.stars, this.dust, ...this.gas, ...this.galaxies, ...this.rifts]) {
      m.geometry.dispose()
      m.material.dispose()
    }
  }
}

const normalPaths = [
  ['1610', '616'],
  ['2149', '1610'],
  ['616', '928'],
  ['199999', '838'],
  ['199999', '10005'],
  ['65', '616'],
  ['a928', 'a1610'],
  ['a1610', '42'],
  ['199999', '96283'],
  ['616', '811'],
]
export class Paths {
  mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { time: { value: 0 }, opacity: { value: 1 } },
    vertexShader: `
  attribute vec3 tint;attribute float phase;varying vec3 color;varying float t;
  void main(){color=tint;t=phase;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
    fragmentShader: `
  uniform float time,opacity;varying vec3 color;varying float t;
  void main(){
   float a=fract(t-time*.109);
   float f=.26+.44*exp(-abs(a-.5)*24.)+.9*exp(-abs(a-.5)*126.);
   gl_FragColor=vec4(color,f*opacity);
  }`,
  })
  lines = new T.LineSegments(new T.BufferGeometry(), this.mat)
  private key = ''
  private targets: { a: Planet; b: Planet; kind: string }[] = []
  private hovered = ''
  set(planets: Map<string, Planet>, edges: SceneLink[], special: boolean, intersect: string | null) {
    const data = special ? edges : normalPaths.map(([from, to]) => ({ from, to, kind: 'ход' }))
    const key = data.map((e) => e.from + '_' + e.to + e.kind).join() + (intersect || '')
    if (key === this.key) return
    this.key = key
    this.targets = data
      .map((e) => ({ a: planets.get(e.from)!, b: planets.get(e.to)!, kind: e.kind }))
      .filter((p) => p.a && p.b)
    this.hovered = intersect ?? ''
    this.updateGeometry()
  }
  updateGeometry() {
    const positions: number[] = [],
      tints: number[] = [],
      phases: number[] = []
    const k = this.hovered
    this.targets.forEach(({ a, b, kind }, i) => {
      const alpha = !k || a.id === k || b.id === k ? 1 : 0.21
      const shade =
        kind === 'Событие'
          ? [1, 0.53, 0.22]
          : kind === 'Адаптация'
            ? [0.86, 0.566, 1]
            : kind === 'Параллель'
              ? [0.44, 0.66, 0.68]
              : [0.38, 0.76, 1]
      const from = a.position,
        to = b.position
      const dist = from.distanceTo(to)
      const bend = v.copy(from).lerp(to, 0.46)
      bend.y += (i % 2 === 0 ? 1 : -1) * dist * (0.076 + (i % 3) * 0.036)
      bend.z += dist * 0.058
      const curve = new T.QuadraticBezierCurve3(from, bend, to)
      for (let j = 0; j < 46; j++)
        for (let r = 0; r < 2; r++) {
          const t = (j + r) / 46
          curve.getPoint(t, p)
          positions.push(p.x, p.y, p.z)
          tints.push(shade[0] * alpha, shade[1] * alpha, shade[2] * alpha)
          phases.push(i * 0.375 + t)
        }
    })
    this.lines.geometry.dispose()
    this.lines.geometry = new T.BufferGeometry()
    this.lines.geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    this.lines.geometry.setAttribute('tint', new T.Float32BufferAttribute(tints, 3))
    this.lines.geometry.setAttribute('phase', new T.Float32BufferAttribute(phases, 1))
  }
  update(time: number, amount: number) {
    this.lines.visible = amount > 0.001 && this.targets.length > 0
    this.mat.uniforms.time.value = time
    this.mat.uniforms.opacity.value = amount
  }
  dispose() {
    this.mat.dispose()
    this.lines.geometry.dispose()
  }
}
