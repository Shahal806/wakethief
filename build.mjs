// npm run build: bundles src into the site folder and lists every file for offline play
import { build } from 'esbuild'
import { createHash } from 'crypto'
import fs from 'fs'
import path from 'path'
const out = process.argv[2] || 'docs'
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2020', outfile: `${out}/game.js`, legalComments: 'eof', logLevel: 'warning' })
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)])
const files = walk(out).map(f => path.relative(out, f).split(path.sep).join('/')).filter(f => !['sw.js', 'index.html', '.nojekyll'].includes(f) && !/^img\/(shot|share)/.test(f) && !/^snd\/(engine|jet|storm|m_\w+)\.mp3$/.test(f)).sort()
const h = createHash('sha256'); for (const f of ['index.html', ...files]) h.update(fs.readFileSync(path.join(out, f)))
fs.writeFileSync(`${out}/sw.js`, fs.readFileSync('sw.src.js', 'utf8').replace('__HASH__', h.digest('hex').slice(0, 10)).replace('__FILES__', JSON.stringify(['./', ...files])))
console.log(out, files.length, 'files kept for offline play')
