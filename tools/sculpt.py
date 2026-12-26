"""存在・手・前を歩く人物をSDFで彫刻し、マーチングキューブでメッシュ化する。"""
import numpy as np,sys,os
from skimage.measure import marching_cubes
import fast_simplification as fs
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
from scipy.ndimage import map_coordinates,gaussian_filter
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
A=lambda *a:np.array(a,float); ln=lambda v:np.sqrt((v**2).sum(-1))
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def cap(p,a,b,r0,r1):
    pa=p-a; ba=b-a; h=np.clip((pa@ba)/(ba@ba),0,1); return ln(pa-h[...,None]*ba)-(r0+(r1-r0)*h)
def ell(p,c,r): q=(p-c)/r; k=ln(q); return k*(k-1)/np.maximum(ln(q/np.array(r)),1e-6)
_g=np.random.default_rng(3); _n=gaussian_filter(_g.normal(size=(64,64,64)),1.3,mode='wrap'); _n/=_n.std()
def noise(p,f): return map_coordinates(_n,np.moveaxis(p*f*8,-1,0).reshape(3,-1),order=1,mode='grid-wrap').reshape(p.shape[:-1])
def mesh(f,lo,hi,res,tris,name,color=None,ao=.25):
    ax=[np.arange(l,h+res,res) for l,h in zip(lo,hi)]; P=np.stack(np.meshgrid(*ax,indexing='ij'),-1); d=f(P); v,t,_,_=marching_cubes(d,0); v=v*res+np.array([a[0] for a in ax]); t=t[:,::-1]
    if len(t)>tris: v,t=fs.simplify(v.astype('f4'),t.astype('i4'),1-tris/len(t)); v=v.astype(float)
    e=res*.8; n=np.stack([f(v+np.eye(3)[i]*e)-f(v-np.eye(3)[i]*e) for i in range(3)],-1); n/=ln(n)[:,None]+1e-9
    g=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); 
    if (g*n[t[:,0]]).sum()<0: t=t[:,::-1]
    sc=rs.EmbreeScene(); TriangleMesh(sc,v[t].astype('f4')); occ=np.zeros(len(v)); r=np.random.default_rng(1); K=64
    for _ in range(K):
        w=r.normal(size=v.shape); w/=ln(w)[:,None]; w=w+n; w/=ln(w)[:,None]+1e-6; h=sc.run((v+n*res).astype('f4'),w.astype('f4'),dists=np.full(len(v),ao,'f4'),query='OCCLUDED'); occ+=(h!=-1) if h.dtype!=bool else h
    a=1-occ/K; c=np.ones((len(v),3)) if color is None else color(v,n); np.savez(f'{OUT}/{name}.npz',v=v,n=n,c=np.c_[c,a],idx=t); print(name,len(v),len(t),flush=True)
# ---- 手。手首が原点、指は+Y、掌は+Z。長すぎる指、余計な節。 k=開いた指の本数
FB=[(-.034,.098,.0),(-.013,.108,.0),(.010,.106,.0),(.032,.094,.0)]; FL=[.112,.132,.126,.098]; ORD=[1,2,3,4,0]   # 0=親指
def hand(p,k,curl=None,spread=1.,scale=1.55,fa=.16):
    p=p/scale; d=cap(p,A(0,-fa,-.004),A(0,-.01,0),.021,.0235); d=smin(d,cap(p,A(-.012,.0,0),A(-.03,.09,0),.017,.0135),.02)
    for x in(-.012,.010,.030): d=smin(d,cap(p,A(x*.5,.005,0),A(x,.092,0),.0165,.0125),.016)
    d=smin(d,ell(p,A(.026,.03,.010),(.016,.034,.013)),.012); d=smin(d,ell(p,A(-.024,.035,.012),(.019,.036,.014)),.012)   # 掌の膨らみ
    d=smax(d,-(ell(p,A(.002,.055,.026),(.022,.034,.014))),.012)
    def finger(b,dir0,side,L,c,r):
        q=A(*b); dr=dir0/np.linalg.norm(dir0); seg=[.44,.31,.25]; o=9e9; rr=[r,r*.86,r*.76,r*.62]
        for j in range(3):
            a=c[j]; f=np.array([0,0,1.]); dr=dr*np.cos(a)+np.cross(np.cross(dr,f),dr)*np.sin(a) if j<9 else dr; dr/=np.linalg.norm(dr)
            e=q+dr*L*seg[j]; o=smin(o,cap(p,q,e,rr[j],rr[j+1]),.004); o=smin(o,ln(p-e)-rr[j+1]*1.13,.005) if j<2 else o; q=e
        return o
    for i in range(4):
        op=(i+1) in ORD[:k] if curl is None else True; bx=FB[i]; sp=(i-1.5)*-.09*spread; dr0=A(-sp,1,0) if op else A(-sp*.2,1,0)
        cc=([.10,.10,.12] if op else [1.35,1.62,1.1]) if curl is None else curl
        d=smin(d,finger(bx,A(dr0[0]*(1),1,0) if False else A((i-1.5)*.085*spread*(1 if op else .2),1,0),1,FL[i]*(1. if op else .82),cc,.0098),.010)
    op=5<=k if curl is None else True
    d=smin(d,finger((-.030,.028,.006),A(-1,.75,.25) if op else A(.15,.9,.9),1,.105,[.0,.12,.15] if op else [.5,.75,.5],.0118),.014)
    d=d+.0007*noise(p,34)+.0004*noise(p,70)
    # 腱と爪
    for x,_,_ in FB: d=smin(d,cap(p,A(x*.45,.02,-.0135),A(x,.09,-.0105),.0028,.0028),.006)
    return d*scale
def skinc(v,n):
    t=np.clip((v[:,1]/1.55-.10)/.13,0,1); a=A(.74,.70,.65); b=A(.43,.27,.25); m=(t**2*.75)[:,None]; c=a*(1-m)+b*m; return c*(1+.08*noise(v,9)[:,None])
lo,hi=(-.24,-.24,-.12),(.2,.42,.22)
def hands():
    for k in range(6): mesh(lambda p:hand(p,k,fa=.035),lo,hi,.0042,3600,f'hand{k}',skinc,.08)
    mesh(lambda p:hand(p,5,[.16,.24,.22],.75),lo,hi,.0036,7000,'handcover',skinc,.08)       # 目を覆う手
    mesh(lambda p:hand(p,5,[.55,.75,.5],.5),lo,hi,.0042,3600,'handgrip',skinc,.08)           # 縁を掴む手
# ---- 存在。+Zが背中側(プレイヤーに見える面)
def neckpts(): return A(0,1.84,.02),A(.0,2.0,-.10),A(.01,2.07,-.24)
def body(p):
    x,y,z=np.moveaxis(p,-1,0); th=np.arctan2(z,x); h=np.clip((1.9-y)/1.75,0,1)
    w=.155+.10*np.exp(-((y-1.66)/.16)**2)+.075*h**2.2; dp=.105+.03*np.exp(-((y-1.5)/.25)**2)+.085*h**2; lean=.05*np.sin(y*1.7)-.02
    fold=.013*np.sin(th*9+y*1.1+1.3*np.sin(y*2.1))*(h**.6)+.008*np.sin(th*17-y*2.3)*h+.010*noise(p*A(1,.25,1),2.6)*(.3+h)
    q=np.stack([(x-lean)/w,(z-.03)/dp],-1); d=(ln(q)-1)*np.minimum(w,dp)+fold; d=smax(d,y-1.80,.10); d=smax(d,.10+.03*noise(p*A(1,.1,1),3)-y,.02)
    for s in(-1,1):
        sh=A(s*.225,1.70+(.035 if s<0 else -.02),.0); d=smin(d,ln(p-sh)-.085,.10); el=A(s*.33,1.23,.09); d=smin(d,cap(p,sh,el,.066,.050),.05); wr=A(s*.115,.84,.255); d=smin(d,cap(p,el,wr,.050,.043)+.006*np.sin(y*46+x*13),.035)
    for k,zz in enumerate(np.linspace(1.72,1.0,11)): d=smin(d,ln((p-A(.01*np.sin(k*1.1),zz,.136-.03*abs(k-3)/8))*A(1,.8,1))-.013,.034)   # 布越しの背骨
    d=smin(d,cap(p,A(0,1.74,.04),A(0,1.88,.0),.075,.062),.07)
    return d
clothc=lambda v,n:np.broadcast_to(A(.085,.082,.086),v.shape)*(1+.25*noise(v,1.5)[:,None])
def neck(p):
    a,b,c=neckpts(); d=smin(cap(p,a-A(0,.08,0),b,.050,.043),cap(p,b,c,.043,.044),.03)
    for t in np.linspace(0,1,6): q=a+(b-a)*t; d=smin(d,ln(p-q-A(0,.02,.043))-.0115,.018)
    return d
def feet(p):
    d=9e9
    for s in(-1,1):
        d=smin(d,cap(p,A(s*.085,.03,.02),A(s*.10,.022,-.19),.034,.027),.02); d=smin(d,ln(p-A(s*.083,.036,.045))-.038,.03); d=smin(d,cap(p,A(s*.083,.05,.02),A(s*.08,.24,.01),.029,.034),.025)
    return smax(d,-p[...,1]+.001,.006)
# 頭。+Zが顔。目のあった場所は、覆った指の形に凹んでいる
def head(p,mouth):
    x,y,z=np.moveaxis(p,-1,0); o=mouth; d=ell(p,A(0,.03,-.015),(.078,.114,.098)); d=smin(d,ell(p,A(0,-.045,.028),(.055,.062,.056)),.05); d=smin(d,ell(p,A(0,-.112-o*.040,.046),(.033,.026,.032)),.035)
    for s in(-1,1): d=smin(d,cap(p,A(s*.060,-.045,.005),A(s*.028,-.108-o*.036,.044),.017,.017),.022); d=smin(d,ell(p,A(s*.050,-.026,.048),(.021,.013,.024)),.022); d=smin(d,ell(p,A(s*.079,-.008,-.012),(.008,.027,.016)),.008); d=smax(d,-ell(p,A(s*.071,-.072,.052),(.018,.034,.022)),.022)
    d=smin(d,cap(p,A(0,.0,.080),A(0,-.030,.094),.0075,.0125),.016)
    for s in(-1,1): d=smax(d,-(ln(p-A(s*.0065,-.040,.097))-.0034),.004)
    for s in(-1,1):       # 左右から4本ずつ押し付けられた指の跡。肉がその形に固まっている
        for i in range(4):
            yy=.066-.0215*i-(.004 if s>0 else 0); r=.0118; c=np.minimum(cap(p,A(s*.100,yy+.012,-.012),A(s*.058,yy+.003,.060),r,r),cap(p,A(s*.058,yy+.003,.060),A(s*.006,yy-.004,.089),r,.0098)); d=smax(d,-c,.0045)
    if o: d=smax(d,-ell(p,A(0,-.094-o*.012,.088),(.0195,.008+.036*o,.060)),.009)
    else: d=smax(d,-cap(p,A(-.021,-.079,.087),A(.021,-.079,.087),.0032,.0032),.006); 
    d=smin(d,cap(p,A(0,-.07,-.035),A(0,-.21,-.05),.045,.043),.035)
    return d+.0004*noise(p,30)+.0003*noise(p,60)
def headc(v,n):
    c=np.broadcast_to(A(.77,.73,.68),v.shape).copy(); x,y,z=v.T
    g=np.clip(1.25-np.abs(y-.032)/.045,0,1)*np.clip((z+.01)/.05,0,1); c*=1-.45*g[:,None]*A(.6,1,.95)
    m=np.exp(-((x/.032)**2+((y+.09)/.045)**2))*(z>.05); inn=np.clip((.074-z)/.02,0,1)*(np.abs(x)<.03)*(y>-.17)*(y<-.05)*(z>.0); c*=(1-.45*m[:,None]*A(.4,1,1)); c*=1-.93*inn[:,None]
    return c*(1+.07*noise(v,14)[:,None])
def hair(p):   # 濡れて貼り付いた髪。後頭部から首へ
    x,y,z=np.moveaxis(p,-1,0); th=np.arctan2(x,-z); s=.0045*np.sin(th*31+3*np.sin(y*22))+.003*np.sin(th*57+y*30); d=ell(p,A(0,.034,-.02),(.087,.120,.104))+s; d=smin(d,ell(p,A(0,-.10,-.085),(.055,.15,.030))+s*.9,.05); d=smax(d,(z-.045)+.35*np.maximum(0,.08-y)+.004*np.sin(x*180),.012); return smax(d,-.235+.03*np.sin(x*120)-y,.02)
# ---- 前を歩く人(プレイヤー自身)。-Zが進行方向、背中は+Z
def mtorso(p):
    x,y,z=np.moveaxis(p,-1,0); th=np.arctan2(z,x); w=np.interp(y,[.72,.9,1.1,1.36,1.47],[.205,.19,.185,.215,.15]); dp=np.interp(y,[.72,1.,1.3,1.47],[.135,.125,.135,.09]); d=(ln(np.stack([x/w,z/dp],-1))-1)*np.minimum(w,dp)*.9; d=smax(d,y-1.45,.09); d=smax(d,.74-y,.02)
    d+=.006*np.sin(y*38+5*x+3*noise(p,1.5))*np.exp(-((y-.86)/.13)**2)+.006*noise(p,2.2); 
    for s in(-1,1):       # 上着の袖は胴と一体。右手は懐中電灯を構える
        sh=A(s*.178,1.385,0); el=A(s*.245,1.12,.03); hd=A(.17,1.08,-.25) if s>0 else A(-.255,.86,-.03); d=smin(d,cap(p,sh,el,.066,.054)+.005*np.sin(y*52),.035); d=smin(d,cap(p,el,hd,.054,.044)+.004*np.sin((y+z)*60),.03)
    d=smin(d,ell(p,A(0,1.43,.075),(.125,.055,.065))+.006*noise(p,3),.03); d=smax(d,-ell(p,A(0,1.49,.03),(.075,.04,.075)),.02); return smax(d,-(np.abs(y-.80)-.002+.0),.004) if False else d
def mhead(p):
    x,y,z=np.moveaxis(p,-1,0); d=ell(p,A(0,1.665,-.012),(.078,.108,.096)); d=smin(d,cap(p,A(0,1.45,0),A(0,1.60,-.005),.055,.05),.03); 
    for s in(-1,1): d=smin(d,ell(p,A(s*.081,1.655,-.005),(.009,.028,.017)),.006)
    hr=ell(p,A(0,1.685,.0),(.088,.108,.103))+.004*np.sin(np.arctan2(x,z)*26+y*40)+.004*noise(p,6); hr=smax(hr,1.60+.02*np.sin(x*60)-y,.02); hr=smax(hr,-z-.045-.5*(y-1.70),.02); return np.minimum(d,hr)
def mheadc(v,n):
    x,y,z=v.T; k=((ell(v,A(0,1.665,-.012),(.078,.108,.096))>.004)&(np.abs(x)<.0885)&(y>1.59)); c=np.where(k[:,None],A(.035,.03,.028),A(.42,.30,.24)); return c
def mthigh(p): return cap(p,A(0,0,0),A(0,-.42,0),.088,.062)+.004*noise(p,3)
def mshin(p):
    d=cap(p,A(0,0,0),A(0,-.36,.0),.064,.060)+.005*np.sin(p[...,1]*50+p[...,0]*9)*np.clip(-p[...,1]*2-.3,0,1); s=cap(p,A(0,-.41,.045),A(0,-.415,-.14),.043,.038); s=smax(s,-.452-p[...,1],.006); return smin(d,s,.012)
mshinc=lambda v,n:np.where((v[:,1]<-.375)[:,None],A(.05,.045,.04),A(.10,.10,.115))
jac=lambda v,n:np.broadcast_to(A(.16,.17,.15),v.shape)*(1+.12*noise(v,2)[:,None])
if __name__=='__main__':
    w=sys.argv[2]
    if w=='hands': hands()
    if w=='being':
        mesh(body,(-.55,.0,-.45),(.55,1.98,.45),.011,16000,'body',clothc,.35); mesh(neck,(-.12,1.7,-.4),(.12,2.2,.2),.006,2200,'neck',lambda v,n:np.broadcast_to(A(.70,.66,.61),v.shape),.1); mesh(feet,(-.2,-.01,-.3),(.2,.3,.15),.0065,2600,'feet',lambda v,n:np.broadcast_to(A(.62,.56,.52),v.shape),.15)
    if w=='head':
        for k,m in enumerate((0,1.15)): mesh(lambda p:head(p,m),(-.13,-.25,-.15),(.13,.17,.15),.0022,26000,f'head{k}',headc,.05)
        mesh(hair,(-.14,-.28,-.16),(.14,.18,.12),.0036,7000,'hair',lambda v,n:np.broadcast_to(A(.022,.02,.02),v.shape),.05)
    if w=='man':
        mesh(mtorso,(-.36,.65,-.34),(.36,1.6,.25),.008,9000,'mtorso',jac,.25); mesh(mhead,(-.14,1.42,-.16),(.14,1.85,.16),.005,5000,'mhead',mheadc,.1)
        mesh(mthigh,(-.13,-.52,-.13),(.13,.12,.13),.009,1600,'mthigh',lambda v,n:np.broadcast_to(A(.10,.10,.115),v.shape),.1); mesh(mshin,(-.1,-.48,-.22),(.1,.1,.14),.007,2400,'mshin',mshinc,.1)
