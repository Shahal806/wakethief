import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { fuse, inBlast, Sim, CAMPAIGN, SLASH, KIND, turn, ROAD } from './sim.js'
import { bot } from './bot.js'
import { U, FOG, makeSky, makeSea, makeRain, makeWake, Particles } from './world.js'
import { Actor, prepare, patch, stand, run, FLY, LAND, slashPose, windPose, swingPose, aimPose, guard, rollPose, hurtPose, deadPose, kneel } from './actor.js'
import { Audio } from './audio.js'

T.ShaderChunk.opaque_fragment = 'outgoingLight = min( outgoingLight, vec3( 1.7 ) );\n' + T.ShaderChunk.opaque_fragment
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v
const touch = matchMedia('(pointer: coarse)').matches
const store = { get: k => { try { return JSON.parse(localStorage.getItem('wakethief.' + k)) } catch { return null } }, set: (k, v) => { try { localStorage.setItem('wakethief.' + k, JSON.stringify(v)) } catch { } } }
const opt = Object.assign({ quality: 'auto', music: 7, sfx: 9, look: 5, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches, buzz: true, fps: false }, store.get('options'))
const TIER = { low: { px: 1.25, sh: 1024, rings: 70, segs: 110, rain: 700, ms: 0, half: 1, lamps: 3 }, medium: { px: 1, sh: 1536, rings: 110, segs: 160, rain: 1300, ms: 2 }, high: { px: 1.5, sh: 2048, rings: 150, segs: 220, rain: 2200, ms: 4 } }
let tier = Q.get('q') || (opt.quality === 'auto' ? (touch ? 'low' : 'medium') : opt.quality)
if (!TIER[tier]) tier = 'medium'

// ------------------------------------------------------------------ renderer
const gl = new T.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance' })
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.NoToneMapping
const scene = new T.Scene(); scene.fog = new T.FogExp2(FOG, .0021); const cam = new T.PerspectiveCamera(60, 1, .1, 3000)
const moon = new T.DirectionalLight(0xa9c4e6, 2.1); moon.castShadow = true; moon.shadow.mapSize.set(TIER[tier].sh, TIER[tier].sh); Object.assign(moon.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 190 }); moon.shadow.bias = -.0006; moon.shadow.normalBias = .05; scene.add(moon, moon.target)
const amb = new T.HemisphereLight(0x5d7a96, 0x0b0f12, .55); scene.add(amb)
const lamps = Array.from({ length: TIER[tier].lamps || 5 }, () => { const l = new T.PointLight(0xffc98a, 0, 26, 1.7); scene.add(l); return l }), jetLight = new T.PointLight(0x7fe4ff, 0, 14, 1.8), fxLight = new T.PointLight(0xff8a3a, 0, 90, 1.5); scene.add(jetLight, fxLight)
const hdr = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float'), rt = new T.WebGLRenderTarget(4, 4, { type: hdr ? T.HalfFloatType : T.UnsignedByteType, samples: TIER[tier].ms }), comp = new EffectComposer(gl, rt); comp.addPass(new RenderPass(scene, cam))
const bloom = new UnrealBloomPass(new T.Vector2(256, 256), .42, .5, 1.05); comp.addPass(bloom)
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, sp: { value: 0 }, hurt: { value: 0 }, fade: { value: 1 }, slow: { value: 0 }, bars: { value: 0 }, asp: { value: 1.7 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D tDiffuse;uniform float t,sp,hurt,fade,slow,bars,asp;varying vec2 v;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 d=v-.5;float r=length(d*vec2(asp,1.))/asp*1.6;vec3 c;float ca=.0012+.004*sp+.006*hurt+.004*slow;
c.r=texture2D(tDiffuse,v-d*ca*r*2.).r;c.g=texture2D(tDiffuse,v).g;c.b=texture2D(tDiffuse,v+d*ca*r*2.).b;
if(sp>.02){vec3 b=vec3(0);for(int i=1;i<=5;i++)b+=texture2D(tDiffuse,v-d*float(i)*.018*sp*r).rgb;c=mix(c,b/5.,min(.8,sp*r));}
c*=1.38;c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.08-slow*.6);c=aces(c);c=mix(c,c*c*(3.-2.*c),.28);c+=vec3(-.006,.0,.010)*(1.-c)+vec3(.012,.004,-.010)*c;
c*=1.-smoothstep(.45,1.15,r)*.62;c=mix(c,vec3(.42,.02,.01),hurt*smoothstep(.55,1.15,r)*.7);c+=(h(v*vec2(913.,517.)+fract(t))-.5)*.02;c*=fade;if(abs(d.y)>.5-bars*.085)c=vec3(0);gl_FragColor=vec4(pow(max(c,0.),vec3(1./2.2)),1.);}` }); comp.addPass(grade)
let scale = 1
function size() { const w = innerWidth, h = innerHeight, p = Math.min(devicePixelRatio || 1, TIER[tier].px) * scale; gl.setPixelRatio(p); gl.setSize(w, h, false); comp.setPixelRatio(p); comp.setSize(w, h); if (TIER[tier].half) bloom.setSize(w * p * .5, h * p * .5); cam.aspect = w / h; cam.updateProjectionMatrix(); grade.uniforms.asp.value = cam.aspect; if (fire) fire.scale.value = smoke.scale.value = h * p * .9; document.body.classList.toggle('tall', h > w) }
addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 250)); window.visualViewport?.addEventListener('resize', size)
$('#c').addEventListener('webglcontextlost', e => { e.preventDefault(); $('#load').hidden = false; $('#load p').textContent = 'Picture lost. Reloading' ; setTimeout(() => location.reload(), 600) })

// ------------------------------------------------------------------- loading
let fire, smoke, sea, sky, rain, wakeFx, data, parts = {}, shipGL = {}, props = {}, wear, sim, shipsOn = [], hero, crew = new Map(), titleMode = true, paused = false, mats
const audio = new Audio(); audio.vol = { music: opt.music / 10, sfx: opt.sfx / 10 }
const load = async () => {
  const L = new GLTFLoader(), X = new T.TextureLoader(), files = ['hero', 'blade', 'rifle', 'heavy', 'captain', 'corvette', 'raider', 'flagship', 'props'], n = files.length + 8; let k = 0; const tick = v => { k++; $('#bar i').style.transform = `scaleX(${k / n})`; return v }
  const tx = (u, s) => X.loadAsync(u).then(t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.flipY = !!s; return tick(t) })
  const [g, t] = await Promise.all([Promise.all(files.map(f => L.loadAsync(f + '.glb').then(tick))), Promise.all([tx('hull_s.webp'), tx('hull_n.webp'), tx('deck_s.webp'), tx('deck_n.webp'), tx('wear_s.webp'), tx('wear_n.webp'), tx('water_n.webp'), tx('smoke.png')])])
  data = await (await fetch('ships.json')).json(); const ao = await Promise.all(['corvette', 'raider', 'flagship'].map(s => X.loadAsync(s + '_ao.webp').then(a => { a.flipY = false; a.channel = 1; return a })))
  wear = { s: t[4], n: t[5] }; files.slice(0, 5).forEach((f, i) => parts[f] = prepare(g[i]))
  const shipMat = (m, a) => { const deck = m.name === 'deck', glow = { glow: 4.5, lamp: 5, cyan: 2.6 }[m.name]
    if (glow) return new T.MeshBasicMaterial({ color: m.color.clone().multiplyScalar(glow), fog: true })
    const q = new T.MeshStandardMaterial({ color: m.color.clone().multiplyScalar(deck ? .85 : 1.0), metalness: m.metalness, roughness: 1, roughnessMap: deck ? t[2] : t[0], normalMap: deck ? t[3] : t[1], aoMap: a }); q.normalScale.set(deck ? .9 : .8, deck ? .9 : .8); q.name = m.name
    q.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nvec2 wr=texture2D(roughnessMap,vRoughnessMapUv).rg;roughnessFactor=clamp(${deck ? 'max(wr.g,.27)' : (m.roughness * 1.5).toFixed(3) + '*wr.g+.06'},.05,1.);diffuseColor.rgb*=wr.r*mix(1.,texture2D(aoMap,vAoMapUv).r,.75);`) }; return q }
  ;['corvette', 'raider', 'flagship'].forEach((s, i) => { const o = g[5 + i].scene; o.traverse(m => { if (m.isMesh) { m.material = shipMat(m.material, ao[i]); m.castShadow = m.receiveShadow = true } }); shipGL[s] = o })
  for (const o of g[8].scene.children) { o.traverse(m => { if (m.isMesh) { const e = { glow: 4.5, lamp: 5, cyan: 2.4 }[m.material.name]; m.material = e ? new T.MeshBasicMaterial({ color: m.material.color.clone().multiplyScalar(e) }) : new T.MeshStandardMaterial({ color: m.material.color.clone().multiplyScalar(1.4), metalness: m.material.metalness, roughness: m.material.roughness, normalMap: t[1], roughnessMap: t[0] }); m.castShadow = true } }); props[o.name] = o }
  sky = makeSky(); sea = makeSea(t[6], TIER[tier].rings, TIER[tier].segs); rain = makeRain(TIER[tier].rain); wakeFx = makeWake(); smoke = new Particles(700, t[7], false); fire = new Particles(1100, t[7], true); scene.add(sky, sea, rain, wakeFx, smoke.mesh, fire.mesh)
  const pm = new T.PMREMGenerator(gl), es = new T.Scene(), sk = makeSky(); es.add(sk); for (const [x, y, z, c, s] of [[60, 40, -30, 0x9fc0e8, 26], [-70, 25, 20, 0xffb070, 12], [0, 70, 40, 0x6f8fb5, 30]]) { const m = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(3), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m) }
  scene.environment = pm.fromScene(es, .02, .1, 2000).texture; scene.environmentIntensity = 1.0
  tracer = new T.InstancedMesh(new T.BoxGeometry(.12, .12, 3.2), new T.MeshBasicMaterial({ color: new T.Color(9, 3.4, 1), fog: false }), 80); tracer.frustumCulled = false; scene.add(tracer)
  laserMat = new T.MeshBasicMaterial({ color: new T.Color(6, .5, .25), transparent: true, opacity: .7, blending: T.AdditiveBlending, depthWrite: false }); ringTex()
  trail = ribbon(0x9fefff); foeTrail = ribbon(0xff7a30); scene.add(trail.m, foeTrail.m)
}
let tracer, laserMat, trail, foeTrail, ringM
function ringTex() { ringM = new T.Mesh(new T.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(1.5, 3, 6), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })) }
const rings = []
function ring(x, y, z, r, c, life = .5, parent = scene) { const m = ringM.clone(); m.material = ringM.material.clone(); m.material.color.set(c[0], c[1], c[2]); m.position.set(x, y + .06, z); parent.add(m); rings.push({ m, r, t: 0, life }) }
function ribbon(c) { const N = 14, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('a', new T.BufferAttribute(new Float32Array(N * 2), 1)); const ix = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix)
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(c) } }, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying float v;void main(){gl_FragColor=vec4(c*.9,v*v*.6);}' })); m.frustumCulled = false; return { m, N, pts: [] } }
const A = new T.Vector3(), B = new T.Vector3(), Cc = new T.Vector3(), M4 = new T.Matrix4(), Qt = new T.Quaternion(), UP = new T.Vector3(0, 1, 0)
function feed(r, act, on, L, d) { if (on && act.b.sabre) { act.b.sabre.updateWorldMatrix(true, false); A.set(0, .28, 0).applyMatrix4(act.b.sabre.matrixWorld); B.set(0, L, -.05).applyMatrix4(act.b.sabre.matrixWorld); r.pts.unshift([A.clone(), B.clone(), 1]) } for (const p of r.pts) p[2] -= d * 6.5; r.pts = r.pts.filter(p => p[2] > 0).slice(0, r.N); const g = r.m.geometry, P = g.attributes.position, a = g.attributes.a; for (let i = 0; i < r.N; i++) { const p = r.pts[Math.min(i, r.pts.length - 1)]; if (p) { P.setXYZ(i * 2, p[0].x, p[0].y, p[0].z); P.setXYZ(i * 2 + 1, p[1].x, p[1].y, p[1].z) } a.setX(i * 2, p ? p[2] * .3 : 0); a.setX(i * 2 + 1, p && i < r.pts.length ? p[2] : 0) } P.needsUpdate = a.needsUpdate = true }

// ------------------------------------------------------------- building ships
function buildShips() {
  for (const s of shipsOn) scene.remove(s.g); shipsOn = []
  sim.ships.forEach(s => { const g = new T.Group(), o = shipGL[s.c.ship].clone(true); g.add(o); const core = new T.Group(), k = s.d.core; core.position.set(k[0], s.D, -k[1]); const cm = props.core.clone(true); core.add(props.coreBase.clone(true), cm); const sh = []
    for (let i = 0; i < 4; i++) { const h = new T.Group(); h.rotation.y = i * Math.PI / 2; const q = props.shutter.clone(true); h.add(q); core.add(h); sh.push(q) } g.add(core)
    const cl = new T.PointLight(0x7fe4ff, 0, 30, 1.6); cl.position.set(k[0], s.D + 3, -k[1]); g.add(cl)
    const guns = s.guns.map(q => { const b = props.turretBase.clone(true), h = props.turretGun.clone(true); b.position.set(q.x, q.y - 1.5, q.z); b.scale.setScalar(.8); h.position.set(q.x, q.y, q.z); h.rotation.order = 'YXZ'; h.scale.setScalar(.8); g.add(b, h); return h })
    scene.add(g); shipsOn.push({ s, g, core, cm, sh, cl, guns, roll: 0, pitch: 0, sy: Math.random() * 6 }) })
}
function clearCrew() { for (const a of crew.values()) { a.root.removeFromParent(); a.laser?.removeFromParent() } crew.clear() }
function begin(i, demo) {
  sim = new Sim(data, 1 + (Math.random() * 1e6 | 0)); sim.demo = demo
  if (i > 0) { for (let k = 0; k < i; k++) sim.ships[k].state = 'gone'; sim.events.length = 0; sim.enter(i); const s = sim.target; Object.assign(sim.player, { x: s.x, z: s.z + s.L / 2 + 150, y: 24 }); sim.road = ROAD - i * 8500 }
  buildShips(); clearCrew(); for (const m of mineGL.values()) scene.remove(m); mineGL.clear(); if (!hero) { hero = new Actor(parts.hero, wear, { rim: [.13, .24, .30] }); hero.mat.color.setScalar(1.15); hero.flame = [-.106, .106].map(x => { const f = new T.Mesh(new T.ConeGeometry(.06, 1, 10, 1, true).rotateX(Math.PI).translate(0, -.5, 0), new T.MeshBasicMaterial({ color: new T.Color(.9, 2.8, 4), transparent: true, opacity: .7, blending: T.AdditiveBlending, depthWrite: false })); f.position.set(x, -.10, .195); hero.b.chest.add(f); return f }) } scene.add(hero.root)
  camYaw = 0; camP.set(sim.player.x, sim.player.y + 4, sim.player.z + 12); travel = 0; say.length = 0; shown = {}
}
const mineGL = new Map()

// --------------------------------------------------------------------- input
const keys = {}, press = {}, I = { mx: 0, my: 0, yaw: 0, jump: false, attack: false, dodge: false }; let camYaw = 0, camPitch = .16, idle = 9, dev = touch ? 'touch' : 'keys', stick = null, look = null
const LABEL = { keys: { fly: 'Space', hit: 'Left click', dash: 'Shift', move: 'W A S D' }, pad: { fly: 'A', hit: 'X', dash: 'B', move: 'Left stick' }, touch: { fly: 'Fly', hit: 'Blade', dash: 'Dash', move: 'your left thumb' } }
addEventListener('keydown', e => { if (e.repeat) return
  if (menuOn()) {
    if (e.code === 'Tab') return
    if (!['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','Escape','KeyP'].includes(e.code)) return
    e.preventDefault()
    dev = 'keys'
    menuKey(e.code === 'KeyP' ? 'Escape' : e.code)
    return
  }
  dev = 'keys'; keys[e.code] = 1; press[e.code] = 1; if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault(); if ((e.code === 'Escape' || e.code === 'KeyP') && playing()) pause(true) })
addEventListener('keyup', e => { keys[e.code] = 0 }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; if (playing() && !Q.has('bot')) pause(true) })
$('#c').addEventListener('mousedown', e => { if (dev === 'touch' || !playing()) return; dev = 'keys'; if (document.pointerLockElement !== $('#c')) { $('#c').requestPointerLock?.()?.catch?.(() => { }) } if (e.button === 0) press.hit = 1; if (e.button === 2) press.dash = 1 }); addEventListener('contextmenu', e => e.preventDefault())
addEventListener('mousemove', e => { if (document.pointerLockElement && playing()) { turnCam(e.movementX * .0022, e.movementY * .0018) } }); document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing() && dev === 'keys' && !Q.has('bot')) pause(true) })
function turnCam(x, y) { const k = opt.look / 5; camYaw -= x * k; camPitch = clamp(camPitch + y * k, -.35, .95); idle = 0 }
for (const [id, k] of [['bFly', 'fly'], ['bHit', 'hit'], ['bDash', 'dash']]) { const b = $('#' + id); b.addEventListener('touchstart', e => { e.preventDefault(); dev = 'touch'; keys[k] = 1; press[k] = 1; b.classList.add('on') }, { passive: false }); for (const n of ['touchend', 'touchcancel']) b.addEventListener(n, () => { keys[k] = 0; b.classList.remove('on') }) }
$('#c').addEventListener('touchstart', e => { e.preventDefault(); dev = 'touch'; for (const t of e.changedTouches) if (t.clientX < innerWidth * .45 && !stick) stick = { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 }; else if (!look) look = { id: t.identifier, x: t.clientX, y: t.clientY } }, { passive: false })
$('#c').addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (stick?.id === t.identifier) { stick.dx = t.clientX - stick.x; stick.dy = t.clientY - stick.y } else if (look?.id === t.identifier) { turnCam((t.clientX - look.x) * .0055, (t.clientY - look.y) * .004); look.x = t.clientX; look.y = t.clientY } } }, { passive: false })
for (const n of ['touchend', 'touchcancel']) $('#c').addEventListener(n, e => { for (const t of e.changedTouches) { if (stick?.id === t.identifier) stick = null; if (look?.id === t.identifier) look = null } })
let padWas = {}
function readInput(d) {
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), jump = keys.Space || keys.fly || press.Space || press.fly, hit = press.hit || press.KeyJ || press.Enter, dash = press.dash || press.ShiftLeft || press.ShiftRight || press.KeyK
  if (stick) { const l = Math.hypot(stick.dx, stick.dy), k = Math.min(1, l / 52); if (l > 7) { x = stick.dx / l * k; y = -stick.dy / l * k } }
  const g = navigator.getGamepads?.()[0]; if (g) { const b = i => g.buttons[i]?.pressed, ax = i => Math.abs(g.axes[i] || 0) > .16 ? g.axes[i] : 0; if (g.buttons.some(q => q.pressed) || ax(0) || ax(1)) dev = 'pad'
    if (dev === 'pad') { if (ax(0) || ax(1)) { x = ax(0); y = -ax(1) } jump = jump || b(0) || b(7); hit = hit || b(2) && !padWas[2] || b(5) && !padWas[5]; dash = dash || b(1) && !padWas[1] || b(4) && !padWas[4]; if (ax(2) || ax(3)) turnCam(ax(2) * 2.9 * d, ax(3) * 1.9 * d); if (b(9) && !padWas[9]) playing() && pause(true) } padWas = g.buttons.map(q => q.pressed) }
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } I.mx = x; I.my = y; I.yaw = camYaw; I.jump = !!jump; I.attack = !!hit; I.dodge = !!dash; for (const k in press) delete press[k]
}

// ----------------------------------------------------------------------- HUD
const say = []; let sayT = 0, shown = {}, tipT = 0, bossOn = null, shake = 0, travel = 0, hurtFx = 0, stormT = 5
const menuOn = () => !$('#menu').hidden, playing = () => !titleMode && !paused && !menuOn() && sim && !sim.demo && sim.mode === 'play'
function tip(k, html, t = 6) { if (shown[k] || sim.demo) return; shown[k] = 1; $('#tip').innerHTML = html.replace(/\{(\w+)\}/g, (_, q) => `<b>${LABEL[dev][q]}</b>`); $('#tip').classList.add('on'); tipT = t }
function objective(game, w) {
  const s = game.target, p = game.player
  if (game.mode === 'won') return 'Cores secured'
  if (p.dead) return 'Recovering…'
  if (s.state === 'burning') {
    const action = inBlast(s, w) ? 'Escape' : 'Clear'
    return action + ' · ' + Math.max(0, Math.ceil(fuse(s) - s.t)) + ' s'
  }
  if (p.ship === s) {
    if (s.open) return 'Strike core · ' + s.core
    if (p.focus > 0) return 'Perfect · ×1.6'
    const left = game.foes.filter(f => f.ship === s && !f.dead).length
    return left ? 'Wave ' + (s.wave + 1) + ' · ' + left + ' left' : 'Deck clear'
  }
  const height = game.below(w)
  if (height > 2.2 && height < 60) return 'Dive · ' + LABEL[dev].hit
  if (height < 60) return 'Land on deck'
  if (p.y < s.D + 1 && p.z > s.z) return 'Climb · ' + LABEL[dev].fly
  if (p.wake > .15) return 'In wake'
  if (p.z > s.z + s.L / 2 && p.y >= s.D + 14) return 'Glide lower'
  return 'Board ' + s.c.name
}
function hud(d) {
  const p = sim.player, w = sim.world(p), s = sim.target; $('#hp i').style.transform = `scaleX(${p.hp / 100})`; $('#fuel i').style.transform = `scaleX(${p.fuel})`; $('#fuel').className = p.wake > .15 && !p.ship ? 'fill' : p.fuel < .22 ? 'low' : ''; $('#hp').className = p.hp < 30 ? 'low' : ''
  const order = $('#order'), task = objective(sim, w)
  if (order.textContent !== task) order.textContent = task
  order.className = s.state === 'burning' && inBlast(s, w) ? 'danger' : ''
  const number = String(sim.cur + 1)
  if ($('#place').textContent !== number) $('#place').textContent = number
  $('#road').textContent = Math.max(0, sim.road / 1000).toFixed(1); $('#road').parentElement.className = sim.road < 6000 ? 'low' : ''
  const sayNow = say[0]; if (sayNow) { sayNow.delay -= d; if (sayNow.delay <= 0) { if (!sayNow.on) { sayNow.on = 1; $('#say').innerHTML = `<b></b><span></span>`; $('#say b').textContent = sayNow.who; $('#say span').textContent = sayNow.text; $('#say').classList.add('on'); sayT = 1.6 + sayNow.text.length * .052 } sayT -= d; if (sayT < 0) { say.shift(); $('#say').classList.remove('on') } } }
  tipT -= d; if (tipT < 0) $('#tip').classList.remove('on')
  const cap = sim.foes.find(f => f.kind === 'captain'); if (cap && !cap.dead) { $('#boss').hidden = false; $('#boss i').style.transform = `scaleX(${Math.max(0, cap.hp / cap.max)})` } else $('#boss').hidden = true
  // marker on whatever matters next
  let q = null, txt = ''; if (s && sim.mode === 'play') { if (p.ship === s && s.open && s.state === 'target') { q = A.set(s.x + s.d.core[0], s.D + 4.6, s.z - s.d.core[1]); txt = 'Core' } else if (p.ship && p.ship.state === 'burning') { q = A.set(p.ship.x, p.ship.D + 5, p.ship.z - p.ship.L / 2 - 10); txt = 'Jump' } else if (!p.ship) { const n = s.state === 'burning' && sim.ships[s.i + 1] || s; if (sim.below(w) < 30 && n === s) { $('#mark').hidden = true; q = null } else q = A.set(n.x, n.D + 6, n.z + n.L / 2 - 8); if (q) txt = n.c.name + '  ' + Math.max(0, Math.round(Math.hypot(w.x - q.x, w.z - q.z))) + ' m' } }
  const m = $('#mark'); if (q) { q.project(cam); const back = q.z > 1, x = clamp((back ? -q.x : q.x), -.9, .9), y = clamp(back ? -.7 : q.y, -.6, .58); m.style.transform = `translate(${(x * .5 + .5) * innerWidth}px,${(-y * .5 + .5) * innerHeight}px)`; m.classList.toggle('port', x > 1 - 290 / innerWidth); if (m.firstElementChild.textContent !== txt) m.firstElementChild.textContent = txt; m.hidden = false } else m.hidden = true
}

// -------------------------------------------------------------------- events
const V = (x, y, z) => ({ x, y, z })
function wp(s, x, y, z) { const o = shipsOn[s.i]; if (!o) return V(x + s.x, y, z + s.z); A.set(x, y, z).applyMatrix4(o.g.matrixWorld); return V(A.x, A.y, A.z) }
function burst(p, n, sp, c, s0, s1, life, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, e = rnd(-.2, 1), k = sp * rnd(.25, 1); (o.smoke ? smoke : fire).add(p.x, p.y, p.z, Math.cos(a) * k + (o.vx || 0), e * k + (o.vy || 0), Math.sin(a) * k + (o.vz ?? 0), life * rnd(.5, 1), s0, s1, c[0], c[1], c[2], o.a ?? .9, o.drag ?? 1.5, o.g ?? 0) } }
const flashL = (p, c, n) => { fxLight.position.set(p.x, p.y, p.z); fxLight.color.setRGB(c[0], c[1], c[2]); fxLight.intensity = n }
const sparks = (p, n = 16, c = [3.2, 1.6, .5]) => burst(p, n, 11, c, .075, .02, .45, { g: 16, drag: .6, a: 1 })
function boom(p, k = 1) { burst(p, 26 * k, 15 * k, [5, 1.9, .5], 1.6 * k, 6 * k, .8, { drag: 2.4 }); burst(p, 16 * k, 9 * k, [.05, .05, .055], 3 * k, 11 * k, 2.6, { smoke: 1, a: .7, vz: 16, drag: 1, vy: 3 }); burst(p, 30 * k, 26 * k, [7, 3.4, 1], .22, .06, 1.1, { g: 14, drag: .4 }); flashL(p, [1, .55, .22], 900 * k) }
const pan = p => clamp((p.x - cam.position.x) / 25, -.7, .7)
function events() {
  const p = sim.player, quiet = sim.demo ? .0 : 1
  for (const e of sim.events) { const f = e.foe, at = f ? wp(f.ship, f.x, f.y + 1.2, f.z) : null, w = sim.world(p), me = p.ship ? wp(p.ship, p.x, p.y + 1, p.z) : V(w.x, w.y + 1, w.z), snd = (n, g = 1, r = 1, q) => quiet && audio.play(n, g, r * rnd(.96, 1.04), q ? pan(q) : 0)
    switch (e.name) {
      case 'say': if (quiet) { if (e.delay < 1.5) { say.length = Math.min(say.length, 0) ; $('#say').classList.remove('on') } say.push({ who: e.who, text: e.text, delay: say.length ? .4 : e.delay }) } break
      case 'slash': break
      case 'swing': snd('swing' + e.n, .8); break
      case 'hit': snd(e.heavy ? 'heavy' : 'hit' + (Math.random() * 3 | 0), .9, 1, at); sparks(at, e.heavy ? 22 : 10); burst(at, 5, 4, [.16, .012, .01], .12, .3, .5, { smoke: 1, g: 9, a: .9 }); flashL(at, [1, .7, .4], (16) * .4); shake = Math.max(shake, e.heavy ? .5 : .22); buzz(e.heavy ? 28 : 12); { const a = crew.get(f.id); if (a) a.hit = 1 } break
      case 'block': snd('block', .8, 1, at); sparks(at, 20, [6, 5, 3]); shake = .25; tip('shield', 'His shield stops the blade. <b>Fly up</b>, then {hit} to dive on him.'); break
      case 'stagger': snd('core', .6, 1.3); ring(f.x, f.y, f.z, 3, [6, 3, 1], .5, shipsOn[f.ship.i].g); break
      case 'kill': if (e.sea) snd('splash', .4, .8); break
      case 'hurt': snd('hurt', .9); buzz(60); hurtFx = 1; shake = Math.max(shake, .7); break
      case 'dead': snd('slam', .8, .7); audio.dull(500); break
      case 'respawn': audio.dull(20000); clearCrew(); break
      case 'roll': snd('roll', .6); break
      case 'jump': snd('jump', .5); break
      case 'boost': snd('boost', .8); shake = .3; ring(me.x, me.y, me.z, 2.4, [2, 6, 8], .35); break
      case 'dive': snd('roll', .7, .7); break
      case 'land': snd(e.slam ? 'slam' : 'land', e.slam ? 1 : .5); landT = e.slam ? .5 : .26; if (e.slam) { shake = 1; ring(p.x, p.y, p.z, 5.4, [3, 7, 9], .45, shipsOn[p.ship.i].g); burst(me, 16, 9, [.2, .24, .27], .5, 2.2, .8, { smoke: 1, a: .35 }); sparks(V(me.x, me.y - .8, me.z), 26, [3, 6, 7]) } break
      case 'splash': snd('splash', .9); burst(V(w.x, 1, w.z), 34, 11, [.3, .36, .4], .6, 2.6, 1.1, { smoke: 1, g: 14, a: .5, vy: 5, vz: 14 }); break
      case 'perfect': snd('perfect', .8); break
      case 'wind': snd('wind', .5, 1, at); break
      case 'foeswing': snd('swing' + ((e.n || 0) % 3), .55, .85, at); { const a = crew.get(f.id); if (a) a.swing = .3 } break
      case 'aim': snd('aim', .55, 1, at); tip('rifle', 'When the red line goes still, {dash} aside.'); break
      case 'shot': snd('shot', .6, 1, at); flashL(at, [1, .6, .3], 80); sparks(at, 5); break
      case 'deflect': snd('block', .7, 1.4); sparks(me, 14); break
      case 'gunfire': snd('gun', clamp(1.2 - Math.hypot(e.x - w.x, e.z - w.z) / 170, .1, .7), 1, e); burst(V(e.x, e.y, e.z), 3, 4, [7, 3, 1], .8, 1.6, .1); break
      case 'gunhit': snd('hit1', .8); sparks(wp(e.ship, e.g.x, e.g.y, e.g.z), 14); break
      case 'gundead': snd('mine', .8); boom(wp(e.ship, e.g.x, e.g.y, e.g.z), .5); break
      case 'mine': snd('mine', 1); boom(V(e.x, e.y, e.z), .8); shake = 1; break
      case 'leap': snd('jump', .8, .7, at); break
      case 'dash': snd('boost', .6, 1.2, at); break
      case 'slam': snd('slam', 1, .9, at); shake = 1; ring(f.x, f.y, f.z, 4.8, [9, 3, .8], .45, shipsOn[f.ship.i].g); sparks(V(at.x, at.y - 1, at.z), 34); break
      case 'phase': snd('roar', 1); U.flash.value = 1; snd('thunder', .8); break
      case 'boltwarn': tip('bolt', 'The deck glows before lightning lands. <b>Move.</b>'); break
      case 'bolt': { const q = wp(e.ship, e.x, e.ship.D, e.z); snd('thunder', .9, 1.3); U.flash.value = .9; shake = .8; bolt(q); sparks(q, 40, [4, 6, 9]); flashL(V(q.x, q.y + 2, q.z), [.6, .8, 1], 700); ring(e.x, e.ship.D, e.z, 2.8, [4, 7, 12], .4, shipsOn[e.ship.i].g) } break
      case 'board': snd('land', .6, .7); tip('fight', '{hit} to strike, three in a row for a heavy cut. {dash} to slip an attack.', 9); break
      case 'open': snd('open', 1); snd('alarm', .5); tip('core', 'The housing is open. Break the core with {hit}.'); break
      case 'corehit': { const c = e.ship.d.core, q = wp(e.ship, c[0], e.ship.D + 1.8, -c[1]); snd('core', 1, 1.1 - e.left * .1); sparks(q, 40, [3, 8, 10]); flashL(q, [.4, .9, 1], 300); shake = .6 } break
      case 'coreout': snd('mine', .8); snd('alarm', .9); tip('jump', 'Run for the bow and <b>jump</b>. Hold {fly}.', 7); break
      case 'crackle': { const s = e.ship, q = wp(s, rnd(-.4, .4) * s.W, s.D + rnd(0, 3), rnd(-.4, .45) * s.L); boom(q, .45); snd('mine', clamp(.9 - Math.hypot(q.x - w.x, q.z - w.z) / 90, .1, .6), 1.2, q); shake = Math.max(shake, .35) } break
      case 'blow': { buzz([120, 60, 220]); const s = e.ship; snd('explosion', 1); shake = 1.6; for (let i = 0; i < 7; i++) boom(wp(s, rnd(-.3, .3) * s.W, s.D + rnd(0, 7), (i / 6 - .5) * s.L * .8), 1.3); const q = wp(s, 0, s.D, 0); flashL(V(q.x, q.y + 12, q.z), [1, .5, .2], 6000); ring(q.x, 1, q.z, 110, [6, 2.4, .7], 1.3) } break
      case 'overtake': if (quiet) { store.set('ship', sim.cur); $('#pos').classList.remove('pop'); void $('#pos').offsetWidth; $('#pos').classList.add('pop') } break
      case 'won': if (quiet) { store.set('ship', 0); store.set('won', 1); const winner = sim; setTimeout(() => { if (sim === winner) ending(true) }, 7500); say.push({ who: 'Ilya', text: 'All five cores. The breakwater is lighting up, Vesna. All of it.', delay: 1.4 }) } break
      case 'lost': if (quiet) ending(false); break
    } }
  sim.events.length = 0
}
const bolts = []
function bolt(q) { const pts = []; let x = q.x + rnd(-14, 14), z = q.z + rnd(-14, 14), n = 16; for (let i = 0; i <= n; i++) { const k = i / n; pts.push(new T.Vector3(x + (q.x - x) * k + (i && i < n ? rnd(-2.4, 2.4) : 0), 90 + (q.y - 90) * k, z + (q.z - z) * k + (i && i < n ? rnd(-2.4, 2.4) : 0))) } const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', .05), 60, .14, 5), new T.MeshBasicMaterial({ color: new T.Color(9, 12, 18), transparent: true, fog: false })); scene.add(m); bolts.push({ m, t: .28 }) }

// ------------------------------------------------------------- frame drawing
const camP = new T.Vector3(), camT = new T.Vector3(); let landT = 0, fov = 60, spin = 0
function drawShips(d, t) {
  shipsOn.forEach((o, i) => { const s = o.s; if (s.state === 'gone') { o.g.visible = false; return } o.g.visible = s.z > sim.world(sim.player).z - 900
    const k = s.L > 150 ? .5 : 1; o.roll = Math.sin(t * .5 + o.sy) * .012 * k; o.pitch = Math.sin(t * .38 + o.sy * 2) * .006 * k; let y = 0
    if (s.state === 'dying') { const q = s.sink; o.pitch += Math.min(.30, q * q * .010); o.roll += Math.min(.5, q * q * .012) * (i % 2 ? 1 : -1); y = -q * q * .42; if (Math.random() < .7) boom(wp(s, rnd(-.3, .3) * s.W, s.D, rnd(-.4, .4) * s.L), .5) }
    o.g.position.set(s.x, y, s.z); o.g.rotation.set(o.pitch, 0, o.roll); o.g.updateMatrixWorld()
    o.sh.forEach(q => { q.position.y = .45 - s.shutters * 2.7; q.visible = s.shutters < .97 }); o.cm.visible = s.core > 0; o.cl.intensity = s.core > 0 ? s.shutters * (26 + Math.sin(t * 9) * 8) : 0
    s.guns.forEach((q, j) => { const h = o.guns[j]; if (q.hp <= 0) h.rotation.set(-.35, q.yaw, .2); else h.rotation.set(q.pitch || 0, q.yaw, 0) })
    if (s.state === 'gone' || Math.abs(s.z - camP.z) > 420) return
    if (s.state === 'burning' || s.state === 'dying') for (let j = 0; j < 2; j++) { const q = wp(s, rnd(-.42, .42) * s.W, s.D, rnd(-.42, .45) * s.L); fire.add(q.x, q.y, q.z, rnd(-1, 1), rnd(3, 7), rnd(4, 12), .9, 1.4, 4, 4, 1.5, .35, .8, .5); smoke.add(q.x, q.y + 2, q.z, rnd(-1, 1), rnd(4, 8), rnd(12, 24), 2.6, 3, 11, .03, .03, .035, .6, .3) }
    if (Math.random() < .8 && y > -4) { const e = Math.random() < .5 ? -1 : 1, q = wp(s, e * s.W * .42, 0, rnd(-.3, .4) * s.L); smoke.add(q.x, .5, q.z, e * rnd(2, 6), rnd(3, 7), rnd(20, 34), 1.2, 1.2, 4.6, .32, .39, .43, .30, .6, 8) } // foil spray
    if (Math.random() < .6 && y > -2) { const q = wp(s, rnd(-.3, .3) * s.W, 3, s.L / 2 + 2); fire.add(q.x, q.y, q.z, rnd(-1, 1), rnd(-1, 1), rnd(26, 44), .5, 1.6, .5, 1.6, .55, .14, .5, .4) }
  })
}
function drawHero(d, t) {
  const p = sim.player, r = hero.root, sp = Math.hypot(p.vx, p.vz); landT = Math.max(0, landT - d)
  const par = p.ship ? shipsOn[p.ship.i].g : scene; if (r.parent !== par) par.add(r); r.position.set(p.x, p.y, p.z); let yaw = p.yaw; r.rotation.set(0, yaw, 0)
  hero.ph += d * (4.5 + sp * 1.15); let q, rate = 15, back = 0
  if (p.dead) { q = deadPose; rate = 8 } else if (p.ground) {
    if (p.act === 'slash') { const S = SLASH[p.combo]; [q, rate] = slashPose(p.combo, p.at, S.hit, S.len); back = .25 }
    else if (p.act === 'roll') { q = rollPose(clamp(p.at / .36, 0, 1)); rate = 60; back = .6 } else if (p.hurt > .05) { q = hurtPose; rate = 26 } else if (landT > 0) { q = LAND; rate = 28 } else if (sp > .8) { q = run(hero.ph, sp / 8.8); rate = 30; back = .16 + sp * .07 } else q = stand(t), back = .1
  } else { const fwd = -(Math.sin(yaw) * p.vx + Math.cos(yaw) * p.vz); if (p.slam) { q = FLY.slam; rate = 24; back = -.2 } else if (p.boost > 0) { q = FLY.boost; rate = 22; back = 1.25 } else if (p.hurt > .05) { q = hurtPose } else if (p.thrust) { q = FLY.up(t, clamp((fwd + 8) / 28, 0, 1)); back = .75 } else { q = FLY.fall(t); back = .9 }
    r.rotation.z = clamp(-(Math.cos(yaw) * p.vx - Math.sin(yaw) * p.vz) * .022, -.5, .5) }
  hero.pose(q, d, rate); hero.coat(back, t); const on = p.thrust || p.boost > 0 || p.slam
  hero.fl = (hero.fl || 0) + ((on ? p.boost > 0 ? 2.1 : 1 : p.ground ? 0 : .12) - (hero.fl || 0)) * Math.min(1, d * 18); hero.flame.forEach(f => { f.scale.set(1 + hero.fl * .4, .05 + hero.fl * rnd(.75, 1.15), 1 + hero.fl * .4); f.visible = hero.fl > .04 })
  r.updateMatrixWorld(true); A.setFromMatrixPosition(hero.b.chest.matrixWorld); jetLight.position.copy(A); jetLight.position.y -= .5; jetLight.position.z += .6; jetLight.intensity = 2 + hero.fl * 9
  if (on) for (const f of hero.flame) { f.getWorldPosition(B); for (let i = 0; i < 2; i++) fire.add(B.x, B.y, B.z, rnd(-1, 1), rnd(-9, -5), rnd(8, 16), .2, .13, .03, .35, 1.1, 1.6, .32, 1) ; if (Math.random() < .5) smoke.add(B.x, B.y - .5, B.z, rnd(-1, 1), -4, rnd(16, 26), .9, .3, 1.7, .22, .27, .31, .16, .8) }
  hero.mat.userData.hit.value = Math.max(0, hurtFx - .4); const S = SLASH[p.combo]; feed(trail, hero, p.act === 'slash' && p.at > S.hit * .55 && p.at < S.hit + .12, 1.02, d)
}
function drawCrew(d, t) {
  const live = new Set(); let fed = false
  for (const f of sim.foes) { live.add(f.id); let a = crew.get(f.id)
    if (!a) { const K = KIND[f.kind], cap = f.kind === 'captain'; a = new Actor(parts[f.kind], wear, { scale: K.scale, rim: cap ? [.42, .20, .07] : f.kind === 'heavy' ? [.34, .10, .05] : [.26, .13, .07] }); a.mat.color.setScalar(cap ? 1.2 : 1.25); crew.set(f.id, a); shipsOn[f.ship.i].g.add(a.root); a.hit = 0; a.swing = 0; a.n = f.id
      if (f.kind === 'rifle') { a.laser = new T.Mesh(new T.CylinderGeometry(.012, .012, 1, 5).rotateX(Math.PI / 2).translate(0, 0, -.5), laserMat.clone()); a.laser.visible = false; shipsOn[f.ship.i].g.add(a.laser) } }
    const K = KIND[f.kind], sp = f.speed || 0; a.hit = Math.max(0, a.hit - d * 7); a.swing = Math.max(0, a.swing - d); a.ph += d * (4 + sp * 1.35); let q, rate = 13, back = .12
    if (f.dead) { q = deadPose; rate = f.sea ? 5 : 9; if (f.sea) a.root.rotation.x += d * 3 } else if (f.stun > .05) { q = f.kind === 'captain' && f.stun > .3 ? kneel : hurtPose; rate = 22 } else if (f.state === 'enter') { q = LAND } else if (f.state === 'wind') { q = windPose((f.n ?? (f.kind === 'heavy' ? 2 : a.n)) % 3, f.t / K.wind); rate = 20 } else if (a.swing > 0) { q = swingPose((f.n ? f.n - 1 : f.kind === 'heavy' ? 2 : a.n) % 3); rate = 42 } else if (f.state === 'aim' || f.state === 'fan') q = f.kind === 'rifle' ? aimPose : windPose(1, 1)
    else if (f.state === 'dashwind') { q = windPose(1, f.t * 2); back = .5 } else if (f.state === 'dash') { q = FLY.boost; rate = 40; back = 1.3 } else if (f.state === 'leap') { q = FLY.slam; rate = 24; back = f.t > .6 ? -.3 : .9 } else if (f.state === 'roar') { q = { ...stand(t), chest: [.35, 0, 0], head: [.35, 0, 0], armL: [.2, 0, 1.2], armR: [.2, 0, -1.2] } } else if (sp > .5) { q = run(a.ph, sp / 5.5, .14); rate = 24; back = .3 } else q = stand(t + a.n)
    if (f.kind === 'heavy' && !f.dead && f.stun <= .05 && f.state !== 'wind' && a.swing <= 0) q = guard(q)
    a.root.position.set(f.x, f.y + (f.state === 'enter' ? Math.max(0, .45 - f.t) * 14 : 0) - (f.dead && !f.sea ? Math.max(0, f.dead - 4) * .5 : 0), f.z); a.root.rotation.y = f.yaw; a.pose(q, d, rate); a.coat(back, t); a.mat.userData.hit.value = Math.min(.3, a.hit * .3)
    if (f.kind === 'captain' && ['dash', 'leap', 'roar'].includes(f.state)) { a.b.chest.getWorldPosition(B); for (let i = 0; i < 3; i++) fire.add(B.x + rnd(-.2, .2), B.y - .4, B.z + .2, rnd(-1, 1), rnd(-7, -3), rnd(6, 14), .3, .4, .08, 5, 1.8, .4, .7, 1) }
    if (!fed && (a.swing > .1 || f.state === 'dash')) { a.root.updateMatrixWorld(true); feed(foeTrail, a, true, f.kind === 'captain' ? 1.2 : .86, d); fed = true }
    if (a.laser) { const on = f.state === 'aim' && !f.dead; a.laser.visible = on; if (on) { a.laser.position.set(f.x - Math.sin(f.yaw) * .9, f.y + 1.35, f.z - Math.cos(f.yaw) * .9); a.laser.rotation.y = f.yaw; const k = f.t / K.wind; a.laser.scale.set(1 + k * 2, 1 + k * 2, 30); a.laser.material.opacity = k > .78 ? (Math.floor(t * 30) % 2 ? 1 : .4) : .15 + k * .5 } } }
  if (!fed) feed(foeTrail, hero, false, 1, d)
  for (const [id, a] of crew) if (!live.has(id)) { a.root.removeFromParent(); a.laser?.removeFromParent(); a.mat.dispose(); crew.delete(id) }
}
function drawBits(d, t) {
  let n = 0; for (const b of sim.shots) { if (n >= 80) break; const q = b.ship ? wp(b.ship, b.x, b.y, b.z) : b; A.set(q.x, q.y, q.z); B.set(b.vx, b.vy, b.vz).normalize(); Qt.setFromUnitVectors(Cc.set(0, 0, 1), B); M4.compose(A, Qt, Cc.set(b.gun ? 1.5 : 1, b.gun ? 1.5 : 1, b.gun ? 1.6 : .8)); tracer.setMatrixAt(n++, M4) } tracer.count = n; tracer.instanceMatrix.needsUpdate = true
  const seen = new Set(sim.mines); for (const m of sim.mines) { let g = mineGL.get(m); if (!g) { g = props.mine.clone(true); scene.add(g); mineGL.set(m, g) } g.position.set(m.x, m.y + Math.sin(t + m.ph) * .8, m.z); g.rotation.y = t * .4 + m.ph } for (const [m, g] of mineGL) if (!seen.has(m)) { scene.remove(g); mineGL.delete(m) }
  for (const b of sim.bolts) if (!b.mk) { b.mk = 1; ring(b.x, b.ship.D, b.z, 2.6, [2.5, 5, 10], 1.15, shipsOn[b.ship.i].g); rings[rings.length - 1].hold = true }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += d; const k = r.t / r.life; if (k >= 1) { r.m.removeFromParent(); r.m.material.dispose(); rings.splice(i, 1); continue } const s = r.hold ? r.r * (1.5 - .5 * k) : r.r * (1 - Math.pow(1 - k, 3)); r.m.scale.setScalar(Math.max(.01, s)); r.m.material.opacity = r.hold ? .25 + k * .5 : (1 - k) * .45 }
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t -= d; b.m.visible = Math.random() > .25; if (b.t < 0) { scene.remove(b.m); b.m.geometry.dispose(); bolts.splice(i, 1) } }
}
function drawWorld(d, t) {
  const w = sim.world(sim.player); travel += 62 * d; U.time.value = t; U.travel.value = travel; U.flash.value = Math.max(0, U.flash.value - d * 2.6); stormT -= d; if (stormT < 0) { stormT = rnd(5, 14); U.flash.value = rnd(.25, .6); if (!sim.demo) setTimeout(() => audio.play('thunder', rnd(.2, .5), rnd(.7, 1)), rnd(300, 1500)) }
  sky.position.copy(cam.position); sea.tick(t, travel, cam.position); rain.u.uCam.value.copy(cam.position); const p = sim.player; rain.u.uV.value.set(1.5, -24, p.ship ? 20 : clamp(26 - p.vz * .4, 14, 44))
  const S = sim.ships.filter(s => s.state !== 'gone').sort((a, b) => Math.abs(a.z - w.z) - Math.abs(b.z - w.z)); for (let i = 0; i < 4; i++) { const s = S[i], q = sea.u.uShip.value[i]; s ? q.set(s.x, s.z + s.L / 2, s.W, s.state === 'dying' ? Math.max(0, 1 - s.sink * .2) : 1) : q.set(0, 9999, 1, 0) }
  const L = []; for (const s of S.slice(0, 3)) for (const l of s.d.lamps) { const x = l[0] + s.x, y = l[2], z = -l[1] + s.z; L.push({ x, y, z, k: l[3], d: Math.hypot(x - w.x, (y - w.y) * .7, z - w.z) }) } L.sort((a, b) => a.d - b.d)
  lamps.forEach((l, i) => { const q = L[i]; if (!q || q.d > 60) { l.intensity = 0; return } l.position.set(q.x, q.y - .25, q.z); const red = q.k === 'glow' || q.k === 'red'; l.color.setHex(red ? 0xff6a2a : 0xffd09a); l.intensity = red ? 26 : 34 })
  for (let i = 0; i < 8; i++) { const v = sea.u.uL.value[i], c = sea.u.uLC.value[i]; if (i < 4) { const s = S[i]; if (s) { v.set(s.x, 3.5, s.z + s.L / 2 + 3, s.state === 'dying' ? 0 : 1); c.set(1.5, .55, .16) } else v.w = 0 } else if (i < 7) { const q = L[(i - 4) * 2]; if (q) { v.set(q.x, q.y, q.z, 1); c.set(.9, .62, .38) } else v.w = 0 } else { v.set(fxLight.position.x, fxLight.position.y, fxLight.position.z, Math.min(3, fxLight.intensity / 260)); c.set(1.5, .7, .3) } }
  A.set(w.x, w.y, w.z); moon.position.copy(U.moon.value).multiplyScalar(95).add(A); moon.target.position.copy(A); moon.intensity = 2.1 + U.flash.value * 9; amb.intensity = .55 + U.flash.value * 2.4; fxLight.intensity *= Math.exp(-7 * d); scene.fog.color.copy(FOG).multiplyScalar(1 + U.flash.value * 5)
  const s = sim.target, show = s && s.state === 'target' && !p.ship && sim.mode === 'play'; wakeFx.u.uO.value.set(s ? s.x : 0, 0, s ? s.z + s.L / 2 : 0); if (s) wakeFx.u.uS.value.set(s.W * .75 + 2, s.D + 9, 128); wakeFx.u.uA.value += ((show ? .34 + p.wake * .5 : 0) - wakeFx.u.uA.value) * Math.min(1, d * 3)
}
function camera(d, t) {
  const p = sim.player, w = sim.world(p), air = !p.ground; idle += d
  if (idle > 1.4 && !p.dead) { let want = 0, k = 1.4; if (p.ship) { let n, b = 16; for (const f of sim.foes) if (!f.dead && f.ship === p.ship) { const D = Math.hypot(f.x - p.x, f.z - p.z); if (D < b) { b = D; n = f } } const s = p.ship; if (n) want = Math.atan2(-(n.x - p.x), -(n.z - p.z)); else if (s.open && s.state === 'target') want = Math.atan2(-(s.d.core[0] - p.x), -(-s.d.core[1] - p.z)); else want = 0; const e = turn(camYaw, want); if (Math.abs(e) > (n ? .55 : .1)) camYaw += clamp(e, -1, 1) * k * d * 1.3 } else camYaw += clamp(turn(camYaw, 0), -1, 1) * 2 * d; camPitch += ((p.ship ? .24 : .13) - camPitch) * Math.min(1, d * 1.5) }
  const dist = p.ship ? 5.0 : p.boost > 0 ? 7.6 : 6.2, y = p.ship ? wp(p.ship, p.x, p.y, p.z).y : w.y; A.set(w.x, y + 1.55, w.z); camT.lerp(A, 1 - Math.exp(-(air ? 13 : 18) * d)); if (camT.distanceTo(A) > 14) camT.copy(A)
  const side = p.ship ? .75 : .5, cy = Math.cos(camYaw), sy = Math.sin(camYaw), cp = Math.cos(camPitch), sp = Math.sin(camPitch); B.set(camT.x + sy * cp * dist + cy * side, camT.y + sp * dist + .35, camT.z + cy * cp * dist - sy * side)
  if (p.ship) { const s = p.ship; for (let k = 10; k > 2; k--) { const q = k / 10, x = camT.x + (B.x - camT.x) * q - s.x, z = camT.z + (B.z - camT.z) * q - s.z, yy = camT.y + (B.y - camT.y) * q; if (!sim.hitSolid(s, x, yy, z, .3, .2)) { B.set(x + s.x, Math.max(yy, s.D + .5), z + s.z); break } } }
  B.y = Math.max(B.y, 2.6); camP.lerp(B, 1 - Math.exp(-(air ? 14 : 20) * d)); if (camP.distanceTo(B) > 20) camP.copy(B)
  shake = Math.max(0, shake - d * 2.2); const k = opt.shake ? shake * shake * .34 + (p.boost > 0 ? .03 : 0) : 0; cam.position.set(camP.x + Math.sin(t * 61) * k, camP.y + Math.sin(t * 73 + 1) * k, camP.z + Math.sin(t * 53 + 2) * k * .5); cam.lookAt(camT.x + cy * side * .8, camT.y + .1, camT.z - sy * side * .8); cam.rotateZ(clamp(p.ship ? 0 : -p.vx * .0035, -.12, .12) + Math.sin(t * 47) * k * .05)
  const f = (p.ship ? 58 : p.boost > 0 ? 82 : 64 + clamp(-p.vz * .25, 0, 9)) + (cam.aspect < 1 ? 14 : 0); fov += (f - fov) * Math.min(1, d * 6); cam.fov = fov; cam.updateProjectionMatrix()
}
function titleCam(d, t) { const s = sim.target, a = t * .05 + .5; const p = sim.player, w = sim.world(p); if (p.ship) { A.set(w.x, w.y + 1.4, w.z); B.set(w.x + Math.sin(a) * 7, w.y + 2.6, w.z + Math.cos(a) * 7) } else { A.set(w.x - .3, w.y + 1.0, w.z - 4); B.set(w.x + 2.6 + Math.sin(t * .2) * .8, w.y + 1.5, w.z + 4.6) } camT.lerp(A, Math.min(1, d * 3)); camP.lerp(B, Math.min(1, d * 1.6)); if (camP.distanceTo(B) > 40) { camP.copy(B); camT.copy(A) } cam.position.copy(camP); cam.position.y = Math.max(3, cam.position.y); cam.lookAt(camT); if (cam.aspect > 1) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * .17, 0, innerWidth, innerHeight); cam.fov = 48; cam.updateProjectionMatrix() }
function music() {
  const p = sim.player, s = sim.target; let m = { m_low: .75, m_pulse: 0, m_drums: 0, m_brass: 0 }; if (!titleMode) { const fight = p.ship && sim.foes.some(f => !f.dead && f.ship === p.ship), boss = sim.foes.some(f => f.kind === 'captain' && !f.dead); m = { m_low: .8, m_pulse: .75, m_drums: fight || p.boost > 0 ? .95 : p.ship ? .4 : .55, m_brass: boss || s?.state === 'burning' ? .85 : 0 }; if (sim.mode === 'won') m = { m_low: .9, m_pulse: .2, m_drums: 0, m_brass: .7 } }
  if (paused) for (const k in m) m[k] *= .35; const near = s ? clamp(1 - Math.abs(sim.world(p).z - s.z) / (s.L * .5 + 150), 0, 1) : 0; audio.mix({ ...m }, .7); audio.mix({ storm: titleMode ? .3 : .42, jet: paused || titleMode ? 0 : p.boost > 0 ? .8 : p.thrust ? .5 : 0, engine: paused ? 0 : near * (titleMode ? .15 : .4) }, .08)
}

// ---------------------------------------------------------------------- loop
let fpsN = 0, fpsT = 0, last = 0, acc = 0, T0 = 0, slowFrames = 0, frames = 0, botState = {}, mus = 0
function frame(d) {
  if (!paused) { T0 += d; if (sim.demo || Q.has('bot')) { Object.assign(I, bot(sim, botState, sim.demo ? 1 : .9)) } else readInput(d); if (sim.demo) sim.player.hp = 100
    acc = Math.min(acc + d, .1); let first = true; while (acc >= 1 / 60) { acc -= 1 / 60; sim.step(I, 1 / 60); I.attack = I.dodge = false; first = false } if (first) { if (I.jump) press.fly = 1; if (I.attack) press.hit = 1; if (I.dodge) press.dash = 1 }
    const vd = d * (sim.stop > 0 ? .1 : sim.slowT > 0 ? sim.slow : 1); drawShips(vd, T0); events(); drawHero(vd, T0); drawCrew(vd, T0); drawBits(vd, T0); smoke.tick(vd); fire.tick(vd); titleMode ? titleCam(d, T0) : (cam.clearViewOffset(), camera(d, T0)); drawWorld(vd, T0); hurtFx = Math.max(0, hurtFx - d * 2.4)
    const g = grade.uniforms, p = sim.player; g.t.value = T0 % 10; g.hurt.value = Math.max(hurtFx * .8, p.hp < 30 && !sim.demo ? .28 + Math.sin(T0 * 5) * .1 : 0, p.dead ? .7 : 0); g.sp.value += ((p.boost > 0 ? .9 : p.ship ? 0 : clamp((-p.vz - 18) / 60, 0, .35)) - g.sp.value) * Math.min(1, d * 8); g.slow.value += ((sim.slowT > 0 ? 1 : 0) - g.slow.value) * Math.min(1, d * 12); g.fade.value += ((p.dead > 1.6 && !sim.demo ? 0 : 1) - g.fade.value) * Math.min(1, d * 6); g.bars.value += ((sim.mode === 'won' ? 1 : 0) - g.bars.value) * Math.min(1, d * 2); if (!titleMode) hud(d); if (sim.demo && (sim.mode !== 'play' || sim.cur > 3)) begin(1, true) }
  if ((mus += d) > .15) { mus = 0; music() }
  if (stick) { const k = $('#stick'); k.hidden = false; k.style.transform = `translate(${stick.x}px,${stick.y}px)`; const l = Math.hypot(stick.dx, stick.dy), c = Math.min(1, 46 / (l || 1)); k.firstElementChild.style.transform = `translate(${stick.dx * c}px,${stick.dy * c}px)` } else $('#stick').hidden = true
  if (!paused) comp.render(d)
}
function loop(n) { requestAnimationFrame(loop); const d = Math.min(.05, (n - last) / 1000 || .016); last = n; fpsN++; if (n - fpsT > 1000) { $('#fps').textContent = opt.fps ? Math.round(fpsN * 1000 / (n - fpsT)) + ' fps, ' + Math.round(scale * 100) + '%' : ''; fpsN = 0; fpsT = n } if (Q.has('manual')) return
  frame(d); if (!document.hidden && !paused) { frames++; if (d > .0215) slowFrames++; if (frames >= 60) { if (slowFrames > 30 && scale > .45) { scale = Math.max(.45, scale - .13); size(); if (scale < .75 && moon.castShadow && opt.quality === 'auto') { moon.shadow.mapSize.set(1024, 1024); moon.shadow.map?.dispose(); moon.shadow.map = null } } frames = slowFrames = 0 } } }

// ------------------------------------------------------------------- install
let ask = null; const canHost = 'serviceWorker' in navigator && isSecureContext && self === top || Q.has('install')
function installed() { return navigator.standalone || ['fullscreen', 'standalone'].some(m => matchMedia(`(display-mode: ${m})`).matches) && !document.fullscreenElement }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e }); addEventListener('appinstalled', () => { ask = null; if (page === 'title') menu('title') })
async function install() { if (ask) { const a = ask; ask = null; a.prompt(); await a.userChoice.catch(() => { }); menu('title'); return } menu('install') }
if ('serviceWorker' in navigator && isSecureContext && self === top) navigator.serviceWorker.register('sw.js').catch(() => { })

// --------------------------------------------------------------------- menus
const PAGES = {
  title: () => { const s = store.get('ship') || 0; return { items: [...(s ? [[`Continue: the ${CAMPAIGN[s].name}`, () => play(s)]] : []), [s ? 'New run' : 'Begin', () => play(0)], ['Settings', () => menu('settings')], ['Controls', () => menu('controls')], ...(!installed() && canHost ? [['Install the game', install]] : [])] } },
  pause: () => ({ head: 'Paused', items: [['Back to it', () => pause(false)], ['Restart this ship', () => { pause(false); play(sim.cur) }], ['Settings', () => menu('settings')], ['Controls', () => menu('controls')], ['Leave the race', () => title()]] }),
  settings: () => ({ head: 'Settings', back: 1, items: [set('Picture', 'quality', ['auto', 'low', 'medium', 'high']), num('Music', 'music'), num('Sound', 'sfx'), num('Look speed', 'look'), set('Camera shake', 'shake', [true, false]), ...(touch && navigator.vibrate ? [set('Vibration', 'buzz', [true, false])] : []), set('Show frame rate', 'fps', [false, true]), ...(document.documentElement.requestFullscreen && !installed() ? [['Full screen', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()]] : []), ['Back', back]] }),
  install: () => { const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1, L = ios ? ['Tap <b>Share</b> in the browser bar', 'Choose <b>Add to Home Screen</b>', 'Open Wakethief from its icon'] : touch ? ['Open the browser menu, the <b>three dots</b>', 'Choose <b>Install app</b> or <b>Add to Home screen</b>', 'Open Wakethief from its icon'] : ['In Chrome or Edge, click the <b>install icon</b> at the right of the address bar', 'Choose <b>Install</b>', 'Open Wakethief like any other program']; return { head: 'Install', back: 1, html: `<ol>${L.map(x => `<li>${x}</li>`).join('')}</ol><p>It then opens full screen and works without internet.</p>`, items: [['Back', back]] } },
  controls: () => ({ head: 'Controls', back: 1, html: touch ? `<table>${[['Left thumb', 'Move'], ['Right side, drag', 'Look around'], ['Fly', 'Tap to jump, hold to fly'], ['Blade', 'Strike. In the air, dive on the deck'], ['Dash', 'Burst forward in the air, slip attacks on deck']].map(x => `<tr><th>${x[0]}</th><td>${x[1]}</td></tr>`).join('')}</table>` : `<table class="k"><tr><th></th><th>Keyboard, mouse</th><th>Gamepad</th><th>Touch</th></tr>${[['Move', 'W A S D', 'Left stick', 'Left side'], ['Look', 'Mouse', 'Right stick', 'Right side'], ['Jump, hold to fly', 'Space', 'A', 'Fly'], ['Blade, dive from the air', 'Left click or J', 'X', 'Blade'], ['Dash, slip attacks', 'Shift or K', 'B', 'Dash'], ['Pause', 'Esc', 'Start', 'Top right']].map(r => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th>${c}</th>`).join('')}</tr>`).join('')}</table>`, items: [['Back', back]] }),
}
let page = 'title', from = 'title', sel = 0, cur
const show = v => v === true ? 'on' : v === false ? 'off' : v
function saveOpt() { store.set('options', opt); audio.vol = { music: opt.music / 10, sfx: opt.sfx / 10 }; audio.setVol() }
const set = (n, k, L) => [n, d => { opt[k] = L[(L.indexOf(opt[k]) + (d || 1) + L.length) % L.length]; saveOpt(); if (k === 'quality') { tier = opt.quality === 'auto' ? (touch ? 'low' : 'medium') : opt.quality; scale = 1; rt.samples = TIER[tier].ms; size() } menu('settings', sel) }, show(opt[k])], num = (n, k) => [n, d => { opt[k] = d ? clamp(opt[k] + d, 0, 10) : (opt[k] + 1) % 11; saveOpt(); menu('settings', sel) }, opt[k]]
let returnSelection = 0
function back() { menu(from, returnSelection) }
function menu(p, s = 0) {
  const list = $('#list')
  const restoreFocus = list.contains(document.activeElement)
  if (p === 'title' || p === 'pause') from = p
  else if (page === from) returnSelection = sel
  page = p
  cur = PAGES[p]()
  sel = Math.min(s, cur.items.length - 1)
  const m = $('#menu')
  m.hidden = false
  m.className = p
  $('#logo').hidden = p !== 'title'
  $('#head').textContent = cur.head || ''
  $('#body').innerHTML = cur.html || ''
  list.replaceChildren()
  cur.items.forEach(([n, f, v], i) => {
    const b = document.createElement('button')
    b.textContent = n
    if (v !== undefined) {
      const e = document.createElement('em')
      e.textContent = v
      b.append(e)
    }
    b.onclick = () => { audio.start(); audio.play('ui'); sel = i; f() }
    b.onfocus = b.onmousemove = () => { if (sel !== i) { sel = i; mark() } }
    list.append(b)
  })
  mark()
  if (restoreFocus || dev === 'pad') list.children[sel].focus()
}
function mark() { [...$('#list').children].forEach((b, i) => b.classList.toggle('on', i === sel)) }
function menuKey(k) { const n = cur.items.length, it = cur.items[sel]; if (k === 'ArrowDown' || k === 'KeyS') sel = (sel + 1) % n; else if (k === 'ArrowUp' || k === 'KeyW') sel = (sel + n - 1) % n; else if (k === 'Enter' || k === 'Space') { audio.start(); audio.play('ui'); delete press.Enter; it[1](); return } else if (it[2] !== undefined && (k === 'ArrowLeft' || k === 'ArrowRight')) { it[1](k === 'ArrowLeft' ? -1 : 1); return } else if (k === 'Escape') { if (page === 'pause') pause(false); else if (cur.back) back(); return } $('#list').children[sel].focus(); mark(); audio.play('ui', .6) }
let menuPad = {}
setInterval(() => { const g = navigator.getGamepads?.()[0]; if (!g) return; const b = i => g.buttons[i]?.pressed, s = menuPad || {}, now = { up: b(12) || g.axes[1] < -.5, dn: b(13) || g.axes[1] > .5, l: b(14), r: b(15), a: b(0), b: b(1) || b(9) }; if (menuOn()) for (const [k, c] of [['up', 'ArrowUp'], ['dn', 'ArrowDown'], ['l', 'ArrowLeft'], ['r', 'ArrowRight'], ['a', 'Enter'], ['b', 'Escape']]) if (now[k] && !s[k]) { dev = 'pad'; menuKey(c) } menuPad = now }, 50)
function hideMenu() {
  for (const k in keys) delete keys[k]
  for (const k in press) delete press[k]
  stick = look = null
  document.querySelectorAll('.tb.on').forEach(b => b.classList.remove('on'))
  padWas = navigator.getGamepads?.()[0]?.buttons.map(b => b.pressed) || {}
  $('#menu').hidden = true; document.activeElement?.blur() }
let awake = null
async function phone() { if (!touch) return
  try { if (!document.fullscreenElement && !installed()) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }) } catch { }
  try { await screen.orientation?.lock?.('landscape') } catch { }
  try { awake = await navigator.wakeLock?.request('screen') } catch { } }
const buzz = n => { if (touch && opt.buzz) try { navigator.vibrate?.(n) } catch { } }
function play(i) { phone(); audio.start(); audio.dull(20000); audio.play('go', .9); titleMode = false; paused = false; hideMenu(); document.body.className = 'play' + (touch ? ' touch' : ''); size(); begin(i); $('#tip').classList.remove('on'); $('#say').classList.remove('on'); if (i === 0) tip('fly', 'Move with {move}. Hold {fly} to climb, release to glide. <b>Fly low in the wake to refuel.</b>', 11); if (!touch) $('#c').requestPointerLock?.()?.catch?.(() => { }) }
function pause(on) { if (on === paused) return; paused = on
  if (on && dev === 'pad') menuPad.b = true
  if (on) { document.exitPointerLock?.(); menu('pause') } else { hideMenu(); if (!touch && dev === 'keys') $('#c').requestPointerLock?.()?.catch?.(() => { }) } }
function title() { titleMode = true; paused = false; document.body.className = 'title' + (touch ? ' touch' : ''); size(); begin(1, true); menu('title'); audio.dull(20000) }
function ending(won) { document.exitPointerLock?.(); const s = sim.stats, m = Math.floor(s.time / 60), x = String(Math.floor(s.time % 60)).padStart(2, '0'); PAGES.end = () => ({ head: won ? 'The harbour holds' : 'The storm got there first', html: won ? `<p>Five cores came home before the water did. Nobody at the breakwater asked how. They left a light on for you anyway.</p><dl><dt>Time</dt><dd>${m}:${x}</dd><dt>Crew put down</dt><dd>${s.kills}</dd><dt>Perfect slips</dt><dd>${s.perfect}</dd><dt>Times lost to the sea</dt><dd>${s.deaths}</dd></dl>` : '<p>The convoy reached harbour with the cores still aboard.</p>', items: won ? [['Race again', () => play(0)], ['Back to title', title]] : [['Try that ship again', () => play(sim.cur)], ['Back to title', title]] }); menu('end') }
$('#pauseB').onclick = () => { if (playing()) pause(true) }
document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) pause(true) })

load().then(() => { size(); $('#load').hidden = true; title(); if (Q.has('manual') || Q.has('bot')) window.__w = { get sim() { return sim }, frame, play, pause, opt, gl, cam, camP, setCam(y, p) { camYaw = y; camPitch = p; idle = 0 }, bot: () => bot(sim, botState, .9), I, T, scene, U, audio, get tier() { return tier }, get scale() { return scale } }; requestAnimationFrame(loop) }).catch(e => { console.error(e); $('#load p').textContent = 'The game could not start: ' + e.message })
