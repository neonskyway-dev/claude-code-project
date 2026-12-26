"""目の入っていない、だるまの顔。頭巾・顔(閉/開)・だるま人形と、筆で描いた顔のテクスチャ。"""
import sys,numpy as np; sys.argv=[sys.argv[0],sys.argv[1]]+sys.argv[2:]
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from sculpt import *
from PIL import Image,ImageDraw,ImageFilter
from scipy.spatial import cKDTree
def uvmesh(f,lo,hi,res,tris,name,uvf,col,ao=.2):
    mesh(f,lo,hi,res,tris,name,col,ao); p=f'{OUT}/{name}.npz'; g=dict(np.load(p)); g['uv']=uvf(g['v'],g['n']); np.savez(p,**g)
W2=lambda v,n:np.ones((len(v),3))
# ---- 顔。+Zが正面、半径約.15。胡粉を塗った張り子
def face(p,o):
    x,y,z=np.moveaxis(p,-1,0); d=ell(p,A(0,.0,0),(.135,.168,.125)); d=smin(d,ell(p,A(0,-.085-o*.03,.03),(.085,.075+.03*o,.085)),.05)
    for s in(-1,1):
        d=smin(d,cap(p,A(s*.018,.050,.115),A(s*.095,.062,.080),.017,.012),.030)           # 眉の隆起
        d=smin(d,ell(p,A(s*.056,.008,.092),(.040,.040,.032)),.010)                         # 見開いた、空の目
        d=smin(d,ell(p,A(s*.078,-.065,.070),(.034,.032,.030)),.035); d=smax(d,-ell(p,A(s*.030,-.052,.135),(.010,.030,.012)),.014)
    d=smin(d,cap(p,A(0,.035,.116),A(0,-.030,.142),.010,.016),.018)
    for s in(-1,1): d=smin(d,ell(p,A(s*.015,-.034,.132),(.011,.009,.011)),.008); d=smax(d,-(ln(p-A(s*.008,-.043,.141))-.0035),.004)
    if o: d=smax(d,-ell(p,A(0,-.112,.11),(.046,.056,.085)),.010); 
    else: d=smax(d,-cap(p,A(-.040,-.094,.121),A(.040,-.094,.121),.0045,.0045),.010); d=smin(d,cap(p,A(-.020,-.108,.112),A(.020,-.108,.112),.009,.009),.012)
    if o:           # 口から走る割れ
        r=np.random.default_rng(8)
        for a in r.uniform(0,6.28,9): e=A(np.cos(a)*.075,-.105+np.sin(a)*.085,.0); q=A(np.cos(a)*.04,-.105+np.sin(a)*.045,.0); pp=p*A(1,1,0); d=np.where(z>.0,smax(d,-(cap(pp,q,e+A(*r.normal(0,.008,2),0),.0028,.0006)+np.clip(.02-0*z,0,0)),.002),d)
    return d+.0005*noise(p,18)
def hood(p):
    x,y,z=np.moveaxis(p,-1,0); th=np.arctan2(x,-z); fo=.0045*np.sin(th*7+2.5*np.sin(y*13))+.006*noise(p*A(1,.5,1),2.4)
    d=ell(p,A(0,.02,-.025),(.186,.215,.180)); d=smin(d,ell(p,A(0,-.20,-.02),(.195,.13,.165)),.09)+fo*(1+np.clip(-y*5,0,1.4)); inn=smin(ell(p,A(0,.01,.0),(.150,.182,.150)),ell(p,A(0,-.10,.06),(.105,.10,.14)),.05); d=smax(d,-inn,.012)
    hole=ell(p*A(1,1,.4),A(0,-.034,.07),(.128,.188,.075))+.004*np.sin(np.arctan2(y,x)*5); d=np.where(z>-.02,smax(d,-hole,.016),d)
    sh=ell(p,A(0,.02,-.025),(.178,.207,.172)); d=np.where(z>.02,smin(d,np.hypot(hole,sh)-.013,.008),d)
    return smax(d,-.30+.012*np.sin(th*6)-y,.02)
def cuff(p):   # 袖口。手首のまわり
    x,y,z=np.moveaxis(p,-1,0); r=np.hypot(x*.92,z); th=np.arctan2(x,z); h=np.clip((y+.24)/.24,0,1); w=.062+.040*h**1.6+.006*h*np.sin(th*5+y*24); d=np.abs(r-w)-.006; return smax(smax(d,y-.0-.008*np.sin(th*3),.008),-.24-y,.01)
fuv=lambda v,n:np.stack([.5+v[:,0]/.36,.5-v[:,1]/.42],-1)
red=lambda k:(lambda v,n:np.broadcast_to(A(.40,.022,.014)*k,v.shape)*(1+.10*noise(v,3)[:,None]))
# ---- だるま人形。高さ約.34。u=前後2面、左半分=正面 右半分=背面
def doll(p):
    x,y,z=np.moveaxis(p,-1,0); d=ell(p,A(0,.135,0),(.150,.135,.135)); d=smin(d,ell(p,A(0,.235,.004),(.118,.105,.112)),.07); f=ell(p,A(0,.225,.075),(.086,.080,.062)); fr=np.hypot(x/.090,(y-.225)/.076)
    d=np.where(z>0,d+.010*(lambda q:q*q*(3-2*q))(np.clip((1.06-fr)/.30,0,1)),d); d=np.where(z>0,smin(d,cap(p,A(0,.236,.094),A(0,.216,.110),.007,.011),.012),d)
    for s in(-1,1): d=np.where(z>0,smin(d,ell(p,A(s*.036,.232,.088),(.024,.024,.018)),.008),d)
    return smax(d,-y+.004,.01)+.0006*noise(p,9)
def duv(v,n): b=v[:,2]<-.002; u=np.clip(.5+v[:,0]/.33,0.01,.99)*.5; return np.stack([np.where(b,u+.5,u),np.clip(1-v[:,1]/.345,0,1)],-1)
# ---- 筆。点列に沿って太さの変わる円を置く
def brush(im,pts,ws,col,rough=.0,seed=0):
    r=np.random.default_rng(seed); pts=np.array(pts,float); t=np.linspace(0,1,len(pts)); T=np.linspace(0,1,700); from scipy.interpolate import PchipInterpolator as PI; P=PI(t,pts)(T); w=np.interp(T,np.linspace(0,1,len(ws)),ws); d=ImageDraw.Draw(im)
    for (x,y),k in zip(P,w): k*=1+rough*r.normal(); d.ellipse((x-k,y-k,x+k,y+k),fill=col)
def crackle(S,n,seed,wd):
    r=np.random.default_rng(seed); q=r.random((n,2))*S; yy,xx=np.mgrid[0:S,0:S]; j=gaussian_filter(r.normal(size=(S,S)),9)*9*9; j2=gaussian_filter(r.normal(size=(S,S)),9)*81; d,_=cKDTree(q).query(np.stack([xx+j,yy+j2],-1).reshape(-1,2),k=2); return np.clip(1-(d[:,1]-d[:,0]).reshape(S,S)/wd,0,1)
def paint(S,X,Y,k,eye=False,mouth=False):
    """X,Y: 顔座標(m)→画素。k: 太さの倍率"""
    im=Image.new('L',(S,S),0); rd=Image.new('L',(S,S),0); gd=Image.new('L',(S,S),0); P=lambda l,s=1:[(X(s*x),Y(y)) for x,y in l]
    for s in(-1,1):
        e=[(np.cos(a)*.0385*s+s*.056,.010+np.sin(a)*.0385) for a in np.linspace(.4,2*np.pi+.5,24)]; brush(im,P(e),np.array([2.5,8,6.5,9,7,3])*k,255,.02,1)
        brush(im,P([(.012,.052),(.035,.075),(.070,.088),(.105,.074),(.122,.044),(.116,.030)],s),np.array([4,15,21,19,9,1.5])*k,255,.03,2)     # 眉=鶴
        for i,(a,b) in enumerate((((.060,.098),(.085,.112)),((.082,.092),(.108,.098)),((.100,.076),(.124,.070)))): brush(im,P([a,b],s),np.array([7,1])*k,255,.03,3)
        for i in range(4): brush(im,P([(.050+.012*i,-.050-.006*i),(.078+.010*i,-.066-.014*i),(.092+.006*i,-.098-.016*i),(.078+.004*i,-.122-.014*i)],s),np.array([2,7-i,5,1])*k,255,.04,5+i)    # 髭=亀
        brush(gd,P([(.128,.09),(.136,.0),(.120,-.09),(.07,-.15)],s),np.array([2,5,5,2])*k,255,.04,3)
        brush(rd,P([(.022,-.012),(.014,.010),(.010,.036)],s),np.array([4,3,1])*k,110,.03,4)
    if not mouth: brush(rd,P([(-.044,-.090),(-.02,-.096),(0,-.093),(.02,-.096),(.044,-.090)]),np.array([2,9,7,9,2])*k,255,.02,6); brush(im,P([(-.050,-.088),(0,-.0945),(.050,-.088)]),np.array([2,2.6,2])*k,255,.02,7)
    if eye:      # 片目だけが、入っている
        d=ImageDraw.Draw(im); q=X(.056),Y(.010); R=.027*(X(1)-X(0)); d.ellipse((q[0]-R,q[1]-R,q[0]+R,q[1]+R),fill=255); r=np.random.default_rng(4)
        for x,l in((.040,.10),(.050,.16),(.057,.07),(.068,.13),(.074,.05)): brush(im,P([(x,-.005),(x+r.normal(0,.002),-.01-l*.5),(x+r.normal(0,.003),-.01-l)]),np.array([5,3,2.4])*k,235,.05,9)
    return [np.array(q)/255. for q in(im,rd,gd)]
def tex(S,out,eye,mouth):
    im,rd,gd=paint(S,lambda x:(.5+x/.36)*S,lambda y:(.5-y/.42)*S,S/1024*1.0,eye,mouth); r=np.random.default_rng(6); n1=gaussian_filter(r.normal(size=(S,S)),S/22);n1/=n1.std(); n2=gaussian_filter(r.normal(size=(S,S)),S/200);n2/=n2.std(); cr=np.maximum(crackle(S,260,1,2.2)*.75,crackle(S,38,2,3.4)); cr*=np.clip(.45+.5*n1,0,1)
    c=np.array([.88,.845,.77])[None,None]*(1+.045*n1+.02*n2)[...,None]; c=c*(1-(.30*np.clip(n1-.3,0,1))[...,None]*np.array([.25,.45,.7]))
    ink=np.clip(im*(1.1+.06*n2)-.35*(np.abs(cr)>.3),0,1); wr=np.clip(.97+.10*n2,0,1)
    for m,col in((gd,(.55,.38,.14)),(rd*wr,(.62,.05,.035)),(ink*wr,(.035,.028,.026))): c=c*(1-m[...,None])+np.array(col)*m[...,None]
    c*=1-.72*cr[...,None]*np.array([.75,.9,1.]); Image.fromarray((np.clip(c,0,1)*255).astype('u1')).save(out)
def dolltex(S,out):
    im,rd,gd=paint(S,lambda x:(.5+x/.63/.33*.33/.33*1.0)*S if False else S*.5+x*.64/.33*S,lambda y:S*(1-.226/.345)-(y)*.64/.345*S,S/1024*1.75); r=np.random.default_rng(9); yy,xx=np.mgrid[0:S,0:S]/S; X=(xx-.5)*.33; Y=(1-yy)*.345; n1=gaussian_filter(r.normal(size=(S,S)),S/20);n1/=n1.std(); n2=gaussian_filter(r.normal(size=(S,S)),S/220);n2/=n2.std()
    base=np.array([.46,.035,.024])[None,None]*(1+.10*n1+.03*n2)[...,None]; face_=np.clip((1-np.hypot(X/.086,(Y-.225)/.074)+.0)*28,0,1); white=np.array([.90,.86,.77])*(1+.03*n1)[...,None]
    g=Image.new('L',(S,S),0); q=lambda l,s:[(S*(.5+s*x/.33),S*(1-y/.345)) for x,y in l]
    for s in(-1,1):
        for i in range(4): brush(g,q([(.012+.022*i,.135-.004*i),(.020+.027*i,.09),(.012+.022*i,.045+.004*i)],s),np.array([3,9,2])*S/512,255,.03,i)
        brush(g,q([(.10,.24),(.118,.19),(.125,.13)],s),np.array([2,6,2])*S/512,255,.03,3)
    gd2=np.array(g)/255.; back=base.copy(); c=base*(1-gd2[...,None])+np.array([.66,.46,.16])*gd2[...,None]; rim=np.clip(1-np.abs(np.hypot(X/.090,(Y-.225)/.078)-1)*14,0,1)[...,None]; c=c*(1-rim)+np.array([.66,.46,.16])*rim; c=c*(1-face_[...,None])+white*face_[...,None]
    for m,col in((rd,(.62,.05,.035)),(im,(.035,.028,.026))): m=m*face_; c=c*(1-m[...,None])+np.array(col)*m[...,None]
    a=np.concatenate([c,back],1); ch=np.clip(gaussian_filter(r.normal(size=a.shape[:2]),7)*34-1.9,0,.6); a=a*(1-ch[...,None])+np.array([.55,.47,.36])*ch[...,None]; a*=(1-.5*np.clip(.10-np.tile(Y,(1,2)),0,.1)/.1)[...,None]; Image.fromarray((np.clip(a,0,1)*255).astype('u1')).resize((1024,512),Image.LANCZOS).save(out)
tex(1024,OUT+'/face0.png',0,0); tex(1024,OUT+'/face1.png',1,1); dolltex(1024,OUT+'/daruma.png')
def fcol1(v,n): i=np.clip((.095-v[:,2])/.03,0,1)*(np.hypot(v[:,0]/.05,(v[:,1]+.108)/.062)<1.02); return np.ones((len(v),3))*(1-.97*i[:,None])
lo,hi=(-.16,-.23,-.15),(.16,.20,.18)
uvmesh(lambda p:face(p,0),lo,hi,.0032,15000,'head0',fuv,W2,.06); uvmesh(lambda p:face(p,1.),lo,hi,.0032,17000,'head1',fuv,fcol1,.06)
mesh(hood,(-.26,-.34,-.26),(.26,.28,.22),.0052,15000,'hood',red(.62),.12); mesh(cuff,(-.14,-.26,-.14),(.14,.03,.14),.005,2600,'cuff',red(.85),.08)
uvmesh(doll,(-.18,-.01,-.17),(.18,.37,.17),.0036,8000,'daruma',duv,W2,.12)
