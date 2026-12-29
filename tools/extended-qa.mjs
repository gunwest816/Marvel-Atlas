import { chromium } from 'playwright-core'
import { site, root } from './site.mjs'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const { OFFLINE, REPORT_DIR, CHROME_BIN, EDGE, FILE } = process.env
const wanted = process.argv.slice(2)
const run = (k) => !wanted.length || wanted.includes(k)
const articles = JSON.parse(fs.readFileSync(path.join(root, 'src/data/cosmos.json'), 'utf8'))
const web = OFFLINE === '1' ? null : await site()
const url = web?.url || pathToFileURL(path.resolve(root, FILE || 'Marvel-Atlas.html')).href
const browser = await chromium.launch({
  executablePath:
    CHROME_BIN ||
    (EDGE
      ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
      : 'C:/Program Files/Google/Chrome/Application/chrome.exe'),
  headless: true,
  args: [
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--no-first-run',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
})
if (REPORT_DIR) fs.mkdirSync(REPORT_DIR, { recursive: true })
const report = {
  browser: browser.version(),
  source: web ? 'http' : 'file',
  errors: [],
  warnings: [],
  outside: [],
  ok: [],
  layout: [],
}
let page
const loc = (s) => page.locator(s)
const click = (s) => loc(s).first().click()
const key = (s) => page.keyboard.press(s)
const shot = async (name) => {
  if (REPORT_DIR)
    await page.screenshot({ path: path.join(REPORT_DIR, 'ext-' + name + '.png'), timeout: 18000 })
}
const wait = (ms) => page.waitForTimeout(ms)
const mark = (msg) => {
  report.ok.push(msg)
  console.log(msg)
}
async function start(width = 1320, height = 820, mobile = false, reduced = false, nogl = false) {
  if (page) await page.context().close()
  page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(7900)
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !(nogl && /webgl|context/i.test(m.text())))
      report.errors.push(m.text().slice(0, 340))
    if (m.type() === 'warning' && !/ReadPixels|GPU stall/.test(m.text()))
      report.warnings.push(m.text().slice(0, 255))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(web?.url || 'file:'))
      report.outside.push(r.url().slice(0, 150))
  })
  await page.addInitScript(
    ({ nogl, reduced }) => {
      if (nogl) {
        const old = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
          return kind.startsWith('webgl') ? null : old.call(this, kind, ...args)
        }
      }
      if (sessionStorage.extendedTest) return
      sessionStorage.extendedTest = 'true'
      localStorage.setItem('atlas.v1.intro', 'true')
      localStorage.setItem('atlas.v1.visited', '["1610"]')
      localStorage.setItem('atlas.v1.favorites', '["928"]')
      localStorage.setItem('atlas.v1.settings', JSON.stringify({ quality: 1, spoilers: true, reduced }))
      localStorage.setItem(
        'marvel.route.ru.v1',
        JSON.stringify({ checks: ['1-0', '11-1_0'], chapter: 1, mode: 1 }),
      )
    },
    { nogl, reduced },
  )
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 31000 })
  await page.waitForSelector('body[data-ready="1"]', { timeout: 25000 })
  assert.equal(await loc('.atlas.failed').count(), Number(nogl))
  await wait(620)
}
const article = async (id) => loc('[data-article="' + id + '"]').waitFor()
const section = (name) => click('[data-section="' + name + '"]')
const leave = () => click('.study-exit')
const trigger = () => click('.directory-trigger')
const showTime = () => loc('.countdown time').textContent()
async function desktop() {
  await start()
  await key('c')
  await article('multiverse')
  await click('[data-jump="eternity"]')
  await article('eternity')
  await click('[aria-label="К предыдущей теме"]')
  await article('multiverse')
  await trigger()
  await loc('.topic-query input').fill('Immortal Hulk')
  await key('Enter')
  await article('below')
  await click('.topic-example .show-spoiler')
  assert.equal(await loc('.topic-example p').count(), 1)
  await click('.topic-book')
  await loc('#task-3-b.book-flash').waitFor()
  await click('.book-close')
  await article('below')
  await click('[aria-label="Параметры просмотра"]')
  await loc('.shade .settings').waitFor()
  await key('Escape')
  await article('below')
  await leave()
  await loc('.find-input input').fill('Living Tribunal')
  await click('.cosmic-hit')
  await article('tribunal')
  await key('Escape')
  await loc('.find-input input').fill('Вечность')
  await click('.cosmic-hit')
  await article('eternity')
  await key('Escape')
  const data = await page.evaluate(() => [
    localStorage.getItem('atlas.v1.visited'),
    localStorage.getItem('atlas.v1.favorites'),
    JSON.parse(localStorage.getItem('marvel.route.ru.v1')).checks.sort().join('/'),
  ])
  assert.deepEqual(data, ['["1610"]', '["928"]', '1-0/11-1_0'])
  mark('Указатель, обе раскладки поиска, чтение, возврат, спойлеры и сохранения версии 1')
  await click('[aria-label="Сравнение"]')
  await loc('.pair-world select').last().selectOption('1610')
  await click('.compare-collision')
  const pair = () => loc('.sim-world select').evaluateAll((nodes) => nodes.map((s) => s.value))
  assert.deepEqual(await pair(), ['616', '1610'])
  assert.equal(await loc('.seat-0 option').count(), 36)
  await click('.sim-swap')
  assert.deepEqual(await pair(), ['1610', '616'])
  await loc('.seat-0 select').selectOption('2149')
  assert.equal(await loc('.seat-1 option[value="2149"]').isDisabled(), true)
  await loc('.seat-1 select').selectOption('928')
  await click('[data-view="first"]')
  await click('.sim-wide')
  assert.equal(await loc('.sim-panel').isVisible(), false)
  await key('Escape')
  assert.equal(await loc('.sim-panel').isVisible(), true)
  await click('[aria-label="Сближение"]')
  assert.equal(await showTime(), '04:00:00')
  await click('[data-view="second"]')
  await click('[data-view="orbit"]')
  await click('.sim-rate button:last-child')
  await click('.sim-play')
  await wait(490)
  await click('.sim-play')
  const snapshot = await showTime()
  assert.notEqual(snapshot, '04:00:00')
  await wait(260)
  assert.equal(await showTime(), snapshot)
  await key('ArrowRight')
  assert.notEqual(await showTime(), snapshot)
  await click('[aria-label="Исход"]')
  assert.equal(await showTime(), '00:00:00')
  for (const [variant, expected] of [
    ['first', /2149/],
    ['second', /928/],
    ['repulse', /расходятся/],
    ['collision', /соприкоснулись/],
  ]) {
    await loc('.sim-ending select').selectOption(variant)
    assert.match(await loc('.sim-story p').innerText(), expected)
  }
  await click('.sim-more')
  assert.equal(await loc('.sim-notes a').count(), 3)
  await click('.sim-play')
  await wait(300)
  await click('[aria-label="В начало"]')
  assert.equal(await showTime(), '08:00:00')
  await click('.sim-links button:first-child')
  await article('incursions')
  await click('.topic-sim')
  assert.deepEqual(await pair(), ['2149', '928'])
  await leave()
  assert.deepEqual(await loc('.pair-world select').evaluateAll((n) => n.map((s) => s.value)), ['616', '1610'])
  await click('.comparison [aria-label="Закрыть"]')
  mark('Сравнение, замена пары, 3 камеры, скорость, перемотка, пауза, повтор и 4 исхода')
  await click('[aria-label="Случайная вселенная"]')
  await wait(520)
  const from = await loc('.sheet h1').innerText()
  await loc('.fly-target select').selectOption(from.includes('616') ? '928' : '616')
  await loc('.jump-hud').waitFor()
  await key('Space')
  await loc('.jump-hud').waitFor({ state: 'detached' })
  await click('[aria-label="Настройки"]')
  await click('.flight-setting button:nth-child(2)')
  await key('Escape')
  await loc('.fly-target select').selectOption('2149')
  await wait(200)
  assert.equal(await loc('.jump-hud').count(), 0)
  await click('[aria-label="Настройки"]')
  await click('.flight-setting button:nth-child(1)')
  await key('Escape')
  await loc('.fly-target select').selectOption('65')
  assert.equal(await loc('.jump-hud').count(), 0)
  await click('.world-studies button:last-child')
  assert.deepEqual(await pair(), ['65', '616'])
  await leave()
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 31000 })
  await page.waitForSelector('body[data-ready="1"]', { timeout: 25000 })
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('atlas.v1.settings')).flight), 0)
  mark('Перелёт, пропуск, быстрый и мгновенный режимы, запуск из досье и сохранение настроек')
}
async function readings() {
  await start(1240, 760, false, true)
  await click('[aria-label="Космология"]')
  const tested = await page.evaluate(async (entries) => {
    const q = (s) => document.querySelector(s)
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    async function act(s) {
      const el = q(s)
      if (!el) throw new Error('Нет элемента ' + s)
      el.click()
      await frame()
    }
    let bodies = 0,
      topics = 0,
      edges = 0,
      books = 0
    for (const t of entries) {
      await act('.directory-trigger')
      if (!q('[data-topic="' + t.id + '"]')) await act('.study-filter button[aria-pressed="false"]')
      await act('[data-topic="' + t.id + '"]')
      if (!q('[data-article="' + t.id + '"]')) throw new Error(t.id)
      topics++
      const area = q('.topic-body')
      if (area.scrollWidth > area.clientWidth + 2) throw new Error('Ширина ' + t.title)
      for (const id of Object.keys(t.links)) {
        const b = q('[data-jump="' + id + '"]')
        if (!b) throw new Error('Орбита ' + id)
        edges++
      }
      bodies += area.querySelectorAll('.study-worlds button').length
      await act('.topic-book')
      if (!q('.reader[open] #task-' + t.route + '.book-flash')) throw new Error(t.id + ' -> ' + t.route)
      books++
      await act('.book-close')
    }
    return { topics, edges, books, bodies }
  }, articles)
  report.catalog = tested
  assert.equal(tested.topics, articles.length)
  mark('Все статьи, пути и цели в маршруте ' + JSON.stringify(tested))
}
async function inspect(screen) {
  if (await loc('.study-nodes').count()) await loc('.study-nodes[data-placed]').waitFor()
  await wait(170)
  const problems = await page.evaluate(() => {
    const all = (s) =>
      [...document.querySelectorAll(s)].filter(
        (e) => e.offsetHeight && getComputedStyle(e).visibility !== 'hidden',
      )
    const issues = []
    const describe = (el) => el.getAttribute('aria-label') || el.className || el.innerText
    const check = (el) => {
      const r = el.getBoundingClientRect()
      if (
        r.x < -2 ||
        r.y < -2 ||
        r.right > innerWidth + 2 ||
        r.bottom > innerHeight + 2 ||
        el.scrollWidth > el.clientWidth + 4
      ) {
        issues.push([describe(el), Math.round(r.x), Math.round(r.y), el.clientWidth, el.scrollWidth])
      }
    }
    const overlaps = (s) => {
      const group = all(s)
      for (let i = 0; i < group.length; i++) {
        const a = group[i].getBoundingClientRect()
        for (let j = i + 1; j < group.length; j++) {
          const b = group[j].getBoundingClientRect()
          if (
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3
          )
            issues.push(['intersection', describe(group[i]), describe(group[j])])
        }
      }
    }
    all(
      '.dock,.dock button,.foot-tools,.scale-meter,.study-top,.study-top nav,.study-top nav button,.study-actions,.study-nodes button span,.study-space,.topic-panel,.topic-body,.topic-bar,.topic-end,.sim-stage,.sim-head,.sim-transport,.sim-panel,.sim-rate,.sim-tags,.sim-playback,.study-camera,.sim-views',
    ).forEach(check)
    for (const e of all('.sim-ending'))
      if (e.scrollWidth > e.clientWidth + 3) issues.push(['scenario overflow', e.scrollWidth])
    overlaps('.dock,.foot-tools,.scale-meter')
    if (innerWidth < 740 && innerHeight > innerWidth * 0.95) overlaps('.pin-label,.foot-tools,.scale-meter')
    overlaps('.study-top nav,.study-actions,.study-exit')
    overlaps('.study-nodes button span,.study-camera>div,.topic-panel,.sim-head,.sim-transport,.sim-panel')
    overlaps('.sim-tags span,.sim-stage .study-camera>div,.sim-transport')
    return issues
  })
  if (problems.length) {
    report.layout.push([screen, problems])
    console.log('Layout', screen, JSON.stringify(problems).slice(0, 250))
    await shot('layout-' + screen)
  }
}
async function mobile() {
  await start(390, 844, true, true)
  const tap = (s) => loc(s).first().tap()
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [320, 720],
    [360, 740],
    [412, 915],
    [568, 320],
    [667, 375],
    [740, 360],
    [844, 390],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1024, 1366],
    [990, 740],
    [1240, 680],
    [1366, 768],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    const id = width + 'x' + height
    await inspect(id + '-dock')
    await tap('[aria-label="Космология"]')
    await inspect(id + '-cosmos')
    if (width === 390) {
      await tap('.study-handle')
      assert.ok(await loc('.observatory.expanded').count())
      await tap('.study-handle')
      await tap('[data-jump="eternity"]')
      await article('eternity')
      await tap('.topic-book')
      await tap('.book-close')
    } else await tap('[data-section="entities"]')
    await inspect(id + '-entities')
    await tap('[data-section="incursion"]')
    await inspect(id + '-incursion')
    await tap('[aria-label="Сближение"]')
    assert.equal(await showTime(), '04:00:00')
    await tap('[data-view="second"]')
    if ([320, 390, 568, 1024].includes(width)) {
      await tap('.sim-wide')
      await inspect(id + '-wide')
      await tap('.sim-wide')
    }
    if ([320, 390, 568, 844, 1024].includes(width)) await shot('surface-' + id)
    await tap('.study-exit')
    if (width === 390 || width === 568) {
      await tap('[aria-label="Случайная вселенная"]')
      await loc('.fly-target select').selectOption({ index: 1 })
      assert.equal(await loc('.jump-hud').count(), 0)
      await tap('.sheet [aria-label="Закрыть"]')
    }
  }
  assert.equal(report.layout.length, 0, 'Проблемы адаптивной вёрстки')
  mark('Сенсорное управление, мгновенный режим и 17 размеров экрана')
}
async function fallback() {
  await start(390, 844, true, true, true)
  await click('[aria-label="Космология"]')
  await click('.flat [data-jump="universe"]')
  await article('universe')
  await click('.topic-book')
  await loc('#task-3-2.book-flash').waitFor()
  await click('.book-close')
  await section('incursion')
  await loc('.flat-space').waitFor()
  await click('[aria-label="Сближение"]')
  assert.equal(await showTime(), '04:00:00')
  await click('[aria-label="Исход"]')
  await shot('fallback')
  await leave()
  await loc('.fallback').waitFor()
  mark('Переходы, чтение и симуляция без WebGL')
}
try {
  if (run('desktop')) await desktop()
  if (run('readings')) await readings()
  if (run('mobile')) await mobile()
  if (run('fallback')) await fallback()
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.outside, [])
  assert.equal(web?.failed.size || 0, 0)
  console.log('OK', report.browser, report.source, 'warnings', report.warnings.length)
} catch (e) {
  report.failure = e.stack
  console.error(e.stack)
  if (page && !page.isClosed()) await shot('failed-' + wanted.join('-')).catch(() => {})
  process.exitCode = 1
} finally {
  if (REPORT_DIR)
    fs.writeFileSync(
      path.join(REPORT_DIR, 'extended-' + report.source + '-' + (wanted.join('-') || 'all') + '.json'),
      JSON.stringify(report, null, 2),
    )
  await browser.close()
  web?.close()
}
