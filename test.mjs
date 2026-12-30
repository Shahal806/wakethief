import fs from 'fs'
import assert from 'node:assert/strict'
import { Sim, CAMPAIGN, fuse, inBlast } from './src/sim.js'
import { bot } from './src/bot.js'
const D = JSON.parse(fs.readFileSync('docs/ships.json'))
// The HUD's countdown and clearance warning must match the blast physics.
for (const i of [0, CAMPAIGN.length - 1]) {
  for (const margin of [13, 14]) {
    const game = new Sim(D, 3)
    game.enter(i)
    const s = game.target, p = game.player
    Object.assign(p, { x: s.x, y: s.D + 20, z: s.z + s.L / 2 + margin })
    assert.equal(fuse(s), i === 0 ? 9 : 13)
    assert.equal(inBlast(s, game.world(p)), margin < 14)
    game.blow(s)
    assert.equal(p.hp, margin < 14 ? 55 : 100)
  }
}
const late = new Sim(D, 3)
late.road = .001
late.step({}, 1 / 60)
assert.equal(late.mode, 'lost')
assert.ok(late.events.some(e => e.name === 'lost'))
let bad = 0
for (const [skill, seed] of [[1, 3], [.85, 7], [.85, 21], [.6, 5], [.3, 11]]) {
  const s = new Sim(D, seed), st = {}, at = []; let hits = {}, last = 0
  for (let n = 0; n < 60 * 60 * 18 && s.mode === 'play'; n++) { s.step(bot(s, st, skill), 1 / 60)
    for (const e of s.events) { if (e.name === 'blow') at.push(Math.round(s.t)); if (e.name === 'dead') hits[s.cur] = (hits[s.cur] || 0) + 1 } s.events.length = 0
    if (![s.player.x, s.player.y, s.player.z, s.player.hp].every(Number.isFinite)) { console.log('NaN'); break } }
  const p = s.player, ok = s.mode === 'won'; if ((!ok && skill > .5) || (ok && at.length !== CAMPAIGN.length)) bad++
  console.log(ok ? 'won ' : 'FAIL', 'skill', skill, 'ships at', at.join(' '), 'deaths by ship', JSON.stringify(hits), 'kills', s.stats.kills, 'perfect', s.stats.perfect, 'road left', Math.round(s.road), ok ? '' : JSON.stringify({ cur: s.cur, st: s.target.state, wave: s.target.wave, ship: !!p.ship, x: p.x | 0, y: p.y | 0, z: p.z - s.target.z | 0, foes: s.foes.filter(f => !f.dead).map(f => [f.kind, f.state, f.x | 0, f.z | 0]) }))
}
process.exit(bad)
