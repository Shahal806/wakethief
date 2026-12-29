import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R=np.random.default_rng(4); N=1024
def fbm(n,o=6,base=4):
    out=np.zeros((n,n)); a=1
    for k in range(o):
        f=base*2**k
        if f>n: break
        g=R.random((f,f)); g=np.pad(g,((0,1),(0,1)),mode='wrap'); im=Image.fromarray((g*255).astype('u1')).resize((int(n*(f+1)/f),)*2,Image.BICUBIC); out+=np.asarray(im)[:n,:n]/255*a; a*=.55
    return (out-out.min())/(out.max()-out.min())
def nrm(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s; z=np.ones_like(h); l=np.sqrt(dx*dx+dy*dy+1); return Image.fromarray(np.stack([(-dx/l*.5+.5)*255,(dy/l*.5+.5)*255,(z/l*.5+.5)*255],-1).astype('u1'))
def save(n,rough,grime,h,s):
    # R = ambient dirt multiplier, G = roughness
    Image.fromarray(np.stack([np.clip(grime,0,1)*255,np.clip(rough,0,1)*255,np.zeros_like(rough)],-1).astype('u1')).save(f'docs/{n}_s.webp',quality=82); nrm(h,s).save(f'docs/{n}_n.webp',quality=88)
# hull plating: panels, weld seams, rivets, run-off streaks
h=Image.new('L',(N,N),180); d=ImageDraw.Draw(h); ys=[0,256,512,700,1024]
for a,b in zip(ys,ys[1:]):
    x=int(R.integers(0,200)); xs=[]
    while x<N: xs.append(x); x+=int(R.integers(180,420))
    d.line((0,a,N,a),fill=90,width=5)
    for x in xs:
        d.line((x,a,x,b),fill=90,width=5)
        for y in range(a+16,b,30): d.ellipse((x+10,y,x+16,y+6),fill=235)
    for x in range(8,N,30): d.ellipse((x,a+10,x+6,a+16),fill=235)
H=np.asarray(h.filter(ImageFilter.GaussianBlur(1.2)))/255.; f=fbm(N); f2=fbm(N,7,16)
st=np.asarray(Image.fromarray((R.random((1,N//4))*255).astype('u1')).resize((N,N),Image.BICUBIC))/255.; streak=np.clip(st*1.6-.75,0,1)*f
save('hull',.42+.38*f+.18*f2-.25*streak,1-.45*streak-.35*np.clip(f-.55,0,1)*2-.25*(H<.5),H*.8+f2*.10+f*.12,5)
# deck: anti-slip tread, worn paths, standing water
yy,xx=np.mgrid[0:N,0:N]; c=32; u=(xx//c+yy//c)%2; ax=(xx%c-c/2)/(c/2); ay=(yy%c-c/2)/(c/2)
q=np.where(u==0,np.exp(-((ax-ay)**2)*14-((ax+ay)**2)*1.4),np.exp(-((ax+ay)**2)*14-((ax-ay)**2)*1.4)); w=fbm(N,5,3); pud=np.clip((w-.56)*7,0,1); seam=((xx%512<4)|(yy%512<4)).astype(float)
save('deck',(.62+.25*f2)*(1-pud)+.05*pud,1-.35*np.clip(f-.45,0,1)-.4*seam-.25*pud,(q*.35+f2*.12-seam*.5)*(1-pud*.94),3.2)
# armour and cloth wear
sc=np.zeros((N,N)); im=Image.new('L',(N,N),0); d=ImageDraw.Draw(im)
for _ in range(260): x,y=R.integers(0,N,2); a=R.uniform(0,6.28); l=R.uniform(10,90); d.line((x,y,x+np.cos(a)*l,y+np.sin(a)*l),fill=int(R.integers(60,255)),width=int(R.integers(1,3)))
sc=np.asarray(im)/255.; save('wear',.38+.4*f+.2*f2-.2*sc,1-.5*np.clip(f-.4,0,1)+.35*sc,f2*.25-sc*.25,2.4)
# water detail normal, soft particle and smoke
w=fbm(512,7,6); w2=np.abs(w-.5); nrm((1-w2*2)[:512,:512],9).save('docs/water_n.webp',quality=88)
y,x=np.mgrid[-1:1:128j,-1:1:128j]; r=np.sqrt(x*x+y*y); s=np.clip(1-r,0,1)**1.4*(.45+.75*fbm(128,5,3)); Image.fromarray((np.clip(s,0,1)*255).astype('u1')).save('docs/smoke.png')
