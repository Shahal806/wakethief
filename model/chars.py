import sys; import os; ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,ROOT+'/model'); os.makedirs(ROOT+'/out',exist_ok=True)
from kit import *
# Forward is +Y. Height about 1.85 m. Each part's origin is its joint, so the game can pose it.
J={'pelvis':(0,0,.98),'chest':(0,0,1.14),'head':(0,.01,1.56),'armL':(.215,0,1.48),'foreL':(.235,-.01,1.20),'handL':(.24,.02,.945),'legL':(.10,0,.94),'shinL':(.11,0,.51),'footL':(.11,-.01,.09)}
def plate(r,m,power=2.7,n=10,bevel=.007): return loft(r,m,n=n,sub=0,power=power,bevel=bevel)
def body(kind):
    hero,heavy,cap,gun=kind=='hero',kind=='heavy',kind=='captain',kind=='rifle'
    A='armor' if hero or heavy else ('gold' if cap else 'plate'); b=1.22 if heavy else (1.08 if cap else 1); P={}
    def add(k,*o): P.setdefault(k,[]).extend(o)
    # legs
    for_leg=[loft([(.96,.092*b,.10*b,.10,0),(.86,.098*b,.108*b,.105,0),(.70,.082*b,.09*b,.11,.005),(.54,.062*b,.068*b,.11,.004),(.50,.06*b,.064*b,.11,0)],'cloth')]
    for_leg+=[plate([(.88,.106*b,.06,.118,.052),(.78,.10*b,.062,.12,.054),(.64,.08*b,.05,.118,.048),(.60,.07*b,.04,.118,.044)],A)]
    add('legL',*for_leg)
    add('shinL',loft([(.53,.06*b,.066*b,.11,0),(.42,.066*b,.074*b,.11,-.014),(.26,.052*b,.056*b,.11,-.008),(.10,.045,.05,.11,-.006)],'leather'),
        plate([(.57,.062*b,.04,.11,.052),(.52,.076*b,.056*b,.11,.04),(.44,.07*b,.05*b,.11,.034),(.24,.058*b,.05*b,.11,.018),(.13,.062*b,.056*b,.11,.012)],A))
    add('footL',loft([(.0,.052,.13,.11,.055,3),(.035,.054,.135,.11,.055,2.8),(.075,.05,.105,.11,.03),(.13,.05,.058,.11,-.012)],'leather'),box(.11,.055,-.004,.112,.285,.026,'dark',.008))
    # pelvis
    add('pelvis',loft([(.86,.11*b,.085*b,0,0),(.94,.155*b,.108*b,0,0),(1.04,.142*b,.10*b,0,0),(1.12,.128*b,.092*b,0,.002)],'cloth'),loft([(1.035,.153*b,.112*b,0,0),(1.075,.151*b,.11*b,0,0)],'leather',sub=0),box(0,.112*b,1.03,.07,.02,.05,'steel',.008))
    for s in (-1,1): add('pelvis',box(s*.15*b,.02,1.0,.045,.09,.085,'leather',.012),box(s*.09*b,-.108*b,.995,.08,.05,.075,'leather',.014))
    # torso
    add('chest',loft([(1.08,.128*b,.092*b,0,0),(1.20,.137*b,.10*b,0,.003),(1.33,.168*b,.118*b,0,.004),(1.43,.18*b,.114*b,0,0),(1.50,.13*b,.09*b,0,-.006),(1.555,.062,.062,0,-.004)],'cloth'))
    add('chest',plate([(1.215,.125*b,.075,0,.05),(1.30,.165*b,.09*b,0,.05),(1.41,.175*b,.088*b,0,.044),(1.475,.12*b,.06,0,.034)],A),plate([(1.12,.10*b,.06,0,.052),(1.205,.115*b,.066,0,.054)],A))
    add('chest',plate([(1.24,.13*b,.06,0,-.064),(1.44,.16*b,.07,0,-.056)],A))
    add('chest',loft([(1.49,.085,.082,0,-.002),(1.56,.078,.076,0,-.004),(1.575,.07,.07,0,-.004)],'cloth' if not cap else 'redcloth'))
    # arms
    add('armL',loft([(1.52,.052*b,.056*b,.205,0),(1.46,.066*b,.066*b,.222,0),(1.34,.055*b,.058*b,.232,0),(1.22,.045*b,.048*b,.235,0),(1.18,.043*b,.045*b,.235,0)],'cloth'))
    add('armL',plate([(1.565,.05*b,.06*b,.205,0),(1.53,.088*b,.09*b,.222,0),(1.45,.094*b,.094*b,.24,0),(1.39,.082*b,.084*b,.246,0)],A))
    add('foreL',loft([(1.225,.044*b,.047*b,.236,0),(1.12,.05*b,.052*b,.238,0),(.99,.034,.038,.24,.004),(.95,.031,.035,.24,.008)],'leather'),plate([(1.20,.05*b,.05*b,.25,.0),(1.12,.057*b,.057*b,.248,.0),(1.0,.044*b,.046*b,.246,.004)],A))
    add('handL',loft([(.965,.026,.034,.24,.01),(.92,.024,.046,.24,.018),(.875,.022,.045,.24,.026),(.845,.018,.034,.236,.032)],'leather',n=12))
    # heads
    if hero:
        add('head',loft([(1.57,.07,.078,0,.004),(1.62,.084,.10,0,.014),(1.70,.093,.112,0,.01),(1.78,.09,.112,0,-.004),(1.835,.062,.08,0,-.01),(1.853,.02,.03,0,-.012)],'armor'),
            loft([(1.655,.077,.055,0,.075),(1.70,.083,.058,0,.072),(1.725,.08,.05,0,.068)],'glass',power=2.5),loft([(1.585,.05,.05,0,.07),(1.65,.062,.055,0,.074)],'plate',power=2.6),box(0,.125,1.688,.105,.012,.007,'cyan',.002),
            loft([(1.56,.12,.12,0,-.03),(1.66,.122,.128,0,-.034),(1.78,.112,.125,0,-.03),(1.87,.066,.085,0,-.036),(1.885,.02,.03,0,-.04)],'cloth',cap=False))
        # open the hood at the front
        h=P['head'][-1]; bm=bmesh.new(); bm.from_mesh(h.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().y>.052 and f.calc_center_median().z<1.84],context='FACES'); bm.to_mesh(h.data); bm.free(); q=h.modifiers.new('t','SOLIDIFY'); q.thickness=.014
    elif cap:
        add('head',loft([(1.57,.06,.07,0,.004),(1.63,.073,.088,0,.014),(1.71,.08,.10,0,.006),(1.79,.074,.095,0,-.004),(1.83,.03,.04,0,-.006)],'bone'),box(0,.092,1.70,.11,.03,.028,'dark',.008),box(.026,.108,1.71,.022,.006,.007,'glow',.001),box(-.026,.108,1.71,.022,.006,.007,'glow',.001),
            plate([(1.66,.088,.05,0,-.055),(1.74,.095,.112,0,-.012),(1.82,.084,.104,0,-.012),(1.868,.035,.05,0,-.02)],'gold'),box(0,.02,1.775,.19,.19,.02,'dark',.004,taper=(.96,.96)),
            box(0,-.03,1.84,.018,.24,.09,'dark',.004,taper=(.4,.55),shift=(0,-.06)),plate([(1.585,.052,.03,0,.078),(1.66,.056,.034,0,.088)],'steel'),
            *[box(s*.098,.0,1.70,.014,.09,.12,'gold',.004,taper=(.5,.4),shift=(s*.02,-.05)) for s in (-1,1)])
    else:
        add('head',loft([(1.565,.072*b,.08*b,0,.004),(1.62,.09*b,.105*b,0,.012),(1.71,.098*b,.115*b,0,.004),(1.79,.09*b,.108*b,0,-.004),(1.84,.05,.06,0,-.006)],'plate' if not heavy else 'armor',power=2.4),
            loft([(1.60,.055,.05,0,.085),(1.665,.068,.056,0,.078)],'dark',power=2.8,sub=0,bevel=.006),box(0,.118*b,1.695,.13,.016,.018,'glow',.003),cyl((.05,.10,1.62),(.085,.135,1.60),.022,'steel'),cyl((-.05,.10,1.62),(-.085,.135,1.60),.022,'steel'),
            box(0,-.01,1.805,.035,.2,.04,'red',.01))
    # back gear
    if hero or cap:
        m='armor' if hero else 'gold'
        for s in (-1,1):
            add('chest',cyl((s*.095,-.175,1.50),(s*.105,-.19,1.13),.058,m,18,.05),cyl((s*.095,-.175,1.495),(s*.093,-.172,1.55),.052,'dark',18,.03),cyl((s*.105,-.19,1.14),(s*.108,-.196,1.06),.043,'dark',18,.056),cyl((s*.107,-.194,1.075),(s*.1077,-.1955,1.055),.036,'glow' if cap else 'cyan',18),
                cyl((s*.098,-.182,1.38),(s*.099,-.183,1.35),.063,'steel',18),cyl((s*.102,-.187,1.26),(s*.103,-.188,1.235),.06,'steel',18),box(s*.17,-.20,1.33,.07,.02,.20,m,.008,taper=(.5,.6),shift=(s*.02,-.03)))
        add('chest',box(0,-.15,1.19,.10,.09,.30,'dark',.02),box(0,-.20,1.28,.05,.02,.13,'cyan' if hero else 'glow',.006),box(0,-.10,1.44,.24,.05,.045,'leather',.012))
    else:
        add('chest',box(0,-.135*b,1.20,.2*b,.09,.26,'dark',.02),cyl((.06,-.19*b,1.42),(.06,-.19*b,1.2),.036,'rust'),cyl((-.06,-.19*b,1.42),(-.06,-.19*b,1.2),.036,'rust'))
    if hero or cap:
        m='leather' if hero else 'redcloth'
        def panel(x0,x1,y0,y1,L,flare,nm):
            pts=[];F=[];nz,nx=6,4
            for i in range(nz+1):
                t=i/nz
                for j in range(nx+1):
                    u=j/nx; x=(x0+(x1-x0)*u)*(1+flare*t); y=(y0+(y1-y0)*u)*(1+flare*1.6*t)+math.sin(u*9+t*2)*.012*t; pts.append((x,y,1.07-t*L))
            for i in range(nz):
                for j in range(nx): k0=i*(nx+1)+j; F.append((k0,k0+1,k0+nx+2,k0+nx+1))
            return join([sheet(pts,F,m,.012,1)],nm,(0,(y0+y1)/2,1.06))
        coat=[panel(-.155,-.01,-.075,-.125,.72,.35,'coatA'),panel(.01,.155,-.125,-.075,.72,.35,'coatB'),panel(-.13,-.168,.085,-.06,.66,.3,'coatC'),panel(.168,.13,-.06,.085,.66,.3,'coatD')]
        add('chest',loft([(1.38,.20,.135,0,-.012),(1.47,.215,.13,0,-.01),(1.525,.14,.105,0,-.012)],m,cap=False,n=20)); q=P['chest'][-1].modifiers.new('t','SOLIDIFY'); q.thickness=.012
    else:
        coat=[]
        add('pelvis',*[plate([(.80,.03,.07,sx*.185*b,0),(.90,.032,.085,sx*.18*b,0),(1.0,.022,.07,sx*.162*b,0)],A,n=8) for sx in (-1,1)],sheet([(-.08,.115*b,1.04),(.08,.115*b,1.04),(-.075,.135*b,.72),(.075,.135*b,.72)],[(0,1,3,2)],'redcloth',.008,0))
    add('chest',*[cyl((sx*.12*b,.125*b,1.44),(-sx*.06*b,.118*b,1.14),.011,'leather',6) for sx in ((1,) if not heavy else (1,-1))],box(-.07,.125*b,1.17,.06,.04,.07,'leather',.01),box(.0,.125*b,1.165,.05,.04,.07,'leather',.01))
    if gun: add('chest',loft([(1.30,.215,.16,0,-.02),(1.44,.22,.145,0,-.015),(1.53,.12,.10,0,-.01)],'cloth',cap=False,n=20)); q=P['chest'][-1].modifiers.new('t','SOLIDIFY'); q.thickness=.012
    parts=list(coat)
    for k,objs in P.items():
        if k.endswith('L'):
            R=[mirror(o) for o in objs]; j=J[k]; parts.append(join(objs,k,j)); parts.append(join(R,k[:-1]+'R',(-j[0],j[1],j[2])))
        elif k=='head':
            for o in objs: o.matrix_world=Matrix.Translation((0,0,1.56))@Matrix.Scale(.93,4)@Matrix.Translation((0,0,-1.60))@o.matrix_world
            parts.append(join(objs,k,J[k]))
        else: parts.append(join(objs,k,J[k]))
    return parts
def sabre(name,L,m,glow):
    pts=[];n=12
    bm=bmesh.new(); prev=None
    for i in range(n+1):
        t=i/n; z=.10+t*L; y=.10*L*t*t*-1; w=.021*(1-.25*t) if i<n else .001; th=.0045*(1-.3*t)
        q=[bm.verts.new(p) for p in ((0,y+w,z),(th,y-.2*w,z),(0,y-w,z),(-th,y-.2*w,z))]
        if prev:
            for a in range(4): bm.faces.new((prev[a],prev[(a+1)%4],q[(a+1)%4],q[a]))
        prev=q
    o=[obj('bl',bm,'blade',smooth=False),cyl((0,0,-.12),(0,0,.09),.015,'leather',10),cyl((0,0,-.135),(0,0,-.115),.021,m,10),box(0,.005,.085,.035,.13,.018,m,.005),cyl((0,.055,.09),(0,.05,-.10),.006,m,8),box(0,-.012,.12,.012,.01,.16,glow,.002)]
    return join(o,name)
def rifle():
    return join([box(0,.0,0,.045,.42,.075,'dark',.01),cyl((0,.2,.045),(0,.72,.045),.014,'steel'),cyl((0,.6,.045),(0,.74,.045),.024,'dark'),box(0,-.26,-.03,.036,.22,.09,'leather',.012,taper=(1,.7)),box(0,.04,-.13,.03,.07,.14,'dark',.008),cyl((0,-.02,.105),(0,.2,.105),.02,'dark'),cyl((0,.19,.105),(0,.21,.105),.017,'glow')],'rifle')
def shield():
    return join([sheet([(-.34,0,-.65),(0,.09,-.72),(.34,0,-.65),(-.38,0,0),(0,.12,0),(.38,0,0),(-.33,0,.62),(0,.09,.7),(.33,0,.62)],[(0,1,4,3),(1,2,5,4),(3,4,7,6),(4,5,8,7)],'armor',.03,1),box(0,.13,-.5,.05,.03,1.0,'red',.01),box(0,.12,.25,.3,.03,.035,'glow',.006),cyl((-.2,-.03,0),(.2,-.03,0),.02,'steel')],'shield')
if __name__=='__main__':
    for k in ('hero','blade','rifle','heavy','captain'):
        reset(); p=body(k)
        extra=[]
        if k=='hero': extra=[sabre('sabre',.92,'steel','cyan')]
        if k=='blade': extra=[sabre('sabre',.78,'dark','glow')]
        if k=='captain': extra=[sabre('sabre',1.12,'gold','glow')]
        if k=='rifle': extra=[rifle()]
        if k=='heavy': extra=[sabre('sabre',.7,'dark','glow'),shield()]
        for o in p+extra: boxuv(o,1.6)
        export(f'{ROOT}/docs/{k}.glb',p+extra)
        print(k,sum(len(o.data.polygons) for o in p+extra),'faces')
        for o in extra: o.location=(.9,0,1)
        shot(f'{ROOT}/out/{k}_f.png',(1.0,2.9,1.45),(.2,0,.98),520,760,20,45); 
        if k in('hero','captain'): shot(f'{ROOT}/out/{k}_b.png',(-1.1,-2.8,1.7),(.1,0,1),520,760,20,45)
