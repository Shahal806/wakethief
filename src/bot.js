// A scripted player. skill 0..1 sets how often it dodges in time.
import { turn, KIND } from './sim.js'
export function bot(sim, st, skill = .8) {
  const p = sim.player, I = { mx: 0, my: 0, yaw: 0, jump: false, attack: false, dodge: false }, s = sim.target, w = sim.world(p)
  st.n = (st.n || 0) + 1
  const go = (x, z) => { const a = Math.atan2(-(x - (p.ship ? p.x : w.x)), -(z - (p.ship ? p.z : w.z))); I.mx = -Math.sin(a); I.my = Math.cos(a); return a }
  if (sim.mode !== 'play' || p.dead) return I
  if (!p.ship) {
    const back = w.z - (s.z + s.L / 2), dx = s.x - w.x
    if (back > 3) { I.mx = Math.max(-1, Math.min(1, dx / 8 + Math.sin(sim.t * 2.2) * .45)); I.my = 1
      const want = back > 28 ? s.D + 2 : s.D + 5; if (w.y < want || p.vy < -9 && w.y < want + 5) I.jump = true
      if (p.fuel > .75 && back > 60 && st.n % 50 === 0) I.dodge = true
      for (const m of sim.mines) if (Math.hypot(m.x - w.x, m.z - w.z) < 16 && m.z < w.z) { I.mx = w.x > m.x ? 1 : -1; I.jump = true }
    } else { I.mx = Math.max(-1, Math.min(1, dx / 6)); I.my = back < -s.L * .55 ? 1 : back < -10 ? 0 : 1; if (back < -s.L * .5 || w.y < s.D + 1.5) I.jump = w.y < s.D + 6 }
    return I
  }
  const C = p.ship
  if (C.state === 'burning' || C !== s) { // run for the bow and jump
const T = sim.toward(sim.field(C, 0, -C.L * .4), p.x, p.z); if (T !== null) { I.mx = -Math.sin(T); I.my = Math.cos(T) } else I.my = 1
    if (p.z < -C.L * .36) I.jump = p.ground ? st.n % 3 === 0 : true
    if (C.t > 6 || Math.abs(p.vx) + Math.abs(p.vz) < 1) I.jump = p.ground ? st.n % 3 === 0 : true
    return I
  }
  let f, bd = 1e9; for (const o of sim.foes) if (!o.dead && o.ship === C) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; f = o } }
  let danger = false
  for (const o of sim.foes) if (!o.dead && o.ship === C) { const d = Math.hypot(o.x - p.x, o.z - p.z), K = KIND[o.kind]
    if (o.state === 'wind' && d < K.reach + 1.2 && o.t > (o.n ? .3 : K.wind) - .16) danger = o
    if (o.state === 'dash' && d < 9) danger = o
    if (o.state === 'leap' && o.t > .78 && d < 6) danger = o }
  for (const b of sim.shots) if (b.ship === C && !b.mine && Math.hypot(b.x - p.x, b.z - p.z) < 7) danger = b
  for (const b of sim.bolts) if (b.t > .5 && Math.hypot(b.x - p.x, b.z - p.z) < 3.4) danger = b
  if (danger && p.dodge <= 0) { if (st.d !== danger) { st.d = danger; st.ok = sim.rnd() < skill } if (st.ok) { const a = Math.atan2(danger.x - p.x, danger.z - p.z) + 1.57 * (st.n % 2 ? 1 : -1); I.mx = Math.sin(a) * .9; I.my = -Math.cos(a) * .9; if (Math.abs(p.x) > C.W / 2 - 3) I.mx = -Math.sign(p.x); I.dodge = true; return I } }
  let tx, tz
  if (f) { tx = f.x; tz = f.z } else { tx = C.d.core[0]; tz = -C.d.core[1] + 2.4; bd = Math.hypot(tx - p.x, tz - p.z) }
  const a = Math.atan2(-(tx - p.x), -(tz - p.z)); let best = a
  if (!sim.clear(p, { x: tx, z: tz }) && bd > 2) best = sim.toward(sim.field(C, tx, tz), p.x, p.z) ?? a
  if (f ? bd > 2.6 : bd > 1.3) { I.mx = -Math.sin(best); I.my = Math.cos(best) } else { I.mx = -Math.sin(a) * .3; I.my = Math.cos(a) * .3 }
  if ((f ? bd < 5.5 : bd < 3.2 && C.shutters > .9) && st.n % 7 === 0) I.attack = true
  return I
}
