import {
  LinearMipmapLinearFilter,
  LoadingManager,
  NoColorSpace,
  RepeatWrapping,
  Texture,
  WebGLRenderer,
  TextureLoader,
} from 'three'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'

declare global {
  interface Window {
    __atlas?: Record<string, string>
  }
}
const files = ['earth', 'relief', 'clouds', 'rock', 'pattern', 'milky', 'nebula'] as const
type Maps = Record<(typeof files)[number], Texture>
export type Surface = Pick<Maps, 'earth' | 'relief' | 'clouds'>
const getURL = (url: string) => window.__atlas?.[url.split('/').pop()!] ?? url
function setup(t: Texture, a = 2) {
  t.flipY = false
  t.wrapS = RepeatWrapping
  t.colorSpace = NoColorSpace
  t.anisotropy = a
  t.minFilter = LinearMipmapLinearFilter
  t.needsUpdate = true
  return t
}
/** Only one high-resolution set per scene, shared by the planets near the lens. */
export class Library {
  private manager = new LoadingManager().setURLModifier(getURL)
  private loader = new TextureLoader(this.manager)
  private codec: KTX2Loader
  private cache = new Map<string, Texture>()
  private busy = new Map<string, Promise<Texture>>()
  private failed = new Set<string>()
  private disposed = false
  private lastUse = new Map<string, number>()
  private anisotropy: number
  private max: number
  private now = 0
  maps = {} as Maps
  level = 2
  constructor(private gl: WebGLRenderer) {
    this.anisotropy = Math.min(6, gl.capabilities.getMaxAnisotropy())
    this.max = gl.capabilities.maxTextureSize
    this.codec = new KTX2Loader(this.manager)
      .setTranscoderPath('./space/')
      .setWorkerLimit(2)
      .detectSupport(gl)
  }
  async init(step: () => void) {
    await Promise.all(
      files.map(async (file) => {
        let t = setup(await this.loader.loadAsync('./space/' + file + '.webp'))
        if (this.disposed) {
          t.dispose()
          return
        }
        t.name = file
        this.maps[file] = t
        this.gl.initTexture(t)
        step()
      }),
    )
  }
  getNames(size: number) {
    return ['earth' + size, 'clouds4', 'relief4']
  }
  private request(name: string) {
    if (this.cache.has(name) || this.busy.has(name) || this.failed.has(name)) return
    const job = this.codec
      .loadAsync('./space/' + name + '.ktx2')
      .then((t) => {
        if (this.disposed) {
          t.dispose()
          return t
        }
        t.name = name
        setup(t, this.anisotropy)
        this.gl.initTexture(t)
        this.cache.set(name, t)
        return t
      })
      .catch((error) => {
        this.failed.add(name)
        console.warn('Уровень детализации недоступен, сохранены базовые карты', name, error)
        return this.maps.earth
      })
      .finally(() => {
        this.busy.delete(name)
      })
    this.busy.set(name, job)
  }
  tick(now: number) {
    this.now = now
    this.level = 2
    for (const [name, t] of this.cache)
      if (now - (this.lastUse.get(name) ?? 0) > 10000) {
        t.dispose()
        this.cache.delete(name)
        this.lastUse.delete(name)
      }
  }
  surface(quality: number, near: boolean) {
    if (!near || quality < 2 || this.max < 4096) return this.maps
    const size = quality === 3 && this.max >= 8192 ? 8 : 4
    const names = this.getNames(size)
    names.forEach((name) => {
      this.lastUse.set(name, this.now)
      this.request(name)
    })
    if (!names.every((n) => this.cache.has(n))) return this.maps
    this.level = size
    return {
      earth: this.cache.get(names[0])!,
      clouds: this.cache.get(names[1])!,
      relief: this.cache.get(names[2])!,
    }
  }
  dispose() {
    this.disposed = true
    Object.values(this.maps).forEach((t) => t.dispose())
    this.cache.forEach((t) => t.dispose())
    this.cache.clear()
    this.codec.dispose()
  }
}
