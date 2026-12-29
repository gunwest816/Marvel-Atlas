import { createContext, useContext, useState, type ReactNode } from 'react'
import { ArrowUpRight, X, EyeOff, Star, ChevronRight, ArrowLeft } from 'lucide-react'
import {
  code,
  index,
  looks,
  media,
  statuses,
  type Edge,
  type Mention,
  type Variant,
  type World,
} from '../atlas'
import type { Journey } from '../journey'
import type { Journal } from '../journal'
import type { Lens } from '../scene/lens'
import type { Settings } from '../scene/contracts'

export interface Actions {
  journey: Journey
  study: (lens: Lens) => void
  renderCover: (id: string, canvas: HTMLCanvasElement) => void
  open: (id: string, tab?: number, item?: Variant) => void
  close: () => void
  map: (id: string) => void
  compare: (id?: string, second?: string) => void
  variant: (v: Variant) => void
  favorite: (id: string) => void
  favorites: string[]
  visited: string[]
  mergeJournal: (data: Journal) => void
  prefs: Settings
  settings: (p: Partial<Settings>) => void
}
export const Context = createContext<Actions>(null!)
export const useAtlas = () => useContext(Context)

export function Brand() {
  return (
    <span className="brand" lang="en" aria-label="Marvel Multiverse Extended">
      <svg viewBox="0 0 104 42" width="104" height="42" aria-hidden="true">
        <rect width="104" height="42" fill="#e62429" />
        <g fill="white" fillRule="evenodd">
          <path d="M3 38V4H11L14 21L17 4H24V38H18.5V20L16 38H11L8.5 20V38Z" />
          <path d="M23 38L27.7 4H36.7L41 38H34.6L34 31.6H29.9L29.3 38ZM30.4 26H33.6L32 10Z" />
          <path d="M40 38V4H48.8C54 4 56 7 56 12.8V17Q56 22 52.5 23.2L57 38H50L46.6 24.7V38ZM46.6 9.5V19H48C50.7 19 50.7 9.5 48 9.5Z" />
          <path d="M54.5 4H61L63.7 26L66.3 4H72.7L67.8 38H59.3Z" />
          <path d="M72 4H85.5V10H78.6V17.7H85.1V23.7H78.6V32H85.5V38H72Z" />
          <path d="M87 4H93.5V32H101V38H87Z" />
        </g>
      </svg>
      <span>
        MULTIVERSE<small>EXTENDED</small>
      </span>
    </span>
  )
}
export function IconBtn({
  label,
  children,
  onClick,
  active = false,
  extra = '',
  disabled = false,
}: {
  label: string
  children: ReactNode
  onClick: () => void
  active?: boolean
  extra?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={'icon-btn ' + extra + (active ? ' selected' : '')}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
export function Switch({
  value,
  label,
  info,
  change,
}: {
  value: boolean
  label: string
  info?: string
  change: (x: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      className="switch-row"
      onClick={() => change(!value)}
    >
      <span>
        {label}
        {info && <small>{info}</small>}
      </span>
      <i className="toggle">
        <b />
      </i>
    </button>
  )
}
export function Favorite({ id }: { id: string }) {
  const { favorites, favorite } = useAtlas(),
    on = favorites.includes(id)
  return (
    <IconBtn
      label={on ? 'Убрать из избранного' : 'В избранное'}
      active={on}
      extra="star-btn"
      onClick={() => favorite(id)}
    >
      <Star size={19} fill={on ? 'currentColor' : 'none'} />
    </IconBtn>
  )
}
export function Close({ onClick }: { onClick: () => void }) {
  return (
    <IconBtn label="Закрыть" onClick={onClick}>
      <X size={20} />
    </IconBtn>
  )
}
export function WorldRow({
  world: w,
  hint,
  onClick,
  selected,
  extra,
}: {
  world: World
  hint?: string
  onClick?: (id: string) => void
  selected?: boolean
  extra?: ReactNode
}) {
  const { open, visited, favorites } = useAtlas()
  return (
    <button
      className={'world-row' + (selected ? ' mark' : '')}
      type="button"
      onClick={() => (onClick ? onClick(w.id) : open(w.id))}
    >
      <i className="color-dash" style={{ background: looks[w.id]?.tint || '#79bfff' }} />
      <span>
        <b>{code(w.id)}</b>
        <small>{w.types.map((t) => media[t]).join(' · ')}</small>
      </span>
      <span>
        {w.short}
        {hint && hint !== w.short && <small>{hint}</small>}
      </span>
      {extra ??
        (favorites.includes(w.id) ? (
          <Star size={14} color="var(--gold)" fill="currentColor" />
        ) : visited.includes(w.id) ? (
          <span className="visited-mark" title="Изучено" />
        ) : (
          <ChevronRight size={15} />
        ))}
    </button>
  )
}
export function Status({ w }: { w: World }) {
  return (
    <span className={'status ' + w.state}>
      <i />
      {statuses[w.state]}
    </span>
  )
}
export function Spoiler({
  children,
  caption = 'Показать спойлер',
}: {
  children: ReactNode
  caption?: string
}) {
  const { prefs } = useAtlas()
  const [open, set] = useState(false)
  if (!prefs.spoilers || open) return <>{children}</>
  return (
    <button type="button" className="show-spoiler" onClick={() => set(true)}>
      <EyeOff size={14} />
      {caption}
    </button>
  )
}
export function Heading({ children, sub, back }: { children: ReactNode; sub?: string; back?: () => void }) {
  return (
    <div className="section-title">
      {back && (
        <IconBtn label="Назад" onClick={back}>
          <ArrowLeft size={18} />
        </IconBtn>
      )}
      <div>
        {sub && <small>{sub}</small>}
        <h2>{children}</h2>
      </div>
    </div>
  )
}
export function External({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a className="ext" href={url} target="_blank" rel="noreferrer noopener">
      {children} <ArrowUpRight size={14} />
    </a>
  )
}
/** Привязка к версии в данных нужна даже для двух одинаковых имён в одной строке. */
export function ConnectionNote({
  edge,
  onLocal,
  here,
}: {
  edge: Edge
  onLocal?: (type: Variant['type'], key: string) => void
  here?: string
}) {
  const { open } = useAtlas()
  const go = (v: Mention) => {
    if (here === v.id && onLocal) onLocal(v.type, v.key)
    else open(v.id, v.type === 'team' ? 2 : 1, { id: v.id, type: v.type, key: v.key })
  }
  let cursor = 0
  const parts: ReactNode[] = []
  for (const v of edge.mentions ?? []) {
    const i = edge.note.indexOf(v.name, cursor)
    if (i < 0) continue
    parts.push(edge.note.slice(cursor, i))
    parts.push(
      <button
        key={i}
        className="in-text"
        type="button"
        title={code(v.id) + ' · ' + index[v.id].short}
        onClick={() => go(v)}
      >
        {v.name}
      </button>,
    )
    cursor = i + v.name.length
  }
  return (
    <p>
      {parts}
      {edge.note.slice(cursor)}
    </p>
  )
}
export function Progress({ log = false }: { log?: boolean }) {
  const { visited } = useAtlas()
  const r = 16,
    c = 2 * Math.PI * r
  return (
    <span className={'progress' + (log ? ' big' : '')}>
      <svg width="42" height="42" viewBox="0 0 42 42">
        <circle cx="21" cy="21" r={r} stroke="#314055" fill="none" strokeWidth="2" />
        <circle
          cx="21"
          cy="21"
          r={r}
          stroke="#85caff"
          fill="none"
          transform="rotate(-90 21 21)"
          strokeWidth="2.45"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - visited.length / Object.keys(index).length)}
        />
        <path d="M21 9v3m0 18v3M9 21h3m18 0h3" stroke="#7290a7" />
        <path
          d="M25.7 15.7l-2.8 7.2-7.2 2.8 2.8-7.2z"
          stroke="#c9e6fb"
          strokeWidth="1.32"
          strokeLinejoin="round"
          fill="#92bada"
          fillOpacity=".35"
        />
        <circle cx="20.75" cy="20.75" r="1.35" fill="#dcecfc" />
      </svg>
      <span>
        <small>Исследовано</small>
        <strong>
          {visited.length}
          <span> / {Object.keys(index).length}</span>
        </strong>
      </span>
    </span>
  )
}
