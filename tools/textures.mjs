import sharp from 'sharp'
import { mkdirSync, copyFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(path.dirname(fileURLToPath(import.meta.url)))
const raw = '../raw/8k_',
  out = '../public/space/',
  basis = '../node_modules/three/examples/jsm/libs/basis/'
mkdirSync(out, { recursive: true })
for (let e of ['wasm', 'js']) copyFileSync(basis + 'basis_transcoder.' + e, out + 'basis_transcoder.' + e)
const src = (key, w) => sharp(raw + key).resize(w, w / 2, { kernel: 'lanczos3' })
const byte = (x) => Math.min(255, Math.max(0, Math.round(x)))
async function packed(w) {
  const [normal, gloss, lights] = await Promise.all(
    ['earth_normal_map.tif', 'earth_specular_map.tif', 'earth_nightmap.jpg'].map((k) =>
      src(k, w).raw().toBuffer(),
    ),
  )
  const size = (w * w) / 2
  let pack = Buffer.alloc(size * 4)
  for (let i = 0; i < size; i++) {
    const a = 3 * i,
      b = 4 * i
    pack[b] = byte(128 + 2.2 * (normal[a] - 128))
    pack[b + 1] = byte(128 + 2.2 * (normal[a + 1] - 128))
    pack[b + 2] = gloss[a]
    pack[b + 3] =
      255 - byte(Math.max(0, (lights[a] - 13) * 1.32, (lights[a] - lights[a + 2] * 0.79 - 1) * 1.12))
  }
  return sharp(pack, { raw: { width: w, height: w / 2, channels: 4 } })
}
function ktx(source, key, ...args) {
  const file = out + key + '.ktx2'
  const s = execFileSync(
    process.env.BASISU || './node_modules/basisu/bin/win/x64_sse/basisu.exe',
    [
      '-ktx2',
      '-max_threads',
      '6',
      '-linear',
      '-mipmap',
      '-mip_scale',
      '0.88',
      '-file',
      source,
      '-output_file',
      file,
      ...args,
    ],
    { windowsHide: true, encoding: 'utf8' },
  )
  console.log(key, Math.round(statSync(file).size / 1024) + ' KB', s.trim().split('\n').at(-1))
}
await src('earth_daymap.jpg', 2048)
  .webp({ quality: 92 })
  .toFile(out + 'earth.webp')
await src('earth_clouds.jpg', 2048)
  .webp({ quality: 88 })
  .toFile(out + 'clouds.webp')
await (await packed(2048)).webp({ lossless: true, effort: 4 }).toFile(out + 'relief.webp')
await src('stars_milky_way.jpg', 4096)
  .webp({ quality: 93 })
  .toFile(out + 'milky.webp')
await src('moon.jpg', 2048)
  .webp({ quality: 87 })
  .toFile(out + 'rock.webp')
console.log('Base ready')
await (await packed(4096)).png().toFile('../raw/relief.png')
ktx('../raw/relief.png', 'relief4', '-uastc', '-uastc_level', '1', '-ktx2_zstandard_level', '12')
await src('earth_clouds.jpg', 4096).png().toFile('../raw/clouds.png')
ktx('../raw/clouds.png', 'clouds4', '-q', '218')
await src('earth_daymap.jpg', 4096).png().toFile('../raw/day.png')
ktx('../raw/day.png', 'earth4', '-uastc', '-uastc_level', '2', '-ktx2_zstandard_level', '12')
ktx(raw + 'earth_daymap.jpg', 'earth8', '-q', '232')
