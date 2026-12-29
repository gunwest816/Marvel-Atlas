import * as T from 'three'
// The shaders work in display-referred RGB. Isolate highlights at quarter resolution,
// blur them in two directions and composite once. No per-planet frame buffers.
const vert = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,1.);}`
const frag = `varying vec2 vUv;uniform sampler2D frame;uniform sampler2D blurred;uniform vec2 pixel;
vec3 crossBlur(sampler2D map,vec2 d){
 vec3 average=texture2D(map,vUv).rgb*.227;
 average+=.3162*(texture2D(map,vUv-1.3846*d).rgb+texture2D(map,vUv+1.3846*d).rgb);
 average+=.0703*(texture2D(map,vUv-3.2307*d).rgb+texture2D(map,vUv+3.2307*d).rgb);
 return average;
}
`
const isolate =
  frag +
  `
void main(){
 vec3 c=texture2D(frame,vUv+pixel).rgb+texture2D(frame,vUv-pixel).rgb;
 c+=texture2D(frame,vUv+vec2(-pixel.x,pixel.y)).rgb+texture2D(frame,vUv+vec2(pixel.x,-pixel.y)).rgb;
 c*=.25;float y=max(max(c.r,c.g),c.b);
 gl_FragColor=vec4(c*smoothstep(.41,.95,y),1.);
}`
const horizontal = frag + `void main(){gl_FragColor=vec4(crossBlur(blurred,vec2(5.6*pixel.x,0.)),1.);}`
const final =
  frag +
  `void main(){
 vec3 c=texture2D(frame,vUv).rgb;
 vec3 b=crossBlur(blurred,vec2(0.,5.6*pixel.y));
 vec2 uv=vUv-.5;
 c+=.235*b;
 c*=1.027-.27*dot(uv,uv);
 c=mix(c,c*c*(3.-2.*c),.066);
 gl_FragColor=vec4(c,1.);
}`
export class Film {
  private world = new T.WebGLRenderTarget(1, 1, { samples: 2 })
  private a = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  private b = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  private uniforms = {
    frame: { value: this.world.texture },
    blurred: { value: this.a.texture },
    pixel: { value: new T.Vector2() },
  }
  private mats = [isolate, horizontal, final].map(
    (fragmentShader) =>
      new T.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: vert,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      }),
  )
  private mesh = new T.Mesh(new T.PlaneGeometry(2, 2), this.mats[0])
  private lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  constructor() {
    this.mesh.frustumCulled = false
  }
  draw(gl: T.WebGLRenderer, scene: T.Scene, cam: T.PerspectiveCamera, use: boolean) {
    if (!use) {
      gl.render(scene, cam)
      return
    }
    const { width: w, height: h } = gl.domElement
    if (this.world.width !== w || this.world.height !== h) {
      this.world.setSize(w, h)
      this.a.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
      this.b.setSize(this.a.width, this.a.height)
      this.uniforms.pixel.value.set(1 / w, 1 / h)
    }
    gl.setRenderTarget(this.world)
    gl.render(scene, cam)
    for (let i = 0; i < 3; i++) {
      this.mesh.material = this.mats[i]
      this.uniforms.blurred.value = i === 1 ? this.a.texture : this.b.texture
      gl.setRenderTarget(i === 0 ? this.a : i === 1 ? this.b : null)
      gl.render(this.mesh, this.lens)
    }
  }
  dispose() {
    this.world.dispose()
    this.a.dispose()
    this.b.dispose()
    this.mesh.geometry.dispose()
    this.mats.forEach((m) => m.dispose())
  }
}
