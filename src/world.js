// Sky, sea, rain, light and every particle.
import * as T from 'three'
export const U = { time: { value: 0 }, flash: { value: 0 }, travel: { value: 0 }, moon: { value: new T.Vector3(-.42, .34, -.84).normalize() } }
export const FOG = new T.Color(.030, .043, .056)
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`
const SKY = `
uniform float uTime,uFlash;uniform vec3 uMoon;const vec3 FOGC=vec3(.030,.043,.056);
vec3 skyBase(vec3 d){float h=max(d.y,0.);vec3 c=mix(FOGC*1.25,vec3(.008,.012,.02),pow(min(h*1.6,1.),.55));float m=max(dot(d,uMoon),0.);c+=vec3(.20,.27,.34)*pow(m,9.)*.42+vec3(.5,.6,.7)*pow(m,90.)*.35;return c;}
vec3 skyFull(vec3 d){vec3 c=skyBase(d);float h=max(d.y,.015);vec2 q=d.xz/(h+.12);float n=fbm(q*.55+vec2(uTime*.012,uTime*.05)),n2=fbm(q*1.3-vec2(0.,uTime*.03)+n*1.5);float cl=smoothstep(.28,.72,n*.65+n2*.45);float m=max(dot(d,uMoon),0.);
vec3 dark=vec3(.010,.013,.018),lit=vec3(.060,.078,.098)*(1.+6.*pow(m,8.));c=mix(c*1.6,mix(lit,dark,cl),smoothstep(.02,.2,d.y)*.9);
c+=vec3(.55,.65,.9)*uFlash*(.12+.6*(1.-cl))*smoothstep(-.02,.4,d.y)*(.3+vn(q*.6+3.));return mix(FOGC*(1.+uFlash*6.),c,smoothstep(0.,.14,d.y));}`
export function makeSky() {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { uTime: U.time, uFlash: U.flash, uMoon: U.moon }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}', fragmentShader: NOISE + SKY + 'varying vec3 d;void main(){gl_FragColor=vec4(skyFull(normalize(d)),1.);}' })
  const s = new T.Mesh(new T.SphereGeometry(1500, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; return s
}
const WAVES = [[.25, 1, .95, 74], [-.55, 1, .62, 47], [.9, .7, .38, 29], [-.2, 1, .24, 17], [.7, -.5, .13, 9.5]]
export function makeSea(tex, rings, segs) {
  const pos = [0, 0, 0], idx = []
  for (let i = 1; i <= rings; i++) { const r = Math.pow(i / rings, 2.7) * 1450; for (let j = 0; j < segs; j++) { const a = j / segs * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r) } }
  for (let j = 0; j < segs; j++) idx.push(0, 1 + (j + 1) % segs, 1 + j)
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < segs; j++) { const a = 1 + i * segs + j, b = 1 + i * segs + (j + 1) % segs, c = a + segs, d = b + segs; idx.push(a, b, d, a, d, c) }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  const w = WAVES.map(([x, z, a, l]) => { const k = Math.PI * 2 / l, n = Math.hypot(x, z); return { x: x / n * k, z: z / n * k, a, om: Math.sqrt(9.8 * k) } })
  const u = { uTime: U.time, uFlash: U.flash, uMoon: U.moon, uN: { value: tex }, uW: { value: w.map(q => new T.Vector4(q.x, q.z, q.a, 0)) }, uOff: { value: new T.Vector2() }, uCam: { value: new T.Vector3() }, uShip: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 9999, 1, 0)) }, uL: { value: Array.from({ length: 8 }, () => new T.Vector4()) }, uLC: { value: Array.from({ length: 8 }, () => new T.Vector3()) } }
  const m = new T.ShaderMaterial({ uniforms: u, vertexShader: `uniform vec4 uW[5];varying vec3 P;varying float cr;varying vec2 base;
void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;base=p.xz;float r=length(position.xz),f=1./(1.+r*r*.000006);cr=0.;vec3 o=p;for(int i=0;i<5;i++){vec4 w=uW[i];float a=dot(w.xy,p.xz)+w.w,k=length(w.xy);o.y+=w.z*sin(a)*f;o.xz+=w.xy/k*w.z*cos(a)*.85*f;cr+=w.z*k*sin(a)*f;}P=o;gl_Position=projectionMatrix*viewMatrix*vec4(o,1.);}`,
    fragmentShader: NOISE + SKY + `uniform vec4 uW[5],uShip[4],uL[8];uniform vec3 uLC[8],uCam;uniform sampler2D uN;uniform vec2 uOff;varying vec3 P;varying float cr;varying vec2 base;
void main(){vec3 V=uCam-P;float D=length(V);V/=D;vec3 n=vec3(0,1,0);float fd=1./(1.+D*D*.000006);for(int i=0;i<5;i++){vec4 w=uW[i];float a=dot(w.xy,base)+w.w;n.xz-=w.xy*w.z*cos(a)*fd;}
vec2 q=base+uOff;vec3 t1=texture2D(uN,q*.045+uTime*.012).xyz*2.-1.,t2=texture2D(uN,q.yx*.013-uTime*.006).xyz*2.-1.,t3=texture2D(uN,q*.16+uTime*.03).xyz*2.-1.;float nf=1./(1.+D*.010);
n.xz+=t1.xy*.42*nf+t2.xy*.30*sqrt(nf)+t3.xy*.22*nf*nf;n=normalize(n);
float fr=.02+.98*pow(1.-max(dot(n,V),0.),5.);vec3 R=reflect(-V,n);R.y=abs(R.y);vec3 c=mix(vec3(.004,.011,.015)+vec3(.006,.022,.024)*clamp(cr*2.2+.3,0.,1.),skyBase(R)*1.25,fr);
c+=vec3(.75,.88,1.)*pow(max(dot(R,uMoon),0.),320.)*1.1+vec3(.3,.38,.45)*pow(max(dot(R,uMoon),0.),22.)*.06;
c+=vec3(.5,.6,.85)*uFlash*(fr*.7+.02);
for(int i=0;i<8;i++){vec3 L=uL[i].xyz-P;float d=length(L);L/=d;float s=pow(max(dot(normalize(vec3(R.x,R.y*.55,R.z)),normalize(vec3(L.x,L.y*.55,L.z))),0.),38.);c+=uLC[i]*(s*1.5/(1.+d*.05)+max(dot(n,L),0.)*.10/(1.+d*d*.012))*uL[i].w;}
float fn=texture2D(uN,q*.07).x*.55+texture2D(uN,q*.21+.3).y*.55;float foam=smoothstep(.50,.86,cr+fn*.5-.18)*nf;
for(int i=0;i<4;i++){vec4 s=uShip[i];float b=P.z-s.y,x=abs(P.x-s.x);if(b>-190.&&s.w>0.){float w=s.z*.5+max(b,0.)*.10;float core=(1.-smoothstep(w*.55,w*1.15,x))*exp(-max(b,0.)*.0065)*step(0.,b+4.);float arm=exp(-pow((x-(w*1.1+max(b+60.,0.)*.09))/(2.5+max(b,0.)*.02),2.))*exp(-abs(b)*.006);foam+=(core*1.35+arm*.8)*smoothstep(.36,.72,fn+core*.18)*s.w;}}
foam=clamp(foam,0.,1.);c=mix(c,vec3(.085,.108,.122)*(1.+uFlash*4.),foam*.8);
c=mix(FOGC*(1.+uFlash*5.),c,exp(-D*D*.0000046));gl_FragColor=vec4(c,1.);}` })
  const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; mesh.position.y = -.6
  mesh.tick = (t, travel, cam) => { u.uCam.value.copy(cam); mesh.position.x = cam.x; mesh.position.z = cam.z; w.forEach((q, i) => { u.uW.value[i].w = (-q.z * travel - q.om * t) % (Math.PI * 2) }); u.uOff.value.set(0, -(travel % 2000 * 1)) }
  mesh.u = u; return mesh
}
export function makeRain(n) {
  const a = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); a.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1 }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('e', new T.BufferAttribute(e, 1))
  const u = { uTime: U.time, uCam: { value: new T.Vector3() }, uV: { value: new T.Vector3(1.5, -26, 26) }, uFlash: U.flash, uA: { value: .16 } }
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `attribute float e;uniform float uTime;uniform vec3 uCam,uV;varying float a;void main(){vec3 B=vec3(46.,30.,46.);vec3 p=mod(position*B+uV*uTime-uCam,B)-B*.5+uCam+uV*e*.026;a=(1.-e*.7)*(1.-smoothstep(12.,23.,length(p-uCam)))*smoothstep(1.5,5.,length(p-uCam));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: 'uniform float uFlash,uA;varying float a;void main(){gl_FragColor=vec4(vec3(.62,.74,.86)*(1.+uFlash*3.),a*uA);}' })
  const l = new T.LineSegments(g, m); l.frustumCulled = false; l.u = u; return l
}
// the fuel wind behind a ship: long bright threads, so it can be read at a glance
export function makeWake(n = 260) {
  const a = [], e = []; for (let i = 0; i < n; i++) { const r = Math.sqrt(Math.random()), t = Math.random() * 6.283, z = Math.random(), s = Math.random(); for (const k of [0, 1]) { a.push(Math.cos(t) * r, Math.sin(t) * r, z); e.push(k, s) } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.setAttribute('e', new T.Float32BufferAttribute(e, 2))
  const u = { uTime: U.time, uO: { value: new T.Vector3() }, uS: { value: new T.Vector3(12, 10, 125) }, uA: { value: 0 } }
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec2 e;uniform float uTime,uA;uniform vec3 uO,uS;varying float a;void main(){float z=fract(position.z+uTime*(.22+.2*e.y));vec3 p=vec3(position.xy,0.);float w=uTime*(.7+e.y)+z*5.;p.xy=mat2(cos(w),-sin(w),sin(w),cos(w))*p.xy;p*=uS;p.y=abs(p.y)+1.5;p.z=z*uS.z+e.x*(5.+7.*e.y);a=uA*(1.-e.x)*smoothstep(0.,.08,z)*(1.-smoothstep(.6,1.,z))*(.35+.65*e.y);gl_Position=projectionMatrix*viewMatrix*vec4(p+uO,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.45,.95,1.15)*1.3,a);}' })
  const l = new T.LineSegments(g, m); l.frustumCulled = false; l.u = u; return l
}
export class Particles {
  constructor(n, tex, add) {
    this.n = n; this.i = 0; this.p = []; const g = new T.BufferGeometry(); this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.siz = new Float32Array(n * 2)
    for (const [k, a, s] of [['position', this.pos, 3], ['c', this.col, 4], ['s', this.siz, 2]]) { const b = new T.BufferAttribute(a, s); b.setUsage(T.DynamicDrawUsage); g.setAttribute(k, b) }
    this.scale = { value: 500 }
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { t: { value: tex }, k: this.scale }, vertexShader: 'attribute vec4 c;attribute vec2 s;uniform float k;varying vec4 v;varying float r;void main(){v=c;r=s.y;vec4 q=modelViewMatrix*vec4(position,1.);v.a*=smoothstep(.3,2.,-q.z);gl_PointSize=min(s.x*k/max(.1,-q.z),900.);gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform sampler2D t;varying vec4 v;varying float r;void main(){vec2 p=gl_PointCoord-.5;float c=cos(r),s=sin(r);p=mat2(c,-s,s,c)*p+.5;float a=texture2D(t,p).r;gl_FragColor=vec4(v.rgb,v.a*a);if(gl_FragColor.a<.003)discard;}' })
    this.mesh = new T.Points(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 6 : 5
  }
  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, drag = 0, grav = 0) { this.p[this.i] = { x, y, z, vx, vy, vz, life, max: life, s0, s1, r, g, b, a, drag, grav, rot: Math.random() * 6, spin: (Math.random() - .5) * 1.5 }; this.i = (this.i + 1) % this.n }
  tick(d) {
    for (let i = 0; i < this.n; i++) { const q = this.p[i]; if (!q || q.life <= 0) { this.siz[i * 2] = 0; this.col[i * 4 + 3] = 0; continue }
      q.life -= d; const k = Math.max(0, q.life / q.max), e = 1 - Math.min(1, q.drag * d); q.vx *= e; q.vy = q.vy * e - q.grav * d; q.vz *= e; q.x += q.vx * d; q.y += q.vy * d; q.z += q.vz * d; q.rot += q.spin * d
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z; this.siz[i * 2] = q.s0 + (q.s1 - q.s0) * (1 - k); this.siz[i * 2 + 1] = q.rot; const f = k < .7 ? k / .7 : 1, o = i * 4; this.col[o] = q.r; this.col[o + 1] = q.g; this.col[o + 2] = q.b; this.col[o + 3] = q.a * f * Math.min(1, (1 - k) * 12 + .2) }
    for (const k of ['position', 'c', 's']) this.mesh.geometry.attributes[k].needsUpdate = true
  }
}
