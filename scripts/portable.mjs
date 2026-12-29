import fs from 'node:fs'
import path from 'node:path'
const root = 'dist'
const mime = {
  '.txt': 'text/plain;charset=utf-8',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.ktx2': 'image/ktx2',
  '.woff2': 'font/woff2',
}
function data(p) {
  const content = fs.readFileSync(path.join(root, p)).toString('base64')
  return 'data:' + mime[path.extname(p)] + ';base64,' + content
}
const notices = fs
  .readdirSync(root + '/licenses')
  .filter((n) => n.endsWith('.txt'))
  .sort((a, b) => (a === 'Materials.txt' ? -1 : b === 'Materials.txt' ? 1 : a.localeCompare(b)))
  .map((n) => n + '\n' + '='.repeat(42) + '\n' + fs.readFileSync(root + '/licenses/' + n, 'utf8'))
  .join('\n\n')
fs.writeFileSync(root + '/Licenses.txt', notices)
fs.writeFileSync('public/Licenses.txt', notices)
const space = Object.fromEntries(fs.readdirSync(root + '/space').map((n) => [n, data('space/' + n)]))
space['Licenses.txt'] = data('Licenses.txt')
let doc = fs.readFileSync(root + '/index.html', 'utf8')
let css = fs.existsSync(root + '/assets')
  ? fs
      .readdirSync(root + '/assets')
      .filter((n) => n.endsWith('.css'))
      .map((n) => fs.readFileSync(root + '/assets/' + n, 'utf8'))
      .join('\n')
  : ''
css = css.replace(
  /url\(["']?([^"')]+\.woff2)["']?\)/g,
  (_, rel) => 'url("' + data('assets/' + path.basename(rel)) + '")',
)
let js = fs.readFileSync(root + '/atlas.js', 'utf8').replace(/<\/script/gi, '<\\/script')
doc = doc.replace(/<script type="module"[^>]+><\/script>/g, '').replace(/<link rel="stylesheet"[^>]+>/g, '')
doc = doc
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    '</body>',
    () =>
      '<script>window.__atlas=' +
      JSON.stringify(space) +
      '</script><script type="module">' +
      js +
      '</script></body>',
  )
fs.writeFileSync('Marvel-Atlas.html', doc)
console.log('Готово. Автономная сборка', Math.round(Buffer.byteLength(doc) / 104857.6) / 10, 'МБ')
