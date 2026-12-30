"""前を歩く人の頭まわり。目にかかる前髪・目玉・詰襟・釦を足し、顔の凹凸に影を入れる。
使い方: python manhead.py <作業フォルダ>  (geo/mhead_base.npz, geo2/mtorso.npz → geo2/mhead, mhair, mcollar, mtrim)"""
import numpy as np,sys
from scipy.spatial import cKDTree
W=sys.argv[1]; d=np.load(W+'/geo/mhead_base.npz'); v,n,c,idx=d['v'],d['n'],d['c'].copy(),d['idx']; r=np.random.default_rng(5); nm=lambda a:a/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-9)
x,y,z=v.T; front=z<-.06; g=lambda px,py,sx,sy:np.exp(-((np.abs(x)-px)/sx)**2-((y-py)/sy)**2)*front
sk=c[:,0]>.1; k=1-.72*g(.032,1.646,.026,.018)-.30*g(.030,1.626,.020,.009)-.35*g(.062,1.59,.022,.040); k*=1-.35*np.clip((y-1.655)/.05,0,1); k*=1-.55*np.clip((1.545-y)/.05,0,1)
lip=np.exp(-(x/.026)**4-((y-1.578)/.009)**2)*front; col=np.where(sk[:,None],np.array([.40,.31,.265]),c[:,:3]); col=np.where(sk[:,None],col*k[:,None]*(1-lip[:,None]*np.array([.42,.62,.60])),col); c[:,:3]=col; c[~sk,3]*=.25; c[~sk,:3]=[.008,.007,.007]
th=np.arctan2(x,-(z+.022)); lim=1.488*np.maximum(np.cos(th),0)**2+1.523*np.maximum(-np.cos(th),0)**2+1.518*np.sin(th)**2; low=y<lim; ix2=idx[~low[idx].all(1)]      # 襟の中に隠れる首は省く
np.savez(W+'/geo2/mhead.npz',v=v,n=n,c=c,idx=ix2)
# 髪: 頭皮から生やした細い帯。重力で下り、頭の形に沿う。前髪は目に掛かる
T=cKDTree(v); top=y.max(); C=np.array([0,1.675,-.035]); crown=np.array([0,top,.005]); V,N,K,I=[],[],[],[]; m=0
def strand(p,L,fr,w,off):
    global m
    q=p.copy(); P=[];NN=[]; S=7
    for s in range(S+1):
        i=T.query(q,4)[1]; sn=nm(n[i].mean(0)); sp=v[i].mean(0); h=(q-sp)@sn; o=off+.004*np.sin(s/S*np.pi)
        if h<o or not fr or s<3: q=q+sn*(o-h)
        P.append(q.copy()); NN.append(nm(.65*sn+.35*nm(q-C)))
        dn=np.array([0,-1.,0]); out=nm((q-crown)*[1,.15,1]); g_=nm(out*np.clip(1.15-s*.45,0,1)+dn*min(1,.25+s*.35)); t=nm(g_-sn*(g_@sn)*(0 if fr and s>=3 else 1)) 
        q=q+t*L/S
    P,NN=np.array(P),np.array(NN); t=nm(np.gradient(P,axis=0)); b=nm(np.cross(t,NN)); u=np.linspace(0,1,S+1); ww=w*np.minimum(1,(1-u)*2.2+.12)[:,None]; sh=r.uniform(.6,1.3)
    for e in(-1,1): V.append(P+b*ww*e); N.append(nm(NN+b*.35*e)); K.append(np.c_[np.outer(np.full(S+1,sh),[.020,.017,.016]),np.full(S+1,.95)*np.linspace(.75,1,S+1)])
    for s in range(S): a,b0,c0,d0=m+s,m+s+1,m+S+1+s,m+S+2+s; I.extend([[a,b0,c0],[b0,d0,c0]])
    m+=2*(S+1)
hair=np.where((d['c'][:,0]<.1)&(y>1.665))[0]
for i in r.choice(hair,430,replace=True):
    p=v[i]+r.normal(0,.004,3); a=np.arctan2(p[0],-(p[2]+.035)); fr=abs(a)<.95 and p[1]>1.70; strand(p,(r.uniform(.090,.135) if fr else r.uniform(.07,.12)),fr,r.uniform(.0035,.0070),r.uniform(.010,.019))
for i in range(300):      # つむじ
    a=r.uniform(-np.pi,np.pi); q=r.uniform(.0,.050); p=np.array([q*np.sin(a),0,-.012-q*np.cos(a)]); p[1]=v[T.query([p[0],1.78,p[2]])[1]][1]; strand(p,r.uniform(.07,.11),False,r.uniform(.004,.0075),r.uniform(.010,.016))
for j in range(74):      # 前髪
    a=r.uniform(-1.05,1.05); p=np.array([.062*np.sin(a),0,-.035-.075*np.cos(a)]); p[1]=v[T.query([p[0],1.76,p[2]])[1]][1]; e=r.choice([0,1],p=[.75,.25]); strand(p,r.uniform(.092,.124)+.022*e-.012*(abs(a-.25)<.15),True,r.uniform(.0030,.0062),r.uniform(.011,.017))
np.savez(W+'/geo2/mhair.npz',v=np.concatenate(V),n=np.concatenate(N),c=np.concatenate(K),idx=np.array(I))
# 詰襟
J=np.load(W+'/geo2/mtorso.npz')['v']; A=np.linspace(0,2*np.pi,49); ca=np.cos(A); fr_,bk,sd=np.maximum(ca,0)**2,np.maximum(-ca,0)**2,np.sin(A)**2; dirs=np.c_[np.sin(A),np.zeros(49),-ca]
def ring(rx,zf,zb,yf,yb,ys): zb+=.012; z0,rz=(zf+zb)/2,(zb-zf)/2; return np.c_[rx*np.sin(A),yf*fr_+yb*bk+ys*sd,z0-rz*ca]     # 横の半径, 前後のz, 前/後/横の高さ
rs=[ring(.112,-.120,.082,1.452,1.480,1.500),ring(.100,-.108,.064,1.470,1.502,1.516),ring(.080,-.098,.050,1.484,1.512,1.520),ring(.071,-.093,.045,1.512,1.546,1.540),ring(.068,-.090,.042,1.514,1.548,1.542),ring(.067,-.089,.041,1.49,1.525,1.52)]
def loft(rs,cl):
    P=np.stack(rs); k,mn,_=P.shape; du=np.gradient(P,axis=1); dv=np.gradient(P,axis=0); q=nm(np.cross(du,dv)); s=np.sign((q[1]*dirs).sum(-1).mean()); q*=s; ii=[]
    for a in range(k-1):
        for b in range(mn-1): e=a*mn+b; t=[[e,e+mn,e+1],[e+1,e+mn,e+mn+1]]; ii+=t if s>0 else [u[::-1] for u in t]
    return P.reshape(-1,3),q.reshape(-1,3),np.c_[np.broadcast_to(cl,(k*mn,3)),np.full(k*mn,.9)],np.array(ii)
a=loft(rs,[.10,.105,.13]); tr=np.cross(a[0][a[3][:,1]]-a[0][a[3][:,0]],a[0][a[3][:,2]]-a[0][a[3][:,0]]); bad=(tr*a[1][a[3][:,0]]).sum(1)<0; a[3][bad]=a[3][bad][:,::-1]
np.savez(W+'/geo2/mcollar.npz',v=a[0],n=a[1],c=a[2],idx=a[3])
# 白い替え襟・釦・目玉
B=[loft([ring(.0695,-.0915,.0435,1.510,1.544,1.538),ring(.0692,-.0912,.0432,1.5165,1.5505,1.5445),ring(.0665,-.0885,.0405,1.5165,1.5505,1.5445),ring(.0665,-.0885,.0405,1.49,1.525,1.52)],[.42,.41,.38])]
def ball(o,R,cf,nu=12,nv=8,sc=(1,1,1)):
    th=np.linspace(0,2*np.pi,nu+1); ph=np.linspace(0,np.pi,nv+1); P=np.array([[np.sin(q)*np.cos(t),np.sin(q)*np.sin(t),-np.cos(q)] for q in ph for t in th]); ii=[]
    for a in range(nv):
        for b in range(nu): e=a*(nu+1)+b; ii+=[[e,e+nu+1,e+1],[e+1,e+nu+1,e+nu+2]]
    ii=np.array(ii); nn=nm(P/np.array(sc)); Q=P*np.array(sc)*R+o; f=np.cross(Q[ii[:,1]]-Q[ii[:,0]],Q[ii[:,2]]-Q[ii[:,0]]); b_=(f*nn[ii].mean(1)).sum(1)<0; ii[b_]=ii[b_][:,::-1]; return Q,nn,np.array([cf(p) for p in P]),ii
iris=lambda p:np.array([.012,.008,.007,1]) if p[2]<-.90 else np.array([.34,.31,.28,.8])
for s in(-1,1): B.append(ball(np.array([s*.0315,1.6425,-.1318]),.0132,iris,20,16))
for yy in(1.425,1.335,1.245,1.155,1.065): f=J[(np.abs(J[:,0])<.03)&(np.abs(J[:,1]-yy)<.03)&(J[:,2]<-.03)]; B.append(ball(np.array([0,yy,f[:,2].min()-.001]),.0095,lambda p:np.array([.34,.23,.07,1]),10,6,(1,1,.55)))
def save(k,B):
    o=np.cumsum([0]+[len(a[0]) for a in B]); np.savez(f'{W}/geo2/{k}.npz',v=np.concatenate([a[0] for a in B]),n=np.concatenate([a[1] for a in B]),c=np.concatenate([a[2] for a in B]),idx=np.concatenate([a[3]+q for a,q in zip(B,o)]))
save('meye',B[1:3]); save('mtrim',B[:1]+B[3:]); print('hair',m,len(I))
