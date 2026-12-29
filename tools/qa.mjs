import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import { site, root } from './site.mjs'

const file = process.env.OFFLINE === '1'
const remote = file ? null : await site()
const url = remote?.url || pathToFileURL(path.resolve(root, 'Marvel-Atlas.html')).href
const worlds = JSON.parse(fs.readFileSync(path.join(root, 'src/data/worlds.json'), 'utf8'))
const roster = JSON.parse(fs.readFileSync(path.join(root, 'src/data/characters.json'), 'utf8'))
const teams = JSON.parse(fs.readFileSync(path.join(root, 'src/data/teams.json'), 'utf8'))
const links = JSON.parse(fs.readFileSync(path.join(root, 'src/data/connections.json'), 'utf8'))
const backend = process.env.EDGE
  ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
  : 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || backend,
  headless: true,
  args: [
    '--no-first-run',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
  ],
})
const errors = [],
  warnings = [],
  external = [],
  report = { browser: browser.version(), source: file ? 'file' : 'localhost', errors, warnings, external }
const cases = process.argv.slice(2)
const out = process.env.REPORT_DIR || ''
if (out) fs.mkdirSync(out, { recursive: true })
const wants = (k) => !cases.length || cases.includes(k)
let page
const wait = (n) => page.waitForTimeout(n)
const ev = (fn, data) => page.evaluate(fn, data)
const loc = (s) => page.locator(s)
const click = (s) => loc(s).first().click()
const key = (s) => page.keyboard.press(s)
const shot = async (name) => {
  if (out) await page.screenshot({ path: path.join(out, name + '.png'), timeout: 18000 })
}
const read = (s) => loc(s).first().innerText()
const entered = () => page.waitForSelector('body[data-ready="1"]', { timeout: 30000 })
const input = '.find-input input'
async function create({
  width = 1366,
  height = 768,
  touch = false,
  dpr = 1,
  skip = true,
  settings = {},
  first = true,
  disable = false,
  prepare,
  atStart,
} = {}) {
  if (page && !page.isClosed()) await page.context().close()
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    isMobile: touch,
    hasTouch: touch,
  })
  page = await context.newPage()
  page.setDefaultTimeout(7200)
  page.on('console', (m) => {
    const s = m.text()
    if (s.includes('ReadPixels') || s.includes('WebGL context was lost')) return
    if (m.type() === 'error' && !disable) {
      errors.push(s.slice(0, 420))
      console.log('ERROR', s.slice(0, 280))
    }
    if (m.type() === 'warning') {
      warnings.push(s.slice(0, 255))
      console.log('WARN', s.slice(0, 120))
    }
  })
  page.on('pageerror', (e) => {
    errors.push(String(e.message))
    console.log('PAGE ERROR', e.stack?.slice(0, 340))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(remote?.url || 'file:'))
      external.push(r.url().slice(0, 200))
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url().slice(0, 120)])
  })
  page.on('requestfailed', (r) => {
    if (!r.failure()?.errorText.includes('ABORT'))
      errors.push([r.url().slice(0, 140), r.failure()?.errorText])
  })
  if (first)
    await context.addInitScript(
      ({ skip, settings, disable }) => {
        if (disable) {
          const orig = HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext = function (type, ...args) {
            return type.startsWith('webgl') ? null : orig.call(this, type, ...args)
          }
        }
        if (!sessionStorage.getItem('qaOnce')) {
          if (skip) localStorage.setItem('atlas.v1.intro', 'true')
          localStorage.setItem('atlas.v1.settings', JSON.stringify(settings))
          sessionStorage.setItem('qaOnce', '1')
        }
      },
      { skip, settings, disable },
    )
  if (prepare) await prepare(context)
  if (file) await context.setOffline(true)
  await page.goto(url, { timeout: 44000, waitUntil: 'domcontentloaded' })
  if (atStart) await atStart()
  await entered()
  if (!disable) assert.equal(await loc('.fallback').count(), 0, 'WebGL')
  await wait(200)
}
async function search(q, open = false) {
  if ((await loc(input).count()) === 0) {
    await key('Slash')
    await wait(80)
  }
  await loc(input).fill(q)
  await loc('.query-box').waitFor()
  if (open) await key('Enter')
}
async function catalog() {
  await create({ width: 1280, height: 800, settings: { quality: 1, reduced: true } })
  const counts = {
    worlds: 0,
    tabs: 0,
    events: 0,
    profiles: 0,
    teams: 0,
    routes: 0,
    works: 0,
    refs: 0,
    overflow: [],
  }
  const result = await ev(
    async ({ ws, counts }) => {
      const q = (s) => document.querySelector(s),
        all = (s) => Array.from(document.querySelectorAll(s))
      const check = (t, msg) => {
        if (!t) throw new Error(msg)
      }
      const act = async (el) => {
        check(el, 'Отсутствует элемент')
        el.click()
        await Promise.resolve()
      }
      const verify = (msg) => {
        const c = q('.guide-content')
        check(c && c.textContent.trim().length > 18 && !/undefined|Lorem Ipsum|NaN/.test(c.textContent), msg)
        if (c.scrollWidth > c.clientWidth + 2) counts.overflow.push([msg, c.scrollWidth, c.clientWidth])
      }
      for (const [i, w] of ws.entries()) {
        await act(q('.open-query'))
        await act(all('.query-box .world-row')[i])
        const id = w.id
        check(q('.official')?.textContent === w.title, 'заголовок ' + id)
        counts.worlds++
        const tabs = all('.guide-tabs button')
        check(tabs.length === 7, 'вкладки ' + id)
        for (let n = 0; n < 7; n++) {
          await act(tabs[n])
          counts.tabs++
          verify(id + '/tab/' + n)
          if (n === 0) check(q('.guide-content').textContent.includes(w.protect), 'защитники ' + id)
          if (n === 1 || n === 2) {
            const sel = n === 1 ? '.cast-link' : '.team-head'
            const total = all(sel).length
            for (let j = 0; j < total; j++) {
              const el = all(sel)[j],
                name = n === 1 ? el.querySelector('span').childNodes[0].textContent : el.textContent
              await act(el)
              verify(id + '/' + name)
              check(q('.guide-copy h2')?.textContent === name, 'имя ' + id + '/' + name)
              if (n === 1) {
                for (const s of [
                  'Настоящее имя',
                  'Родная вселенная',
                  'Состояние',
                  'Способности и навыки',
                  'Союзники',
                  'Противники',
                  'Ключевые появления',
                ])
                  check(q('.guide-copy').textContent.includes(s), id + '/' + name + '/' + s)
                counts.profiles++
              } else counts.teams++
              await act(q('.guide-copy [aria-label="Назад"]'))
            }
          }
          if (n === 3) {
            for (const [step, btn] of all('.timeline-steps button').entries()) {
              await act(btn)
              check(q('.epoch h2')?.textContent === w.eras[step].title, 'хронология ' + id + '/' + step)
              counts.events++
            }
            await act(q('.timeline .subtle'))
            check(q('.epoch h2')?.textContent === w.eras.at(-2).title, 'предыдущий этап ' + id)
          }
          if (n === 4) check(all('.event-block').length === w.eras.length, 'события ' + id)
          if (n === 5) counts.routes += all('.route').length
          if (n === 6) {
            counts.works += all('.work-ref').length
            counts.refs += all('.source-list a').length
            check(
              all('.source-list a').every((a) => a.href.startsWith('https://') && a.target === '_blank'),
              'источники ' + id,
            )
          }
        }
        await act(q('.focus-footer .back-button'))
        await new Promise(requestAnimationFrame)
      }
      return counts
    },
    { ws: worlds, counts },
  )
  console.log('Каталог', result)
  assert.equal(result.worlds, worlds.length)
  assert.equal(result.tabs, worlds.length * 7)
  assert.equal(
    result.profiles,
    Object.values(roster.rosters).reduce((n, c) => n + Object.keys(c).length, 0),
  )
  assert.equal(
    result.teams,
    Object.values(teams.forces)
      .flatMap((s) => Object.values(s))
      .filter((t) => t.present).length,
  )
  assert.equal(
    result.events,
    worlds.reduce((n, w) => n + w.eras.length, 0),
  )
  assert.equal(result.routes, links.length * 2)
  assert.equal(
    result.works,
    worlds.reduce((n, w) => n + w.works.length, 0),
  )
  assert.equal(
    result.refs,
    worlds.reduce((n, w) => n + w.refs.length, 0),
  )
  report.catalog = result
  assert.deepEqual(result.overflow, [])
  await wait(300)
  assert.equal(await ev(() => JSON.parse(localStorage.getItem('atlas.v1.visited')).length), worlds.length)
}

async function startup() {
  const prepare = async (context) =>
    context.addInitScript(() => {
      window.steps = []
      new MutationObserver(() => {
        const line = document.querySelector('.startup-copy')
        if (!line) return
        const text = line.querySelector('span').textContent
        const progress = Number(line.querySelector('b').textContent.replace('%', ''))
        if (text !== window.steps.at(-1)?.text || progress !== window.steps.at(-1)?.progress)
          window.steps.push({ text, progress })
      }).observe(document, { childList: true, characterData: true, subtree: true })
    })
  await create({
    skip: false,
    prepare,
    settings: { quality: 2, reduced: false },
    atStart: async () => {
      await loc('.startup-copy').waitFor()
      await wait(740)
      await shot('startup')
    },
  })
  const rows = await ev(() => window.steps)
  const stages = [...new Set(rows.map((r) => r.text))]
  assert.equal(stages.length, 4, 'все четыре этапа')
  assert.ok(
    rows.every((r, i) => r.progress >= 0 && r.progress <= 100 && r.progress >= (rows[i - 1]?.progress || 0)),
  )
  assert.equal(rows.at(-1).progress, 100)
  if (remote && report.perf == null)
    assert.ok(
      ![...remote.served].some((f) => f.endsWith('.ktx2')),
      'детальные карты запрошены до приближения',
    )
  const summary = (report.startup = { stages, progress: rows.map((r) => r.progress) })
  let release
  const pending = new Promise((ok) => (release = ok))
  await create({
    skip: false,
    settings: { quality: 1 },
    prepare: async (context) => {
      if (!file)
        await context.route(
          '**/space/earth.webp',
          async (r) => {
            await pending
            await r.continue()
          },
          { times: 1 },
        )
    },
    atStart: async () => {
      await click('.skip')
      if (!file) {
        await wait(520)
        assert.equal(await loc('body').getAttribute('data-ready'), null)
        assert.ok(await loc('.skip').isDisabled())
        summary.onHold = await read('.startup-copy b')
        assert.ok(parseInt(summary.onHold, 10) < 100)
      }
      release(true)
    },
  })
  assert.equal(await loc('.loading-screen').count(), 0)
  assert.ok(await ev(() => JSON.parse(localStorage.getItem('atlas.v1.intro'))))
  await click('[aria-label="Настройки"]')
  await click('.credits-link')
  const [download] = await Promise.all([page.waitForEvent('download'), click('a[download]')])
  assert.equal(await download.failure(), null)
  const body = fs.readFileSync(await download.path(), 'utf8')
  assert.ok(
    body.includes('Solar System Scope') &&
      body.includes('Apache License') &&
      body.includes('SIL OPEN FONT LICENSE'),
  )
  summary.notices = body.length
  console.log('Загрузка, пропуск и лицензии', summary)
}

async function controls() {
  await create({ settings: { reduced: true, quality: 1 } })
  const summary = { search: {}, filters: [], connections: {}, passes: [] }
  report.interface = summary
  const pass = (label) => {
    summary.passes.push(label)
    console.log(label)
  }
  const tab = async (i) => loc('.guide-tabs button').nth(i).click()
  const state = (k) => ev((key) => JSON.parse(localStorage.getItem('atlas.v1.' + key)), k)
  const close = async () => {
    await key('Escape')
    await wait(100)
  }
  const count = (s) => loc(s).count()
  const clear = async () => {
    if (await count('.active-query')) await click('.active-query .icon-btn')
  }
  await click('[aria-label="Управление"]')
  assert.equal(await count('.controls-table kbd'), 11)
  await close()
  await click('[aria-label="Настройки"]')
  for (const n of [0, 2, 3, 1]) {
    await loc('.quality button').nth(n).click()
    assert.equal(await loc('.quality button').nth(n).getAttribute('aria-pressed'), 'true')
  }
  const toggle = loc('.switch-row')
  for (let n = 0; n < 6; n++) {
    const v = toggle.nth(n),
      b = await v.getAttribute('aria-checked')
    await v.click()
    assert.notEqual(await v.getAttribute('aria-checked'), b)
    await v.click()
    assert.equal(await v.getAttribute('aria-checked'), b)
  }
  await click('.credits-link')
  assert.match(await read('.dialog'), /Solar System Scope/)
  await click('.dialog [aria-label="Назад"]')
  await close()
  if (await count('[aria-label="Во весь экран"]')) {
    await click('[aria-label="Во весь экран"]')
    await page.waitForFunction(() => !!document.fullscreenElement)
    await click('[aria-label="Выйти из полноэкранного режима"]')
    await page.waitForFunction(() => !document.fullscreenElement)
  }
  pass('Управление, режим экрана, 4 профиля и 6 переключателей')
  const examples = {
    Росомаха: 5,
    'Земля-616': 2,
    'Земля-6160': 1,
    'Earth 1610': 2,
    'Гвен Стейси': 2,
    Танос: 2,
    'Майлз Моралес': 3,
    'Люди Икс': 4,
    Мстители: 4,
    'Нет пути домой': 3,
    'Тайные войны': 1,
    Веном: 3,
    Ultimate: 2,
    'Человек-паук': 10,
    'Зелёный гоблин': 3,
    'Дом Магнуса': 1,
    'Marvel 2099': 1,
    'Железный человек': 3,
    'Эра Альтрона': 1,
    'Неизвестный мир 99900001': 0,
  }
  for (const [q, min] of Object.entries(examples)) {
    await search(q)
    const n = await count('.query-box .world-row')
    summary.search[q] = n
    assert.ok(min === 0 ? n === 0 : n >= min, q + ' -> ' + n)
  }
  await click('.empty .text-btn')
  assert.equal(await count('.query-box .world-row'), worlds.length)
  await key('ArrowDown')
  await key('Enter')
  assert.equal(await read('.official'), worlds[1].title)
  await close()
  await search('Росомаха', true)
  assert.match(await read('.guide-copy h2'), /Росомаха/)
  await close()
  await clear()
  await search('Фантастическая четвёрка', true)
  assert.match(await read('.guide-copy h2'), /Фантастическая четвёрка/i)
  await close()
  await clear()
  await search('Тайные войны', true)
  assert.ok((await count('.work-ref')) > 0)
  await close()
  await clear()
  pass('Поиск, досье из выдачи, клавиши и пустая выдача')
  await click('.filter-toggle')
  const checkboxes = loc('.filter-options button')
  assert.equal(await checkboxes.count(), 16)
  for (let i = 0; i < 16; i++) {
    const control = checkboxes.nth(i)
    await control.click()
    const n = Number((await read('.filter-bottom .primary')).split('·').pop())
    const name = await control.innerText()
    assert.ok(n > 0 && n < worlds.length, name + ' ' + n)
    summary.filters.push([name, n])
    await control.click()
  }
  await checkboxes.nth(0).click()
  await checkboxes.nth(7).click()
  await click('.filter-bottom .primary')
  assert.equal(await count('.active-query'), 1)
  await wait(350)
  assert.ok((await count('.pin.match:not([hidden])')) >= 1)
  await click('.active-query .icon-btn')
  await click('.filter-toggle')
  await checkboxes.nth(15).click()
  await click('.filter-bottom .text-btn')
  assert.equal(await count('.filter-options button[aria-checked=true]'), 0)
  await close()
  pass('Все 16 фильтров и совместное применение')
  await search('616', true)
  await click('[aria-label="В избранное"]')
  assert.equal(await count('[aria-label="Убрать из избранного"]'), 1)
  await tab(1)
  await click('.cast-link')
  assert.match(await read('.guide-copy h2'), /Человек-паук/)
  await loc('.guide-copy .in-text')
    .filter({ hasText: /дядей Беном/i })
    .click()
  assert.match(await read('.guide-copy h2'), /Дядя Бен/)
  await click('.guide-copy [aria-label="Назад"]')
  assert.match(await read('.guide-copy h2'), /Человек-паук/)
  await click('.variant-actions .inline-action')
  await wait(360)
  assert.match(await read('.map-head'), /Питер Паркер/)
  await click('.map-head .text-btn')
  const v = await count('.route-board .world-row')
  assert.ok(v >= 8)
  await loc('.route-board .world-row').nth(1).click()
  assert.match(await read('.guide-copy .facts'), /Питер Паркер/)
  await close()
  assert.equal(await count('.map-head'), 1)
  await close()
  await search('616', true)
  await tab(2)
  await click('.team-head')
  await click('.variant-actions .primary')
  assert.match(await read('.map-head'), /Мстители/)
  await click('.map-head .text-btn')
  await loc('.route-board .world-row').nth(1).click()
  assert.match(await read('.guide-copy h2'), /Мстители/)
  await close()
  await close()
  await search('616', true)
  await tab(4)
  await click('.switch-row')
  assert.ok((await count('.show-spoiler')) >= 2)
  const n = await count('.show-spoiler')
  await click('.show-spoiler')
  assert.equal(await count('.show-spoiler'), n - 1)
  await tab(3)
  await loc('.timeline-steps button').last().click()
  assert.ok((await count('.show-spoiler')) >= 1)
  await tab(5)
  assert.ok((await count('.route')) > 0)
  await click('.route .inline-action')
  assert.notEqual(await read('.official'), worlds[0].title)
  await close()
  await clear()
  pass('Связи в тексте, история возврата, варианты людей и команд, спойлеры')
  await search('199999', true)
  await tab(5)
  const related = await count('.route')
  await click('.guide-content .primary')
  assert.match(await read('.scope-btn'), /199999/)
  await click('.map-head .text-btn')
  assert.equal(await count('.route-board article'), related)
  await loc('.route-board article').first().hover()
  await wait(240)
  await shot('focused-routes')
  await click('.route-board .route-ends button')
  await close()
  assert.match(await read('.scope-btn'), /199999/)
  await click('.scope-btn')
  await click('.map-head .text-btn')
  assert.equal(await count('.route-board article'), links.length)
  await click('.map-head .text-btn')
  await search('Росомаха')
  await close()
  await click('[aria-label="Сбросить фильтры карты"]')
  assert.equal(await count('.scope-btn'), 0)
  await close()
  pass('Выделение связей одной Земли, возврат к карте и сброс фильтров')
  await click('[aria-label="Карта связей"]')
  const select = loc('.map-head select')
  for (const kind of ['Переход', 'Событие', 'Параллель', 'Адаптация', '']) {
    await select.selectOption(kind)
    await click('.map-head .text-btn')
    const n = await count('.route-board article')
    assert.equal(n, links.filter((e) => !kind || e.kind === kind).length)
    summary.connections[kind || 'все'] = n
    if (kind) await click('.map-head .text-btn')
  }
  await click('.route-board .icon-btn')
  const sides = loc('.pair select')
  assert.equal(await sides.count(), 2)
  await sides.nth(0).selectOption('928')
  await sides.nth(1).selectOption('a928')
  assert.equal(await count('.compare-row'), 13)
  await click('[aria-label="Поменять местами"]')
  assert.equal(await sides.nth(0).inputValue(), 'a928')
  assert.equal(await sides.nth(1).inputValue(), '928')
  await click('.compare-row .in-text')
  assert.equal(await read('.official'), worlds.find((w) => w.id === 'a928').title)
  await close()
  await close()
  await clear()
  pass('Карта и четыре типа связей, сравнение и переход в досье')
  const visited = await state('visited')
  await click('[aria-label="Случайная вселенная"]')
  await wait(150)
  const latest = await state('visited')
  assert.equal(latest.length, visited.length + 1)
  const id = latest.at(-1)
  assert.ok(!visited.includes(id))
  await close()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await entered()
  await click('.explorer-btn')
  assert.equal(await count('.dialog .world-row'), latest.length)
  await loc('.segments button').nth(1).click()
  assert.equal(await count('.dialog .world-row'), 1)
  assert.match(await read('.dialog .world-row'), /616/)
  await loc('.segments button').nth(2).click()
  assert.equal(await count('.dialog .world-row'), worlds.length - latest.length)
  assert.equal((await state('settings')).spoilers, true)
  await close()
  pass('Случайная неизученная Земля, журнал и сохранение после перезагрузки')
  await click('.explorer-btn')
  const [download] = await Promise.all([page.waitForEvent('download'), click('.journal-transfer a')])
  assert.equal(await download.failure(), null)
  const saved = JSON.parse(fs.readFileSync(await download.path(), 'utf8'))
  assert.deepEqual(saved.visited, latest)
  assert.deepEqual(saved.favorites, ['616'])
  const fresh = worlds.find((w) => !latest.includes(w.id)).id
  const inputFile = loc('.journal-transfer input')
  const upload = (data) =>
    inputFile.setInputFiles({
      name: 'journal.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await upload({ ...saved, visited: ['unknown-key', fresh, fresh], favorites: [fresh, fresh] })
  await loc('.dialog [role="status"]')
    .filter({ hasText: /Добавлено миров/ })
    .waitFor()
  assert.deepEqual(await state('visited'), [fresh, ...latest])
  assert.deepEqual(await state('favorites'), ['616', fresh])
  await upload(saved)
  await loc('.dialog [role="status"]')
    .filter({ hasText: /Новых записей нет/ })
    .waitFor()
  await upload({ visited: 0, format: 'invalid' })
  await loc('.dialog [role="status"]')
    .filter({ hasText: /Не удалось/ })
    .waitFor()
  await close()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await entered()
  assert.deepEqual(await state('visited'), [fresh, ...latest])
  assert.deepEqual(await state('favorites'), ['616', fresh])
  pass('Экспорт журнала, объединение, проверка формата и защита от дублей')
}

async function mentions() {
  await create({ settings: { quality: 1, reduced: true, spoilers: false } })
  const count = await ev(
    async ({ worlds, links, roster, teams }) => {
      const q = (s) => document.querySelector(s),
        all = (s) => [...document.querySelectorAll(s)]
      const press = async (el) => {
        if (!el) throw new Error('Отсутствует кнопка перехода')
        el.click()
        await Promise.resolve()
      }
      await press(q('[aria-label="Карта связей"]'))
      let n = 0
      for (const [i, edge] of links.entries()) {
        for (const [j, m] of (edge.mentions || []).entries()) {
          await press(q('.map-head .text-btn'))
          const card = all('.route-board article')[i]
          const link = card.querySelectorAll('.in-text')[j]
          const before = i + ' / ' + j + ' / ' + m.name
          if (!link || link.textContent !== m.name) throw new Error('Не найдена ссылка ' + before)
          await press(link)
          const w = worlds.find((w) => w.id === m.id)
          const name =
            m.type === 'team'
              ? teams.teams[m.key]
              : roster.rosters[m.id][m.key].name || roster.characters[m.key].name
          if (q('.official')?.textContent !== w.title || q('.guide-copy h2')?.textContent !== name)
            throw new Error('Неверное досье ' + before)
          await press(q('.sheet [aria-label="Закрыть"]'))
          n++
          if (n % 8 === 0) await new Promise(requestAnimationFrame)
        }
      }
      return n
    },
    { worlds, links, roster, teams },
  )
  assert.equal(
    count,
    links.reduce((n, e) => n + (e.mentions?.length || 0), 0),
  )
  console.log('Переходы из описаний маршрутов', count)
  report.mentions = count
}
async function movement() {
  await create({ width: 1440, height: 900, skip: false, settings: { quality: 2 } })
  const center = async () =>
    ev(() => {
      const p = document.querySelector('.pin[data-world="616"]')
      if (p.hidden) return null
      const r = p.getBoundingClientRect()
      return { x: r.left, y: r.top, d: parseFloat(p.querySelector('.hover-orbit').style.width) }
    })
  const during = await center()
  await wait(2000)
  const home = await center(),
    mouse = page.mouse
  const summary = (report.pointer = { home, during })
  assert.ok(home.d > 280 && home.d < 390)
  if (during) assert.ok(during.d < home.d * 0.92, 'вступительный полёт')
  const equals = (p, q, t = 2) =>
    p && q && Math.abs(p.x - q.x) <= t && Math.abs(p.y - q.y) <= t && Math.abs(p.d - q.d) <= t
  async function drag(x, y, dx, dy, button = 'left') {
    await mouse.move(x, y)
    await mouse.down({ button })
    await mouse.move(x + dx, y + dy, { steps: 9 })
    await mouse.up({ button })
    await wait(570)
  }
  await mouse.move(home.x, home.y)
  await loc('.pin.hot .pin-label').waitFor()
  assert.match(await read('.pin.hot .pin-label'), /Мстители/)
  await mouse.move(264, 83)
  const tag = loc('.pin[data-world="616"] .pin-label')
  await tag.hover()
  await wait(340)
  assert.equal(await countVisible('.pin[data-world="616"].hot .pin-label'), 1)
  await tag.click()
  const start = Date.now()
  await loc('.sheet').waitFor()
  await page.waitForFunction(() => document.querySelector('.bridge').style.display === 'block')
  summary.linkDelay = Date.now() - start
  await wait(1060)
  assert.equal(await read('.sheet .official'), worlds[0].title)
  const snap = () => page.screenshot({ clip: { x: 238, y: 230, width: 324, height: 300 } })
  const img = await snap()
  await drag(325, 396, 169, 77)
  assert.ok(!img.equals(await snap()), 'вращение')
  await click('[aria-label="Рассмотреть планету"]')
  await wait(730)
  assert.equal(await loc('.sheet').count(), 0)
  await mouse.move(686, 461)
  await mouse.wheel(0, -280)
  await wait(620)
  await shot('inspect')
  await key('Escape')
  await wait(780)
  assert.equal(await loc('.sheet').count(), 1)
  await key('Escape')
  await wait(1600)
  assert.ok(equals(await center(), home), 'возврат на исходную позицию')
  await drag(440, 412, 61, -22)
  const afterRotation = await center()
  assert.ok(!equals(afterRotation, home), 'поворот камеры')
  await drag(415, 446, -36, 24, 'right')
  const afterPan = await center()
  assert.ok(!equals(afterRotation, afterPan), 'ПКМ')
  await mouse.move(afterPan.x, afterPan.y)
  await mouse.wheel(0, -95)
  await wait(660)
  const closeUp = await center()
  assert.ok(closeUp.d > afterPan.d, 'зум')
  summary.custom = closeUp
  await mouse.click(closeUp.x, closeUp.y)
  await wait(1950)
  await click('[aria-label="Настройки"]')
  await loc('.quality button').nth(1).click()
  await key('Escape')
  await wait(110)
  await click('.sheet [aria-label="Закрыть"]')
  await wait(1710)
  summary.restored = await center()
  assert.ok(equals(summary.restored, closeUp, 3), 'сохранение ракурса при смене графики')
  await key('Space')
  await wait(1350)
  assert.ok(equals(await center(), home), 'пробел')
  const shifts = {}
  const step = async (k) => {
    const before = await center()
    await page.keyboard.down(k)
    await wait(126)
    await page.keyboard.up(k)
    await wait(535)
    const after = await center()
    assert.ok(!equals(before, after), k + ' не переместил камеру')
    return [after.x - before.x, after.y - before.y, after.d - before.d]
  }
  for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE']) shifts[k] = await step(k)
  assert.ok(
    shifts.KeyW[2] > 0 &&
      shifts.KeyS[2] < 0 &&
      shifts.KeyA[0] > 0 &&
      shifts.KeyD[0] < 0 &&
      shifts.KeyQ[1] > 0 &&
      shifts.KeyE[1] < 0,
  )
  await page.keyboard.down('Shift')
  shifts.boost = await step('KeyW')
  await page.keyboard.up('Shift')
  assert.ok(shifts.boost[2] > shifts.KeyW[2] * 1.4, 'ускорение')
  summary.motion = shifts
  await click('[aria-label="Начальное положение"]')
  await wait(1290)
  await click('[aria-label="Приблизить"]')
  await wait(700)
  assert.ok((await center()).d > home.d)
  await click('[aria-label="Отдалить"]')
  await wait(700)
  await click('[aria-label="Все Земли"]')
  await wait(1390)
  summary.wide = await center()
  assert.ok(!summary.wide || summary.wide.d < home.d * 0.47)
  await shot('wide')
  await key('Space')
  await wait(1300)
  assert.ok(equals(await center(), home), 'возврат с далёкого обзора')
  await click('[aria-label="Настройки"]')
  await loc('.switch-row').nth(3).click()
  await key('Escape')
  await wait(400)
  await page.mouse.move(home.x, home.y)
  await page.mouse.click(home.x, home.y)
  await wait(320)
  await shot('detail-still')
  const staticShot = await snap()
  await drag(320, 380, 134, 18)
  assert.ok(!staticShot.equals(await snap()), 'планета вращается при ручном управлении')
  console.log('Камера и вращение', summary)
}
async function countVisible(s) {
  return page.locator(s + ':visible').count()
}

async function mobile() {
  await create({ width: 390, height: 844, touch: true, dpr: 2, settings: { reduced: true, quality: 1 } })
  const cdp = await page.context().newCDPSession(page)
  const send = (type, ...points) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
  const drag = async (x, y, dx, dy) => {
    await send('touchStart', [x, y])
    for (let i = 1; i <= 9; i++) await send('touchMove', [x + (dx * i) / 9, y + (dy * i) / 9])
    await send('touchEnd')
    await wait(320)
  }
  const center = async () =>
    ev(() => {
      const p = document.querySelector('.pin[data-world="616"]')
      const r = p.getBoundingClientRect()
      return { x: r.left, y: r.top, d: parseFloat(p.querySelector('.hover-orbit').style.width) }
    })
  const summary = (report.mobile = { home: await center(), layouts: [] })
  await shot('phone')
  const pose = summary.home
  await drag(120, 403, 36, 18)
  summary.rotated = await center()
  assert.ok(Math.abs(summary.rotated.x - pose.x) > 15, 'панорама одним пальцем')
  await loc('[aria-label="Начальное положение"]').tap()
  await wait(220)
  await send('touchStart', [130, 380], [230, 380])
  for (let i = 1; i <= 8; i++) await send('touchMove', [130 - i * 3, 380], [230 + i * 3, 380])
  await send('touchEnd')
  await wait(360)
  summary.zoomed = await center()
  assert.ok(summary.zoomed.d > pose.d + 8, 'зум двумя пальцами')
  await loc('[aria-label="Начальное положение"]').tap()
  await wait(330)
  await page.touchscreen.tap(pose.x, pose.y)
  assert.equal(await read('.official'), worlds[0].title)
  await wait(240)
  await shot('phone-details')
  const handle = loc('.sheet-handle')
  const r = await handle.boundingBox()
  await drag(r.x + r.width / 2, r.y + 7, 0, -82)
  assert.equal(await handle.getAttribute('aria-pressed'), 'true')
  assert.ok((await loc('.sheet').boundingBox()).y < 270)
  await shot('reader')
  await handle.tap()
  await wait(130)
  assert.equal(await handle.getAttribute('aria-pressed'), 'false')
  await wait(200)
  const snap = () => page.screenshot({ clip: { x: 87, y: 114, width: 190, height: 190 } })
  const before = await snap()
  await drag(146, 186, 83, 10)
  assert.ok(!before.equals(await snap()), 'вращение выбранной планеты')
  const rotated = await snap()
  await send('touchStart', [150, 200], [230, 200])
  for (let i = 1; i <= 8; i++) await send('touchMove', [150 - i * 3, 200], [230 + i * 3, 200])
  await send('touchEnd')
  await wait(300)
  assert.ok(!rotated.equals(await snap()), 'приближение в режиме просмотра')
  const tap = async (s) => loc(s).first().tap()
  await tap('.guide-tabs button:nth-child(2)')
  await tap('.cast-link')
  await tap('.variant-actions .primary')
  await tap('.map-head .text-btn')
  assert.ok((await countVisible('.route-board .world-row')) > 4)
  await tap('.route-board .world-row')
  await tap('.sheet [aria-label="Закрыть"]')
  await tap('.map-head [aria-label="Закрыть"]')
  await tap('.mobile-journal')
  assert.ok((await countVisible('.dialog .world-row')) > 0)
  await tap('.dialog [aria-label="Закрыть"]')
  await tap('.filter-toggle')
  await tap('.filter-options.team button')
  await tap('.filter-bottom .primary')
  await tap('.active-query .icon-btn')
  const sizes = [
    [320, 568],
    [360, 740],
    [390, 844],
    [412, 915],
    [568, 320],
    [740, 360],
    [844, 390],
    [768, 1024],
    [1024, 768],
  ]
  const overflow = async (state) =>
    ev((state) => {
      const boxes = []
      for (const el of document.querySelectorAll(
        '.header,.finder,.dock,.dialog,.sheet,.sheet-top,.guide-tabs,.guide-content,.comparison,.pair,.compare-panel,.map-head,.route-board,.find-bar,.query-box,.filter-box,.focus-footer',
      )) {
        const r = el.getBoundingClientRect()
        if (!r.height || !r.width) continue
        if (
          r.left < -2 ||
          r.right > innerWidth + 2 ||
          r.bottom > innerHeight + 3 ||
          r.top < -2 ||
          el.scrollWidth > el.clientWidth + 3 ||
          (el.matches('.guide-content') && r.height < 68)
        )
          boxes.push({
            state,
            el: el.className,
            x: Math.round(r.x),
            w: r.width,
            h: r.height,
            y: Math.round(r.y),
            overflow: el.scrollWidth - el.clientWidth,
          })
      }
      return boxes
    }, state)
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await wait(235)
    const layout = { width, height, issues: await overflow('обзор') }
    if (width <= 412 && height > width) {
      for (const bottom of [false, true]) {
        const r = await loc('.find-input').boundingBox()
        await page.touchscreen.tap(r.x + r.width * 0.5, bottom ? r.y + r.height - 3 : r.y + 3)
        assert.ok(await loc('.query-box').isVisible(), 'касание у края поля поиска')
        await tap('.close-find')
        const box = await loc('.filter-toggle').boundingBox()
        assert.ok(box.height >= 40, 'активная высота фильтров')
        await page.touchscreen.tap(box.x + box.width * 0.5, bottom ? box.y + box.height - 3 : box.y + 3)
        assert.ok(await loc('.filter-box').isVisible(), 'касание у края кнопки фильтров')
        await tap('.filter-bottom .primary')
      }
    }
    summary.layouts.push(layout)
    await tap('.filter-toggle')
    layout.issues.push(...(await overflow('фильтры')))
    await tap('.filter-bottom .primary')
    await tap('[aria-label="Случайная вселенная"]')
    await wait(155)
    layout.issues.push(...(await overflow('панель')))
    if (width === 320 || width === 568 || width === 844) await shot('small-' + width)
    for (let t = 1; t <= 7; t++) {
      await tap('.guide-tabs button:nth-child(' + t + ')')
      await ev(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      layout.issues.push(...(await overflow('раздел ' + t)))
    }
    await tap('.guide-tabs button:nth-child(6)')
    await tap('.guide-content .primary')
    layout.issues.push(...(await overflow('карта мира')))
    if (width === 320 || width === 390) await shot('routes-' + width)
    await tap('.scope-btn')
    await tap('.map-head [aria-label="Закрыть"]')
    await tap('[aria-label="Сравнение"]')
    await wait(155)
    layout.issues.push(...(await overflow('сравнение')))
    if (width === 390 || width === 568) await shot('compare-' + width)
    await tap('.comparison [aria-label="Закрыть"]')
    await tap('[aria-label="Карта связей"]')
    await tap('.map-head .text-btn')
    layout.issues.push(...(await overflow('карта')))
    await tap('.map-head [aria-label="Закрыть"]')
    console.log('Экран', width, height, layout.issues.length, layout.issues.slice(0, 2))
  }
  assert.equal(summary.layouts.flatMap((x) => x.issues).length, 0)
}
async function fallback() {
  await create({ disable: true, settings: { reduced: true } })
  assert.equal(await loc('.fallback .world-row').count(), worlds.length)
  await click('.fallback .world-row')
  await click('.guide-tabs button:nth-child(2)')
  await click('.cast-link')
  assert.ok((await read('.guide-copy')).includes('Питер Паркер'))
  await click('.sheet [aria-label="Закрыть"]')
  await click('[aria-label="Сравнение"]')
  assert.equal(await loc('.compare-row').count(), 13)
  await click('.comparison [aria-label="Закрыть"]')
  await click('[aria-label="Карта связей"]')
  assert.equal(await loc('.route-board article').count(), links.length)
  await click('.route-board .route-ends button')
  assert.ok(await loc('.sheet').isVisible())
  report.fallback = 'OK'
}

async function perf() {
  const width = Number(process.env.WIDTH || 1920),
    height = Number(process.env.HEIGHT || 1080)
  await create({ width, height, settings: { quality: 2, fps: true } })
  const gpu = await ev(() => {
    const c = document.querySelector('.sky').getContext('webgl2'),
      d = c.getExtension('WEBGL_debug_renderer_info')
    return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'нет данных'
  })
  console.log(gpu)
  const samples = []
  report.perf = { width, height, gpu, samples }
  async function sample(mode, n = 3300) {
    await wait(1650)
    const data = await ev(
      (duration) =>
        new Promise((resolve) => {
          const at = performance.now(),
            frames = []
          let last
          function collect(time) {
            if (last && time - last > 0) frames.push(time - last)
            last = time
            if (time - at < duration) {
              requestAnimationFrame(collect)
              return
            }
            frames.sort((a, b) => a - b)
            const pct = (q) => Math.round(frames[Math.floor((frames.length - 1) * q)] * 10) / 10
            const c = document.querySelector('.sky')
            resolve({
              frames: frames.length,
              meanFPS: Math.round((1000 * frames.length) / frames.reduce((a, b) => a + b, 0)),
              medMs: pct(0.5),
              p95Ms: pct(0.95),
              p99Ms: pct(0.99),
              above33: frames.filter((f) => f > 33.34).length,
              canvas: [c.width, c.height],
              stats: document.querySelector('.performance').textContent,
            })
          }
          requestAnimationFrame(collect)
        }),
      n,
    )
    samples.push({ mode, ...data })
    console.log(mode, data)
  }
  const quality = async (n) => {
    await click('[aria-label="Настройки"]')
    await loc('.quality button').nth(n).click()
    await key('Escape')
  }
  const loaded = async (n) =>
    page.waitForFunction((k) => document.querySelector('.performance')?.textContent.includes(k + 'К'), n, {
      timeout: 19000,
    })
  await sample('Обзор, высокая', 4300)
  await page.mouse.click(Math.round(width * 0.482), Math.round(height * 0.46))
  await loaded(4)
  await wait(1600)
  await sample('Земля-616, высокая', 4300)
  await quality(3)
  await loaded(8)
  await sample('Земля-616, ультра', 4300)
  await shot('ultra')
  await quality(0)
  await loaded(2)
  await sample('Земля-616, низкая')
  await quality(1)
  await sample('Земля-616, средняя')
  await quality(2)
  await loaded(4)
  await key('Escape')
  await wait(1550)
  await click('[aria-label="Карта связей"]')
  await sample('Карта связей, высокая', 3650)
  if (remote) {
    for (const name of [
      'earth4.ktx2',
      'earth8.ktx2',
      'relief4.ktx2',
      'clouds4.ktx2',
      'basis_transcoder.wasm',
    ])
      assert.ok(remote.served.has('space/' + name), name)
  }
}
try {
  if (wants('startup')) await startup()
  if (wants('catalog')) await catalog()
  if (wants('interface')) await controls()
  if (wants('mentions')) await mentions()
  if (wants('pointer')) await movement()
  if (wants('mobile')) await mobile()
  if (wants('fallback')) await fallback()
  if (wants('perf')) await perf()
  assert.deepEqual(errors, [])
  assert.deepEqual(external, [])
  assert.equal(remote?.failed.size || 0, 0)
  console.log('OK', JSON.stringify(report))
} catch (e) {
  console.error(e.stack)
  report.failure = String(e.stack)
  if (page && !page.isClosed()) {
    await shot('failed-' + cases.join('-')).catch(() => {})
    console.log(
      await read('main')
        .then((t) => t.slice(-450))
        .catch(() => ''),
    )
  }
  process.exitCode = 1
} finally {
  if (remote) {
    report.served = Array.from(remote.served)
    report.failed = Array.from(remote.failed)
  }
  if (out)
    fs.writeFileSync(
      path.join(
        out,
        (process.env.EDGE ? 'edge-' : 'chrome-') +
          (file ? 'offline-' : 'host-') +
          (cases.join('-') || 'all') +
          '.json',
      ),
      JSON.stringify(report, null, 2),
    )
  await browser.close()
  remote?.close()
}
