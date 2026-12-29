import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import { site, root } from './site.mjs'
const file = process.env.OFFLINE === '1'
const remote = file ? null : await site()
const url = remote?.url || pathToFileURL(path.resolve(root, process.env.FILE || 'Marvel-Atlas.html')).href
const read = (n) => JSON.parse(fs.readFileSync(path.join(root, 'src/data/' + n + '.json'), 'utf8'))
const worlds = read('worlds'),
  chapters = read('route'),
  links = read('route-links')
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_BIN ||
    (process.env.EDGE
      ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
      : 'C:/Program Files/Google/Chrome/Application/chrome.exe'),
  headless: true,
  args: [
    '--no-first-run',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
})
const report = {
  source: file ? 'offline' : 'http',
  browser: browser.version(),
  errors: [],
  external: [],
  pass: [],
}
const out = process.env.REPORT_DIR
if (out) fs.mkdirSync(out, { recursive: true })
const ok = (s) => {
  report.pass.push(s)
  console.log(s)
}
const wants = (n) => process.argv.length === 2 || process.argv.slice(2).includes(n)
let page
const loc = (s) => page.locator(s),
  click = async (s) => loc(s).first().click(),
  press = (k) => page.keyboard.press(k),
  wait = (t) => page.waitForTimeout(t)
const ev = (fn, arg) => page.evaluate(fn, arg)
const state = () => ev(() => JSON.parse(localStorage['marvel.route.ru.v1']))
const shot = async (name) => {
  if (out) await page.screenshot({ path: path.resolve(out, name + '.png') })
}
const chapter = (n) => click('.reader-contents [data-chapter="' + n + '"]')
const mode = (n) => loc('.book-mode').nth(n).click()
const book = async () => {
  await click('.route-button')
  await loc('.reader[open]').waitFor()
}
const ready = () => page.waitForSelector('body[data-ready="1"]', { timeout: 22000 })
const create = async ({ mobile = false, fallback = false, blocked = false } = {}) => {
  if (page) await page.context().close()
  page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  page.setDefaultTimeout(6200)
  if (file) await page.context().setOffline(true)
  page.on('pageerror', (e) => report.errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error' && !fallback) report.errors.push(e.text().slice(0, 160))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(remote?.url || 'file:'))
      report.external.push(r.url().slice(0, 120))
  })
  await page.addInitScript(
    ({ fallback, blocked }) => {
      if (fallback) {
        const old = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type.startsWith('webgl') ? null : old.call(this, type, ...args)
        }
      }
      localStorage['atlas.v1.intro'] = 'true'
      localStorage['atlas.v1.settings'] = JSON.stringify({ quality: 1, reduced: true })
      if (blocked)
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new Error('Доступ к памяти запрещён')
          },
        })
    },
    { fallback, blocked },
  )
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 36000 })
  await ready()
  await wait(150)
}
async function integration() {
  await create()
  await book()
  await loc('.cover-art canvas[data-rendered="838"]').waitFor()
  assert.ok((await loc('.book-meter').innerText()).includes('0 из 50'))
  await shot('reader')
  for (const [i, n] of [50, 156, 63, 91, 2].entries()) {
    await mode(i)
    assert.match(await loc('.book-meter').innerText(), new RegExp('из ' + n + '$'))
  }
  await mode(0)
  await chapter(1)
  await click('#task-1-0 h3 label')
  assert.equal(await loc('#task-1-0 input').isChecked(), true)
  await click('.book-resume')
  assert.ok(await loc('#task-1-1.book-flash').count())
  await chapter(11)
  await click('#task-11-1 .book-steps summary')
  await click('#step-11-1_0 input')
  assert.equal(await loc('#task-11-1 .entry-tick input').evaluate((el) => el.indeterminate), true)
  await click('#task-11-1 .entry-tick input')
  assert.equal(await loc('#task-11-1 .book-steps input:checked').count(), 9)
  await click('#task-11-1 .entry-tick input')
  await click('#step-11-1_0 input')
  const planet = loc('#task-11-1 .book-planet').last()
  await planet.scrollIntoViewIfNeeded()
  const readY = () => loc('.reader-page').evaluate((el) => el.scrollTop)
  const y = await readY()
  await planet.click()
  await loc('.sheet').waitFor()
  assert.match(await loc('.sheet-top h1').innerText(), /1610/)
  await click('.star-btn')
  await click('.back-book')
  assert.equal(await loc('#task-11-1 .book-steps').evaluate((el) => el.open), true)
  assert.ok(Math.abs(y - (await readY())) <= 3, 'Сохранение позиции ' + y + ' / ' + (await readY()))
  await click('.book-close')
  await loc('.guide-tabs button').last().click()
  const secret = loc('.work-ref').nth(4)
  assert.equal(await secret.locator('input').evaluate((el) => el.indeterminate), true)
  await secret.locator('input').click()
  await secret.locator('button').click()
  assert.equal(await loc('#task-11-1 .book-steps input:checked').count(), 9)
  await click('.book-close')
  await click('.book-summary')
  assert.equal(await loc('.book-world-picker select').inputValue(), '1610')
  await loc('.book-world-picker select').selectOption('a1610')
  assert.equal(await loc('.book-entry').count(), 2)
  await loc('.book-world-picker select').selectOption('1610')
  assert.ok((await loc('.book-entry').count()) > 2)
  await click('.reader-scope button')
  await click('.book-close')
  await click('.sheet [aria-label="Закрыть"]')
  await loc('.find-input input').fill('Тайные войны')
  await click('.find-route')
  assert.equal(await loc('.reader-search input').inputValue(), 'Тайные войны')
  assert.ok(await loc('#task-11-1').isVisible())
  await loc('.reader-search input').fill('Земля-616')
  assert.equal(await loc('#task-13-1').count(), 0)
  await loc('.reader-search input').fill('нетсовпадений00000000')
  assert.equal(await loc('.book-empty').count(), 1)
  await press('Escape')
  await press('Escape')
  await loc('.reader[open]').waitFor({ state: 'hidden' })
  await click('.explorer-btn')
  const [download] = await Promise.all([page.waitForEvent('download'), click('.journal-transfer a')])
  const saved = JSON.parse(fs.readFileSync(await download.path(), 'utf8'))
  assert.equal(saved.route.checks.length, 10)
  assert.deepEqual(saved.favorites, ['1610'])
  await create()
  await click('.explorer-btn')
  const upload = async (data) =>
    loc('.journal-transfer input').setInputFiles({
      name: 'journal.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await upload({ format: saved.format, visited: ['616'], favorites: ['65'] })
  await loc('.dialog [role=status]')
    .filter({ hasText: /Добавлено/ })
    .waitFor()
  await upload(saved)
  await loc('.dialog [role=status]')
    .filter({ hasText: /маршрута — 10/ })
    .waitFor()
  await upload(saved)
  await loc('.dialog [role=status]')
    .filter({ hasText: /Новых записей нет/ })
    .waitFor()
  await upload({ checks: ['11-1_0', '1-1', '__proto__', 'deleted-id'], mode: 1, chapter: 0 })
  await loc('.dialog [role=status]')
    .filter({ hasText: /маршрута — 1\./ })
    .waitFor()
  await upload({ ...saved, route: { checks: [99] } })
  await loc('.dialog [role=status]')
    .filter({ hasText: /Не удалось/ })
    .waitFor()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready()
  assert.deepEqual((await state()).checks, [...saved.route.checks, '1-1'])
  assert.deepEqual(await ev(() => JSON.parse(localStorage['atlas.v1.favorites'])), ['65', '1610'])
  await press('KeyR')
  await loc('.reader[open]').waitFor()
  assert.equal(await loc('#task-11-1 .book-steps input:checked').count(), 9)
  const pdf = await page.pdf({ format: 'A4' })
  report.corePages = (pdf.toString('binary').match(/\/Type \/Page\b/g) || []).length
  assert.ok(report.corePages > 5)
  await press('Escape')
  await click('.explorer-btn')
  await click('.dialog .book-summary')
  await loc('.reader[open]').waitFor()
  ok('Пять режимов, отметки, раскрытие, возврат, фильтры, печать и журнал')
}
async function verifyLinks() {
  await create()
  await book()
  const result = await ev(
    async ({ worlds, links, chapters }) => {
      const q = (s) => document.querySelector(s),
        all = (s) => Array.from(document.querySelectorAll(s))
      const expect = (b, msg) => {
        if (!b) throw Error(msg)
      }
      const act = async (el) => {
        expect(el, 'Нет элемента')
        el.click()
        await Promise.resolve()
        await Promise.resolve()
        await Promise.resolve()
      }
      const frame = () => new Promise((r) => requestAnimationFrame(r))
      const stats = { worlds: 0, works: 0, rows: 0, travel: 0, checks: 0, steps: 0 }
      await act(all('.book-mode')[1])
      for (const [i, c] of chapters.entries()) {
        await act(q('.reader-contents [data-chapter="' + i + '"]'))
        expect(q('.chapter-title h2')?.textContent === c.title, 'Глава ' + i)
        const rows = all('.book-entry')
        expect(rows.length === c.rows.length, 'Число пунктов ' + i)
        for (const [n, row] of rows.entries()) {
          const r = c.rows[n]
          expect(row.dataset.entry === r.id, 'Пункт ' + r.id)
          const planets = Array.from(row.querySelectorAll('.book-planet'))
          expect(planets.length === r.worlds.length, 'Ссылки ' + r.id)
          stats.rows++
          stats.steps += row.querySelectorAll('.book-steps input').length
          stats.travel += planets.length
        }
        await frame()
      }
      await act(q('.book-close'))
      for (const [i, w] of worlds.entries()) {
        await act(q('.open-query'))
        await act(all('.query-box .world-row')[i])
        expect(q('.official')?.textContent === w.title, 'Выбор мира ' + w.id)
        await act(all('.guide-tabs button')[6])
        const refs = all('.work-ref')
        expect(refs.length === links[w.id].length, 'Рекомендации ' + w.id)
        await act(q('.guide-content .book-summary'))
        expect(q('.reader[open] .book-world-picker select')?.value === w.id, 'Кнопка мира ' + w.id)
        const filter = chapters
          .flatMap((c) => c.rows)
          .filter((r) => r.worlds.includes(w.id))
          .map((r) => r.id)
        expect(
          all('.book-entry')
            .map((e) => e.dataset.entry)
            .join() === filter.join(),
          'Подборка ' + w.id,
        )
        await act(q('.book-close'))
        for (const [j, el] of refs.entries()) {
          const t = links[w.id][j],
            id = t.replace(/^\*/, '')
          const pin = el.querySelector('.work-shortcut input')
          expect(Boolean(pin) === t.startsWith('*'), 'Отметка ' + t)
          if (pin) {
            await act(pin)
            expect(pin.checked, 'Поставить ' + t)
            stats.checks++
          }
          await act(el.querySelector('.work-shortcut button'))
          const dest = document.getElementById((id.includes('_') ? 'step-' : 'task-') + id)
          expect(
            q('.reader[open]') && dest?.classList.contains('book-flash'),
            'Переход ' + w.id + '/' + j + ' ' + t,
          )
          if (pin) expect(dest.querySelector('input').checked, 'Синхронизация ' + t)
          await act(q('.book-close'))
          if (pin) {
            await act(pin)
            expect(!pin.checked, 'Снять ' + t)
          }
          stats.works++
        }
        await act(q('.sheet [aria-label="Закрыть"]'))
        stats.worlds++
        await frame()
      }
      return stats
    },
    { worlds, links, chapters },
  )
  report.links = result
  assert.equal(result.worlds, 36)
  assert.equal(result.works, 119)
  assert.equal(result.rows, 156)
  assert.equal(result.steps, 155)
  assert.equal(result.travel, 192)
  console.log(result)
  ok('Все 36 подборок и 119 переходов из рекомендаций')
}
async function verifyFallback() {
  await create({ fallback: true, blocked: true })
  await click('.route-button')
  await loc('.book-warning').waitFor()
  await click('#task-1-0 input')
  await click('#task-1-0 .book-planet')
  await click('.back-book')
  assert.equal(await loc('#task-1-0 input').isChecked(), true)
  await click('.book-close')
  await click('.sheet [aria-label="Закрыть"]')
  await click('.explorer-btn')
  const data = await loc('.journal-transfer a').getAttribute('href')
  assert.ok(JSON.parse(decodeURIComponent(data.split(',')[1])).route.checks.includes('1-0'))
  ok('Текстовый режим без WebGL, заблокированная память и экспорт')
}
async function testSizes() {
  await create({ mobile: true })
  const tap = async (s) => loc(s).first().tap()
  const sizes = [
    [320, 568],
    [360, 740],
    [390, 844],
    [412, 915],
    [430, 932],
    [568, 320],
    [690, 360],
    [740, 360],
    [844, 390],
    [896, 414],
    [768, 1024],
    [820, 1180],
    [960, 620],
    [970, 670],
    [1024, 768],
    [1120, 700],
    [1200, 675],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ]
  report.layouts = []
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await wait(95)
    const dock = await ev(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect()
      const a = rect('.dock'),
        b = rect('.foot-tools'),
        c = rect('.scale-meter')
      const overlap = (e) =>
        e.width && a.x < e.right - 1 && a.right > e.x + 1 && a.bottom > e.y + 1 && a.y < e.bottom - 1
      return a.left < 0 || a.right > innerWidth + 1 || overlap(b) || overlap(c) ? ['dock'] : []
    })
    await tap('.route-button')
    await wait(95)
    const issues = await ev(() => {
      const issues = []
      const visible = [
        '.reader-top',
        '.reader-body',
        '.book-tools',
        '.book-meter',
        '.reader-page',
        '.reader-main',
        '.reader-side',
        '.reader-mobile',
        '.chapter-head',
        '.reader-search',
        '.chapter-title',
        '.book-modes',
        '.book-close',
        '.reader .book-entry',
        '.reader-contents',
        '.entry-worlds',
      ]
      for (const s of visible) {
        for (const e of document.querySelectorAll(s)) {
          const b = e.getBoundingClientRect()
          if (!b.width || !b.height) continue
          if (s !== '.chapter-head' && e.scrollWidth > e.clientWidth + 3)
            issues.push([s, e.scrollWidth, e.clientWidth])
          if (b.left < -1 || b.right > innerWidth + 1) issues.push([s, b.left, b.right])
        }
      }
      const rect = (s) => document.querySelector(s).getBoundingClientRect()
      const overlap = (a, b) =>
        a.left < b.right - 2 && a.right > b.left + 2 && a.top < b.bottom - 2 && a.bottom > b.top + 2
      for (const [a, b] of [
        ['.book-modes', '.book-world-picker'],
        ['.book-modes', '.book-resume'],
        ['.book-world-picker', '.book-resume'],
        ['.book-cover', '.chapter-title p'],
        ['.reader-search', '.reader-actions'],
        ['.book-meter', '.book-resume'],
      ]) {
        const x = rect(a),
          y = rect(b)
        if (x.width && y.width && overlap(x, y)) issues.push([a, b])
      }
      if (rect('.reader-page').height < 135) issues.push('reader height')
      return issues
    })
    const problems = [...dock, ...issues]
    if (problems.length || [320, 390, 568, 740, 768, 970, 1024, 1366].includes(width)) {
      await shot('reader-' + width)
      if (problems.length) console.log(width, height, JSON.stringify(problems).slice(0, 290))
    }
    report.layouts.push({ width, height, problems })
    await tap('.book-close')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await wait(140)
  await tap('.route-button')
  await tap('#task-1-0 h3 label')
  await tap('#task-1-0 .book-planet')
  await wait(200)
  await shot('book-to-earth')
  await tap('.back-book')
  assert.equal(await loc('#task-1-0 .entry-tick input').isChecked(), true)
  await loc('.reader-mobile select').selectOption('11')
  await tap('#task-11-1 summary')
  await tap('#step-11-1_2 input')
  assert.equal(await loc('#task-11-1 .entry-tick input').evaluate((el) => el.indeterminate), true)
  await loc('.book-world-picker select').selectOption('a65')
  assert.equal(await loc('.book-entry').count(), 2)
  assert.deepEqual(
    report.layouts.filter((v) => v.problems.length),
    [],
  )
  ok('Сенсорное управление и ' + sizes.length + ' размеров экрана')
}

try {
  if (wants('flow')) await integration()
  if (wants('links')) await verifyLinks()
  if (wants('sizes')) await testSizes()
  if (wants('fallback')) await verifyFallback()
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.external, [])
  assert.equal(remote?.failed?.size || 0, 0)
  console.log('OK', report.source, report.browser)
} catch (e) {
  console.error(e.stack)
  report.failure = String(e.stack)
  process.exitCode = 1
  if (page && !page.isClosed()) await shot('reader-failure').catch(() => {})
} finally {
  if (out)
    fs.writeFileSync(
      path.join(out, 'reader-' + report.source + '-' + (process.argv.slice(2).join('-') || 'all') + '.json'),
      JSON.stringify(report, null, 2),
    )
  await browser.close()
  remote?.close()
}
