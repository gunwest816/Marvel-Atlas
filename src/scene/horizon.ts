import * as T from 'three'
import { random } from './layout'
import type { Appearance } from './contracts'
import { color3 } from './materials'

const hash = `
 float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+31.4);
  return fract((q.x+q.y)*q.z);
 }
 float noise(vec2 p){
  vec2 k=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(k),hash(k+vec2(1,0)),f.x),mix(hash(k+vec2(0,1)),hash(k+1.),f.x),f.y);
 }
`
// The scene is an illustrative skyline. Its silhouettes are seeded by world
// id and parallax is provided by real near, middle and distant geometry.
export class Horizon {
  root = new T.Group()
  private uniforms = {
    hue: { value: new T.Vector3() },
    danger: { value: 0 },
    clock: { value: 0 },
    seed: { value: 1 },
    dark: { value: 0 },
    arid: { value: 0 },
  }
  private towers
  private water
  private hills
  constructor(look: Appearance) {
    const rng = random(look.seed * 3211)
    const barren = ['ash', 'shards', 'desert'].includes(look.style)
    const tall = look.style === 'iron' || look.style === 'future'
    const u = this.uniforms
    u.seed.value = look.seed
    u.hue.value.copy(color3(look.tint))
    u.arid.value = +barren
    const blocks: T.Matrix4[] = []
    const helper = new T.Object3D()
    function tower(x: number, z: number, w: number, h: number, d: number) {
      helper.position.set(x, h * 0.5, z)
      helper.scale.set(w, h, d)
      helper.rotation.y = (rng() - 0.5) * 0.45
      helper.updateMatrix()
      blocks.push(helper.matrix.clone())
    }
    for (let i = 0; i < 670; i++) {
      const x = (rng() - 0.5) * 19,
        z = -3.4 + rng() * 8.24
      const d = 0.052 + 0.177 * rng(),
        w = 0.068 + 0.141 * rng()
      if (z > 1.48 && abs(x - 0.13 * sin(z * 1.2)) < 0.72 + 0.162 * z) continue
      let height = (0.134 + pow(rng(), 2.9) * 0.7) * (0.46 + 0.75 * abs(sin(x * 1.37 + look.seed)))
      if (barren) height *= 0.3
      if (tall) height *= 1.31
      if (abs(x) < 1.43 && z > 1.25) height *= 0.41
      if (z > 3.4 && abs(x) > 2.1) height *= 1.27
      if (z < 2.5 && abs(x - 0.32) < 0.66) height *= 0.53
      if (!barren && i % 3 === 0 && height > 0.36) {
        tower(x, z, 0.66 * w, height * 1.07, 0.74 * d)
        tower(x, z, 0.34 * w, height * 1.15, 0.48 * d)
        if (rng() > 0.51) tower(x, z, 0.009, height * 1.31, 0.009)
      }
      tower(x, z, w, height, d)
      if (i % 4 === 0) tower(x, z, 0.44 * w, height * 1.13, d * 0.53)
      if (i % 9 === 0) tower(x, z, 0.008, height * 1.38, 0.008)
    }
    this.towers = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.ShaderMaterial({
        uniforms: u,
        vertexShader: `
       varying vec3 local,world,N;varying float building;
       void main(){
         vec4 p=instanceMatrix*vec4(position,1.);
         world=p.xyz;
         N=normal;
         local=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))*position;
         building=instanceMatrix[3].x*81.;
         gl_Position=projectionMatrix*modelViewMatrix*p;
       }`,
        fragmentShader: `
       varying vec3 local,world,N;varying float building;
       uniform vec3 hue;uniform float danger,seed,dark,arid;
       ${hash}
       void main(){
        vec3 dusk=mix(.6*hue,vec3(.99,.23,.062),danger);
        float back=1.-smoothstep(-4.,6.,world.z);
        float edge=abs(N.x)>.5?.032:.008;
        vec3 base=vec3(.012,.023,.045)+dusk*(.16*back+.21*back*back+edge+.11*max(N.y,0.));
        vec2 p=vec2(abs(N.x)>.5?local.z:local.x,world.y)*vec2(55.,61.)+building;
        float state=hash(floor(p)+seed);
        vec2 window=abs(fract(p)-.5);
        float frame=step(max(window.x,window.y*1.32),.308);
        float mask=hash(vec2(floor(building),floor(p.y)));
        float lit=frame*step(.46+arid*.37,state)*step(.19,mask)*(1.-abs(N.y));
        vec3 emission=mix(vec3(1.,.76,.49),mix(hue,vec3(.86,.94,1.),.57),step(.53,hash(vec2(floor(building),seed))));
        base+=lit*emission*(.2+.47*state)*(1.-.51*back)*(.63+.4*mask);
        base+=vec3(.94,.16,.026)*max(.0,N.y)*step(.49,hash(vec2(10.,building)))*.35;
        base+=dusk*(.06+.23*danger)*exp(-abs(world.x)*.64)*back;
        gl_FragColor=vec4(base*(1.-dark),1.);
       }`,
      }),
      blocks.length,
    )
    blocks.forEach((m, i) => this.towers.setMatrixAt(i, m))
    const terrain = new T.PlaneGeometry(34, 14, 190, 68)
    terrain.rotateX(-Math.PI * 0.5)
    const p = terrain.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i)
      const value =
        0.21 * sin(x * 1.9 + z * 0.8) +
        0.11 * cos(x * 3.42 + z) +
        0.07 * rng() +
        0.034 * sin(x * 18.31 + z * 3.1)
      const cap = 0.8 + 0.62 * cos(x * 0.56 + look.seed) * cos(z * 0.6)
      p.setXYZ(i, x, (0.44 + value + cap * 0.4) * (barren ? 1.45 : 0.87) - 0.41, z - 9.1)
    }
    terrain.computeVertexNormals()
    this.hills = new T.Mesh(
      terrain,
      new T.ShaderMaterial({
        uniforms: u,
        side: T.DoubleSide,
        vertexShader: `varying vec3 p,N;void main(){p=position;N=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 p,N;uniform vec3 hue;uniform float danger,dark;
      void main(){vec3 sky=mix(hue,vec3(.98,.28,.096),danger);
      float l=clamp(dot(N,normalize(vec3(.31,.63,-.55))),0.,1.);
      float air=.42*smoothstep(2.,15.,-p.z);
      gl_FragColor=vec4((vec3(.02,.033,.056)+sky*(air+.145*l))*(1.-dark),1.);}`,
      }),
    )
    const surface = new T.PlaneGeometry(36, 28)
    surface.rotateX(-Math.PI * 0.5)
    this.water = new T.Mesh(
      surface,
      new T.ShaderMaterial({
        uniforms: u,
        side: T.DoubleSide,
        vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 p;uniform float clock,danger,dark,arid;uniform vec3 hue;
    ${hash}
    void main(){
     float waves=noise(p.xz*vec2(18.,57.)+clock*.17);
     float trail=abs(p.x+waves*.34-.17);
     float beams=noise(vec2(p.x*26.+waves*3.,p.z*1.17));
     float wake=noise(p.xz*vec2(3.5,79.)-clock*.22);
     float bank=smoothstep(.04,.10,abs(p.x-.13*sin(p.z*1.2))-.63-.162*p.z);
     vec3 dusk=mix(hue,vec3(.95,.27,.081),danger);
     vec3 col=vec3(.014,.026,.046)+dusk*(.055+waves*.1+exp(-trail*2.67)*(.087+.38*waves));
     col+=vec3(.98,.70,.46)*pow(beams,6.)*wake*(1.-arid);
     col*=.55+.46*wake;
     col+=dusk*pow(wake,5.)*exp(-trail*1.33)*1.21;
     col=mix(col,vec3(.017,.02,.038)+dusk*(.044*waves+.053*beams),bank);
     col+=dusk*(1.-abs(bank-.5)*2.)*.21;
     gl_FragColor=vec4(col*(1.-dark),1.);
    }`,
      }),
    )
    this.water.position.y = 0.014
    this.root.add(this.towers, this.water, this.hills)
  }
  update(time: number, danger: number, offset: number, extinction: number, height: number) {
    this.uniforms.clock.value = time
    this.uniforms.danger.value = danger
    this.uniforms.dark.value = extinction
    this.root.position.set(-offset * 0.55, -height, 0)
    this.root.visible = extinction < 0.998
  }
  dispose() {
    for (const m of [this.towers, this.water, this.hills]) {
      m.geometry.dispose()
      m.material.dispose()
    }
    this.towers.dispose()
    this.root.removeFromParent()
  }
}
const { pow, sin, abs, cos } = Math
