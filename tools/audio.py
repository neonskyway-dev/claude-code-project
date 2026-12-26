"""音素材の制作。CC0録音の切り出し・加工、音声合成のささやき化、環境音ベッドの合成。"""
import numpy as np,soundfile as sf,glob,os,subprocess,sys
from scipy.signal import lfilter,butter,sosfilt,resample_poly,fftconvolve,stft
from scipy.linalg import solve_toeplitz
SRC=sys.argv[1]; OUT=sys.argv[2]; os.makedirs(OUT,exist_ok=True); SR=32000; rng=np.random.default_rng(7)
def find(n,d='*'): return sorted(glob.glob(f'{SRC}/snd/{d}/**/{n}',recursive=True))[0]
def load(p,sr=SR):
    x,s=sf.read(p,always_2d=True); x=x.mean(1); return resample_poly(x,sr,s) if s!=sr else x
def bp(x,lo,hi,o=2):
    if lo: x=sosfilt(butter(o,lo,'hp',fs=SR,output='sos'),x,axis=-1)
    if hi: x=sosfilt(butter(o,hi,'lp',fs=SR,output='sos'),x,axis=-1)
    return x
def norm(x,p=.8): return x/np.abs(x).max()*p
def fade(x,a=.003,b=.03):
    x=x.copy();n,m=int(a*SR),int(b*SR); x[...,:n]*=np.linspace(0,1,n); x[...,-m:]*=np.linspace(1,0,m); return x
def pitch(x,r): n=int(len(x)/r); return np.interp(np.arange(n)*r,np.arange(len(x)),x)
def save(n,x,kb=64):
    x=np.atleast_2d(x); f=f'{OUT}/{n}.wav'; sf.write(f,x.T,SR); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f,'-b:a',f'{kb}k','-ar',str(SR),f'{OUT}/{n}.mp3'],check=True); os.remove(f)
# 足音: 板張りの実録から1歩ずつ切り、似た音量の8歩を採用
seg=[]
for fn in('wood01.ogg','wood02.ogg','wood03.ogg'):
    x=load(find(fn)); w=SR//100; e=np.abs(x[:len(x)//w*w]).reshape(-1,w).max(1); last=-99
    for i in range(1,len(e)-12):
        if e[i]>.16*e.max() and e[max(0,i-3):i].max()<.7*e[i] and i-last>22: seg.append(x[max(0,i*w-160):i*w+int(.30*SR)]); last=i
pk=np.array([np.abs(s).max() for s in seg]); idx=np.argsort(np.abs(pk-np.median(pk)))[:8]
for k in range(8): save(f'step{k}',fade(norm(bp(pitch(seg[idx[k%len(idx)]],(.9,.86,.95,.82,.92,.98,.84,.88)[k]),50,5200),.7),.002,.08))
print('steps',len(seg))
# 裸足の足音(存在)
for k in range(3):
    n=int(.22*SR);t=np.arange(n)/SR; s=bp(rng.normal(size=n),90,700)*np.exp(-t*38)+.35*bp(rng.normal(size=n),900,3800)*np.exp(-((t-.03)/.012)**2)*.5+.9*np.sin(2*np.pi*(62+k*4)*t*np.exp(-t*2))*np.exp(-t*30); save(f'bare{k}',fade(norm(s,.7),.002,.05))
# 声 → LPCでささやきに変換
def whisper(x,mix=0.,order=30):
    n,h=int(.024*SR),int(.012*SR); wd=np.hanning(n); y=np.zeros(len(x)+n); 
    for i in range(0,len(x)-n,h):
        f=x[i:i+n]*wd; r=np.correlate(f,f,'full')[n-1:n+order]; 
        if r[0]<1e-7: continue
        r[0]*=1.0004; a=solve_toeplitz(r[:-1],r[1:]); g=np.sqrt(max(r[0]-a@r[1:],1e-12)); ex=rng.normal(size=n)*g/np.sqrt(n)*3; y[i:i+n]+=lfilter([1],np.r_[1,-a],ex)*wd
    y=y[:len(x)]; y=bp(y,350,None); return norm(y)*(1-mix)+norm(x)*mix
def trim(x,th=.02):
    k=np.where(np.abs(x)>th*np.abs(x).max())[0]; return x[max(0,k[0]-400):k[-1]+800]
V=lambda n:trim(load(f'{SRC}/voice/{n}.wav'))
for i in range(10):
    a=V(f'nezumi_m{i}'); save(f'mora{i}',fade(norm(whisper(pitch(a,.94)),.8),.004,.12),48)
full=V('nezumi_full'); save('chant',fade(norm(whisper(pitch(full,.86),.12)),.01,.2),64)
child=V('alpha_full'); far=pitch(child,1.12); save('chantfar',fade(norm(bp(far,250,2400)),.01,.2),48)
save('dareda',fade(norm(whisper(pitch(V('nezumi_dareda'),.86),.06)),.01,.25),64)
save('furi',fade(norm(whisper(pitch(V('nezumi_furi'),.88),.05)),.01,.25),48)
# 骨: 指が一本ずつ開く音
for k in range(5): save(f'bone{k}',fade(norm(bp(load(find(f'Deep Break {k+1}.wav')),70,None)),.002,.1))
# 摩擦音(扉・椅子)の合成: スティックスリップ+共鳴
def stick(d,f0,f1,res,jit,seed):
    r=np.random.default_rng(seed); n=int(d*SR); ex=np.zeros(n); t=0.
    while t<d-.01:
        u=t/d; f=f0+(f1-f0)*u; f*=1+.35*np.sin(u*9+seed)+jit*r.normal(); f=max(f,8); ex[int(t*SR)]=r.uniform(.4,1)*np.sin(np.pi*min(1,max(0,u)))**.5; t+=1/f
    y=np.zeros(n)
    for fr,q,g in res:
        w=2*np.pi*fr/SR; R=1-np.pi*fr/q/SR; y+=g*lfilter([1-R],[1,-2*R*np.cos(w),R*R],ex)
    return y+.0*ex
save('creak1',fade(norm(stick(2.4,95,28,[(410,14,1),(890,18,.8),(1630,22,.6),(2710,25,.35)],.06,1)),.02,.2)); save('creak2',fade(norm(stick(1.7,40,130,[(330,12,1),(720,16,.9),(1370,20,.5),(3100,25,.2)],.09,4)),.02,.2))
n=int(.9*SR); d=stick(.9,130,95,[(240,7,1),(620,9,.8),(1450,12,.7),(2600,14,.45)],.25,3)+.02*0; save('drag',fade(norm(d+.15*np.abs(d).max()*bp(rng.normal(size=n),500,4000)*np.sin(np.linspace(0,np.pi,n))/4),.03,.15))
# 録音の採用分
for n,f,p,lo in(('slam','wood_close_02.ogg',.8,30),('clang','wood_slam_04.ogg',.72,30),('thud','slam_03.ogg',.6,25),('click','switch_01.ogg',1,80),('lampoff','switch_02.ogg',.85,80),('elev','wood_falling_03.ogg',.5,25),('glassp','sfx100v2_glass_02.ogg',.9,80),('metalgroan','wood_squeak_02.ogg',.34,40),('sheet','metal_sheet_03.ogg',.4,40)):
    save(n,fade(norm(bp(pitch(load(find(f)),p),lo,None)),.002,.15))
gb=load(find('ghostbreath.flac')); save('breath',fade(norm(bp(gb,120,6000)),.05,.4),64)
# 振り向きの絶叫: 吸気として逆再生し、二声を重ねて潰す
s=load(find('female_scream_1.ogg')); a=pitch(s,.62)[::-1]; b=pitch(s,.83)[::-1]; m=min(len(a),len(b)); q=a[-m:]+.7*b[-m:]; q=np.tanh(2.2*norm(q)); nz=bp(rng.normal(size=m),300,5000)*np.linspace(0,1,m)**2; q=norm(q)*.8+.12*nz; save('inhale',fade(norm(bp(q,90,7000),.9),.05,.012),80)
# 掌が顔を覆う音
n=int(.6*SR);t=np.arange(n)/SR; s=bp(rng.normal(size=n),120,2600)*np.exp(-t*45)+1.4*np.sin(2*np.pi*70*t*np.exp(-3*t))*np.exp(-t*14)+.25*bp(rng.normal(size=n),200,1400)*np.exp(-t*7); save('cover',fade(norm(s,.9),.001,.1))
# 環境音ベッド(24秒ループ・ステレオ)
T=24;n=T*SR;t=np.arange(n)/SR
def loopn(lo,hi,g):  # 周期的ノイズ
    f=np.fft.rfftfreq(n,1/SR); o=[]
    for c in(0,1):
        X=rng.normal(size=len(f))+1j*rng.normal(size=len(f)); X*=1/np.maximum(f,20)**.5*(1/(1+(lo/np.maximum(f,1))**6))*(1/(1+(f/hi)**5)); y=np.fft.irfft(X,n); o.append(y/y.std()*g)
    return np.array(o)
lf=lambda k,p: .5+.5*np.sin(2*np.pi*k*t/T+p)
tone=lambda f,g,k=1,p=0: g*np.sin(2*np.pi*round(f*T)/T*t+p)*(.35+.65*lf(k,p))
def layer(x,sp,gain,at):   # 遠くの実録を遅くして散らす
    y=pitch(x,sp); ir=rng.normal(size=int(3.2*SR))*np.exp(-np.arange(int(3.2*SR))/SR*1.9); y=fftconvolve(norm(y),ir); y=bp(y,40,900); o=np.zeros(n); 
    for a in at: 
        k=int(a*SR); idx=(k+np.arange(len(y)))%n; np.add.at(o,idx,y)
    return norm(o)*gain
mach=load(find('sfx100v2_loop_machine_01.ogg')); hw=load(find('howl.ogg')); gr=load(find('wood_squeak_02.ogg'))
A=loopn(30,190,.05)+loopn(300,1400,.0065)*(.6+.4*lf(2,1))
l=layer(gr,.23,.03,(3,15.5)); A+=np.array([l,np.roll(l,900)]); save('bed0',np.clip(A*2.2,-1,1),80)
B=loopn(24,130,.075)+loopn(500,2600,.004)*lf(3,2)+np.array([tone(43.2,.04,1),tone(46.4,.04,1,1.)])+np.array([tone(129.5,.006,2),tone(138.6,.006,3)])
l=layer(hw,.16,.035,(5,17)); B+=np.array([l,-np.roll(l,1300)]); save('bed1',np.clip(B*2.2,-1,1),80)
C=loopn(18,90,.10)+np.array([tone(36,.05,1),tone(38.2,.05,2)])+loopn(160,420,.012)*lf(2,0)**2; l=layer(mach,.35,.05,(0,8,16)); C+=np.array([l,np.roll(l,700)])
vs=whisper(pitch(full,.5)); l=layer(vs[::-1],1,.025,(2,13)); C+=np.array([l,np.roll(l,2500)]); save('bed2',np.clip(C*1.9,-1,1),80)
# 白熱灯のかすかな唸り(2秒ループ)
n=2*SR;t=np.arange(n)/SR; z=sum(np.sin(2*np.pi*100*k*t+k*k)/k**1.9 for k in range(1,9)); save('hum',norm(z,.4),48)
# ひぐらし。窓の外、数匹がずれて鳴く(24秒ループ)
n=T*SR; o=np.zeros((2,n)); r=np.random.default_rng(12)
for at,f0,g,pn in((.6,4350,1.,.15),(5.2,4100,.55,.05),(9.1,4480,.8,.3),(13.4,4230,.45,.1),(16.3,4390,.95,.2),(20.5,4060,.5,.08)):
    d=4.1; m=int(d*SR); u=np.arange(m)/SR; rate=9.2-1.1*u/d*2; ph=np.cumsum(rate)/SR; w=ph%1; env=np.exp(-((w-.35)/.17)**2)*np.clip(u/.7,0,1)*np.clip((d-u)/1.6,0,1); f=f0*(1-.05*w-.035*u/d); s=np.sin(2*np.pi*np.cumsum(f)/SR)+.28*np.sin(4*np.pi*np.cumsum(f)/SR+.4); s*=env*(1+.25*np.sin(2*np.pi*95*u)); ir=r.normal(size=int(1.6*SR))*np.exp(-np.arange(int(1.6*SR))/SR*3.4); q=fftconvolve(s,ir); s=np.r_[s,np.zeros(len(q)-m)]*.5+.5*q/np.abs(q).max(); k=(int(at*SR)+np.arange(len(s)))%n; np.add.at(o[0],k,s*g); np.add.at(o[1],(k+300)%n,s*g*pn)
o=bp(o,1200,7000); save('cicada',o/np.abs(o).max()*.5,64)
print(sum(os.path.getsize(f) for f in glob.glob(OUT+'/*.mp3'))/1e6,'MB')
