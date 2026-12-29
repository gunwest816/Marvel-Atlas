import { createServer } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), process.env.PROJECT || '..')
export async function site() {
  const base = path.resolve(root, 'dist')
  const types = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.wasm': 'application/wasm',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
    '.ktx2': 'image/ktx2',
    '.txt': 'text/plain',
  }
  const served = new Set(),
    failed = new Set()
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    const name = decodeURIComponent(url.pathname).replace(/^\/atlas\//, '') || 'index.html'
    const file = path.resolve(base, name)
    if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      failed.add(name)
      res.writeHead(404)
      res.end('404')
      return
    }
    served.add(name)
    const bytes = fs.statSync(file).size
    res.writeHead(200, {
      'content-type': types[path.extname(name)] || 'application/octet-stream',
      'content-length': bytes,
    })
    fs.createReadStream(file).pipe(res)
  })
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  return {
    served,
    failed,
    url: 'http://127.0.0.1:' + server.address().port + '/atlas/',
    close() {
      server.closeAllConnections()
      server.close()
    },
  }
}
