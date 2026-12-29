import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { random } from './layout'
import type { Appearance } from './contracts'
import { color3 } from './materials'

const vertex = `
varying vec3 p,N,E,L;
varying vec2 surface;
void main(){
 vec4 local=vec4(position,1.);
 vec3 n=normal;
 #ifdef USE_INSTANCING
   local=instanceMatrix*local;
   n=mat3(instanceMatrix)*n;
 #endif
 p=local.xyz;L=normalMatrix*p;
 vec4 mv=modelViewMatrix*local;
 vec3 origin=modelViewMatrix[3].xyz;
 E=-vec3(mv.xy-origin.xy,mv.z);
 mv.xy+=(mv.z-origin.z)*origin.xy/min(origin.z,-.2);
 N=normalMatrix*n;
 surface=uv;
 gl_Position=projectionMatrix*mv;
}
`
const primary = `
varying vec3 p,N,E,L;
varying vec2 surface;
uniform vec3 accent;
uniform float clock,shine;
`
function effect(look: Appearance, fs: string, add = false) {
  return new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, shine: { value: 1 }, accent: { value: color3(look.tint) } },
    vertexShader: vertex,
    fragmentShader: primary + fs,
    transparent: add,
    depthWrite: !add,
    side: add ? T.DoubleSide : T.FrontSide,
    blending: add ? T.AdditiveBlending : T.NormalBlending,
  })
}

/** Volumetric-looking filaments are actual curved meshes, with tapered tips. */
export function tendrils(look: Appearance) {
  const rand = random(170 + look.seed),
    parts: T.BufferGeometry[] = []
  for (let i = 0; i < 19; i++) {
    const a = rand() * Math.PI * 2,
      z = rand() * 2 - 1
    const dir = new T.Vector3(Math.sin(a) * Math.sqrt(1 - z * z), z, Math.cos(a) * Math.sqrt(1 - z * z))
    const dx = new T.Vector3().crossVectors(dir, new T.Vector3(0, 1, 0)).normalize()
    const dy = new T.Vector3().crossVectors(dx, dir)
    const s = 0.37 + rand() * 0.45,
      twist = rand() < 0.5 ? -1 : 1
    const base = dir.clone().multiplyScalar(0.945)
    const pts = [base]
    const high = 0.093 + rand() * 0.16
    for (let j = 1; j <= 5; j++) {
      const t = j * 0.2
      const v = dir
        .clone()
        .addScaledVector(dx, s * t)
        .addScaledVector(dy, twist * (Math.sin(t * 7.7) * 0.132 + t * 0.21))
      pts.push(v.normalize().multiplyScalar(0.96 + high * Math.sin(t * 2.75)))
    }
    const curve = new T.CatmullRomCurve3(pts)
    const tube = new T.TubeGeometry(curve, 42, 0.012 + 0.029 * rand(), 8, false)
    const v = tube.getAttribute('position'),
      c = new T.Vector3(),
      point = new T.Vector3()
    for (let j = 0; j <= 42; j++) {
      const t = j / 42
      curve.getPointAt(t, c)
      for (let k = 0; k <= 8; k++) {
        const id = j * 9 + k
        point.fromBufferAttribute(v, id).lerp(c, Math.pow(t, 0.67))
        v.setXYZ(id, point.x, point.y, point.z)
      }
    }
    parts.push(tube)
  }
  const geometry = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return new T.Mesh(
    geometry,
    effect(
      look,
      `
 void main(){
   vec3 n=normalize(N),e=normalize(E);
   float f=pow(1.-max(0.,dot(n,e)),3.5);
   vec3 halfV=normalize(e+normalize(vec3(-.62,.58,.35)));
   float s=pow(max(dot(n,halfV),0.),47.);
   float pulse=.5+.5*cos(clock*1.3-surface.x*14.+p.x*20.);
   vec3 sheen=accent*(.018+.43*f+.044*pulse)+s*vec3(.54,.79,1.);
   gl_FragColor=vec4(sheen*shine,1.);
 }
 `,
    ),
  )
}
export function field(look: Appearance) {
  const spell = look.decoration === 'glyph'
  const geo = new T.RingGeometry(1.09, 1.41, 192, 2)
  geo.rotateX(Math.PI * 0.5)
  const m = effect(
    look,
    `
 float band(float x,float w){return 1.-smoothstep(0.,w+fwidth(x),abs(x));}
 void main(){
  float a=atan(p.z,p.x);
  float r=length(p.xz);
  float h=0.;
  ` +
      (spell
        ? `
  float arc=fract((a+3.14159)*16./3.14159);
  float scroll=.5+.5*cos(a*12.-clock*.88);
  h+=.73*band(r-1.154,.0045)+.82*band(r-1.354,.004);
  h+=.51*band(r-1.322,.003)+.45*band(r-1.127,.003);
  float b=abs(fract(a*1.90986)-.5);
  h+=.72*band(r-1.281+b*.196,.005);
  h+=.72*band(r-1.19-b*.202,.005);
  h+=.5*band(r-1.248,.012)*band(b-.22,.064);
  h+=band(arc-.5,.047)*band(r-1.38,.019);
  h*=.53+scroll*.48;
  `
        : `
  float t=sin(a*11.+sin(a*55.+clock*1.3))*cos(a*6.-clock);
  float delta=r-1.23-.052*t;
  float fade=pow(.5+.5*cos(a*3.+clock*.53),1.5);
  h+=(.39*band(delta,.035)+.94*band(delta,.005))*fade;
  h+=.67*band(r-1.257+.025*sin(a*83.+clock),.004)*(.5+.5*sin(a*5.+clock*.76));
  `) +
      `
  gl_FragColor=vec4(accent*(.75+.39*h),shine*h);
 }
 `,
    true,
  )
  return new T.Mesh(geo, m)
}
export function asteroids(look: Appearance, rock: T.Texture, count: number) {
  const geo = new T.IcosahedronGeometry(1, 1)
  const pos = geo.attributes.position
  const q = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    q.fromBufferAttribute(pos, i)
    const b =
      0.96 +
      0.12 * Math.sin(4.8 * q.x + q.y) * Math.cos(7 * q.z - 3 * q.y) +
      0.071 * Math.cos(15 * q.z + 16 * q.x)
    q.multiplyScalar(b)
    pos.setXYZ(i, q.x, q.y, q.z)
  }
  geo.computeVertexNormals()
  const m = effect(
    look,
    `
 uniform sampler2D rock;
 void main(){
  vec3 n=normalize(N),e=normalize(E);
  vec3 crust=texture2D(rock,surface).rgb;
  float h=dot(crust,vec3(.31,.59,.10));
  float sun=clamp(dot(n,normalize(vec3(-.62,.56,.37))),0.,1.);
  vec3 light=normalize(-L);
  float lava=pow(max(0.,dot(light,n)),1.17);
  float f=pow(1.-max(0.,dot(n,e)),3.);
  vec3 c=vec3(.82,.72,.64)*(.067+sun*.56)*(h+.12);
  c+=mix(accent,vec3(1.,.2,.012),.48)*(.82*lava*(.35+h)+f*.10);
  gl_FragColor=vec4(c*shine,1.);
 }
 `,
  )
  m.uniforms.rock = { value: rock }
  return new T.InstancedMesh(geo, m, count)
}
