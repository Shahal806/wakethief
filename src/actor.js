// Characters: armour parts on a simple skeleton, posed by hand-set keys.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const PAR = { chest: 'pelvis', head: 'chest', armL: 'chest', armR: 'chest', foreL: 'armL', foreR: 'armR', handL: 'foreL', handR: 'foreR', legL: 'pelvis', legR: 'pelvis', shinL: 'legL', shinR: 'legR', footL: 'shinL', footR: 'shinR', coatA: 'pelvis', coatB: 'pelvis', coatC: 'pelvis', coatD: 'pelvis' }
const GLOW = { glow: 5, lamp: 5, cyan: 4.5 }
export function patch(m, wear, rim) {
  m.onBeforeCompile = s => {
    s.uniforms.uRim = m.userData.rim = { value: new T.Color(rim[0], rim[1], rim[2]) }; s.uniforms.uHit = m.userData.hit = m.userData.hit || { value: 0 }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mre;varying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=mre;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;uniform vec3 uRim;uniform float uHit;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nvec2 wr=texture2D(roughnessMap,vRoughnessMapUv).rg;roughnessFactor=clamp(vM.y*(.62+wr.g*.62),.06,1.);diffuseColor.rgb*=wr.r;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.x;')
      .replace('#include <opaque_fragment>', 'float rf=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.6);outgoingLight+=uRim*rf*(1.-.5*vM.y)+diffuseColor.rgb*vM.z+vec3(1.4,.5,.25)*uHit*(.35+rf);\n#include <opaque_fragment>')
  }
  m.roughnessMap = wear.s; m.normalMap = wear.n; m.normalScale.set(.7, .7); return m
}
function bake(node) { // all of a part's materials into one mesh
  const L = []; node.updateMatrixWorld(true); const inv = node.matrixWorld.clone().invert()
  node.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)), n = g.attributes.position.count, m = o.material, c = new Float32Array(n * 3), r = new Float32Array(n * 3), e = GLOW[m.name] || 0
    for (let i = 0; i < n; i++) { c.set([m.color.r, m.color.g, m.color.b], i * 3); r.set([m.metalness, m.roughness, e], i * 3) }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
    g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('mre', new T.BufferAttribute(r, 3)); L.push(g) })
  return mergeGeometries(L)
}
export function prepare(gltf) { const P = {}; for (const n of gltf.scene.children) P[n.name] = { g: bake(n), p: n.position.clone() }; return P }
const S = Math.sin, C = Math.cos
export class Actor {
  constructor(parts, wear, o = {}) {
    this.root = new T.Group(); this.b = {}; this.o = o
    this.mat = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), wear, o.rim || [.10, .14, .18]); this.mat.userData.hit = { value: 0 }
    const g = this.hips = new T.Group(); this.root.add(g)
    for (const k in parts) { const m = new T.Mesh(parts[k].g, this.mat); m.castShadow = true; m.receiveShadow = true; this.b[k] = m }
    for (const k in parts) { const q = PAR[k]; if (q) { this.b[k].position.copy(parts[k].p).sub(parts[q].p); this.b[q].add(this.b[k]) } else if (k === 'pelvis') { this.y0 = parts[k].p.y; g.position.y = this.y0; g.add(this.b[k]) } }
    if (this.b.sabre) { this.b.handL.add(this.b.sabre); this.b.sabre.position.set(0, -.07, -.03); this.b.sabre.rotation.set(-1.45, 0, 0) }
    if (this.b.rifle) { this.b.handL.add(this.b.rifle); this.b.rifle.position.set(-.02, -.08, -.12); this.b.rifle.rotation.set(-1.5, 0, 0) }
    if (this.b.shield) { this.b.foreR.add(this.b.shield); this.b.shield.position.set(-.04, -.12, -.16); this.b.shield.rotation.set(-1.4, 0, 0) }
    this.root.scale.setScalar(o.scale || 1); this.cur = {}; this.ph = Math.random() * 6; this.trail = []
  }
  // q: name -> [x,y,z]; anything left out relaxes to zero
  pose(q, d, rate = 16) {
    const k = 1 - Math.exp(-rate * d)
    for (const n of ['pelvis', 'chest', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR']) { const c = this.cur[n] || (this.cur[n] = [0, 0, 0]), t = q[n] || [0, 0, 0]; for (let i = 0; i < 3; i++) c[i] += ((t[i] || 0) - c[i]) * k; this.b[n].rotation.set(c[0], c[1], c[2], n.startsWith('arm') ? 'YXZ' : 'XYZ') }
    const c = this.cur.y || (this.cur.y = [0]); c[0] += ((q.y || 0) - c[0]) * k; this.hips.position.y = this.y0 + c[0]
  }
  coat(back, t, lift = 0) { if (!this.b.coatA) return; const w = S(t * 9) * .06 + S(t * 14.3) * .04; this.lift = (this.lift || 0) + (Math.min(1.35, back) - (this.lift || 0)) * .12; const L = this.lift + lift
    this.b.coatA.rotation.set(-L * .95 - w * (1 + L), 0, .05 + L * .05); this.b.coatB.rotation.set(-L * .95 - S(t * 9 + 1) * .06 * (1 + L), 0, -.05 - L * .05); this.b.coatC.rotation.set(-L * .8, 0, -.12 - w); this.b.coatD.rotation.set(-L * .8, 0, .12 + w) }
}
const lerp = (a, b, k) => a + (b - a) * k, mixp = (A, B, k) => { const o = {}; for (const n of new Set([...Object.keys(A), ...Object.keys(B)])) { if (n === 'y') { o.y = lerp(A.y || 0, B.y || 0, k); continue } const a = A[n] || [0, 0, 0], b = B[n] || [0, 0, 0]; o[n] = [0, 1, 2].map(i => lerp(a[i] || 0, b[i] || 0, k)) } return o }
export const stand = (t, sword = 1) => ({ y: -.05 + S(t * 1.8) * .006, pelvis: [0, -.25, 0], chest: [.06 * -1 + S(t * 1.8) * .015, -.15, 0], head: [.03, .38, 0], armL: [.35, -.2, .28], foreL: [.75, 0, 0], handL: [.1, 0, 0], armR: [.15, .1, -.25], foreR: [.55, 0, 0], legL: [-.12, 0, .12], shinL: [-.18, 0, 0], footL: [.2, 0, 0], legR: [.32, 0, -.08], shinR: [-.32, 0, 0], footR: [.05, 0, 0] })
export function run(ph, v, lean = .22) { const a = S(ph), c = C(ph), k = Math.min(1, v), up = x => Math.max(0, x)
  return { y: -.05 * k + Math.abs(c) * .05 * k, pelvis: [-lean * .4 * k, a * .16 * k, 0], chest: [-lean * k, -a * .26 * k, 0], head: [lean * .9 * k, a * .1 * k, 0], armL: [-a * .75 * k + .1, 0, .2], foreL: [.95 * k + .2, 0, 0], armR: [a * .85 * k, 0, -.2], foreR: [1.15 * k + .1, 0, 0], legL: [a * .92 * k + .16 * k, 0, 0], shinL: [-(.25 + up(-c) * 1.45) * k, 0, 0], footL: [.1 * k - up(-a) * .5 * k, 0, 0], legR: [-a * .92 * k + .16 * k, 0, 0], shinR: [-(.25 + up(c) * 1.45) * k, 0, 0], footR: [.1 * k - up(a) * .5 * k, 0, 0] } }
export const FLY = { up: (t, l) => ({ pelvis: [-.35 - l * .5, 0, 0], chest: [-.12, 0, 0], head: [.35 + l * .4, 0, 0], armL: [-.45, 0, .42], foreL: [.35, 0, 0], armR: [-.45, 0, -.42], foreR: [.35, 0, 0], legL: [-.1 + S(t * 5) * .05, 0, .06], shinL: [-.45, 0, 0], footL: [-.5, 0, 0], legR: [.25 + S(t * 5 + 2) * .05, 0, -.06], shinR: [-.85, 0, 0], footR: [-.5, 0, 0] }), fall: t => ({ pelvis: [-.12, 0, 0], chest: [-.05, 0, 0], head: [-.12, 0, 0], armL: [.25, 0, 1.0 + S(t * 11) * .06], foreL: [.5, 0, 0], armR: [.25, 0, -1.0 - S(t * 11) * .06], foreR: [.5, 0, 0], legL: [.55, 0, .1], shinL: [-.9, 0, 0], legR: [.05, 0, -.1], shinR: [-.5, 0, 0], footL: [-.3, 0, 0], footR: [-.4, 0, 0] }),
  boost: { pelvis: [-1.2, 0, 0], chest: [-.1, 0, 0], head: [.95, 0, 0], armL: [-.5, 0, .18], foreL: [.1, 0, 0], armR: [-.5, 0, -.18], foreR: [.1, 0, 0], legL: [-.05, 0, .03], shinL: [-.12, 0, 0], footL: [-.8, 0, 0], legR: [0, 0, -.03], shinR: [-.2, 0, 0], footR: [-.8, 0, 0] },
  slam: { pelvis: [-.55, 0, 0], chest: [-.3, 0, 0], head: [.1, 0, 0], armL: [2.75, .1, .1], foreL: [.55, 0, 0], armR: [2.5, -.3, -.1], foreR: [.9, 0, 0], legL: [.75, 0, .1], shinL: [-1.5, 0, 0], legR: [.25, 0, -.1], shinR: [-1.2, 0, 0] } }
const crouch = { y: -.34, pelvis: [-.35, 0, 0], chest: [-.35, 0, 0], head: [.35, 0, 0], armL: [.75, 0, .25], foreL: [.1, 0, 0], armR: [-.5, 0, -.6], foreR: [.3, 0, 0], legL: [1.35, 0, .15], shinL: [-1.45, 0, 0], footL: [.1, 0, 0], legR: [.1, 0, -.15], shinR: [-1.35, 0, 0], footR: [-.4, 0, 0] }
export const LAND = crouch
// wind-up and follow-through for each cut
const base = { y: -.16, legL: [-.45, 0, .14], shinL: [-.35, 0, 0], footL: [.4, 0, 0], legR: [.75, 0, -.1], shinR: [-.75, 0, 0], footR: [.05, 0, 0] }
const CUT = [
  [{ ...base, handL: [-.35, 0, 0], pelvis: [0, -.55, 0], chest: [0, -.75, 0], head: [0, 1.1, 0], armL: [1.0, -1.1, .9], foreL: [1.3, 0, 0], armR: [.4, .2, -.4], foreR: [.9, 0, 0] }, { ...base, handL: [-1.15, 0, 0], pelvis: [-.12, .45, 0], chest: [-.15, .85, 0], head: [.1, -1.0, 0], armL: [1.3, 1.15, .1], foreL: [.12, 0, 0], armR: [-.6, .3, -.5], foreR: [.6, 0, 0] }],
  [{ ...base, handL: [-.35, 0, 0], pelvis: [0, .55, 0], chest: [0, .8, 0], head: [0, -1.0, 0], armL: [1.35, 1.35, .0], foreL: [1.2, 0, 0], armR: [.4, 0, -.4], foreR: [.7, 0, 0] }, { ...base, handL: [-1.15, 0, 0], pelvis: [-.1, -.5, 0], chest: [-.1, -.9, 0], head: [.05, 1.1, 0], armL: [1.45, -.95, .5], foreL: [.1, 0, 0], armR: [.6, .4, -.5], foreR: [1.1, 0, 0] }],
  [{ ...base, handL: [.35, 0, 0], y: -.02, pelvis: [.12, -.2, 0], chest: [.3, -.25, 0], head: [-.1, .3, 0], armL: [3.0, -.1, .15], foreL: [.9, 0, 0], armR: [2.7, .3, -.1], foreR: [1.1, 0, 0] }, { ...base, handL: [-1.0, 0, 0], y: -.36, pelvis: [-.45, .1, 0], chest: [-.6, .15, 0], head: [.7, -.2, 0], armL: [.75, .15, .05], foreL: [.05, 0, 0], armR: [.7, -.2, -.1], foreR: [.2, 0, 0], legL: [-.6, 0, .1], shinL: [-.6, 0, 0], legR: [1.25, 0, -.1], shinR: [-1.2, 0, 0] }]]
export function slashPose(n, t, hit, len) { const [A, B] = CUT[n % 3]; if (t < hit * .72) return [A, 30]; if (t < hit + .1) return [B, 34]; return [mixp(B, stand(0), Math.max(0, (t - hit - .12) / (len - hit))), 12] }
export const windPose = (n, k) => mixp(stand(0), CUT[n % 3][0], Math.min(1, k * 1.8)), swingPose = n => CUT[n % 3][1]
export const aimPose = { y: -.08, pelvis: [0, -.7, 0], chest: [0, -.1, 0], head: [.05, .75, -.12], armL: [1.42, .55, .05], foreL: [.35, 0, 0], armR: [1.5, .15, 0], foreR: [.5, .4, 0], legL: [-.3, 0, .15], shinL: [-.1, 0, 0], footL: [.3, 0, 0], legR: [.4, 0, -.12], shinR: [-.4, 0, 0] }
export const guard = (p) => ({ ...p, armR: [1.35, -.35, -.1], foreR: [.55, 0, 0] })
export const rollPose = k => ({ y: -.42, pelvis: [-k * 6.283, 0, 0], chest: [-.75, 0, 0], head: [-.5, 0, 0], armL: [1.2, 0, .1], foreL: [1.3, 0, 0], armR: [1.2, 0, -.1], foreR: [1.3, 0, 0], legL: [1.7, 0, .1], shinL: [-2.0, 0, 0], legR: [1.5, 0, -.1], shinR: [-2.1, 0, 0] })
export const hurtPose = { y: -.12, pelvis: [.2, .2, 0], chest: [.45, .3, .1], head: [.3, 0, .2], armL: [-.3, 0, .8], foreL: [.6, 0, 0], armR: [-.2, 0, -.9], foreR: [.5, 0, 0], legL: [.3, 0, .15], shinL: [-.6, 0, 0], legR: [-.35, 0, -.1], shinR: [-.4, 0, 0] }
export const deadPose = { y: -.80, pelvis: [1.5, .1, 0], chest: [.1, .1, .1], head: [.1, .5, 0], armL: [.2, 0, 1.3], foreL: [.3, 0, 0], armR: [.4, 0, -1.0], foreR: [.7, 0, 0], legL: [.15, 0, .25], shinL: [-.3, 0, 0], legR: [.3, 0, -.2], shinR: [-.75, 0, 0] }
export const kneel = { ...crouch, y: -.4, chest: [-.5, 0, 0], head: [-.3, 0, 0] }
