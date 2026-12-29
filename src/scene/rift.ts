import * as T from 'three'
import { random } from './layout'

function riftUniforms() {
  return {
    clock: { value: 0 },
    progress: { value: 0 },
    rupture: { value: 0 },
    rebound: { value: 0 },
    surface: { value: 0 },
    ending: { value: 0 },
    low: { value: 0 },
  }
}
const vertex = `
 varying vec2 v;
 void main(){
  v=position.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const shared = `
 varying vec2 v;
 uniform float clock,progress,rupture,rebound,surface,ending,low;
 float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
 }
 float n(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
 }
 float fold(vec2 p) {
  float a=.52*n(p)+.26*n(2.23*p)+.13*n(4.64*p)+.064*n(10.6*p);
  if(low<.5) a+=.03*n(p*23.);
  return a-.5;
 }
`
const behind =
  shared +
  `
 void main(){
  vec2 uv=v;
  float radius=length(uv);
  float age=progress;
  float turn=clock*.12;
  float surge=smoothstep(.33,.93,age);
  vec3 ember=mix(vec3(.96,.18,.064),vec3(1.,.44,.136),surge);
  vec3 hue=mix(vec3(.44,.32,.89),ember,smoothstep(.0,.44,age));
  hue=mix(hue,vec3(.1,.71,1.),rebound);
  float air=fold(vec2(uv.x*.68-turn,uv.y*.46+turn*.52));
  float cloud=fold(vec2(uv.x*.83+air*.95,uv.y*.68+turn+air*2.5));
  if(surface>.5){
    float horizon=abs(uv.y+1.0+air*.64);
    vec3 sky=mix(vec3(.2,.43,.68),vec3(1.,.229,.083),smoothstep(.0,.75,age));
    sky=mix(sky,vec3(.13,.58,.86),rebound);
    vec3 col=sky*(.026+.34*exp(-horizon*1.63)+.27*max(.0,cloud));
    col+=sky*exp(-horizon*3.)*.17;
    col+=vec3(.91,.55,.36)*.125*exp(-horizon*3.);
    gl_FragColor=vec4(col,1.-smoothstep(.02,1.,ending));
    return;
  }
  float haze=pow(clamp(.37+cloud+air*.97,0.,1.),1.5);
  float curve=sin(1.7*uv.y+turn)*.088+uv.y*.093;
  float x=uv.x-curve;
  float depth=1.-smoothstep(1.1,3.86,abs(uv.y));
  float width=.37+.32*age;
  float spine=abs(x-(.61+width)*air-.48*cloud);
  float rift=exp(-spine*5.8)+1.76*exp(-spine*62.);
  float strand=abs(x*.87+.51*air+.38*cloud+.064*cos(uv.y*7.-turn));
  float arc=(exp(-strand*195.)+.36*exp(-strand*38.))*(.42+surge);
  float envelope=abs(x+.24*air);
  vec3 gas=hue*(.075+haze*.51)*exp(-radius*.39);
  gas+=mix(hue,vec3(1.,.66,.52),.43)*(rift*.49+arc)*depth;
  gas+=hue*(.097+haze+surge*.59)*exp(-envelope*2.2)*depth;
  float ringLength=1.+.96*surge+.144*air;
  float ring=abs(length(uv*vec2(1.48,.88))-ringLength);
  gas+=hue*(.112*exp(-ring*37.)+.083*exp(-ring*5.3))*depth;
  gas*=.72+.46*age;
  gl_FragColor=vec4(gas,(1.-ending*.9)*(1.-smoothstep(5.,8.,radius)));
 }`
const ahead =
  shared +
  `
 void main(){
  float d=length(v);
  float wave=abs(d-4.35*rupture);
  float edge=abs(d-4.83*rebound);
  float flash=4.*rupture*(1.-rupture);
  float recoil=4.*rebound*(1.-rebound);
  float proximity=smoothstep(.28,.96,progress);
  float streak=abs(v.y-.048*v.x);
  float flare=exp(-streak*53.-abs(v.x)*.97)+.35*exp(-streak*8.-abs(v.x)*.68);
  vec3 hue=mix(vec3(1.,.22,.069),vec3(1.,.67,.25),proximity);
  vec3 col=(flare*.49+exp(-d*2.32)*.73)*hue*(.06+proximity)*(1.-max(ending,rebound));
  col+=vec3(.58,.86,1.)*(recoil*exp(-edge*13.)+recoil*.76*exp(-d*1.84));
  col+=vec3(1.,.66,.3)*(exp(-wave*22.)+.45*exp(-wave*3.)+exp(-d*.86)*1.37)*flash;
  if(surface>.5) col+=hue*(.087+.12*proximity)*exp(-abs(v.y+.91)*2.3)*(1.-ending);
  gl_FragColor=vec4(col,1.);
 }`
export class Rift {
  root = new T.Group()
  u = riftUniforms()
  private make(fs: string) {
    return new T.Mesh(
      new T.PlaneGeometry(22, 18),
      new T.ShaderMaterial({
        uniforms: this.u,
        vertexShader: vertex,
        fragmentShader: fs,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
  }
  private backdrop = this.make(behind)
  private bloom = this.make(ahead)
  constructor() {
    this.backdrop.renderOrder = -3
    this.bloom.renderOrder = 4
    this.root.add(this.backdrop, this.bloom)
  }
  update(
    t: number,
    progress: number,
    rupture: number,
    rebound: number,
    surface: boolean,
    ending: number,
    level: number,
  ) {
    const u = this.u
    u.clock.value = t
    u.progress.value = progress
    u.rupture.value = rupture
    u.rebound.value = rebound
    u.surface.value = Number(surface)
    u.ending.value = ending
    u.low.value = Number(level < 2)
    // In the ground view the glow is atmospheric haze in front of the
    // largest apparent globe. The orbital rift belongs behind both globes.
    this.backdrop.position.z = surface ? 2.18 : -2.9
    this.bloom.position.z = surface ? 1.9 : 2.62
  }
  dispose() {
    for (const plane of [this.backdrop, this.bloom]) {
      plane.geometry.dispose()
      plane.material.dispose()
    }
    this.root.removeFromParent()
  }
}

export function fragments(seed: number) {
  const rng = random(seed),
    count = 1100
  const shape = new T.IcosahedronGeometry(1, 0)
  const track = new Float32Array(count * 4),
    pivot = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2,
      s = rng() * 2 - 1,
      b = Math.sqrt(1 - s * s)
    track.set([Math.cos(a) * b, Math.sin(a) * b, s, rng()], i * 4)
    pivot.set([rng(), rng(), rng(), rng()], i * 4)
  }
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', shape.getAttribute('position'))
  g.setAttribute('normal', shape.getAttribute('normal'))
  g.setAttribute('travel', new T.InstancedBufferAttribute(track, 4))
  g.setAttribute('pivot', new T.InstancedBufferAttribute(pivot, 4))
  g.instanceCount = count
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { burst: { value: 0 } },
    vertexShader: `
    uniform float burst;
    attribute vec4 pivot,travel;
    varying vec4 heat;
    void main(){
     vec3 axis=normalize(pivot.xyz-.5);
     float age=burst;
     float a=age*11.*(pivot.w+.4)+pivot.y*6.28;
     float dist=.91+age*(.23+4.89*travel.w)+.12*age*age;
     vec3 dir=travel.xyz;
     vec3 p=position*vec3(.68,pivot.y+.21,1.);
     vec3 spun=p*cos(a)+cross(axis,p)*sin(a)+axis*dot(axis,p)*(1.-cos(a));
     vec3 center=dir*dist+axis*age*age*.35;
     float size=.006+.049*pow(pivot.w,6.);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(center+spun*size,1.);
     float light=max(0.,dot(normal,-dir))*.53;
     float lava=(1.-age*.61)*(.23+pivot.w)*(1.1-pivot.z*.64);
     heat=vec4(vec3(.27,.15,.12)*light+vec3(1.,.27,.032)*lava+pow(lava,4.)*vec3(.72,.55,.19),smoothstep(0.,.11,age));
    }`,
    fragmentShader: 'varying vec4 heat;void main(){gl_FragColor=heat;}',
  })
  const mesh = new T.Mesh(g, m)
  mesh.frustumCulled = false
  return mesh
}
