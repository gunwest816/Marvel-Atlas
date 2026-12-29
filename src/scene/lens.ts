export type Section = 'cosmos' | 'entities' | 'incursion'
export type Lens = { section: Section; id?: string; pair?: [string, string] }
export type Form =
  | 'network'
  | 'hourglass'
  | 'shell'
  | 'spiral'
  | 'stream'
  | 'gateway'
  | 'prism'
  | 'infinity'
  | 'tree'
  | 'balance'
  | 'void'
  | 'crown'
  | 'twin'
  | 'flare'
  | 'phoenix'
  | 'core'
export type Outcome = 'collision' | 'repulse' | 'first' | 'second'
export type Vantage = 'orbit' | 'first' | 'second'
export type Diagram = {
  id: string
  tint: string
  form: Form
  satellites: { id: string; tint: string }[]
}
export type ScreenNode = { x: number; y: number; radius: number; depth: number }
export type Viewport = { left: number; top: number; width: number; height: number }
export type StudyModel = {
  viewport: Viewport
  chart: Diagram | null
  pair: [string, string]
  vantage: Vantage
  outcome: Outcome
  progress: number
  paused: boolean
  yaw: number
  pitch: number
  zoom: number
  plot: (nodes: ScreenNode[]) => void
}
export function createStudy(): StudyModel {
  return {
    viewport: { left: 0, top: 0, width: 1, height: 1 },
    chart: null,
    pair: ['616', '1610'],
    vantage: 'orbit',
    outcome: 'collision',
    progress: 0,
    paused: false,
    yaw: 0,
    pitch: 0,
    zoom: 1,
    plot: () => {},
  }
}
export function resetView(view: StudyModel) {
  view.yaw = 0
  view.pitch = 0
  view.zoom = 1
}
