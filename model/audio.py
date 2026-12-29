import numpy as np, subprocess, os
SR=44100; R=np.random.default_rng(9); O='docs/snd'; os.makedirs(O,exist_ok=True)
t=lambda d:np.arange(int(SR*d))/SR
def flt(x,lo=None,hi=None,o=4):
    X=np.fft.rfft(x); k=np.fft.rfftfreq(len(x),1/SR)
    if hi: X=X/np.sqrt(1+(k/hi)**(2*o))
    if lo: X=X*np.sqrt((k/lo)**(2*o)/(1+(k/lo)**(2*o)))
    return np.fft.irfft(X,len(x))
nz=lambda d:R.standard_normal(int(SR*d))
ex=lambda d,k:np.exp(-t(d)*k)
def verb(x,d=1.6,m=.25):
    ir=nz(d)*ex(d,4.2/d); ir=flt(ir,200,5000); ir/=np.sqrt((ir**2).sum()); n=len(x)+len(ir); w=np.fft.irfft(np.fft.rfft(x,n)*np.fft.rfft(ir,n),n); w[:len(x)]+=x/m if m else x; return w*m
def save(n,x,p=.9,loop=False,q=4):
    x=np.asarray(x,float); x=x/np.abs(x).max()*p; a=(np.clip(x,-1,1)*32767).astype('<i2'); ch=1 if x.ndim==1 else 2
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(SR),'-ac',str(ch),'-i','-','-c:a','libmp3lame','-q:a',str(q),f'{O}/{n}.mp3'] if not loop else ['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(SR),'-ac',str(ch),'-i','-','-c:a','libvorbis','-q:a',str(q),f'{O}/{n}.ogg'],input=a.tobytes(),check=True)
def mix(*p):
    n=max(int(s*SR)+len(x) for s,x in p); o=np.zeros(n)
    for s,x in p: i=int(s*SR); o[i:i+len(x)]+=x
    return o
def ring(fs,d,k): return sum(a*np.sin(2*np.pi*f*t(d)+R.uniform(0,6))*np.exp(-t(d)*k*(1+i*.35)) for i,(f,a) in enumerate(fs))
def boom(d,f=60,k=5): return np.sin(2*np.pi*np.cumsum(f*(1+3*np.exp(-t(d)*22)))/SR)*ex(d,k)
def whoosh(d,c0,c1,p=.45):
    x=nz(d); T=t(d)/d; out=np.zeros_like(x)
    for a in np.linspace(0,1,9): f=c0*(c1/c0)**a; out+=flt(x,f*.7,f*1.4,3)*np.exp(-((T-a)/.16)**2)
    return out*np.sin(np.pi*T**p)
for i in range(3): save(f'swing{i}',whoosh(.3+.05*i,500-i*90,2600-i*400),.55)
clang=[(1180,1),(1873,.8),(2740,.6),(3510,.5),(4890,.35),(6120,.2)]
for i in range(3): m=1+.07*(i-1); save(f'hit{i}',verb(mix((0,flt(nz(.12),300,4200)*ex(.12,40)*1.5),(0,boom(.25,85,18)*1.6),(0,ring([(f*m,a) for f,a in clang],.6,11)*.28)),.7,.5),.85)
save('heavy',verb(mix((0,boom(.7,55,7)*2),(0,flt(nz(.3),100,2500)*ex(.3,14)*1.4),(.0,ring([(f*.55,a) for f,a in clang],.9,7)*.25)),1.2,.5))
save('block',verb(mix((0,ring([(f*.8,a) for f,a in clang],1.1,6)*.6),(0,boom(.2,120,20))),1,.5),.8)
save('hurt',mix((0,boom(.4,75,10)*1.6),(0,flt(nz(.25),150,1800)*ex(.25,16))),.9)
save('perfect',verb(mix((0,ring([(880,.6),(1320,.5),(1760,.3)],1.4,3.2)),(0,whoosh(.5,3000,300)*.7)),1.6,.45),.6)
save('land',mix((0,boom(.3,70,14)),(0,flt(nz(.2),200,2400)*ex(.2,26)*.7),(.02,ring([(420,.4),(760,.25)],.3,16)*.4)),.7)
save('slam',verb(mix((0,boom(1.1,48,4.5)*2.2),(0,flt(nz(.6),60,2200)*ex(.6,7)*1.6),(.02,ring([(f*.4,a) for f,a in clang],1.2,5)*.25)),1.5,.45))
save('boost',mix((0,boom(.5,90,8)),(0,whoosh(.9,2400,220,.25)*1.4)),.85)
save('roll',whoosh(.34,320,1300)*1,.4)
save('jump',mix((0,whoosh(.3,300,1500)),(0,boom(.12,120,30)*.5)),.4)
save('shot',verb(mix((0,flt(nz(.22),400,6000)*ex(.22,28)*1.6),(0,boom(.3,130,16)*1.3)),1.2,.45),.8)
save('gun',verb(mix((0,flt(nz(.16),200,3200)*ex(.16,34)*1.5),(0,boom(.25,95,18)*1.5)),1.4,.4),.75)
save('aim',np.sin(2*np.pi*np.cumsum(900+900*t(.8))/SR)*np.linspace(0,1,int(.8*SR))**2*.6,.28)
save('wind',mix((0,ring([(2200,.5),(3300,.3)],.4,9)),(0,whoosh(.4,900,3800)*.4)),.3)
x=nz(5); save('explosion',verb(mix((0,boom(3.2,38,1.6)*3),(0,flt(x[:int(3*SR)],30,1600)*ex(3,1.7)*2.4),(.0,flt(nz(.4),500,7000)*ex(.4,12)*1.5),*[(R.uniform(.3,2.2),flt(nz(.3),200,2600)*ex(.3,12)*R.uniform(.3,.9)) for _ in range(12)]),3,.5),1)
save('mine',verb(mix((0,boom(1,55,5)*2),(0,flt(nz(.9),60,3000)*ex(.9,6)*1.8)),1.8,.5))
save('core',verb(mix((0,ring([(310,.7),(466,.6),(934,.4),(1870,.3)],1.8,2.6)),(0,flt(nz(.5),900,8000)*ex(.5,9)),(0,boom(.6,60,7)*1.6)),1.8,.5))
save('open',verb(mix((0,flt(nz(1.4),80,900)*np.sin(np.pi*t(1.4)/1.4)*1.2),(1.2,boom(.5,70,8)*2),(1.2,ring([(300,.5),(520,.4)],.8,6)*.6)),1.4,.5),.8)
a=t(1.1); al=np.sign(np.sin(2*np.pi*np.where(a%1.1<.55,392,311)*a))*.5; save('alarm',verb(flt(al,200,1800),1.5,.4),.4)
save('thunder',verb(mix((0,flt(nz(.25),600,8000)*ex(.25,18)*1.3),(.05,flt(nz(4),25,420)*ex(4,1.1)*(1+.7*np.sin(t(4)*17)*np.sin(t(4)*5.3))*3.2)),3,.5))
save('splash',flt(nz(.9),250,5200)*ex(.9,6)*np.minimum(1,t(.9)*30),.7)
save('roar',verb(flt(np.sign(np.sin(2*np.pi*np.cumsum(70+50*np.sin(np.pi*t(1.3)/1.3)+8*np.sin(t(1.3)*60))/SR))+nz(1.3)*.6,60,900)*np.sin(np.pi*t(1.3)/1.3),1.8,.5),.75)
save('ui',ring([(660,.5),(990,.3)],.12,30),.25); save('go',verb(mix((0,boom(.8,50,5)*1.5),(0,ring([(220,.6),(330,.5),(440,.3)],1.2,3))),1.6,.4),.7)
def loopn(d,lo,hi,mod=0):
    n=int(d*SR); X=np.fft.rfft(R.standard_normal(n)); k=np.fft.rfftfreq(n,1/SR); X=X/np.sqrt(1+(k/hi)**6)*np.sqrt((k/lo)**4/(1+(k/lo)**4)); x=np.fft.irfft(X,n)
    return x*(1+mod*np.sin(2*np.pi*t(d)*2/d)+mod*.6*np.sin(2*np.pi*t(d)*5/d+1))
save('storm',np.stack([loopn(8,60,900,.35)*1.2+loopn(8,2500,9000)*.22*np.std(loopn(8,60,900))/np.std(loopn(8,2500,9000)) for _ in range(2)],1),.7,True,2)
e=loopn(4,40,300)/2; T=t(4); save('jet',flt(np.tanh(loopn(4,120,2600)*2.2),80,5200)+.3*np.sin(2*np.pi*110*T)*np.std(e),.7,True,2)
save('engine',sum(np.sign(np.sin(2*np.pi*f*T+p))*a for f,a,p in((41,.5,0),(55,.4,1),(82.25,.25,2)))*.3+e/np.std(e)*.25,.6,True,2)
# ---- music: 100 bpm, D minor. Layers share one length so they can be faded against each other
B=60/104; bars=16; L=bars*4*B; n=int(L*SR)
def lay(ev,pan=.5):
    o=np.zeros((n,2))
    for b,x,*p in ev:
        q=p[0] if p else pan; i=int(b*B*SR); idx=np.arange(i,i+len(x))%n; np.add.at(o[:,0],idx,x*(1-q)*1.4); np.add.at(o[:,1],idx,x*q*1.4)
    return o
hz=lambda m:440*2**((m-69)/12)
def cello(m,d,b=900):
    T=t(d); f=hz(m)*(1+.004*np.sin(2*np.pi*5.2*T)*np.minimum(1,T*2)); x=sum(np.sign(np.sin(2*np.pi*np.cumsum(f*q)/SR)) for q in(1,1.004,.997))/3; x=flt(x+nz(d)*.05,40,b,2); return x*np.minimum(1,T/.05)*np.minimum(1,(d-T)/.12)
def stac(m,d=.2): T=t(d); return flt(np.sign(np.sin(2*np.pi*hz(m)*T))+np.sign(np.sin(2*np.pi*hz(m)*1.005*T))+nz(d)*.25,60,1700,2)*np.minimum(1,T/.006)*np.exp(-T*13)
def brass(m,d):
    T=t(d); x=sum(np.sin(2*np.pi*hz(m)*k*T+.3*k)*np.exp(-k*.28/(np.minimum(1,T*4)+.08)) for k in range(1,14)); return np.tanh(x*1.6)*np.minimum(1,T/.05)*np.minimum(1,(d-T)/.2)
taiko=lambda f=62,k=6,d=.9: np.tanh((boom(d,f,k)*2+flt(nz(d),80,1200)*ex(d,26)*.8)*1.4)
tick=lambda: flt(nz(.05),5000,14000)*ex(.05,90)
metal=lambda: verb(ring([(410,.6),(733,.5),(1190,.4),(2050,.3)],.5,9),1.2,.4)
root=[38,38,34,36,38,38,41,33]*2; ch={38:(62,65,69),34:(58,62,65),36:(60,64,67),41:(65,69,72),33:(57,61,64)}
low=lay([(i*4,cello(r,4.1*B),.5) for i,r in enumerate(root)]+[(i*4,cello(r+12,4.1*B,600)*.5,.3) for i,r in enumerate(root)]+[(i*4,cello(ch[r][i%3]-0,4.1*B,1100)*.22,.7) for i,r in enumerate(root)])
pul=lay([(i*4+s*.5,stac(r+12+(0,0,12,0,7,0,12,3 if r!=33 else 4)[s])*(1 if s%2==0 else .7),.35+.3*(s%2)) for i,r in enumerate(root) for s in range(8)]+[(b*.25,tick()*(.5 if b%4 else .9),.62) for b in range(bars*16)])
drm=lay([(b,taiko()*g,.5) for i in range(bars) for b,g in((i*4,1),(i*4+1.5,.55),(i*4+2,.8),(i*4+3.5,.6))]+[(i*4+3.75,taiko(92,12,.4)*.5,.65) for i in range(bars)]+[(i*4+1,metal()*.35,.3) for i in range(bars)]+[(i*4+3,metal()*.5,.7) for i in range(bars)]+[(60+k*.25,taiko(80+k*3,12,.35)*(.3+.04*k),.4) for k in range(16)])
mel=[(0,62,3),(3,65,1),(4,69,3.5),(8,65,2),(10,62,2),(12,64,3.5),(16,62,3),(19,65,1),(20,74,3.5),(24,72,2),(26,69,2),(28,69,3.8),(32,74,3),(35,72,1),(36,69,3.5),(40,70,2),(42,65,2),(44,67,3.5),(48,69,3),(51,72,1),(52,77,3.5),(56,76,2),(58,74,2),(60,73,3.8)]
brs=lay([(b,brass(m-12,d*B),.45) for b,m,d in mel]+[(b,brass(m-24,d*B)*.6,.55) for b,m,d in mel]+[(i*4+s,brass(r+12,.4*B)*.8,.5) for i,r in enumerate(root) for s in(0,.75,1.5)])
def rv(x,m): return np.stack([ (lambda w:w[:n]+np.pad(w[n:],(0,max(0,n-(len(w)-n))))[:n])(verb(x[:,c],2.4,m)) for c in(0,1)],1)
for nm,x,p,m in(('m_low',low,.5,.35),('m_pulse',pul,.42,.45),('m_drums',drm,.8,.5),('m_brass',brs,.55,.4)): save(nm,rv(x/np.abs(x).max(),m),p,True,3)
print(sum(os.path.getsize(f'{O}/{f}') for f in os.listdir(O))//1024,'KB')
