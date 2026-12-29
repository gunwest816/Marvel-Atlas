import atlas from './data/worlds.json'
import profiles from './data/characters.json'
import teams from './data/teams.json'
import links from './data/connections.json'
import references from './data/sources.json'
import visuals from './data/visuals.json'
import type { Appearance } from './scene/contracts'
export type World = (typeof atlas)[number]
export type EventItem = World['eras'][number]
export type Mention = Pick<Variant, 'type' | 'id' | 'key'> & { name: string }
export type Edge = Omit<(typeof links)[number], 'mentions'> & { spoiler?: boolean; mentions?: Mention[] }
export type Identity = { name: string; real: string; alias?: string; group?: string; power: string }
export type Character = Identity & {
  key: string
  role: string
  bio: string
  status: string
  spoiler: boolean
  allies: string[]
  enemies: string[]
  works: number[]
  origin?: string
  originWorld?: string
  appearances?: string
}
export type Force = { present: boolean; members: string[]; detail: string }
export type Variant = { type: 'person' | 'team'; id: string; key: string; scope?: 'identity' | 'mantle' }
export const media: Record<string, string> = {
  comic: 'Комиксы',
  film: 'Фильмы',
  series: 'Сериалы',
  animation: 'Мультфильмы',
  game: 'Видеоигры',
}
export const statuses: Record<string, string> = {
  active: 'Активная',
  broken: 'Разрушенная',
  danger: 'Под угрозой',
  unknown: 'Статус неизвестен',
}
export const kinds = ['Переход', 'Событие', 'Адаптация', 'Параллель']
export const mainTeams = ['av', 'x', 'ff', 'gg', 'def', 'ill', 'tb']
export const teamNames: Record<string, string> = teams.teams
export const sources: Record<string, { title: string; url: string }> = references
export const worlds: World[] = atlas
export const connections = links as Edge[]
export const index = Object.fromEntries(worlds.map((w) => [w.id, w])) as Record<string, World>
export const looks = visuals as unknown as Record<string, Appearance>
export const bodies = worlds.map((w) => ({ id: w.id, appearance: looks[w.id] }))
export const code = (id: string) => 'Земля-' + (index[id]?.number || id)
export const label = (id: string) => code(id) + ' · ' + index[id]?.short
export const teamsOf = (id: string) => (teams.forces as Record<string, Record<string, Force>>)[id] || {}
export const forces = (id: string) => Object.keys(teamsOf(id)).filter((k) => teamsOf(id)[k].present)
export const cast: Record<string, Record<string, Character>> = {}
for (const { id } of worlds) {
  const src = (profiles.rosters as unknown as Record<string, Record<string, Character>>)[id] || {}
  cast[id] = Object.fromEntries(
    Object.entries(src).map(([key, v]) => {
      const a = (profiles.characters as Record<string, Identity>)[key] || {}
      return [key, { ...a, ...v, key }]
    }),
  )
}
export const persons = (id: string) => Object.values(cast[id])
export function displayName(id: string, key: string) {
  const c = cast[id][key]
  return persons(id).some((other) => other.key !== key && other.name === c.name)
    ? c.name + ' · ' + c.real
    : c.name
}
export const holder = (id: string) =>
  cast[id][index[id]?.lead] ?? persons(id).find((p) => p.role === 'hero') ?? persons(id)[0]
export const opposite = (e: Edge, id: string) => (e.from === id ? e.to : e.from)
export const connected = (id: string) => connections.filter((c) => c.from === id || c.to === id)
const identities: Record<string, string> = {
  peterb: 'p',
  noir: 'p',
  gwen: 'gw',
  mg: 'm',
  maker: 'reed',
  rho: 'cap',
  giant: 'pym',
}
const identity = (c: Character) => identities[c.key] ?? c.key
const mantle = (c: Character) => c.group ?? c.key
export const samePerson = (a: Character, b: Character) => identity(a) === identity(b)
export const matchesGroup = (a: Character, b: Character, scope?: Variant['scope']) => {
  if (scope === 'identity') return samePerson(a, b)
  if (scope === 'mantle' || (a.group === 'spider' && scope === undefined)) return mantle(a) === mantle(b)
  return samePerson(a, b) || mantle(a) === mantle(b)
}
export function variantMembers(v: Variant, id: string) {
  const source = cast[v.id]?.[v.key]
  if (!source || v.type !== 'person') return []
  const score = (p: Character) => Number(samePerson(source, p)) + Number(!p.origin || p.origin === id) * 2
  return persons(id)
    .filter((c) => matchesGroup(source, c, v.scope))
    .sort((a, b) => score(b) - score(a))
}
export function variantWorlds(v: Variant) {
  return worlds.filter((w) =>
    v.type === 'team' ? teamsOf(w.id)[v.key]?.present : variantMembers(v, w.id).length > 0,
  )
}
export function variantName(v: Variant) {
  if (v.type === 'team') return teamNames[v.key]
  const a = cast[v.id][v.key]
  return v.scope === 'identity' ? a.real : a.group === 'spider' ? 'Человек-паук и другие Пауки' : a.name
}
/** Какое досье открывать при выборе подсвеченной планеты. */
export function variantAt(v: Variant, id: string): Variant | undefined {
  if (v.id === id) return { id, key: v.key, type: v.type }
  if (v.type === 'team') return teamsOf(id)[v.key]?.present ? { ...v, id } : undefined
  const member = variantMembers(v, id)[0]
  return member ? { type: 'person', id, key: member.key } : undefined
}
export function variantHint(v: Variant, id: string) {
  if (v.type === 'team') return teamNames[v.key]
  const all = variantMembers(v, id)
  return all
    .map((p) => p.real + (p.origin && index[p.origin] && p.origin !== id ? ' (гость)' : ''))
    .join(' · ')
}
export function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[ъь’'\-\s.·…,:!№*«»/–—_?()]/g, '')
    .replace(/люди[xх]/g, 'людиикс')
    .replace(/марвел/g, 'marvel')
}
export type Filters = { team: string[]; type: string[]; state: string[] }
export function clean(): Filters {
  return { team: [], type: [], state: [] }
}
export const useCount = (f: Filters) => f.team.length + f.type.length + f.state.length
export type Result = { world: World; hint: string; item?: Variant; tab?: number }
const teamAliases: Record<string, string> = {
  av: 'Avengers',
  x: 'X-Men Люди X Икс мен',
  ff: 'Fantastic Four Фантастическая четверка',
  tb: 'Thunderbolts',
  def: 'Defenders',
  ill: 'Illuminati',
  gg: 'Guardians of the Galaxy',
  ult: 'Ultimates',
  soc: 'Spider-Society',
  web: 'Web Warriors',
}
const entries = worlds.map((w) => {
  const fields: { s: string; hint: string; item?: Variant; tab?: number }[] = [
    { s: [w.title, w.short, w.alias, code(w.id), 'Earth-' + w.number].join(' '), hint: w.short },
    ...persons(w.id).map((p) => ({
      s: [p.name, p.real, p.alias || '', p.group === 'spider' ? 'Человек-паук Spider Man' : ''].join(' '),
      hint:
        p.name + (p.name !== p.real ? ' · ' + p.real : '') + (p.origin && index[p.origin] ? ' · гость' : ''),
      tab: 1,
      item: { type: 'person' as const, id: w.id, key: p.key },
    })),
    ...forces(w.id).map((k) => ({
      s: teamNames[k] + ' ' + (teamAliases[k] || ''),
      hint: teamNames[k],
      tab: 2,
      item: { type: 'team' as const, id: w.id, key: k },
    })),
    ...w.works.map((m) => ({ s: m.name + ' ' + m.original, hint: m.name, tab: 6 })),
    ...persons(w.id)
      .filter((p) => p.appearances)
      .map((p) => ({
        s: p.appearances!,
        hint: 'Появления · ' + p.name,
        tab: 1,
        item: { type: 'person' as const, id: w.id, key: p.key },
      })),
    ...w.eras.map((e) => ({ s: e.title, hint: 'Ключевые события', tab: 4 })),
    { s: w.types.map((t) => media[t]).join(' '), hint: w.types.map((t) => media[t]).join(', ') },
  ].map((f) => ({ ...f, s: normalize(f.s) }))
  return { world: w, fields }
})
export function find(query: string, filters: Filters): Result[] {
  const q = normalize(query).replace(/^(земля|earth)(?=\d)/, '')
  const exact = /^\d+$/.test(q) && worlds.some((w) => w.number === q)
  let results: Result[] = []
  for (const { fields, world: w } of entries) {
    if (filters.team.length && !filters.team.some((k) => teamsOf(w.id)[k]?.present)) continue
    if (filters.type.length && !filters.type.some((k) => w.types.includes(k))) continue
    if (filters.state.length && !filters.state.includes(w.state)) continue
    if (exact) {
      if (w.number === q || (q === '616' && w.id === '199999'))
        results.push({ world: w, hint: w.number === q ? w.short : 'Земля-616 в фильмах' })
      continue
    }
    let f = fields.find((a) => a.s.includes(q))
    if (f) results.push({ world: w, hint: f.hint, item: f.item, tab: f.tab })
  }
  return results
}
export function titleForTeam(id: string) {
  const names = forces(id)
  return index[id]?.banner || (names.length ? teamNames[names[0]] : '')
}
export function exactTeamList(id: string, keys: string[]) {
  return keys
    .map((k) => cast[id][k])
    .filter(Boolean)
    .map((p) => displayName(id, p.key))
    .join(', ')
}
export function safeData<T>(key: string, def: T): T {
  try {
    const s = localStorage.getItem('atlas.v1.' + key)
    return s === null ? def : JSON.parse(s)
  } catch {
    return def
  }
}
export const fmt = (v: number) => String(v).padStart(2, '0')
