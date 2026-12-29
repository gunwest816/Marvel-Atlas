import * as T from 'three'
import { random } from './layout'

// A periodic density field shared by the whole sky. Store the octaves once,
// then integrate a small number of samples per sight line on high settings.
export function nebulaVolume() {
  const side = 64,
    size = side ** 3
  const field = new Float32Array(size)
  const noise = new Float32Array(size)
  const rng = random(34622)
  let weight = 0.53
  for (let tiles = 4; tiles <= side; tiles *= 2) {
    const step = tiles / side
    const mask = tiles - 1
    for (let i = 0; i < tiles ** 3; i++) noise[i] = rng()
    let n = 0
    for (let z = 0; z < side; z++) {
      const a = z * step,
        k = a | 0
      const fz = (a - k) ** 2 * (3 - 2 * (a - k)),
        z0 = k * tiles * tiles,
        z1 = ((k + 1) & mask) * tiles * tiles
      for (let y = 0; y < side; y++) {
        const b = y * step,
          j = b | 0
        const fy = (b - j) ** 2 * (3 - 2 * (b - j)),
          y0 = j * tiles,
          y1 = ((j + 1) & mask) * tiles
        for (let x = 0; x < side; x++) {
          const c = x * step,
            i = c | 0,
            r = (i + 1) & mask
          const fx = (c - i) ** 2 * (3 - 2 * (c - i))
          const l0 = noise[z0 + y0 + i] * (1 - fx) + noise[z0 + y0 + r] * fx
          const l1 = noise[z0 + y1 + i] * (1 - fx) + noise[z0 + y1 + r] * fx
          const h0 = noise[z1 + y0 + i] * (1 - fx) + noise[z1 + y0 + r] * fx
          const h1 = noise[z1 + y1 + i] * (1 - fx) + noise[z1 + y1 + r] * fx
          field[n++] += weight * ((l0 * (1 - fy) + l1 * fy) * (1 - fz) + (h0 * (1 - fy) + h1 * fy) * fz)
        }
      }
    }
    weight *= 0.48
  }
  const texture = new T.Data3DTexture(
    Uint8Array.from(field, (x) => Math.min(255, 255 * x)),
    side,
    side,
    side,
  )
  texture.format = T.RedFormat
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.wrapS = texture.wrapT = texture.wrapR = T.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

export const integrateGas = `
 uniform highp sampler3D densityMap;
 uniform float density;
 vec3 cloudLayer(vec3 base, vec3 d,vec3 eye, float time) {
  if(density<.01) return base;
  // A broad luminous arm and its dark, closer dust lane.
  float side=d.y-.31*d.x+.058+.067*sin(d.x*8.+d.z*3.);
  float arm=1.-smoothstep(.025,.34,abs(side));
  if(arm<.005)return base;
  vec3 seed=d*1.26+eye*.0027+vec3(0.,time*.00043,.0);
  vec3 lightColor=mix(vec3(.131,.424,.97),vec3(1.,.258,.109),smoothstep(.06,.54,d.x*.86+d.y*.52));
  float optical=0.,fog=0.,stream=0.;
  float cut=textureLod(densityMap,seed*1.67,0.).r;
  for(int i=0;i<8;i++){
   float z=float(i)*.125;
   vec3 uv=seed+d*(.062+z*.457)+vec3(0.,(cut-.5)*.143,0.);
   float grains=textureLod(densityMap,uv*2.923,0.).r;
   float value=textureLod(densityMap,uv,0.).r+.33*(grains-.46);
   float ridge=abs(value-.54);
   float distanceFalloff=1.-abs(z-.5)*1.62;
   float alpha=smoothstep(.41,.78,value)*distanceFalloff*arm;
   optical+=alpha*.09;
   stream+=exp(-ridge*62.)*grains*distanceFalloff*.18;
   fog+=alpha*distanceFalloff*(1.-optical);
  }
  float dust=pow(smoothstep(.4,.75,cut),1.55)*arm;
  vec3 gas=lightColor*(fog*.044+stream*.15)*arm;
  gas+=vec3(.33,.20,.49)*arm*stream*(1.-arm)*.42;
  return base*(1.-dust*.49*density)+gas*density;
 }
`
