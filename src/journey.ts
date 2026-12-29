import { useEffect, useMemo, useState } from 'react'
import { index, label, normalize } from './atlas'
import data from './data/route.json'
import links from './data/route-links.json'

export type ProgressData = { checks: string[]; mode: number; chapter: number }
export type Destination = { world?: string; target?: string; query?: string; restore?: boolean }
export const chapters = data
export const modes = ['Главное', 'Всё', 'Экран', 'Комиксы', 'Игры']
export const items = chapters.flatMap((c, chapter) =>
  c.rows.map((r) => ({
    ...r,
    chapter,
    keys: r.flow.length ? r.flow.map((_, i) => r.id + '_' + i) : [r.id],
  })),
)
export type Entry = (typeof items)[number]
export const byId = Object.fromEntries(items.map((item) => [item.id, item])) as Record<string, Entry>
const addresses: Record<string, string[]> = links
/** Звёздочка разрешает отметку отдельного произведения или части серии. Остальные ссылки ведут к подборке. */
export function forWork(world: string, n: number) {
  const token = addresses[world][n]
  const path = token.replace(/^\*/, '')
  const [id, sub] = path.split('_')
  const item = byId[id]
  return { item, path, keys: sub !== undefined ? [path] : item.keys, exact: token.startsWith('*') }
}
export function inMode(r: Entry, m: number) {
  if (m === 0) return !r.bonus
  if (m === 2) return r.what === 's' || r.what === 'w'
  if (m === 3) return r.what === 'c'
  if (m === 4) return r.what === 'g'
  return true
}
export const fmt = (i: number) => String(i).padStart(2, '0')
const keys = new Set(items.flatMap((r) => r.keys))
const descriptors = new Map(
  items.map((r) => [
    r.id,
    [
      r.name,
      r.meta,
      r.note,
      ...r.flow,
      ...r.worlds.flatMap((id) => [label(id), index[id].alias, 'Earth-' + index[id].number]),
    ],
  ]),
)
for (const [id, refs] of Object.entries(addresses)) {
  refs.forEach((_, n) => {
    const w = index[id].works[n],
      { item } = forWork(id, n)
    descriptors.get(item.id)?.push(w.name, w.original)
  })
}
const searchable = items.map((r) => ({ r, fields: descriptors.get(r.id)!.map((f) => normalize(f || '')) }))
export function findEntries(q: string) {
  const token = normalize(q)
  if (!token) return []
  const number = token.match(/^(?:земля|earth)?(\d+)$/)?.[1]
  const exact = number && Object.values(index).some((w) => String(w.number) === number)
  return searchable
    .filter(({ r, fields }) =>
      exact
        ? r.worlds.some((id) => String(index[id].number) === number)
        : fields.some((s) => s.includes(token)),
    )
    .map(({ r }) => r)
}
export function countDone(rows: Entry[], checked: Set<string>) {
  return rows.reduce((n, r) => n + Number(r.keys.every((k) => checked.has(k))), 0)
}
export const routeKey = 'marvel.route.ru.v1'
export function parseProgress(raw: unknown): ProgressData {
  const obj = raw as Partial<ProgressData> | null
  if (!Array.isArray(obj?.checks) || !obj.checks.every((k) => typeof k === 'string'))
    throw Error('Некорректный маршрут')
  const mode = Number.isInteger(obj.mode) && modes[obj.mode!] ? obj.mode! : 0
  const chapter =
    Number.isInteger(obj.chapter) && chapters[obj.chapter!]?.rows.some((r) => inMode(byId[r.id], mode))
      ? obj.chapter!
      : items.find((r) => inMode(r, mode))!.chapter
  return { mode, chapter, checks: [...new Set(obj.checks)].filter((k) => keys.has(k)) }
}
function restore() {
  try {
    return parseProgress(JSON.parse(localStorage.getItem(routeKey) || 'null'))
  } catch {
    return { checks: [], mode: 0, chapter: 1 }
  }
}

export function useJourney(clear: () => void, fly: (id: string) => void) {
  const [progress, update] = useState<ProgressData>(restore)
  const [target, setTarget] = useState<Destination | null>(null)
  const [used, setUsed] = useState(false)
  const [returning, setReturning] = useState(false)
  const [unsaved, warn] = useState(false)
  const checked = useMemo(() => new Set(progress.checks), [progress.checks])
  useEffect(() => {
    const receive = (e: StorageEvent) => {
      if (e.key !== routeKey || !e.newValue) return
      try {
        const incoming = parseProgress(JSON.parse(e.newValue))
        update((old) =>
          JSON.stringify(old.checks) === JSON.stringify(incoming.checks)
            ? old
            : { ...old, checks: incoming.checks },
        )
      } catch {}
    }
    window.addEventListener('storage', receive)
    return () => window.removeEventListener('storage', receive)
  }, [])
  useEffect(() => {
    try {
      const state = JSON.stringify(progress)
      if (localStorage.getItem(routeKey) !== state) localStorage.setItem(routeKey, state)
      warn(false)
    } catch {
      warn(true)
    }
  }, [progress])
  const open = (destination: Destination = {}) => {
    clear()
    setUsed(true)
    setTarget(destination)
  }
  return {
    progress,
    checked,
    unsaved,
    target,
    used,
    returning,
    open,
    close: () => setTarget(null),
    forget: () => setReturning(false),
    travel: (id: string) => {
      setTarget(null)
      fly(id)
      setReturning(true)
    },
    mark: (marks: string[], value: boolean) =>
      update((old) => {
        const set = new Set(old.checks)
        for (const key of marks)
          if (keys.has(key)) {
            if (value) set.add(key)
            else set.delete(key)
          }
        return { ...old, checks: [...set] }
      }),
    go: (mode: number, chapter: number) =>
      update((old) => (old.mode === mode && old.chapter === chapter ? old : { ...old, mode, chapter })),
    merge: (next: ProgressData) =>
      update((old) => ({
        ...(old.checks.length ? old : next),
        checks: [...new Set([...old.checks, ...next.checks])],
      })),
  }
}
export type Journey = ReturnType<typeof useJourney>
