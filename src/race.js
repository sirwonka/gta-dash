// The forward map is in blocks. Physics stays in Godot pixels, rendering in metres.
export const HZ = 240,
  DT = 1 / HZ,
  BLOCK_SIZE = 60,
  LANE = 3.75
const gravity = 94.040816 * BLOCK_SIZE,
  impulse = 19.736 * BLOCK_SIZE
const speed = [10.386, 10.386, 10.386, 12.914, 15.6, 19.2]
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
export const stages = [
  ['Neon Night Tour', 130, 41, [8, 16, 24, 32, 40], 'theme', 'Rookie'],
  ['Ocean Drive Heat', 140, 64, [6, 12, 18, 24, 30], 'level2', 'Street'],
  ['Miami Suburbs', 145, 72, [8, 18, 30, 44, 58], 'level3', 'Pro'],
  ['Miami Streets', 150, 80, [8, 16, 28, 42, 56], 'level4', 'Expert'],
  ['Starry Nights', 160, 96, [8, 20, 36, 54, 72], 'level5', 'Elite'],
].map(([title, bpm, end, heat, id, rank], index) => ({
  index,
  title,
  bpm,
  end,
  heat,
  music: 'gta_dash_' + id + '_' + bpm + 'bpm.ogg',
  rank,
  spb: 60 / bpm,
}))

export function distance(stage, beat) {
  let d = 0,
    prev = 0
  for (let i = 0; i < speed.length; i++) {
    const next = Math.min(beat, stage.heat[i] ?? Infinity)
    d += (next - prev) * speed[i]
    if (next === beat) break
    prev = next
  }
  return d * stage.spb
}

// Each letter is a two-beat phrase. L/C/R mark the open lane, lower case
// blocks just one neighbour. J = jump, A = auto-launch, dots give recovery time.
const charts = [
  '...l.l.c.J.r.R.C.AJ.',
  '..r.c.L.J.R.cL.AJ.CR.J.LR.C.AJ..',
  '..lR.C.J.LC.R.AJ.L.RC.J.CR.L.AJ.R.J.',
  '..r.LC.J.RC.L.J.CRL.AJ.RC.J.LC.R.AJ.CLJ.',
  '..l.CR.J.RL.AJ.CL.RJ.LCR.J.CR.L.AJ.LC.J.RCL.J.C.',
]

export function makeChart(stage) {
  const objects = []
  function add(kind, beat, lane, y = 0) {
    objects.push({ kind, lane, beat, y, d: distance(stage, beat) })
  }
  let lane = 0
  const chart = charts[stage.index]
  for (let i = 0; i < chart.length && i * 2 < stage.end - 1; i++) {
    const mark = chart[i],
      beat = i * 2
    if (/[LCR]/i.test(mark)) {
      const next = 'lcr'.indexOf(mark.toLowerCase()) - 1
      const blocked = next === lane ? (lane === 0 ? 1 : 0) : lane
      lane = next
      for (let l = -1; l <= 1; l++)
        if (l !== lane && (mark === mark.toUpperCase() || l === blocked)) {
          add(stage.index > 0 && beat >= stage.heat[2] && (i + l) % 3 === 0 ? 'patrol' : 'wall', beat, l)
        }
    }
    if (mark === 'J') add('spikes', beat, 0)
    if (mark === 'A') add('pad', beat, 0)
    if (beat >= 2) {
      // The gem trail leads the next move by a beat.
      add('gem', beat, lane, mark === 'J' ? 1.5 : 0)
      if (beat + 1 < stage.end - 0.5) {
        const future = 'lcr'.indexOf((chart[i + 1] || '.').toLowerCase())
        const step = future < 0 ? 0 : Math.sign(future - 1 - lane)
        add('gem', beat + 1, lane + step)
      }
    }
  }
  add('finish', stage.end, 0)
  return objects
}

export class Race {
  constructor(stage, practice = false) {
    this.stage = stage
    this.practice = practice
    this.objects = makeChart(stage)
    this.tick = 0
    this.x = this.y = this.vy = this.lane = this.buffer = this.cooldown = 0
    this.chain = this.gems = this.score = this.hits = this.heat = 0
    this.status = 'running'
    this.events = []
    this.checkpoint = null
  }
  get seconds() {
    return this.tick * DT
  }
  get beat() {
    return this.seconds / this.stage.spb
  }
  get progress() {
    return Math.min(1, this.beat / this.stage.end)
  }
  get d() {
    return distance(this.stage, this.beat)
  }
  get velocity() {
    return speed[this.heat] * 3
  }
  steer(delta) {
    this.lane = clamp(this.lane + delta, -1, 1)
  }
  jump() {
    this.buffer = 16
  }
  get multiplier() {
    return Math.min(5, 1 + Math.floor(this.chain / 8))
  }

  step() {
    if (this.status !== 'running') return
    this.tick++
    const beat = this.beat
    const d = distance(this.stage, beat)
    if (beat >= this.stage.heat[this.heat]) {
      this.heat++
      this.events.push('heat')
    }
    this.x += clamp(this.lane - this.x, -DT * 5.5, DT * 5.5)
    if (this.cooldown > 0) this.cooldown--
    this.vy = Math.max(-25.92 * BLOCK_SIZE, this.vy - gravity * DT)
    if (this.y === 0 && this.buffer > 0) {
      this.vy = impulse
      this.buffer = 0
      this.events.push('jump')
    }
    this.y = Math.max(0, this.y + this.vy * DT)
    if (this.y === 0) this.vy = 0
    if (this.buffer > 0) this.buffer--

    for (const o of this.objects) {
      if (o.done || o.kind === 'finish') continue
      const dz = (o.d - d) * BLOCK_SIZE
      if (dz > 60) break
      if (dz < -60) continue
      const dx = Math.abs(o.lane - this.x)
      if (o.kind === 'gem') {
        if (Math.abs(dz) < 30 && dx < 0.49 && (!o.y || this.y > 24)) {
          o.done = true
          this.gems++
          this.chain++
          this.score += 100 * this.multiplier
          this.events.push('gem')
        } else if (dz <= -30) {
          this.chain = 0
          o.done = true
        }
      } else if (o.kind === 'pad') {
        if (dz <= 0 && this.y === 0) {
          this.vy = impulse * 1.3846
          o.done = true
          this.events.push('pad')
        }
      } else {
        // A 60px outer box against 12x24 spikes. Tall barriers test the
        // nested 18px crush core against a 60px roadblock in the lane.
        const hit =
          o.kind === 'spikes'
            ? Math.abs(dz) < 36 && this.y < 24
            : Math.abs(dz) < 39 && dx < 0.55 && this.y + 30 - 9 < (o.kind === 'patrol' ? 62 : 180)
        if (hit && !this.cooldown) {
          o.done = true
          this.hits++
          this.chain = 0
          this.cooldown = HZ
          this.events.push('hit')
          if (this.hits === 3) {
            this.status = 'crashed'
            return
          }
        }
      }
    }
    if (this.practice && Math.floor(beat / 8) > (this.checkpoint?.section ?? 0) && this.y === 0) {
      this.checkpoint = {
        section: Math.floor(beat / 8),
        tick: this.tick,
        x: this.x,
        lane: this.lane,
        heat: this.heat,
        score: this.score,
        gems: this.gems,
        chain: this.chain,
        done: this.objects.map((o) => !!o.done),
      }
      this.events.push('checkpoint')
    }
    if (beat >= this.stage.end) {
      this.status = 'clear'
      this.score += (3 - this.hits) * 500
      this.events.push('finish')
    }
  }
  retry() {
    const race = new Race(this.stage, this.practice)
    if (this.checkpoint) {
      const { done, section, ...state } = this.checkpoint
      Object.assign(race, state, { checkpoint: this.checkpoint, cooldown: HZ })
      race.objects.forEach((o, i) => (o.done = done[i]))
    }
    return race
  }
}
