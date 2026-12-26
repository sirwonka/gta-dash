import { build } from 'esbuild'
import { copyFile, mkdir, writeFile, readdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { stages } from './src/race.js'

// Only serve the static bundle. Never expose the desktop project over HTTP.
const out = 'dist/'
await mkdir(out, { recursive: true })
const bundle = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  write: false,
  outfile: 'dist/game.js',
  target: 'es2022',
  loader: { '.woff2': 'file', '.woff': 'file' },
  assetNames: '[name]',
  legalComments: 'none',
})
const files = new Set()
async function copy(src, name) {
  await copyFile(src, out + name)
  files.add(name)
}
for (const file of bundle.outputFiles) {
  const name = file.path.split(/[\\/]/).pop()
  await writeFile(out + name, file.contents)
  files.add(name)
}
await copy('icon.svg', 'icon.svg')
await copy('index.html', 'play.html')
for (const name of [
  'three',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
  '@fontsource/orbitron',
]) {
  await copy('node_modules/' + name + '/LICENSE', name.split('/').pop() + '-LICENSE.txt')
}
for (const name of [
  ...stages.map((s) => s.music),
  'sfx_jump.wav',
  'sfx_crash.wav',
  'sfx_pad_bounce.wav',
  'sfx_mission_passed.wav',
  'sfx_siren_pass.wav',
]) {
  await copy('assets/audio/' + name, name)
}
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const gameHTML = await readFile('index.html', 'utf8')
const logo = gameHTML.match(/<h1>\s*(<svg[\s\S]*?<\/svg>)/)[1]
const routes = stages
  .map(
    ({ title, rank, bpm }, i) => `
  <a class="course" href="play.html?route=${i + 1}" aria-label="Play ${title}, ${rank}, ${bpm} BPM">
    <img src="route-${i + 1}.webp" width="680" height="556" loading="lazy" alt="">
    <strong>0${i + 1}</strong><svg><use href="#arrow"/></svg>
    <span class="title">${title}</span><span class="rank"><b>${bpm} BPM</b> ${rank}</span>
  </a>`,
  )
  .join('')
const site = (await readFile('showcase/index.html', 'utf8'))
  .replaceAll('{{version}}', version)
  .replace('{{logo}}', logo.replace('role="img"', 'aria-hidden="true"'))
  .replace('{{routes}}', routes)
await writeFile(out + 'index.html', site)
files.add('index.html')
await copy('gta-dash.jpg', 'gta-dash.jpg')
for (const name of [
  'site.css',
  'site.js',
  'sitemap.xml',
  'interceptor.webp',
  'interceptor-mobile.webp',
  'poster.jpg',
  'preview.mp4',
  ...stages.map((_, i) => 'route-' + (i + 1) + '.webp'),
]) {
  await copy('showcase/' + name, name)
}
await writeFile(out + '.nojekyll', '')
files.add('.nojekyll')
// Stale files are never silently included in a release.
for (const name of await readdir(out))
  if (!files.has(name)) throw Error('Unexpected file in dist: ' + name)
console.log('Built ' + files.size + ' static files in web/dist')
const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.xml': 'application/xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.txt': 'text/plain',
}

if (process.argv.includes('--standalone')) {
  const data = async (name) =>
    'data:' + mime[extname(name)] + ';base64,' + (await readFile(out + name)).toString('base64')
  let css = await readFile(out + 'game.css', 'utf8')
  const audio = {}
  let notices = ''
  for (const name of files) {
    if (name.endsWith('.woff2')) css = css.replaceAll('./' + name, await data(name))
    if (/\.(ogg|wav)$/.test(name)) audio[name] = await data(name)
    if (name.endsWith('.txt')) notices += '\n' + name + '\n' + (await readFile(out + name, 'utf8'))
  }
  const js = (await readFile(out + 'game.js', 'utf8')).replaceAll('</script', '<\\/script')
  const html = (await readFile('index.html', 'utf8'))
    .replace('./icon.svg', await data('icon.svg'))
    .replace('<link rel="stylesheet" href="./game.css">', () => '<style>' + css + '</style>')
    .replace(
      '<script type="module" src="./game.js"></script>',
      () => '<script type="module">window.dashAudio=' + JSON.stringify(audio) + ';' + js + '</script>',
    )
    .replace('</body>', () => '<script type="text/plain" id="licenses">' + notices + '</script></body>')
  await mkdir('.preview', { recursive: true })
  await writeFile('.preview/GTA-Dash.html', html)
  console.log('Built standalone playtest in web/.preview/GTA-Dash.html')
}
if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT || 4173)
  createServer(async (req, res) => {
    const path = req.url.split('?')[0].replace(/^\/(?:gta-dash\/)?/, '') || 'index.html'
    if (!files.has(path)) return res.writeHead(404).end()
    const bytes = await readFile(out + path)
    res.writeHead(200, {
      'Content-Type': mime[extname(path)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    })
    res.end(bytes)
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/gta-dash/'))
}
