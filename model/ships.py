import sys,json; import os; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,ROOT+'/model'); os.makedirs(ROOT+'/out',exist_ok=True)
from kit import *
# Bow is +Y. z=0 is the waterline while running on foils; decks are flat so fights are fair.
def hull(L,W,H,deck,keel,name='hull',m='hull',rake=.16):
    """L length, W beam, deck height z, keel z"""
    bm=bmesh.new(); N=26; R=[]
    for i in range(N+1):
        t=i/N; y=-L/2+L*t; k=1 if t<.62 else max(.0,1-((t-.62)/.38)**1.9); w=W/2*max(k,.012); up=0 if t<.55 else ((t-.55)/.45)**2.2
        kz=keel+up*(deck-keel)*.62; ch=keel+(deck-keel)*.42+up*(deck-keel)*.36; sheer=deck
        pts=[(0,kz),(w*.55,kz+(ch-kz)*.35),(w*.93,ch),(w*1.0,ch+(sheer-ch)*.55),(w*.95,sheer-.02)]
        yy=[y+(rake*L*.25*up)*z for z in (0,.25,.55,.8,1)]
        ring=[bm.verts.new((p[0],yy[j],p[1])) for j,p in enumerate(pts)]+[bm.verts.new((-p[0],yy[j],p[1])) for j,p in reversed(list(enumerate(pts))) if j]
        R.append(ring)
    n=len(R[0])
    for a,b in zip(R,R[1:]):
        for i in range(n):
            f=bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i])); 
            if i==4: f.material_index=1
    bm.faces.new(list(reversed(R[0]))); bm.faces.new(R[-1]); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.01); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return obj(name,bm,[m,'deck'],smooth=True,bevel=.05,seg=1,ang=25)
class Ship:
    def __init__(s,seed): s.o=[]; s.col=[]; s.lamps=[]; s.r=random.Random(seed)
    def add(s,*o): s.o.extend(o)
    def solid(s,x,y,z,sx,sy,sz,m='plate',**k): s.o.append(box(x,y,z,sx,sy,sz,m,**k)); s.col.append([x-sx/2,x+sx/2,y-sy/2,y+sy/2,z,z+sz])
    def lamp(s,x,y,z,m='lamp',w=.5): s.add(box(x,y,z,w,.12,.1,m,.02)); s.lamps.append([x,y,z,m])
    def rail(s,x,y0,y1,z):
        n=max(2,int(abs(y1-y0)/2.6))
        for i in range(n+1): y=y0+(y1-y0)*i/n; s.add(cyl((x,y,z),(x,y,z+1.0),.03,'steel',6))
        for h in (.52,1.0): s.add(cyl((x,y0,z+h),(x,y1,z+h),.022,'steel',6))
    def container(s,x,y,z,sx,sy,sz,m='rust'):
        s.solid(x,y,z,sx,sy,sz,m,bevel=.05)
        n=int(sy/.42)
        for i in range(n):
            yy=y-sy/2+.3+i*(sy-.6)/max(1,n-1)
            for e in (-1,1): s.add(box(x+e*(sx/2+.02),yy,z+.18,.07,.16,sz-.36,m,.02))
        for e in (-1,1): s.add(box(x,y+e*(sy/2+.01),z+.12,.06,.04,sz-.24,'steel',.01))
    def vent(s,x,y,z,r=.4,h=1.2): s.add(cyl((x,y,z),(x,y,z+h),r,'plate',14),cyl((x,y,z+h),(x,y,z+h+.12),r*1.25,'steel',14),cyl((x,y,z),(x,y,z+.1),r*1.3,'steel',14)); s.col.append([x-r,x+r,y-r,y+r,z,z+h])
    def pipe(s,pts,r=.09,m='rust'):
        for a,b in zip(pts,pts[1:]): s.add(cyl(a,b,r,m,8),ball(b,r*1.15,m,n=8))
    def greeble(s,x0,x1,y0,y1,z0,z1,axis,side,n):
        for _ in range(n):
            w,h,d=s.r.uniform(.25,1.3),s.r.uniform(.2,.9),s.r.uniform(.05,.28); z=s.r.uniform(z0,z1-h); m=s.r.choice(['plate','hull','dark','steel','plate'])
            if axis=='x': s.add(box(side,s.r.uniform(y0+w/2,y1-w/2),z,d*2,w,h,m,.03))
            else: s.add(box(s.r.uniform(x0+w/2,x1-w/2),side,z,w,d*2,h,m,.03))
    def tower(s,x,y,z,sx,sy,sz,levels=3):
        s.col.append([x-sx/2,x+sx/2,y-sy/2,y+sy/2,z,z+sz])
        for i in range(levels):
            k=1-.17*i; h=sz/levels; s.add(box(x,y-.25*i,z+i*h,sx*k,sy*k,h,'hull' if i%2 else 'plate',.1,taper=(.93,.9)))
            s.greeble(x-sx*k/2,x+sx*k/2,y-sy*k/2,y+sy*k/2,z+i*h+.2,z+i*h+h-.2,'x',x-sx*k*.485,5); s.greeble(x-sx*k/2,x+sx*k/2,y-sy*k/2,y+sy*k/2,z+i*h+.2,z+i*h+h-.2,'x',x+sx*k*.485,5)
            s.greeble(x-sx*k/2,x+sx*k/2,0,0,z+i*h+.2,z+i*h+h-.2,'y',y-.25*i-sy*k*.485,6)
        t=z+sz; k=1-.17*(levels-1); by=y-.25*(levels-1)
        s.add(box(x,by+sy*k*.44,t-sz/levels*.62,sx*k*.82,.3,.42,'glass',.03)); s.add(box(x,by+sy*k*.44,t-sz/levels*.66,sx*k*.86,.24,.05,'glow',.01),box(x,by-sy*k*.47,t-sz/levels*.6,sx*k*.5,.1,.1,'glow',.02))
        s.add(cyl((x,by,t),(x,by-.8,t+6.5),.13,'steel',8),cyl((x-1.6,by-.4,t+3.4),(x+1.6,by-.4,t+3.4),.05,'steel',6),box(x,by-.5,t+4.4,1.9,.18,.42,'plate',.03),cyl((x+sx*.25,by-sy*.2,t),(x+sx*.25,by-sy*.2,t+4.2),.035,'steel',6)); s.lamps.append([x,by-.8,t+6.5,'red'])
        s.add(ball((x-sx*.24,by-sy*.18,t+.55),.62,'bone',n=18),ball((x,by-.8,t+6.5),.12,'glow',n=8))
    def engines(s,y,z,xs,r):
        for x in xs: s.add(cyl((x,y+3.2,z),(x,y-.4,z),r,'plate',22,r*.9),cyl((x,y+.9,z),(x,y+.6,z),r*1.1,'steel',22),cyl((x,y-.4,z),(x,y-1.3,z),r*.86,'dark',22,r*1.02),cyl((x,y-1.0,z),(x,y-1.05,z),r*.8,'glow',22),*[box(x+math.cos(a)*r,y+1.7,z+math.sin(a)*r-.05,.16,2.0,.1,'dark',.02) for a in [i*math.pi/4 for i in range(8)]])
    def foils(s,ys,W,z):
        for y,k in ys:
            for e in (-1,1): s.add(box(e*W*.40,y,-1.4,.34,2.6*k,z+1.6,'plate',.05,taper=(1.3,1.35),shift=(-e*.35,-.5)),box(e*W*.40,y,-.3,.6,3.0*k,.16,'steel',.03))
            s.add(box(0,y,-1.35,W*1.02,2.0*k,.16,'steel',.03))
    def finish(s,name,meta,ao=1024):
        o=join(s.o,name); boxuv(o,.25); bake_ao(o,f'{ROOT}/out/{name}_ao.png',ao,20,4); export(f'{ROOT}/docs/{name}.glb',[o]); print('SHIP',name,len(o.data.polygons),'faces',len(s.col),'solids')
        meta.update(col=[[round(v,2) for v in c] for c in s.col],lamps=s.lamps); return o,meta
def cleats(s,W,y0,y1,z):
    for y in range(int(y0),int(y1),6):
        for e in (-1,1): s.add(box(e*(W/2-.55),y,z,.22,.9,.16,'steel',.03),box(e*(W/2-.16),y+3,z,.12,5.2,.22,'plate',.03))
def hazard(s,x,y,z,w,l):
    for i in range(int(l/1.1)): s.add(box(x-w/2,y-l/2+i*1.1,z,.18,.6,.02,'gold',0),box(x+w/2,y-l/2+i*1.1,z,.18,.6,.02,'gold',0))
OUT={}
def corvette():
    reset(); L,W,D=74,15,6.2; s=Ship(3); s.add(hull(L,W,0,D,1.6)); s.foils([(-22,1),(16,1.1)],W,2)
    cleats(s,W,-35,14,D); hazard(s,0,-24,D,9,18); s.rail(-W/2+.35,-36,10,D); s.rail(W/2-.35,-36,10,D)
    s.tower(0,-4,D,6.4,9,9.5); s.container(-4.6,-13,D,2.2,4.4,2.3); s.vent(4.9,-11.5,D); s.vent(4.9,-9.8,D,.3,.9)
    s.container(4.5,6,D,2,3.2,1.6,'plate'); s.pipe([(-3.4,-8,D+.3),(-3.4,0,D+.3),(-3.4,0,D+3)],.1); s.pipe([(3.4,-8,D+.5),(3.4,-1,D+.5),(3.4,-1,D+4)],.13,'steel')
    s.engines(-L/2-.2,3.6,(-3.7,3.7),1.5); 
    for x,y in ((-6.4,-20),(6.4,-20),(-6.4,-34),(6.4,-34),(-5.8,12),(5.8,12)): s.add(cyl((x,y,D),(x,y,D+3.3),.07,'steel',8)); s.lamp(x,y,D+3.3)
    s.add(box(0,25,D,.5,9,.9,'plate',.08),cyl((-1.1,24,D),(-1.1,24,D+.7),.4,'steel',12),cyl((1.1,24,D),(1.1,24,D+.7),.4,'steel',12))
    return s.finish('corvette',dict(L=L,W=W,D=D,core=[0,14],turrets=[[0,20]],spawn=[0,-30]))
def raider():
    reset(); L,W,D=104,21,8.4; s=Ship(8); s.add(hull(L,W,0,D,2.2,rake=.22)); s.foils([(-34,1.3),(0,1.1),(26,1.3)],W,3)
    cleats(s,W,-50,18,D); hazard(s,0,-34,D,13,24); 
    for e in (-1,1): s.rail(e*(W/2-.35),-51,14,D)
    s.tower(-4.4,-6,D,7,13,12.5,4); s.tower(5.8,2,D,4.4,8,7,2); s.container(6.6,-17,D,2.5,6,2.6); s.container(6.6,-17,D+2.65,2.5,6,2.6,'red'); s.container(-7.6,-19,D,2.5,6,2.6,'plate'); s.container(3.4,-27,D,2.2,2.2,1.3,'plate'); s.container(-4.4,-38,D,2.2,2.2,1.3,'rust')
    s.vent(1.2,-4,D,.55,1.6); s.vent(1.4,-1.6,D,.4,1.2); s.vent(-8.4,6,D); s.container(-6,13,D,2.4,4,1.5,'plate'); s.container(6.4,14,D,2.4,4,1.5,'rust')
    s.pipe([(-8.2,-12,D+.4),(-8.2,2,D+.4),(-8.2,2,D+5)],.16); s.pipe([(3.2,-3,D+.4),(3.2,8,D+.4)],.14,'steel'); s.pipe([(9.4,-28,D+.3),(9.4,10,D+.3)],.1)
    for e in (-1,1): s.add(box(e*(W/2+1.4),-30,3.2,3.4,26,3.0,'hull',.2,taper=(.5,.92),shift=(-e*.5,0)))
    s.engines(-L/2-.2,4.8,(-6.2,0,6.2),1.9); s.engines(-44,4.6,(-W/2-1.6,W/2+1.6),1.2)
    # gantry over the deck
    for e in (-1,1): s.add(box(e*8.8,-24,D,.6,.6,7.4,'plate',.05)); s.col.append([e*8.8-.4,e*8.8+.4,-24.4,-23.6,D,D+7])
    s.add(box(0,-24,D+7.2,18.6,.8,.7,'plate',.06),*[box(x,-24,D+6.7,.12,.5,.5,'dark',.02) for x in range(-8,9,2)])
    for x in (-6,0,6): s.lamp(x,-24,D+7.1,'lamp',1.2)
    for x,y in ((-9.6,-32),(9.6,-32),(-9.6,-48),(9.6,-48),(-9.4,16),(9.4,16)): s.add(cyl((x,y,D),(x,y,D+3.6),.08,'steel',8)); s.lamp(x,y,D+3.6)
    return s.finish('raider',dict(L=L,W=W,D=D,core=[0,20],turrets=[[-7.5,26],[7.5,26]],spawn=[0,-44]),1536)
def flagship():
    reset(); L,W,D=188,32,13; s=Ship(21); s.add(hull(L,W,0,D,3.4,rake=.26)); s.foils([(-66,2.0),(-20,1.7),(30,2.0)],W,4.4)
    cleats(s,W,-92,40,D); hazard(s,0,-68,D,20,36)
    for e in (-1,1): s.rail(e*(W/2-.35),-93,38,D)
    s.tower(-9,-18,D,11,22,19,5); s.tower(9.5,-12,D,8.6,16,13,3); s.add(box(0,-14,D+8,14,5,1.1,'plate',.1),box(0,-14,D+9.1,14,.14,.9,'steel',.03))
    for x,y,m in ((-11,-44,'rust'),(11,-44,'plate'),(11,-37,'red'),(-7,-88,'plate')): s.container(x,y,D,2.6,6,2.7,m)
    s.container(11,-44,D+2.75,2.6,6,2.7,'rust')
    for e in (-1,1):
        s.vent(e*2.4,-24,D,.7,2.2); s.vent(e*13.6,2,D,.6,1.6); s.pipe([(e*15,-36,D+.4),(e*15,24,D+.4)],.18,'steel'); s.pipe([(e*14.4,-36,D+.9),(e*14.4,-8,D+.9),(e*14.4,-8,D+7)],.13)
        s.add(box(e*(W/2+2.2),-52,5.0,5.4,50,5.0,'hull',.25,taper=(.42,.9),shift=(-e*.9,0)))
        # arena pylons
        for y in (12,34): s.add(box(e*12.5,y,D,1.5,1.5,10,'plate',.12,taper=(.6,.6),shift=(-e*1.6,0))); s.col.append([e*12.5-.8,e*12.5+.8,y-.8,y+.8,D,D+9]); s.lamp(e*10.9,y,D+9.6,'glow',1.0)
    s.engines(-L/2-.4,6.6,(-10.5,-3.6,3.6,10.5),2.7); s.engines(-78,7.2,(-W/2-2.6,W/2+2.6),2.1)
    for a in range(24):
        t=a*math.pi/12; s.add(box(math.cos(t)*9.5,23+math.sin(t)*9.5,D,.24,1.5,.03,'gold',0,rot=t))
    for x,y in ((-14.6,-58),(14.6,-58),(-14.6,-82),(14.6,-82),(-14.6,-34),(14.6,-34)): s.add(cyl((x,y,D),(x,y,D+4.2),.1,'steel',8)); s.lamp(x,y,D+4.2,'lamp',.9)
    return s.finish('flagship',dict(L=L,W=W,D=D,core=[0,46],turrets=[[-10,50],[10,50]],spawn=[0,-80],arena=[0,23]),2048)
def props():
    reset(); out=[]
    # core housing: petals (4) + core + base
    b=[cyl((0,0,0),(0,0,.35),1.7,'plate',24),cyl((0,0,.35),(0,0,.6),1.35,'steel',24),cyl((0,0,2.9),(0,0,3.25),1.2,'plate',24),*[cyl((math.cos(a)*1.45,math.sin(a)*1.45,.3),(math.cos(a)*1.1,math.sin(a)*1.1,3.0),.08,'steel',8) for a in [i*math.pi/2+math.pi/4 for i in range(4)]],*[cyl((math.cos(a)*1.6,math.sin(a)*1.6,.1),(math.cos(a)*2.6,math.sin(a)*2.6,.05),.12,'rust',8) for a in [i*math.pi/3 for i in range(6)]]]
    out.append(join(b,'coreBase'))
    out.append(join([cyl((0,0,.6),(0,0,2.9),.5,'cyan',20),cyl((0,0,1.1),(0,0,1.2),.6,'steel',20),cyl((0,0,2.3),(0,0,2.4),.6,'steel',20)],'core'))
    out.append(join([box(0,.95,.45,1.5,.2,2.5,'armor',.05,taper=(.8,1),shift=(0,-.2)),box(0,1.07,1.4,.8,.06,.12,'glow',.02)],'shutter',(0,.95,.45)))
    out.append(join([cyl((0,0,0),(0,0,.8),1.5,'plate',20),box(0,0,.8,2.3,2.6,1.3,'hull',.12,taper=(.7,.75))],'turretBase'))
    out.append(join([cyl((e*.45,.6,0),(e*.45,4.2,0),.13,'dark',10) for e in(-1,1)]+[cyl((e*.45,3.6,0),(e*.45,4.3,0),.2,'steel',10) for e in(-1,1)]+[box(0,.3,-.4,1.7,1.4,.85,'plate',.08)],'turretGun'))
    out.append(join([ball((0,0,0),1.1,'plate',n=18),cyl((0,0,.8),(0,0,1.5),.3,'dark',12),ball((0,0,1.6),.22,'glow',n=10)]+[cyl((math.cos(a)*math.cos(b_)*1,math.sin(a)*math.cos(b_)*1,math.sin(b_)*1),(math.cos(a)*math.cos(b_)*1.6,math.sin(a)*math.cos(b_)*1.6,math.sin(b_)*1.6),.09,'steel',6) for a in [i*math.pi/3 for i in range(6)] for b_ in (-.5,.5)],'mine'))
    for o in out: boxuv(o,.5)
    export(ROOT+'/docs/props.glb',out)
which=sys.argv[1:] or ['corvette','raider','flagship','props']
import os
P=ROOT+'/docs/ships.json'; D=json.load(open(P)) if os.path.exists(P) else {}
for n in which:
    if n=='props': props(); continue
    o,m=globals()[n](); D[n]=m; L=m['L']
    shot(f'{ROOT}/out/{n}_a.png',(-L*.62,-L*.72,L*.34),(0,-L*.04,m['D']*.7),960,600,14,38,3,.35); shot(f'{ROOT}/out/{n}_b.png',(3,-L*.5+3,m['D']+4.6),(0,0,m['D']+2.5),960,600,14,26,3,.35)
json.dump(D,open(P,'w'),separators=(',',':'))
