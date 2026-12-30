export class Audio {
  constructor() { this.b = {}; this.vol = { music: .7, sfx: .85 }; this.layers = {} }
  start() {
    if (this.unavailable) return
    if (this.c) { this.c.resume().catch(() => {}); return }
    try {
      this.init()
    } catch {
      // Browsers may deny a new context. Menus and gameplay still work silently.
      this.unavailable = true
      this.c?.close().catch(() => {})
      this.c = this.lp = null
    }
  }
  init() {
    const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); this.master = c.createDynamicsCompressor(); this.master.threshold.value = -14; this.master.connect(c.destination)
    this.sfx = c.createGain(); this.mus = c.createGain(); this.duck = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.sfx.connect(this.lp); this.mus.connect(this.duck); this.duck.connect(this.lp); this.lp.connect(this.master); this.setVol()
    for (const e of ['touchend', 'pointerup', 'keydown']) addEventListener(e, () => { if (c.state !== 'running' && !document.hidden) c.resume().catch(() => {}) })
    document.addEventListener('visibilitychange', () => {
      const transition = document.hidden ? c.suspend() : c.resume()
      transition.catch(() => {})
    })
    const names = ['swing0', 'swing1', 'swing2', 'hit0', 'hit1', 'hit2', 'heavy', 'block', 'hurt', 'perfect', 'land', 'slam', 'boost', 'roll', 'jump', 'shot', 'gun', 'aim', 'wind', 'explosion', 'mine', 'core', 'open', 'alarm', 'thunder', 'splash', 'roar', 'ui', 'go']
    const get = async (n, e) => { try { this.b[n] = await c.decodeAudioData(await (await fetch(`snd/${n}.${e}`)).arrayBuffer()) } catch { } }
    names.forEach(n => get(n, 'mp3'))
    const loops = [['storm', this.sfx], ['jet', this.sfx], ['engine', this.sfx], ['m_low', this.mus], ['m_pulse', this.mus], ['m_drums', this.mus], ['m_brass', this.mus]]
    Promise.all(loops.map(async l => { await get(l[0], 'ogg'); if (!this.b[l[0]]) { await get(l[0], 'mp3'); if (this.b[l[0]]) this.b[l[0]].pad = 1 } })).then(() => { const t = c.currentTime + .1; for (const [n, out] of loops) if (this.b[n]) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.b[n]; s.loop = true; if (s.buffer.pad) { s.loopStart = .05; s.loopEnd = s.buffer.duration - .05 } g.gain.value = 0; s.connect(g); g.connect(out); s.start(t); this.layers[n] = g; this.layers[n].src = s } })
  }
  setVol() { if (this.c) { this.sfx.gain.value = this.vol.sfx; this.mus.gain.value = this.vol.music * .8 } }
  play(n, g = 1, rate = 1, pan = 0) { const b = this.b[n]; if (!b || this.c.state !== 'running') return; const c = this.c, s = c.createBufferSource(), k = c.createGain(); s.buffer = b; s.playbackRate.value = rate; k.gain.value = g; s.connect(k); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); k.connect(p); p.connect(this.sfx) } else k.connect(this.sfx); s.start() }
  mix(o, t = .5) { if (!this.c) return; for (const n in o) if (this.layers[n]) this.layers[n].gain.setTargetAtTime(o[n], this.c.currentTime, t) }
  dull(f) { if (this.lp) this.lp.frequency.setTargetAtTime(f, this.c.currentTime, .06) }
}
