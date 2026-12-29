import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const data = (key) => JSON.parse(fs.readFileSync(path.join('src', 'data', key + '.json'), 'utf8'))
const worlds = data('worlds'),
  edges = data('connections'),
  refs = data('sources'),
  looks = data('visuals')
const { teams, forces } = data('teams'),
  { characters, rosters } = data('characters')
const ids = new Set(worlds.map((w) => w.id))
const errors = []
function valid(test, message) {
  if (!test) errors.push(message)
}
const filled = (x) =>
  typeof x === 'string' && x.trim().length > 0 && !/lorem ipsum|TODO|undefined|заглушка/i.test(x)
const unique = (a) => new Set(a).size === a.length
let cast = 0,
  events = 0,
  works = 0,
  groups = 0
valid(ids.size === worlds.length && ids.size >= 30, 'Нужны не менее 30 уникальных ключей миров')
const formats = ['film', 'animation', 'series', 'game', 'comic']
const states = ['active', 'danger', 'broken', 'unknown']
for (const f of formats)
  valid(
    worlds.some((w) => w.types.includes(f)),
    f + ' не встречается',
  )
for (const f of states)
  valid(
    worlds.some((w) => w.state === f),
    f + ' не встречается',
  )
for (const f of ['av', 'x', 'ff', 'gg', 'def', 'ill', 'tb'])
  valid(
    worlds.some((w) => forces[w.id]?.[f]?.present),
    'Нет команд для фильтра ' + f,
  )
for (const w of worlds) {
  const { id } = w
  const check = (test, msg) => valid(test, id + ' · ' + msg)
  check(/^\d+$/.test(w.number), 'обозначение')
  check(states.includes(w.state), 'статус')
  check(w.types.length > 0 && w.types.every((k) => formats.includes(k)), 'тип')
  for (const field of [
    'title',
    'short',
    'first',
    'about',
    'diff',
    'spider',
    'fate',
    'period',
    'note',
    'protect',
    'threat',
    'history',
    'banner',
  ])
    check(filled(w[field]), field)
  check(w.refs?.length && w.refs.every((k) => refs[k]) && unique(w.refs), 'ссылки')
  check(
    w.eras.length >= 3 &&
      w.eras.every((e) => [e.time, e.title, e.text].every(filled) && typeof e.spoiler === 'boolean'),
    'события',
  )
  check(
    w.works.length && w.works.every((m) => [m.name, m.original, m.year, m.tip].every(filled)),
    'произведения',
  )
  events += w.eras.length
  works += w.works.length
  check(
    looks[id] && filled(looks[id].art) && /^#[a-f\d]{6}$/i.test(looks[id].tint),
    'художественное описание',
  )
  check(
    edges.some((e) => e.from === id || e.to === id),
    'изолированная Земля',
  )
  const all = rosters[id] || {},
    squads = forces[id] || {}
  check(Object.keys(all).length > 0 && !!all[w.lead], 'персонажи и главное досье')
  check(
    Object.values(squads).some((s) => s.present),
    'команды',
  )
  for (const [key, f] of Object.entries(squads)) {
    check(filled(teams[key]) && filled(f.detail) && typeof f.present === 'boolean', 'команда ' + key)
    check(unique(f.members) && f.members.every((k) => all[k]), 'участники ' + key)
    if (f.present) groups++
  }
  for (const [key, v] of Object.entries(all)) {
    const c = { ...characters[key], ...v }
    check(characters[key] && [c.name, c.real, c.bio, c.power, c.status].every(filled), 'досье ' + key)
    check(
      ['hero', 'support', 'villain', 'antihero'].includes(c.role) && typeof c.spoiler === 'boolean',
      'роль ' + key,
    )
    check(
      c.works.every((n) => Number.isInteger(n) && w.works[n]) && (c.works.length || filled(c.appearances)),
      'появления ' + key,
    )
    for (const rel of ['allies', 'enemies'])
      check(unique(c[rel]) && c[rel].every((k) => all[k] && k !== key), rel + ' ' + key)
    if (c.origin && /^[a]?\d+$/.test(c.origin)) check(ids.has(c.origin), 'родная Земля ' + key)
    cast++
  }
}
for (const [k, ref] of Object.entries(refs))
  valid(filled(ref.title) && new URL(ref.url).protocol === 'https:', 'источник ' + k)
for (const e of edges) {
  let pos = 0
  for (const m of e.mentions ?? []) {
    const offset = e.note.indexOf(m.name, pos)
    valid(filled(m.name) && offset >= 0, 'нет упоминания в связи ' + m.name + ' в ' + e.title)
    valid(
      ids.has(m.id) &&
        (m.type === 'person'
          ? !!rosters[m.id]?.[m.key]
          : m.type === 'team' && forces[m.id]?.[m.key]?.present),
      'неверная ссылка на досье ' + m.name + ' в ' + e.title,
    )
    pos = offset + m.name.length
  }
  valid(ids.has(e.from) && ids.has(e.to) && e.from !== e.to, 'неверные концы связи ' + e.title)
  valid(
    [e.title, e.note, e.work].every(filled) &&
      ['Переход', 'Событие', 'Параллель', 'Адаптация'].includes(e.kind),
    'тип или подпись связи ' + e.title,
  )
}
const visited = new Set([worlds[0].id])
for (let i = 0; i < ids.size; i++)
  for (const { from, to } of edges)
    if (visited.has(from) || visited.has(to)) {
      visited.add(from)
      visited.add(to)
    }
valid(visited.size === ids.size, 'нет пути между частями графа')
for (const k of ['earth8', 'earth4', 'clouds4', 'relief4']) {
  const file = fs.readFileSync('public/space/' + k + '.ktx2')
  const width = k.endsWith('8') ? 8192 : 4096
  valid(
    file.subarray(0, 12).toString('hex') === 'ab4b5458203230bb0d0a1a0a' &&
      file.readUInt32LE(20) === width &&
      file.readUInt32LE(24) === width / 2 &&
      file.readUInt32LE(40) >= 10,
    'повреждена карта ' + k,
  )
}
console.log({
  worlds: ids.size,
  cast,
  teams: Object.keys(teams).length,
  groups,
  events,
  works,
  links: edges.length,
  sources: Object.keys(refs).length,
})
// Каждая строка книжного маршрута должна вести в существующее досье.
// Строгая привязка отдельного произведения разрешает отметку из вкладки рекомендаций.
const book = data('route'),
  addresses = data('route-links')
const tasks = book.flatMap((c) => c.rows)
const byTask = Object.fromEntries(tasks.map((r) => [r.id, r]))
const marks = tasks.flatMap((r) => (r.flow.length ? r.flow.map((_, n) => r.id + '_' + n) : [r.id]))
valid(unique(tasks.map((r) => r.id)) && unique(marks), 'Повторяющийся ключ маршрута')
valid(tasks.filter((r) => !r.bonus).length === 50, 'Изменился основной список')
const routesInAtlas = new Set()
for (const [i, c] of book.entries()) {
  valid(filled(c.title) && filled(c.intro) && ids.has(c.cover) && c.rows.length > 0, 'Заголовок главы ' + i)
  valid(
    c.src.every((s) => filled(s.name) && /^https:\/\//.test(s.url)) && unique(c.src.map((s) => s.url)),
    'Источники главы ' + i,
  )
  for (const row of c.rows) {
    valid(row.id.startsWith(i + '-') && /^[\da-z-]+$/.test(row.id), 'Ключ пункта ' + row.id)
    valid(
      [row.name, row.meta, row.note, ...row.flow].every(filled) && ['w', 's', 'c', 'g'].includes(row.what),
      'Пустой пункт ' + row.id,
    )
    valid(
      row.worlds.length && unique(row.worlds) && row.worlds.every((id) => ids.has(id)),
      'Земли пункта ' + row.id,
    )
    row.worlds.forEach((id) => routesInAtlas.add(id))
  }
}
valid(routesInAtlas.size === worlds.length && Object.keys(addresses).length === worlds.length, 'Охват Земель')
for (const w of worlds) {
  const records = addresses[w.id] || []
  valid(records.length === w.works.length, 'Число ссылок · ' + w.id)
  records.forEach((value, n) => {
    const [key, step] = value.replace(/^\*/, '').split('_')
    const row = byTask[key]
    valid(
      row && row.worlds.includes(w.id) && (!step || (row.flow[Number(step)] && value.startsWith('*'))),
      'Нет пункта для ' + w.id + ' · ' + n,
    )
  })
}
console.log('Маршрут', {
  chapters: book.length,
  items: tasks.length,
  marks: marks.length,
  worlds: routesInAtlas.size,
  workLinks: Object.values(addresses).flat().length,
})

const articles = data('cosmos')
const keys = new Set(articles.map((a) => a.id))
const designs = new Set([
  'network',
  'hourglass',
  'shell',
  'spiral',
  'stream',
  'gateway',
  'prism',
  'infinity',
  'tree',
  'balance',
  'void',
  'crown',
  'twin',
  'flare',
  'phoenix',
  'core',
])
let linksCount = 0
valid(keys.size === articles.length, 'Повтор номера статьи')
for (const a of articles) {
  valid(
    [a.title, a.alias, a.intro, a.rule, a.scope, a.episode, a.source].every(filled),
    'Неполная статья ' + a.id,
  )
  valid(
    ['entities', 'cosmos'].includes(a.section) && /^#[0-9a-f]{6}$/i.test(a.tint) && designs.has(a.form),
    'Внешний вид ' + a.id,
  )
  valid(a.worlds.every((id) => ids.has(id)) && byTask[a.route], 'Земли или маршрут статьи ' + a.id)
  const linked = Object.entries(a.links)
  linksCount += linked.length
  valid(
    linked.length >= 3 &&
      linked.length <= 6 &&
      linked.every(([k, note]) => k !== a.id && keys.has(k) && filled(note)),
    'Орбиты ' + a.id,
  )
}
const reachable = new Set(['multiverse'])
for (const key of reachable) {
  const member = articles.find((a) => a.id === key)
  if (member) Object.keys(member.links).forEach((next) => reachable.add(next))
}
valid(
  articles.every((a) => reachable.has(a.id)),
  'Нет пути от мультивселенной к ' +
    articles
      .filter((a) => !reachable.has(a.id))
      .map((a) => a.id)
      .join(', '),
)
console.log('Космология', {
  topics: articles.filter((a) => a.section === 'cosmos').length,
  entities: articles.filter((a) => a.section === 'entities').length,
  paths: linksCount,
})
assert.equal(errors.length, 0, errors.join('\n'))
console.log('Проверены разделы, досье, составы, источники, маршруты и заголовки KTX2.')
