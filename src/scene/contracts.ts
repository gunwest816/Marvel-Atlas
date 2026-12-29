export type Style =
  | 'earth'
  | 'ash'
  | 'plasma'
  | 'future'
  | 'frost'
  | 'desert'
  | 'magic'
  | 'noir'
  | 'venom'
  | 'shards'
  | 'retrofuture'
  | 'gilded'
  | 'poison'
  | 'ink'
  | 'iron'
export interface Appearance {
  style: Style
  tint: string
  seed: number
  view?: [number, number, number]
  decoration?: 'stations' | 'debris' | 'glyph' | 'rift'
  longitude?: number
  tilt?: number
  art: string
}
export interface Body {
  id: string
  appearance?: Appearance
}
export type SceneLink = { from: string; to: string; kind: string }
export type Mode = 'explore' | 'map' | 'variants' | 'detail' | 'compare'
export type Settings = {
  quality: number
  flight: number
  reduced: boolean
  labels: boolean
  streams: boolean
  dust: boolean
  spoilers: boolean
  fps: boolean
}
export const defaults: Settings = {
  quality: 2,
  flight: 2,
  reduced: false,
  labels: true,
  streams: true,
  dust: true,
  spoilers: false,
  fps: false,
}
export type SceneState = {
  mode: Mode
  anchor?: string | null
  target: string | null
  pair: [string, string]
  matches: string[] | null
  edges: SceneLink[]
  settings: Settings
  immersive: boolean
  reading: boolean
  pauseControls: boolean
  bookOpen?: boolean
}
export type Projected = {
  id: string
  x: number
  y: number
  r: number
  visible: boolean
  z: number
  dim: number
}
export type Hooks = {
  load: (n: number, total: number) => void
  select: (id: string) => void
  hover: (id: string | null) => void
  frame: (points: Projected[], progress: number, scale: number) => void
  stats: (fps: number, dpr: number, level: number) => void
}
