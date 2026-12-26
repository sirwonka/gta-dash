import './style.css'
import { Race, stages, DT } from './race.js'
import { createWorld } from './world.js'
import { Sound } from './audio.js'

const $ = (id) => document.getElementById(id)
const audio = new Sound()
const paints = [
  ['Afterburn', '#ff1537'],
  ['Solar gold', '#ffb400'],
  ['Glacier', '#27ecff'],
  ['Venom', '#11eb86'],
  ['Plasma', '#8e52ff'],
  ['Miami pink', '#ff219f'],
  ['Starlight', '#efebff'],
  ['Midnight', '#292541'],
]
const localKey = 'gta-dash.web.v1'
let saved = {}
try {
  saved = JSON.parse(localStorage.getItem(localKey)) || {}
} catch {}
const records = stages.map((_, i) => Math.max(0, Number(saved.records?.[i]) || 0))
const requestedRoute = Number(new URLSearchParams(location.search).get('route')) - 1
let index = stages[requestedRoute]?.index ?? stages[saved.stage]?.index ?? 0,
  paint = Number.isInteger(saved.paint) && paints[saved.paint] ? saved.paint : 0
let practice = false,
  view = 'home',
  race = null,
  world,
  action
let previous = performance.now(),
  time = 0,
  bank = 0,
  messageUntil = 0,
  held = false
function save() {
  try {
    localStorage.setItem(localKey, JSON.stringify({ stage: index, paint, records, muted: audio.muted }))
  } catch {}
}
function setSound(muted) {
  audio.mute(muted)
  for (const button of document.querySelectorAll('.audio')) {
    button.querySelector('use').setAttribute('href', muted ? '#muted' : '#sound')
    button.title = muted ? 'Enable audio' : 'Mute audio'
    button.setAttribute('aria-label', button.title)
  }
  save()
}
function toggleSound() {
  audio.unlock()
  setSound(!audio.muted)
}
function choosePaint(i) {
  paint = (i + paints.length) % paints.length
  const [name, color] = paints[paint]
  $('paintName').textContent = name
  world.paint(color)
  Array.from($('swatches').children).forEach((b, j) => b.setAttribute('aria-pressed', j === paint))
  save()
}
const number = (n) => String(n).padStart(2, '0')
const score = (n) => Math.round(n).toLocaleString('en-US')
function select(i) {
  index = (i + stages.length) % stages.length
  const s = stages[index]
  $('name').textContent = s.title
  $('number').textContent = 'Route ' + number(index + 1) + ' / 05  ·  ' + s.rank
  $('bpm').textContent = s.bpm + ' BPM'
  $('best').textContent = records[index] ? score(records[index]) : '— — —'
  $('smallBest').textContent = records[index] ? 'Best ' + score(records[index]) : ''
  save()
}
function screen(name) {
  view = name
  held = false
  document.activeElement?.blur()
  const drive = !!race
  document.body.classList.toggle('driving', drive)
  document.body.classList.remove('hit')
  $('lobby').hidden = drive || name === 'help'
  $('home').hidden = name !== 'home'
  $('paint').hidden = name !== 'paint'
  $('hud').hidden = name !== 'play'
  $('modal').hidden = !['help', 'pause', 'clear', 'crashed'].includes(name)
}
function home() {
  audio.stop()
  race = null
  world.resetSpin()
  select(index)
  screen('home')
}
function say(text, length = 0.75) {
  $('callout').textContent = text
  messageUntil = time + length
}
function run(next) {
  audio.unlock()
  race = next || new Race(stages[index], practice)
  bank = 0
  previous = performance.now()
  screen('play')
  $('stageLabel').textContent = (practice ? 'Practice ' : 'Route ') + number(index + 1)
  $('routeName').textContent = race.stage.title
  say(next ? 'Checkpoint' : 'Go!', 0.64)
  sync()
  audio.start(race)
}
function sync() {
  $('speed').textContent = Math.round(race.velocity * 3.6)
  $('progress').style.transform = 'scaleX(' + race.progress + ')'
  $('points').textContent = score(race.score) + ' ×' + race.multiplier
  if ($('heat').dataset.stars !== String(race.heat)) {
    $('heat').dataset.stars = race.heat
    $('heat').innerHTML = '<b>' + '★'.repeat(race.heat) + '</b>' + '★'.repeat(5 - race.heat)
  }
  if ($('health').dataset.hits !== String(race.hits)) {
    $('health').dataset.hits = race.hits
    $('health').innerHTML = '<i></i>'.repeat(3 - race.hits) + '<i class="off"></i>'.repeat(race.hits)
  }
}
function dialog(name, heading, label, callback) {
  screen(name)
  $('heading').textContent = heading
  $('kicker').textContent = race ? race.stage.title + (race.practice ? ' / Practice' : '') : 'GTA Dash'
  $('instructions').hidden = name !== 'help'
  $('stats').innerHTML = race
    ? '<b>' +
      score(race.score) +
      ' PTS</b>' +
      Math.floor(race.progress * 100) +
      '% distance &nbsp; · &nbsp; ' +
      race.gems +
      ' gems &nbsp; · &nbsp; ' +
      race.hits +
      ' hits'
    : ''
  $('exit').hidden = name === 'help'
  $('retry').hidden = name === 'help' || (name === 'crashed' && !race.checkpoint)
  $('mainAction').textContent = label
  action = callback
  $('mainAction').focus({ preventScroll: true })
}
function resume() {
  audio.unlock()
  previous = performance.now()
  screen('play')
  audio.start(race)
}
function pause() {
  if (view !== 'play') return
  audio.stop()
  dialog('pause', 'Paused', 'Resume', resume)
}
function results() {
  audio.stop()
  if (race.status === 'crashed') {
    dialog('crashed', 'Wrecked', race.checkpoint ? 'Checkpoint' : 'Retry', () => run(race.retry()))
  } else {
    const best = !practice && records[index] < race.score
    if (best) {
      records[index] = race.score
      save()
    }
    const last = index === stages.length - 1
    dialog('clear', last ? 'Tour complete' : 'Route clear', last ? 'Play again' : 'Next route', () => {
      select(index + 1)
      run()
    })
    if (best) $('kicker').textContent += ' / New personal best'
  }
}
function frame(now) {
  const dt = Math.max(0, Math.min((now - previous) * 0.001, 0.25))
  previous = now
  if (!race || view === 'play') time += dt
  if (view === 'play') {
    bank += dt
    while (bank >= DT && race.status === 'running') {
      if (held) race.jump()
      race.step()
      bank -= DT
    }
    if (time > messageUntil) $('callout').textContent = ''
    for (const event of race.events) {
      if (event === 'gem') {
        world.burst('#7cfaff', 5)
        if (race.chain && race.chain <= 32 && race.chain % 8 === 0) say(race.multiplier + '× combo')
      } else if (event === 'hit') {
        world.burst('#ff702c', 45)
        say('Armor lost')
      } else if (event === 'pad') {
        world.burst('#ffcf33', 26)
        say('Launch')
      } else if (event === 'checkpoint') say('Checkpoint')
      else if (event === 'heat' && race.heat >= 3) say(race.heat === 5 ? 'Overdrive' : 'Speed up')
      if (event !== 'heat' || race.heat === 3) audio.play(event)
    }
    race.events.length = 0
    const hurdle = race.objects.find((o) => o.kind === 'spikes' && o.beat > race.beat)
    const untilJump = hurdle ? (hurdle.beat - race.beat) * race.stage.spb : Infinity
    if (untilJump < 0.57 && untilJump > 0.075 && race.y === 0) say('↑ Jump', 0.08)
    if (!index && race.beat > 3 && race.beat < 5 && race.lane === 0) say('← Follow the gems', 0.06)
    document.body.classList.toggle('hit', race.cooldown > 184)
    sync()
    if (race.status !== 'running') results()
  }
  const live = !race || view === 'play'
  world.render({ race, index, time, garage: view === 'paint', dt: live ? dt : 0, bass: audio.sample() })
  requestAnimationFrame(frame)
}

function bind() {
  $('prev').onclick = () => select(index - 1)
  $('nextRoute').onclick = () => select(index + 1)
  $('start').onclick = () => run()
  $('garage').onclick = () => screen('paint')
  $('done').onclick = home
  $('practice').onclick = () => {
    practice = !practice
    $('practice').setAttribute('aria-pressed', practice)
  }
  $('how').onclick = () => dialog('help', 'How to play', 'Got it', home)
  $('pauseRun').onclick = pause
  $('mainAction').onclick = () => action()
  $('exit').onclick = home
  $('retry').onclick = () => run()
  if (!document.fullscreenEnabled) $('screen').hidden = true
  $('screen').onclick = async () => {
    try {
      await (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen())
    } catch {}
  }
  for (const b of document.querySelectorAll('.audio')) b.onclick = toggleSound
  paints.forEach(([name, color], i) => {
    const swatch = document.createElement('button')
    swatch.style.setProperty('--color', color)
    swatch.setAttribute('aria-label', name)
    swatch.title = name
    swatch.onclick = () => choosePaint(i)
    $('swatches').append(swatch)
  })
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code === 'Tab' && !$('modal').hidden) {
      const buttons = [...$('modal').querySelectorAll('button:not([hidden])')]
      const i = buttons.indexOf(document.activeElement)
      buttons[(i + buttons.length + (e.shiftKey ? -1 : 1)) % buttons.length].focus()
      e.preventDefault()
      return
    }
    if (e.repeat) return
    if (e.code === 'KeyM') toggleSound()
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (view === 'play') pause()
      else if (view === 'pause') resume()
      else if (view !== 'home') home()
      return
    }
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowUp') {
      if (view === 'play') {
        e.preventDefault()
        race.jump()
        held = true
      } else if (document.activeElement.tagName !== 'BUTTON') {
        e.preventDefault()
        if (view === 'home') run()
        else if (view === 'paint') home()
        else action()
      }
    }
    const dir = ['KeyA', 'ArrowLeft'].includes(e.code)
      ? -1
      : ['KeyD', 'ArrowRight'].includes(e.code)
        ? 1
        : 0
    if (dir) {
      e.preventDefault()
      if (view === 'home') select(index + dir)
      if (view === 'paint') choosePaint(paint + dir)
      if (view === 'play') race.steer(dir)
    }
  })
  addEventListener('keyup', (e) => {
    if (['Space', 'ArrowUp', 'Enter'].includes(e.code)) held = false
  })
  let drag = null,
    jumpFinger = null
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    if (view === 'play') {
      const id = e.target.closest('button')?.id
      if (id === 'left' || id === 'right') race.steer(id === 'left' ? -1 : 1)
      else if (!id || id === 'jump') {
        race.jump()
        held = true
        jumpFinger = e.pointerId
      }
    } else if (view === 'paint' && e.target === $('world')) drag = e.clientX
  })
  addEventListener('pointermove', (e) => {
    if (drag !== null && view === 'paint') {
      world.turn((drag - e.clientX) * 0.009)
      drag = e.clientX
    }
  })
  for (const event of ['pointerup', 'pointercancel'])
    addEventListener(event, (e) => {
      drag = null
      if (e.pointerId === jumpFinger) held = false
    })
  addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  $('world').addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    pause()
  })
}
try {
  world = createWorld($('world'))
  bind()
  setSound(!!saved.muted)
  choosePaint(paint)
  home()
  frame(performance.now())
  $('boot').hidden = true
} catch (error) {
  $('boot').textContent = 'Could not start the game. Check WebGL 2 and reload.'
  console.error(error)
}
