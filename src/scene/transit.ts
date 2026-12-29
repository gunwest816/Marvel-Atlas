import * as T from 'three'

// A curved corridor in angular / inverse-radius coordinates. A travelling
// aperture hides the change of reference frame between independent worlds.
const tunnel = `
varying vec2 coord;
uniform float progress, aspect;
uniform vec2 focal;
uniform vec3 colorA,colorB;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float n(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float fog(vec2 p){
 return n(p)*.48+n(p*2.11)*.27+n(p*4.22)*.15+n(p*8.92)*.075+n(p*19.52)*.025;
}
float stars(float a,float z,float bins,float speed){
 vec2 uv=vec2(a*bins,z*speed);
 vec2 id=floor(uv);
 vec2 delta=fract(uv)-.5;
 float r=hash(id+3.);
 float line=abs(delta.x-(r-.5)*.6);
 float width=.015+min(.095,.28*fwidth(uv.x));
 return smoothstep(.65,.99,hash(id))*(1.-smoothstep(.005,width,line))*exp(-abs(delta.y)*8.);
}
void main(){
 float t=progress;
 vec2 uv=coord-focal;
 uv.x*=aspect;
 float rad=max(.0001,length(uv));
 float speed=smoothstep(.0,.44,t)*(1.-smoothstep(.61,1.,t));
 float travel=t*4.3+speed*.7;
 float z=.127/(.024+rad);
 uv+=rad*vec2(.075*sin(4.*z+t*8.),.11*cos(1.37*z+t*11.))*speed;
 float a=atan(uv.y,uv.x)/6.283185;
 float spiral=a+.043*z-.15*speed;
 vec2 polar=vec2(cos(6.283185*spiral),sin(6.283185*spiral));
 vec2 p=polar*(3.6+.55*sin(6.*z+travel))+vec2(z+travel*.63, t*2.);
 float filaments=fog(p);
 float density=fog(p*1.35+vec2(filaments,1.-filaments)*1.9);
 float stream=stars(a,z+travel,358.,.74)+stars(a,z*.7+travel*1.26,136.,1.26);
 float vein=pow(1.-min(1.,abs(density-.58)*5.),6.);
 float dust=pow(clamp((density-.24)*1.43,0.,1.),2.);
 float beam=pow(smoothstep(.33,.83,n(polar*9.3+t*2.+z*.5)),4.);
 vec3 hue=mix(colorA,colorB,smoothstep(.29,.75,t));
 vec3 secondary=mix(vec3(.20,.33,.91),vec3(.92,.22,.07),smoothstep(-.25,.5,polar.x+.5*density));
 vec3 base=mix(hue,secondary,.38);
 vec3 rgb=vec3(.008,.009,.025)+base*(.038+dust*1.09+.25*beam+.145*vein);
 rgb+=mix(hue,vec3(1.),.63)*stream*1.65;
 float rim=.035+.53*pow(abs(t-.456)*2.4,2.);
 float wave=abs(rad-rim*(1.+(density-.5)*.16));
 rgb*=smoothstep(.0,rim*.93,rad);
 rgb+=mix(hue,vec3(1.),.3)*(.53*exp(-wave*125.)+.35*exp(-wave*16.))*(.38+.9*density);
 rgb+=hue*exp(-rad*5.)*.52*speed;
 float edge=smoothstep(.01,.9,t/.26)*(1.-smoothstep(.68,.95,t));
 float entry=smoothstep(.0,.165,t)*(1.-smoothstep(.73,.96,t));
 float gate=mix(smoothstep(rim*.5,rim*1.2,rad),1.,smoothstep(.17,.238,t)*(1.-smoothstep(.61,.74,t)));
 gl_FragColor=vec4(rgb,gate*max(edge,entry*.84));
}`
export class Transit {
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private uniforms = {
    progress: { value: 0 },
    aspect: { value: 1 },
    focal: { value: new T.Vector2() },
    colorA: { value: new T.Color() },
    colorB: { value: new T.Color() },
  }
  private quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position,1.);}',
      fragmentShader: tunnel,
      uniforms: this.uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  )
  constructor() {
    this.quad.frustumCulled = false
  }
  set(from: string, to: string) {
    this.uniforms.colorA.value.set(from).convertLinearToSRGB()
    this.uniforms.colorB.value.set(to).convertLinearToSRGB()
  }
  draw(gl: T.WebGLRenderer, p: number, x: number, y: number) {
    const u = this.uniforms
    u.aspect.value = gl.domElement.width / gl.domElement.height
    u.progress.value = p
    const bend = Math.sin(p * Math.PI) ** 2
    u.focal.value.set(
      T.MathUtils.lerp(x, 0.5 + 0.1 * Math.sin(p * 6.28), bend),
      T.MathUtils.lerp(1 - y, 0.51 + Math.sin(p * 10) * 0.075, bend),
    )
    const auto = gl.autoClear
    gl.autoClear = false
    gl.render(this.quad, this.camera)
    gl.autoClear = auto
  }
  dispose() {
    this.quad.material.dispose()
    this.quad.geometry.dispose()
  }
}
