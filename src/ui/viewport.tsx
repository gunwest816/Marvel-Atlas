import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Minus, Plus, LocateFixed } from 'lucide-react'
import { IconBtn } from './common'
import { resetView, type StudyModel } from '../scene/lens'

const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))

export function adjustCamera(v: StudyModel, x: number, y: number, scale: number) {
  v.yaw += x
  v.pitch = clamp(v.pitch + y, -1.23, 1.23)
  v.zoom = clamp(v.zoom * scale, 0.61, v.chart ? 1.65 : 1.52)
}

export function Viewport({
  v,
  children,
  flat,
  hint,
}: {
  v: StudyModel
  children: ReactNode
  flat: boolean
  hint: string
}) {
  const surface = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  useLayoutEffect(() => {
    const el = surface.current!
    const resize = () => {
      const { left, top, width, height } = el.getBoundingClientRect()
      v.viewport = { left, top, width, height }
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    window.addEventListener('resize', resize)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [v])
  return (
    <div
      className={'study-space' + (flat ? ' flat' : '')}
      ref={surface}
      onWheel={(e) => {
        if (!flat) adjustCamera(v, 0, 0, Math.exp(-clamp(e.deltaY, -260, 260) * 0.0015))
      }}
      onPointerDown={(e) => {
        if (flat || (e.target as HTMLElement).closest('button,select,a,input')) return
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const here = pointers.current.get(e.pointerId)
        if (!here) return
        const other = [...pointers.current.values()].find((p) => p !== here)
        const x = e.clientX,
          y = e.clientY
        if (other) {
          const a = Math.hypot(here.x - other.x, here.y - other.y),
            b = Math.hypot(x - other.x, y - other.y)
          if (a > 5) adjustCamera(v, 0, 0, b / a)
        } else {
          const factor = 3.36 / Math.max(240, Math.min(v.viewport.width, v.viewport.height))
          adjustCamera(v, (x - here.x) * factor, (y - here.y) * factor, 1)
        }
        here.x = x
        here.y = y
      }}
      onLostPointerCapture={(e) => pointers.current.delete(e.pointerId)}
      onPointerUp={(e) => pointers.current.delete(e.pointerId)}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
    >
      {children}
      {!flat && (
        <div className="study-camera">
          <div>
            <IconBtn label="Приблизить схему" onClick={() => adjustCamera(v, 0, 0, 1.17)}>
              <Plus size={16} />
            </IconBtn>
            <IconBtn label="Отдалить схему" onClick={() => adjustCamera(v, 0, 0, 1 / 1.17)}>
              <Minus size={16} />
            </IconBtn>
            <IconBtn label="Сбросить ракурс" onClick={() => resetView(v)}>
              <LocateFixed size={16} />
            </IconBtn>
          </div>
          <span>{hint}</span>
        </div>
      )}
    </div>
  )
}
