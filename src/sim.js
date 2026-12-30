// Wakethief: the rules. No drawing here, so the whole campaign can be played by a test.
// Forward is -z. Ships hold station in a frame that races along with the convoy.
export const TAU = Math.PI * 2
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot
export const turn = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d }
const approach = (v, g, r) => v < g ? Math.min(g, v + r) : Math.max(g, v - r)

export const KIND = {
  blade:   { hp: 58,  speed: 5.8, r: .5,  reach: 2.7, wind: .52, hit: 15, rest: .7 },
  rifle:   { hp: 34,  speed: 4.6, r: .5,  reach: 26,  wind: .95, hit: 13, rest: 1.4 },
  heavy:   { hp: 140, speed: 3.6, r: .65, reach: 3.3, wind: .85, hit: 24, rest: 1.2, scale: 1.2 },
  captain: { hp: 760, speed: 6.2, r: .6,  reach: 3.3, wind: .5,  hit: 17, rest: .6, scale: 1.12 },
}
export const CAMPAIGN = [
  { ship: 'corvette', name: 'Tern',      waves: [['blade', 'blade'], ['blade', 'blade', 'blade']], guns: [[-4.6, -13, 2.3]], mines: 0,
    say: ['Vesna. Five ships between you and the Meridian. Every one of them is carrying a breakwater core.', 'Stay in her slipstream. It is the only fuel out here.'], deck: 'Clear the deck. The core housing opens when the crew is down.' },
  { ship: 'raider',   name: 'Carrion',   waves: [['blade', 'blade', 'rifle'], ['blade', 'blade', 'rifle', 'rifle']], guns: [[6.6, -17, 5.3], [-7.6, -19, 2.65]], mines: 4,
    say: ['Second core, second ship. The Carrion has guns on the containers. Do not fly straight.'], deck: 'Riflemen. Watch for the red line, then move.' },
  { ship: 'corvette', name: 'Widowmaker', waves: [['heavy', 'blade', 'blade'], ['rifle', 'rifle', 'blade', 'blade', 'blade']], guns: [[-4.6, -13, 2.3]], mines: 6, storm: 1,
    say: ['The front is on top of you. If the deck glows under your feet, get off it.'], deck: 'Shield on that one. Drop on him from above, or get behind him.' },
  { ship: 'raider',   name: 'Harrow',    waves: [['heavy', 'rifle', 'rifle', 'blade', 'blade'], ['heavy', 'heavy', 'blade', 'blade', 'blade']], guns: [[6.6, -17, 5.3], [-7.6, -19, 2.65]], mines: 8, storm: .8,
    say: ['One more after this, then him. The harbour lights are already going out, Vesna.'], deck: 'They know your name now.' },
  { ship: 'flagship', name: 'Meridian',  waves: [['blade', 'blade', 'blade', 'rifle', 'rifle'], ['heavy', 'heavy', 'rifle', 'rifle', 'blade', 'blade'], ['captain']], guns: [[11, -44, 5.5], [-11, -44, 2.75], [11, -37, 2.75]], mines: 10, storm: .6,
    say: ['That is the Meridian. Rhee is aboard. He was your captain once.', 'He sold the cores. He knew what the storm would do without them.'], deck: 'Work your way forward. He will be waiting at the bow.' },
]
const GAP = 170
export const ROAD = 60000          // metres to the harbour when the race starts
const PACE = 62                    // convoy speed, metres a second

export const fuse = s => s.c.ship === 'flagship' ? 13 : 9
export const inBlast = (s, w) => Math.abs(w.x - s.x) < s.W / 2 + 14 && Math.abs(w.z - s.z) < s.L / 2 + 14

export class Sim {
  constructor(shipData, seed = 1) {
    this.data = shipData; this.seed = seed; this.t = 0; this.events = []; this.slow = 0; this.slowT = 0; this.stop = 0
    this.stats = { deaths: 0, kills: 0, perfect: 0, time: 0 }
    this.road = ROAD
    let z = -120
    this.ships = CAMPAIGN.map((c, i) => {
      const d = shipData[c.ship], s = { i, c, d, x: (i % 2 ? 1 : -1) * (i ? 16 : 0), z: z - d.L / 2, x0: 0, L: d.L, W: d.W, D: d.D, state: 'ahead', t: 0, wave: -1, core: 3, shutters: 0, sink: 0, vz: 0 }
      s.x0 = s.x; z = s.z - d.L / 2 - GAP
      s.solids = d.col.map(k => ({ x0: k[0], x1: k[1], z0: -k[3], z1: -k[2], y0: k[4], y1: k[5] }))
      s.solids.push({ x0: d.core[0] - 1.6, x1: d.core[0] + 1.6, z0: -d.core[1] - 1.6, z1: -d.core[1] + 1.6, y0: d.D, y1: d.D + 3.2, core: true })
      s.guns = c.guns.map(g => ({ x: g[0], z: -g[1], y: d.D + g[2] + 1.5, yaw: 0, cool: 2 + i * .3, burst: 0, hp: 34 }))
      return s
    })
    this.foes = []; this.shots = []; this.mines = []; this.bolts = []
    this.player = { x: 0, y: 26, z: 60, vx: 0, vy: 0, vz: 0, yaw: 0, ship: null, ground: false, hp: 100, fuel: 1, act: null, at: 0, combo: 0, safe: 0, dodge: 0, boost: 0, hurt: 0, wake: 0, thrust: false, held: 0, air: 0, dead: 0, buffer: 0, slam: false }
    this.cur = 0; this.mode = 'play'
    this.enter(0)
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647 }
  emit(name, o = {}) { this.events.push({ name, ...o }) }
  world(o) { return o.ship ? { x: o.x + o.ship.x, y: o.y, z: o.z + o.ship.z } : o }
  get target() { return this.ships[this.cur] }

  enter(i) {
    const s = this.ships[i]; if (!s) return
    this.cur = i; s.state = 'target'; s.wave = -1; s.core = 3; s.shutters = 0; s.t = 0; s.open = false; s.wait = 0; this.foes = this.foes.filter(f => f.ship !== s); this.boarded = false
    s.guns.forEach(g => { g.hp = 34; g.cool = 2.5; g.burst = 0 })
    this.mines = []
    const n = s.c.mines, back = s.z + s.L / 2
    for (let k = 0; k < n; k++) this.mines.push({ x: s.x + (this.rnd() - .5) * 46, y: 5 + this.rnd() * 16, z: back + 45 + (k + .5) / n * (GAP - 70), r: 1.6, ph: this.rnd() * 6 })
    s.c.say.forEach((x, k) => this.emit('say', { who: 'Ilya', text: x, delay: .8 + k * 5.2 }))
    this.emit('target', { ship: s })
  }
  checkpoint() {
    const s = this.target, p = this.player, keep = Math.max(0, s.wave); this.stats.deaths++
    Object.assign(p, { x: s.x, y: s.D + 14, z: s.z + s.L / 2 + 95, vx: 0, vy: 2, vz: -10, ship: null, ground: false, hp: 100, fuel: 1, act: null, dead: 0, safe: 2, hurt: 0, boost: 0, slam: false, yaw: 0 })
    this.shots = []; this.bolts = []; this.enter(this.cur); s.resume = keep; this.events = this.events.filter(e => e.name !== 'say'); this.emit('respawn')
  }

  // ---------------------------------------------------------------- terrain
  hitSolid(s, x, y, z, r, h) { for (const b of s.solids) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && y < b.y1 && y + h > b.y0) return b }
  half(s, lz) { const t = (s.L / 2 - lz) / s.L; return s.W / 2 * (t < .62 ? 1 : Math.max(0, 1 - ((t - .62) / .38) ** 1.9)) * .95 }
  onHull(s, x, z, r = 0) { return z < s.L / 2 + .2 && z > -s.L / 2 && Math.abs(x) < this.half(s, z) + r }
  move(o, dx, dz, r, h, rail) {
    const s = o.ship; let nx = o.x + dx, nz = o.z + dz
    if (this.hitSolid(s, nx, o.y + .3, o.z, r, h)) nx = o.x
    if (this.hitSolid(s, nx, o.y + .3, nz, r, h)) nz = o.z
    if (rail) { const w = this.half(s, nz) - .5; nx = clamp(nx, -w, w); nz = clamp(nz, -s.L * .36, s.L / 2 - .8) }
    o.x = nx; o.z = nz
  }

  // distance field over a deck: everyone finds a way round towers and crates with it
  field(s, tx, tz) {
    const C = .7, nx = Math.ceil(s.W / C) + 2, nz = Math.ceil(s.L / C) + 2
    if (!s.free) { s.free = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = (i - nx / 2 + .5) * C, z = (j - nz / 2 + .5) * C; s.free[j * nx + i] = Math.abs(x) < this.half(s, z) - .5 && !this.hitSolid(s, x, s.D + .3, z, .5, 1.5) ? 1 : 0 } }
    const f = new Int16Array(nx * nz).fill(-1), q = [], ci = clamp(Math.round(tx / C + nx / 2 - .5), 0, nx - 1), cj = clamp(Math.round(tz / C + nz / 2 - .5), 0, nz - 1)
    for (let r = 0; r < 5 && !q.length; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = ci + i, b = cj + j; if (a >= 0 && b >= 0 && a < nx && b < nz && s.free[b * nx + a] && f[b * nx + a] < 0) { f[b * nx + a] = 0; q.push(b * nx + a) } }
    for (let h = 0; h < q.length; h++) { const k = q[h], x = k % nx; for (const n of [x > 0 ? k - 1 : -1, x < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (n >= 0 && n < f.length && s.free[n] && f[n] < 0) { f[n] = f[k] + 1; q.push(n) } }
    return { f, nx, nz, C }
  }
  toward(F, x, z) {
    const { f, nx, nz, C } = F, i = Math.round(x / C + nx / 2 - .5), j = Math.round(z / C + nz / 2 - .5); let best = 1e9, bx = 0, bz = 0
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; const q = f[v * nx + u]; if (q < 0) continue; const X = (u - nx / 2 + .5) * C, Z = (v - nz / 2 + .5) * C, sc = q + hyp(X - x, Z - z) / C * .5; if (hyp(a, b) > 1.5 && f[(j + Math.sign(b)) * nx + i + Math.sign(a)] < 0) continue; if (sc < best) { best = sc; bx = X; bz = Z } }
    return best > 1e8 ? null : Math.atan2(-(bx - x), -(bz - z))
  }
  // ------------------------------------------------------------------ player
  hurt(n, from, big) {
    const p = this.player
    if (p.dead || p.safe > 0) return false
    p.hp -= n; p.hurt = big ? .55 : .3; p.safe = .5; p.act = null; p.slam = false
    if (from) { const a = Math.atan2(p.x - from.x, p.z - from.z), k = big ? 13 : 6; p.vx = Math.sin(a) * k; p.vz = Math.cos(a) * k }
    this.stop = .06; this.emit('hurt', { n })
    if (p.hp <= 0) { p.hp = 0; p.dead = .001; this.emit('dead') }
    return true
  }
  strike(foe, n, kb, from, heavy) {
    if (foe.dead) return
    const p = this.player
    if (foe.kind === 'heavy' && foe.stun <= 0 && !heavy) {
      const face = Math.atan2(-(p.x - foe.x), -(p.z - foe.z))
      if (Math.abs(turn(foe.yaw, face)) < 1.15 && !(foe.state === 'rest')) { this.emit('block', { foe }); foe.guard = (foe.guard || 0) + 1; if (foe.guard >= 4) { foe.stun = 1.6; foe.guard = 0; foe.state = 'stun' } this.stop = .05; return }
    }
    if (p.focus > 0) n *= 1.6
    foe.hp -= n; const a = Math.atan2(foe.x - from.x, foe.z - from.z), w = foe.kind === 'captain' ? .25 : foe.kind === 'heavy' ? .5 : 1
    foe.vx += Math.sin(a) * kb * w; foe.vz += Math.cos(a) * kb * w; foe.flash = .12
    if (foe.kind !== 'captain' && !(foe.kind === 'heavy' && !heavy)) { if (heavy || !(foe.state === 'wind' && foe.t > .2)) foe.stun = Math.max(foe.stun, heavy ? .8 : .3); if (foe.state !== 'chase' && (heavy || !(foe.state === 'wind' && foe.t > .2))) { foe.state = 'chase'; foe.token = false } }
    if (foe.kind === 'captain') { foe.poise = (foe.poise || 0) + n; if (foe.poise > 130) { foe.poise = 0; foe.stun = 1.5; foe.state = 'chase'; this.emit('stagger', { foe }) } }
    this.stop = heavy ? .1 : .055; this.emit('hit', { foe, heavy })
    if (foe.hp <= 0) this.kill(foe)
  }
  kill(foe, sea) {
    if (foe.dead) return
    foe.dead = .001; foe.sea = sea; foe.state = 'dead'; this.stats.kills++; const p = this.player; p.hp = Math.min(100, p.hp + (foe.kind === 'heavy' ? 14 : 6)); p.fuel = Math.min(1, p.fuel + .15)
    this.emit('kill', { foe, sea }); if (foe.kind === 'captain') { this.slowT = 1.6; this.slow = .25; this.emit('say', { who: 'Rhee', text: 'You always did fly too close.', delay: .4 }) }
  }
  nearest(max, dir) {
    const p = this.player; let best, bd = max
    for (const f of this.foes) if (!f.dead && f.ship === p.ship) { const d = hyp(f.x - p.x, f.z - p.z), a = Math.abs(turn(dir, Math.atan2(-(f.x - p.x), -(f.z - p.z)))); const sc = d + a * 1.1; if (d < max && sc < bd + 3) { best = f; bd = sc - 3 } }
    return best
  }
  updatePlayer(I, d) {
    const p = this.player, s = p.ship
    for (const k of ['safe', 'dodge', 'hurt', 'boost', 'focus', 'buffer', 'cool']) p[k] = Math.max(0, (p[k] || 0) - d)
    if (p.dead) { p.dead += d; p.vy -= 12 * d; if (!s) { p.y = Math.max(0, p.y + p.vy * d) } if (p.dead > 2.2) this.checkpoint(); return }
    const m = Math.min(1, hyp(I.mx, I.my)), dir = m > .1 ? Math.atan2(-I.mx, I.my) + I.yaw : p.yaw   // yaw 0 looks along -z
    const wx = m > .1 ? -Math.sin(dir) * m : 0, wz = m > .1 ? -Math.cos(dir) * m : 0
    if (I.attack) p.buffer = .22
    if (I.jump && !p.was) p.wants = true; if (!I.jump) p.wants = false; p.was = I.jump
    p.wake = 0
    if (p.ground) {
      p.fuel = Math.min(1, p.fuel + d * .3); p.air = 0; p.held = 0; p.thrust = false
      if (p.act === 'roll') {
        p.at += d; const k = p.at < .3 ? 14 : 5; this.move(p, p.rx * k * d, p.rz * k * d, .45, 1.5); if (p.at > .42) p.act = null
      } else if (p.act === 'slash') {
        p.at += d; const S = SLASH[p.combo]
        if (p.at < S.hit + .03 && p.lunge > 0) { const st = Math.min(p.lunge, 17 * d); p.lunge -= st; this.move(p, -Math.sin(p.yaw) * st, -Math.cos(p.yaw) * st, .45, 1.5) }
        if (!p.done && p.at >= S.hit) {
          p.done = true; this.emit('swing', { n: p.combo }); let any = false
          for (const f of this.foes) if (!f.dead && f.ship === s) { const dx = f.x - p.x, dz = f.z - p.z, D = hyp(dx, dz); if (D < S.reach + KIND[f.kind].r && Math.abs(turn(p.yaw, Math.atan2(-dx, -dz))) < S.arc) { this.strike(f, S.dmg, S.kb, p, p.combo === 2); any = true } }
          this.hitThings(S.reach + .7)
        }
        if (p.at > S.hit + .06 && p.buffer > 0 && p.combo < 2 && p.at > S.next) this.slash(I, dir, m, p.combo + 1)
        else if (p.at > S.len) { p.act = null; p.cool = p.combo === 2 ? .12 : 0 }
        if (I.dodge && p.at > S.hit) p.act = null
      }
      if (!p.act && p.hurt <= 0) {
        if (I.dodge && p.dodge <= 0) { p.act = 'roll'; p.at = 0; p.dodge = .58; p.safe = Math.max(p.safe, .34); p.rollSafe = .34; const a = m > .1 ? dir : p.yaw + Math.PI; p.rx = -Math.sin(a); p.rz = -Math.cos(a); if (m > .1) p.yaw = a; this.emit('roll') }
        else if (p.buffer > 0 && p.cool <= 0) this.slash(I, dir, m, 0)
        else if (p.wants) { p.wants = false; p.vy = 7.6; p.ground = false; p.air = 0; this.emit('jump') }
      }
      p.rollSafe = Math.max(0, (p.rollSafe || 0) - d)
      const free = !p.act && p.hurt <= 0, g = free ? 8.8 : 0, rate = (p.hurt > 0 ? 22 : 60) * d
      p.vx = approach(p.vx, wx * g, rate); p.vz = approach(p.vz, wz * g, rate)
      if (free && m > .1) p.yaw += turn(p.yaw, dir) * Math.min(1, d * 13)
      if (s) { this.move(p, p.vx * d, p.vz * d, .45, 1.5)
        const top = this.floor(s, p.x, p.y, p.z); if (top === null || top < p.y - .4) { if (p.ground) { p.ground = false; p.air = 0; if (p.act !== 'roll') p.act = null } } else p.y = top }
      if (!p.ground) this.leave()
      return
    }
    // ------------------------------------------------------------- in the air
    p.air += d; p.act = p.act === 'slash' ? null : p.act
    if (p.ship) this.leave()
    if (I.jump) p.held += d; else p.held = 0
    if (p.slam) { p.vy = -34; p.vx *= 1 - 3 * d; p.vz *= 1 - 3 * d }
    else {
      if (p.buffer > 0 && p.y > 3 && this.below(p) > 2.2 && this.below(p) < 60) { p.slam = true; p.buffer = 0; p.thrust = false; this.emit('dive') }
      p.thrust = I.jump && p.held > .1 && p.fuel > 0 && !p.slam
      for (const q of this.ships) if (q.state === 'ahead' || q.state === 'target') {
        const back = p.z - (q.z + q.L / 2), off = Math.abs(p.x - q.x) / (q.W * .75 + 3), hi = (p.y - q.D - 7) / 7
        if (back > -4 && back < 125 && off < 1.3 && hi < 1) p.wake = Math.max(p.wake, clamp((1.3 - off) / .5, 0, 1) * clamp((1 - hi) / .5, 0, 1) * clamp((125 - back) / 25, 0, 1))
      }
      const overDeck = this.below(p) < 25 && this.below(p) >= 0
      const wind = overDeck ? 0 : 8.5 * (1 - p.wake) - 15 * p.wake
      const sp = p.boost > 0 ? 50 : p.thrust ? 25 : 15
      const gx = wx * sp * .8, gz = wz * sp + wind, rate = (p.boost > 0 ? 220 : 46) * d
      p.vx = approach(p.vx, gx, rate); p.vz = approach(p.vz, gz, rate)
      if (p.thrust) { p.vy = Math.min(11.5, p.vy + 34 * d); p.fuel = Math.max(0, p.fuel - .135 * d) }
      else p.vy = Math.max(p.wake > .3 ? -7 : -24, p.vy - (p.wake > .3 ? 9 : 17) * d)
      if (p.wake > .15) p.fuel = Math.min(1, p.fuel + .42 * p.wake * d)
      if (I.dodge && p.dodge <= 0 && p.fuel > .08) { p.boost = .5; p.dodge = .8; p.fuel = Math.max(0, p.fuel - .16); p.safe = Math.max(p.safe, .35); const a = m > .1 ? dir : 0; p.vx = -Math.sin(a) * 50; p.vz = -Math.cos(a) * 50; p.vy = Math.max(p.vy, 2); this.emit('boost') }
      if (m > .1) p.yaw += turn(p.yaw, dir) * Math.min(1, d * 6)
    }
    const oy = p.y; p.x += p.vx * d; p.y = Math.min(70, p.y + p.vy * d); p.z += p.vz * d
    for (const q of this.ships) if (q.state !== 'gone' && q.state !== 'dying') {
      const lx = p.x - q.x, lz = p.z - q.z
      if (!this.onHull(q, lx, lz, .4)) continue
      const top = this.floor(q, lx, oy + .3, lz)
      if (top !== null && oy >= top - .5 && p.y <= top && p.vy <= 0) {
        const slam = p.slam; p.ship = q; p.x = lx; p.z = lz; p.y = top; p.ground = true; p.slam = false; p.act = null; p.vy = 0; p.boost = 0; this.emit('land', { slam })
        if (slam) { p.act = 'recover'; p.at = 0; p.safe = Math.max(p.safe, .3); for (const f of this.foes) if (!f.dead && f.ship === q && hyp(f.x - lx, f.z - lz) < 5.4) this.strike(f, 34, 10, p, true); this.hitThings(5); this.slamT = .28; p.hurt = Math.max(p.hurt, .22); p.act = null }
        this.board(q); return
      }
      if (p.y < q.D + .1 && p.y > 0) { // against the hull
        const w = this.half(q, lz); if (p.y > q.D - 3.4 && !p.slam) { p.vy = Math.max(p.vy, 9.5) }
        if (lz > q.L / 2 - 2) { p.z = q.z + q.L / 2 + .3; p.vz = Math.max(0, p.vz); if (p.wake > 0 && p.y > q.D - 3) p.vy = Math.max(p.vy, 5) } else p.x = q.x + Math.sign(lx || 1) * (w + .5)
      } else { const b = this.hitSolid(q, lx, p.y, lz, .5, 1.7); if (b) { const ox = Math.min(lx - b.x0 + .5, b.x1 + .5 - lx), oz = Math.min(lz - b.z0 + .5, b.z1 + .5 - lz); if (ox < oz) p.x += lx < (b.x0 + b.x1) / 2 ? -ox : ox; else { p.z += lz < (b.z0 + b.z1) / 2 ? -oz : oz } } }
    }
    if (p.y < 1.6) { p.y = 1.6; p.slam = false; this.emit('splash'); if (p.safe <= 0 && (this.cur > 0 || this.t > 16)) { p.hp -= 14; this.emit('hurt', { n: 14 }) } p.safe = Math.max(p.safe, .4); p.vy = 10; p.fuel = Math.max(p.fuel, .16); if (p.hp <= 0) { p.hp = 0; p.dead = .001; this.emit('dead') } }
    const last = this.target; if (last && p.z > last.z + last.L / 2 + 210) p.z = last.z + last.L / 2 + 210
    if (last) p.x = clamp(p.x, last.x - 75, last.x + 75)
  }
  leave() { const p = this.player, s = p.ship; if (s) { p.x += s.x; p.z += s.z; p.ship = null } }
  floor(s, x, y, z) { let top = this.onHull(s, x, z) ? s.D : null; for (const b of s.solids) if (!b.core && x > b.x0 - .3 && x < b.x1 + .3 && z > b.z0 - .3 && z < b.z1 + .3 && b.y1 <= y + .6 && (top === null || b.y1 > top)) top = b.y1; return top }
  below(p) { for (const q of this.ships) if (q.state !== 'gone' && this.onHull(q, p.x - q.x, p.z - q.z)) { const f = this.floor(q, p.x - q.x, p.y, p.z - q.z); return f === null ? 999 : p.y - f } return 999 }
  slash(I, dir, m, n) {
    const p = this.player; p.act = 'slash'; p.at = 0; p.combo = n; p.buffer = 0; p.done = false
    const aim = m > .1 ? dir : p.yaw, f = this.nearest(7.5, aim)
    if (f) { p.yaw = Math.atan2(-(f.x - p.x), -(f.z - p.z)); p.lunge = clamp(hyp(f.x - p.x, f.z - p.z) - 1.5, 0, 4.5) } else { p.yaw = aim; p.lunge = .9
      const c = p.ship, k = c.d.core; if (c.shutters > .9 && hyp(k[0] - p.x, -k[1] - p.z) < 6) { p.yaw = Math.atan2(-(k[0] - p.x), -(-k[1] - p.z)); p.lunge = clamp(hyp(k[0] - p.x, -k[1] - p.z) - 2.6, 0, 3) } }
    this.emit('slash', { n })
  }
  hitThings(r) {
    const p = this.player, s = p.ship; if (!s) return
    for (const g of s.guns) if (g.hp > 0 && hyp(g.x - p.x, g.z - p.z) < r + 1.2 && Math.abs(g.y - p.y) < 3.5) { g.hp -= 17; this.emit('gunhit', { ship: s, g }); if (g.hp <= 0) this.emit('gundead', { ship: s, g }) }
    const c = s.d.core
    if (s.shutters > .9 && s.core > 0 && hyp(c[0] - p.x, -c[1] - p.z) < r + 1.7) {
      s.core--; this.stop = .09; this.emit('corehit', { ship: s, left: s.core })
      if (!s.core) { s.state = 'burning'; s.t = 0; this.shots = []; this.emit('coreout', { ship: s }); this.emit('say', { who: 'Ilya', text: this.cur === 4 ? 'That is the last one. She is coming apart. Get off her!' : ['Core is out. Go, go, go!', 'You have seconds. Jump.', 'She is going up. Move!', 'Out. Now.'][this.cur % 4], delay: .2 }) }
    }
  }
  board(s) {
    if (s !== this.target || s.state !== 'target') return
    if (s.wave < 0) { s.wave = s.resume || 0; this.boarded = true; this.spawn(s); this.mines = []; this.emit('board', { ship: s }); this.emit('say', { who: 'Ilya', text: s.c.deck, delay: .6 }) }
  }
  spawn(s) {
    const list = s.c.waves[s.wave], arena = s.d.arena, cap = list[0] === 'captain'
    list.forEach((kind, k) => {
      const K = KIND[kind], n = list.length
      let x = cap ? 0 : ((k + .5) / n - .5) * s.W * .62, z = cap ? -arena[1] - 6 : s.wave === 0 || s.c.ship !== 'flagship' ? s.L / 2 - (s.wave ? s.L * .2 : s.L * .29) + (k % 2) * 3 : -8 - (k % 3) * 3
      for (let j = 0; j < 40 && this.hitSolid(s, x, s.D + .3, z, .9, 1.6); j++) { x = (this.rnd() - .5) * s.W * .66; z += (this.rnd() - .4) * 3 }
      this.foes.push({ id: ++this.ids || (this.ids = 1), kind, ship: s, x, y: s.D, z, vx: 0, vz: 0, yaw: Math.PI, hp: K.hp, max: K.hp, state: 'enter', t: -k * .18, stun: 0, cool: .6 + k * .5, flash: 0, side: k % 2 ? 1 : -1, dead: 0 })
    })
    this.emit('wave', { n: s.wave, cap })
    if (cap) this.emit('say', { who: 'Rhee', text: 'Kade. I taught you to fly that thing. Come and show me what you kept.', delay: .5 })
  }

  // ------------------------------------------------------------------- crew
  swingAt(f, reach, dmg, arc, big) {
    const p = this.player; if (p.ship !== f.ship || !p.ground && p.y > f.y + 1.6) return
    const dx = p.x - f.x, dz = p.z - f.z
    if (hyp(dx, dz) < reach + .3 && Math.abs(turn(f.yaw, Math.atan2(-dx, -dz))) < arc) {
      if (p.rollSafe > 0) { if (this.slowT <= 0) { this.slowT = .55; this.slow = .3; p.focus = 2.2; p.fuel = Math.min(1, p.fuel + .2); this.stats.perfect++; this.emit('perfect') } }
      else this.hurt(dmg, f, big)
    }
  }
  updateFoe(f, d) {
    const K = KIND[f.kind], p = this.player, s = f.ship; f.t += d; f.flash = Math.max(0, f.flash - d)
    if (f.dead) { f.dead += d; f.x += f.vx * d; f.z += f.vz * d; f.vx *= 1 - 3 * d; f.vz *= 1 - 3 * d; if (f.sea) { f.fall = (f.fall || 3) - 18 * d; f.y += f.fall * d } return }
    f.vx = approach(f.vx, 0, 26 * d); f.vz = approach(f.vz, 0, 26 * d)
    const shoved = hyp(f.vx, f.vz) > 5
    this.move(f, f.vx * d, f.vz * d, K.r, 1.6, !shoved || f.kind === 'captain')
    if (!this.onHull(s, f.x, f.z)) { this.kill(f, true); return }
    if (f.stun > 0) { f.stun -= d; if (f.stun <= 0 && f.state === 'stun') f.state = 'chase'; return }
    const dx = p.x - f.x, dz = p.z - f.z, D = hyp(dx, dz), face = Math.atan2(-dx, -dz), here = p.ship === s && !p.dead
    f.cool -= d
    const step = (a, v) => this.move(f, -Math.sin(a) * v * d, -Math.cos(a) * v * d, K.r, 1.6, true)
    f.speed = 0
    if (f.state === 'enter') { if (f.t > .9) { f.state = 'chase'; f.t = 0 } return }
    if (!here) { f.state = f.state === 'aim' ? 'chase' : f.state; f.token = false; if (f.state !== 'chase') f.state = 'chase'; return }
    if (f.kind === 'captain') return this.updateCaptain(f, K, d, D, face, step)
    if (f.state === 'chase') {
      f.yaw += turn(f.yaw, face) * Math.min(1, d * 7)
      if (f.kind === 'rifle') {
        const want = D < 9 ? -1 : D > 20 ? 1 : 0; let a = face; if (want < 0) a += Math.PI; else if (!want) a += Math.PI / 2 * f.side
        const v = want ? K.speed : 1.4; const ox = f.x, oz = f.z; step(a, v); f.speed = v; if (hyp(f.x - ox, f.z - oz) < v * d * .3) f.side *= -1
        if (f.cool <= 0 && D < K.reach && this.clear(f, p)) { f.state = 'aim'; f.t = 0; this.emit('aim', { foe: f }) }
      } else {
        const active = this.foes.filter(o => o.token && !o.dead).length
        if (!f.token && f.cool <= 0 && active < (this.cur < 1 ? 1 : this.cur < 3 ? 2 : 3)) f.token = true
        const near = f.token ? K.reach - .9 : 5 + f.id % 3
        if (D > near || !this.clear(f, p)) { let a = face; if (!this.clear(f, p)) { if (!s.flow || this.t - s.flowT > .35) { s.flow = this.field(s, p.x, p.z); s.flowT = this.t } a = this.toward(s.flow, f.x, f.z) ?? face; f.yaw = f.yaw + turn(f.yaw, a) * .2 } step(a, K.speed); f.speed = K.speed }
        else if (!f.token) { step(face + Math.PI / 2 * f.side, 1.8); f.speed = 1.8 }
        for (const o of this.foes) if (o !== f && !o.dead && o.ship === s) { const q = hyp(o.x - f.x, o.z - f.z); if (q < 1.3 && q > .01) this.move(f, (f.x - o.x) / q * 2 * d, (f.z - o.z) / q * 2 * d, K.r, 1.6, true) }
        if (f.token && D < K.reach) { f.state = 'wind'; f.t = 0; this.emit('wind', { foe: f }) }
      }
    } else if (f.state === 'wind') {
      if (f.t < K.wind * .7) f.yaw += turn(f.yaw, face) * Math.min(1, d * 6)
      if (f.t >= K.wind) { f.state = 'rest'; f.t = 0; f.token = false; f.cool = .9 + this.rnd() * 1.2; step(f.yaw, 12); this.emit('foeswing', { foe: f }); this.swingAt(f, K.reach, K.hit, 1.0, f.kind === 'heavy') }
    } else if (f.state === 'aim') {
      if (f.t < K.wind * .78) f.yaw = f.yaw + turn(f.yaw, face) * Math.min(1, d * 12)
      if (f.t >= K.wind) { f.state = 'rest'; f.t = 0; f.cool = K.rest + this.rnd(); this.shoot(s, f.x - Math.sin(f.yaw) * .9, f.y + 1.35, f.z - Math.cos(f.yaw) * .9, f.yaw, 46, K.hit); this.emit('shot', { foe: f }) }
    } else if (f.state === 'rest' && f.t > K.rest * .7) { f.state = 'chase'; f.t = 0 }
  }
  clear(f, p) { const n = 8; for (let k = 1; k < n; k++) if (this.hitSolid(f.ship, f.x + (p.x - f.x) * k / n, f.y + 1.2, f.z + (p.z - f.z) * k / n, .1, .3)) return false; return true }
  shoot(s, x, y, z, yaw, v, dmg) { this.shots.push({ ship: s, x, y, z, vx: -Math.sin(yaw) * v, vy: 0, vz: -Math.cos(yaw) * v, life: 1.6, dmg }) }
  updateCaptain(f, K, d, D, face, step) {
    const p = this.player, hot = f.hp < f.max * .5
    if (hot && !f.hot) { f.hot = true; f.state = 'roar'; f.t = 0; this.emit('phase', { foe: f }); this.emit('say', { who: 'Rhee', text: 'Good. Then I will stop holding back.', delay: .1 }) }
    const sp = hot ? 1.25 : 1
    switch (f.state) {
      case 'roar': if (f.t > 1.1) { f.state = 'chase'; f.t = 0; f.cool = .2 } break
      case 'chase': f.yaw += turn(f.yaw, face) * Math.min(1, d * 8)
        if (D > 2.8) { step(face, K.speed * (D > 7 ? 1.2 : .8) * sp); f.speed = K.speed } else { step(face + 1.57 * f.side, 2); f.speed = 2 }
        if (f.cool <= 0) { const r = this.rnd(); f.t = 0; f.n = 0
          if (D > 8) { if (hot && r < .4) { f.state = 'fan'; this.emit('aim', { foe: f }) } else if (r < .7) { f.state = 'dashwind'; this.emit('wind', { foe: f }) } else { f.state = 'leap'; f.tx = p.x; f.tz = p.z; f.sx = f.x; f.sz = f.z; this.emit('leap', { foe: f }) } }
          else if (D < 3.6) { if (r < .75) { f.state = 'wind'; this.emit('wind', { foe: f }) } else { f.state = 'leap'; f.tx = p.x; f.tz = p.z; f.sx = f.x; f.sz = f.z; this.emit('leap', { foe: f }) } }
          else if (r < .25) { f.state = 'dashwind'; this.emit('wind', { foe: f }) } else f.cool = .15 }
        break
      case 'wind': { const w = (f.n ? .3 : K.wind) / sp; if (f.t < w * .8) f.yaw += turn(f.yaw, face) * Math.min(1, d * 9)
        if (f.t >= w) { for (let k = 0; k < 8; k++) step(f.yaw, 1.1 / 8 / d); this.emit('foeswing', { foe: f, n: f.n }); this.swingAt(f, K.reach, K.hit, 1.1, f.n === 2); f.n++; f.t = 0; if (f.n >= (hot ? 4 : 3)) { f.state = 'rest' } else this.emit('wind', { foe: f }) } break }
      case 'dashwind': f.yaw += turn(f.yaw, face) * Math.min(1, d * 9); if (f.t > .62 / sp) { f.state = 'dash'; f.t = 0; f.done = false; this.emit('dash', { foe: f }) } break
      case 'dash': step(f.yaw, 36); if (!f.done && D < 2.4) { f.done = true; this.swingAt(f, 2.8, 22, 1.6, true) } if (f.t > .38) { f.state = 'rest'; f.t = 0 } break
      case 'leap': { const T = 1.0 / sp, k = Math.min(1, f.t / T); if (k < .6) { f.tx = p.x; f.tz = p.z } const nx = f.sx + (f.tx - f.sx) * k * k, nz = f.sz + (f.tz - f.sz) * k * k; f.x = nx; f.z = nz; f.y = f.ship.D + Math.sin(k * Math.PI) * 7
        if (k >= 1) { f.y = f.ship.D; if (this.hitSolid(f.ship, f.x, f.y + .3, f.z, .6, 1.6)) { f.x = f.sx; f.z = f.sz } f.state = 'rest'; f.t = 0; this.emit('slam', { foe: f }); if (p.ground && p.ship === f.ship && hyp(p.x - f.x, p.z - f.z) < 4.8) { if (p.rollSafe > 0) this.swingAt(f, 9, 0, 9); else this.hurt(24, f, true) } } break }
      case 'fan': f.yaw += turn(f.yaw, face) * Math.min(1, d * 10); if (f.t > .8) { for (let k = -2; k <= 2; k++) this.shoot(f.ship, f.x, f.y + 1.2, f.z, f.yaw + k * .16, 30, 12); this.emit('shot', { foe: f }); f.state = 'rest'; f.t = 0 } break
      case 'rest': if (f.t > (hot ? .7 : 1.0)) { f.state = 'chase'; f.t = 0; f.cool = .35 + this.rnd() * .5; f.side *= -1 } break
    }
  }

  // --------------------------------------------------------- ships and sea
  updateShip(s, d) {
    s.t += d
    if (s.state === 'gone') return
    const nx = s.x0 + Math.sin(this.t * .16 + s.i * 1.7) * 7; s.vx = (nx - s.x) / d; s.x = nx
    if (s.state === 'dying') { s.vz = Math.min(46, s.vz + 11 * d); s.z += s.vz * d; s.sink += d; if (s.sink > 9) { s.state = 'gone'; this.emit('gone', { ship: s }) } return }
    if (s.state === 'burning') {
      const T = fuse(s)
      if (Math.floor(s.t * 2.2) !== Math.floor((s.t - d) * 2.2)) this.emit('crackle', { ship: s })
      if (s.t > T) this.blow(s)
      return
    }
    if (s.state !== 'target') return
    const p = this.player, w = this.world(p)
    if (s.wave >= 0) {
      const alive = this.foes.some(f => f.ship === s && !f.dead)
      if (!alive) { s.wait = (s.wait || 0) + d
        if (s.wait > 1.1) { s.wait = 0
          if (s.wave < s.c.waves.length - 1) { s.wave++; this.spawn(s) }
          else if (!s.open) { s.open = true; this.emit('open', { ship: s }); this.emit('say', { who: 'Ilya', text: 'Housing is open. Break it.', delay: .1 }) } } }
      s.shutters = clamp(s.shutters + (s.open ? d * .9 : -d), 0, 1)
      if (s.c.storm && p.ship === s) { s.bolt = (s.bolt ?? 4) - d; if (s.bolt <= 0) { s.bolt = 3.4 / s.c.storm + this.rnd() * 2; this.bolts.push({ ship: s, x: p.x + p.vx * .4 + (this.rnd() - .5) * 3, z: p.z + p.vz * .4 + (this.rnd() - .5) * 3, t: 0 }); this.emit('boltwarn') } }
    }
    for (const g of s.guns) { if (g.hp <= 0) continue
      const gx = g.x + s.x, gz = g.z + s.z, dx = w.x - gx, dy = w.y + 1 - g.y, dz = w.z - gz, D = hyp(dx, dy, dz)
      g.yaw += turn(g.yaw, Math.atan2(-dx, -dz)) * Math.min(1, d * 2.6); g.pitch = Math.atan2(dy, hyp(dx, dz)); g.cool -= d
      if (p.ship || p.dead || D > 175 || D < 8) { g.burst = 0; continue }
      if (g.cool <= 0 && !g.burst) { g.burst = 5; g.next = 0; g.cool = 3.1 }
      if (g.burst) { g.next -= d; if (g.next <= 0) { g.next = .13; g.burst--; const v = 95, T = D / v, e = 2.2, ax = dx + p.vx * T * .8 + (this.rnd() - .5) * e * 2, ay = dy + (this.rnd() - .5) * e, az = dz + p.vz * T * .8 + (this.rnd() - .5) * e * 2, q = hyp(ax, ay, az); this.shots.push({ x: gx + ax / q * 4, y: g.y + ay / q * 4, z: gz + az / q * 4, vx: ax / q * v, vy: ay / q * v, vz: az / q * v, life: 2.2, dmg: 7, gun: true }); this.emit('gunfire', { x: gx, y: g.y, z: gz }) } }
    }
  }
  blow(s) {
    const p = this.player, w = this.world(p); s.state = 'dying'; s.vz = 0; this.emit('blow', { ship: s }); this.foes = this.foes.filter(f => f.ship !== s)
    const near = inBlast(s, w)
    if (p.ship === s) this.leave()
    p.ground = false; p.ship = null
    if (near && !p.dead) { p.hp -= 45; p.vy = 17; p.vz = -46; p.safe = 1.2; p.hurt = .4; this.emit('hurt', { n: 45 }); if (p.hp <= 0) p.hp = 1; p.y = Math.max(p.y, s.D + 3) }
    else if (!p.dead) { p.vz = Math.min(p.vz, -42); p.boost = .6; p.fuel = 1 }
    if (this.cur < this.ships.length - 1) { this.emit('overtake', { place: 5 - this.cur }); this.enter(this.cur + 1) } else { this.mode = 'won'; this.wonT = 0; this.emit('won') }
  }
  step(I, dt) {
    if (this.mode === 'lost') return
    this.stats.time += dt
    if (this.stop > 0) { this.stop -= dt; return }
    let d = dt; if (this.slowT > 0) { this.slowT -= dt; d *= this.slow }
    this.t += d; if (this.mode === 'won') { this.wonT += dt; const p = this.player; p.wake = 1; p.ground = false; p.fuel = 1; p.y += (30 - p.y) * dt * .5; p.vz = -20; p.z -= 20 * d; p.x += -p.x * dt * .2; p.thrust = true; p.hurt = p.dead = 0; p.act = null; for (const s of this.ships) this.updateShip(s, d); return }
    this.road -= PACE * d
    if (this.road <= 0) { this.mode = 'lost'; this.emit('lost'); return }
    for (const s of this.ships) this.updateShip(s, d)
    this.updatePlayer(I, d)
    if (this.mode !== 'play') return
    for (const f of this.foes) this.updateFoe(f, d)
    this.foes = this.foes.filter(f => f.dead < (f.sea ? 3 : 6))
    const p = this.player, w = this.world(p)
    for (const b of this.shots) { b.life -= d; b.x += b.vx * d; b.y += b.vy * d; b.z += b.vz * d
      const q = b.ship ? p : w; if (b.ship && p.ship !== b.ship) { if (this.hitSolid(b.ship, b.x, b.y, b.z, 0, .1)) b.life = 0; continue }
      if (hyp(b.x - q.x, b.z - q.z) < (b.gun ? 1.0 : .7) && b.y > q.y - .2 && b.y < q.y + 2) {
        if (p.rollSafe > 0 && !b.gun) { b.life = Math.min(b.life, .2); this.swingAt({ ...b, ship: b.ship, yaw: Math.atan2(-(p.x - b.x), -(p.z - b.z)), y: p.y }, 3, 0, 9) }
        else if (p.act === 'slash' && !b.gun && p.at < .25 && !b.mine) { b.vx *= -1.4; b.vz *= -1.4; b.mine = true; b.life = 1.2; this.emit('deflect') }
        else if (!b.mine && this.hurt(b.dmg, b.gun ? null : b)) b.life = 0 }
      if (b.mine) for (const f of this.foes) if (!f.dead && hyp(f.x - b.x, f.z - b.z) < 1) { this.strike(f, 30, 6, b, true); b.life = 0 }
      if (b.ship && this.hitSolid(b.ship, b.x, b.y, b.z, 0, .1)) b.life = 0 }
    this.shots = this.shots.filter(b => b.life > 0)
    for (const m of this.mines) if (!p.ship && hyp(m.x - w.x, m.y - w.y - .9, m.z - w.z) < m.r + 1.4) { m.gone = true; this.emit('mine', { x: m.x, y: m.y, z: m.z }); if (p.safe <= 0) { this.hurt(20, null, true); p.vy = 9; p.vz += 14 } }
    this.mines = this.mines.filter(m => !m.gone)
    for (const b of this.bolts) { const was = b.t; b.t += d; if (was < 1.15 && b.t >= 1.15) { this.emit('bolt', { ship: b.ship, x: b.x, z: b.z }); if (p.ship === b.ship && p.ground && hyp(p.x - b.x, p.z - b.z) < 2.6) this.hurt(20, b, true); for (const f of this.foes) if (!f.dead && f.ship === b.ship && f.kind !== 'captain' && hyp(f.x - b.x, f.z - b.z) < 2.6) this.strike(f, 30, 8, b, true) } }
    this.bolts = this.bolts.filter(b => b.t < 1.5)
  }
}
export const SLASH = [
  { hit: .12, next: .22, len: .40, dmg: 16, kb: 3.5, reach: 2.9, arc: 1.25 },
  { hit: .11, next: .22, len: .40, dmg: 16, kb: 3.5, reach: 2.9, arc: 1.35 },
  { hit: .20, next: .4,  len: .58, dmg: 32, kb: 13,  reach: 3.2, arc: 1.3 },
]
