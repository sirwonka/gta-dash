// All sources are bundled project audio. Start the context from a user gesture.
const effects = {
  jump: 'jump',
  hit: 'crash',
  finish: 'mission_passed',
  pad: 'pad_bounce',
  heat: 'siren_pass',
}
export class Sound {
  buffers = new Map()
  unlock() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.output = this.ctx.createGain()
      this.analyser = this.ctx.createAnalyser()
      this.analyser.fftSize = 1024
      this.bins = new Uint8Array(8)
      this.output.connect(this.analyser)
      this.analyser.connect(this.ctx.destination)
      this.mute(this.muted)
      for (const [name, file] of Object.entries(effects)) this.load(name, 'sfx_' + file + '.wav')
    }
    this.ctx.resume().catch(() => {})
  }
  async load(name, path) {
    if (!this.buffers.has(name)) {
      const promise = fetch(window.dashAudio?.[path] ?? path)
        .then((res) => res.arrayBuffer())
        .then((bytes) => this.ctx.decodeAudioData(bytes))
        .catch(() => null)
      this.buffers.set(name, promise)
    }
    return this.buffers.get(name)
  }
  mute(v) {
    this.muted = v
    if (this.ctx) this.output.gain.setTargetAtTime(v ? 0 : 0.8, this.ctx.currentTime, 0.015)
  }
  stop() {
    this.run = null
    this.song?.stop()
    this.song = null
  }
  async start(run) {
    this.stop()
    if (!this.ctx) return
    this.run = run
    const file = run.stage.music
    const buffer = await this.load(file, file)
    if (!buffer || this.run !== run || this.song) return
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const gain = this.ctx.createGain()
    gain.gain.value = 0.63
    source.connect(gain).connect(this.output)
    this.origin = this.ctx.currentTime - run.seconds
    source.start(0, run.seconds % buffer.duration)
    this.song = source
  }
  sample() {
    if (!this.song || this.muted) return 0
    if (Math.abs(this.ctx.currentTime - this.origin - this.run.seconds) > 0.16) this.start(this.run)
    this.analyser.getByteFrequencyData(this.bins)
    return (this.bins[1] + this.bins[2] + this.bins[3]) / 840
  }
  async play(name) {
    if (!this.ctx || this.muted) return
    const buffer = await this.buffers.get(name)
    if (!buffer) return
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    const gain = this.ctx.createGain()
    gain.gain.value = name === 'heat' ? 0.27 : 0.61
    source.connect(gain).connect(this.output)
    source.start()
  }
}
