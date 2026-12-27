"""灯具1灯ごとの放射照度(直接光+相互反射)をEmbreeで計算。実行時に灯の明るさを掛けて合成する。"""
import sys,os,numpy as np; sys.path.insert(0,os.path.dirname(__file__))
from corridor import *; from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
from scipy.ndimage import gaussian_filter
from scipy.interpolate import RegularGridInterpolator
OUT=os.environ.get('BAKE_OUT','bake'); os.makedirs(OUT,exist_ok=True); SPP=int(os.environ.get('SPP',56)); D=range(-3,4)
def texels(g):
    S=g['S'];P=np.zeros((S,S,3));N=np.zeros((S,S,3));mask=np.zeros((S,S),bool);A=np.zeros((S,S));cid=np.full((S,S),-1)
    for c,((X,Y,w,h,t),p) in enumerate(zip(g['charts'],g['m'].p)):
        gu,gv=np.linspace(0,1,p[0].shape[1]),np.linspace(0,1,p[0].shape[0]); s,q=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,h)); u,v=(q,s) if t else (s,q)
        pt=np.stack([v,u],-1); e=1e-3+(1-2e-3)*pt; P[Y:Y+h,X:X+w]=RegularGridInterpolator((gv,gu),p[0])(e); n=RegularGridInterpolator((gv,gu),p[1])(e); N[Y:Y+h,X:X+w]=n/np.linalg.norm(n,axis=-1,keepdims=True)
        mask[Y:Y+h,X:X+w]=1; A[Y:Y+h,X:X+w]=ALB[p[3]]; cid[Y:Y+h,X:X+w]=c
    return P,N,mask,A,cid
def basis(n):
    a=np.where(np.abs(n[:,:1])>.9,[[0,1,0]],[[1,0,0]]); t=np.cross(n,a); t/=np.linalg.norm(t,axis=1)[:,None]; return t,np.cross(n,t)
def place(name,v,j):
    """隣のモジュール(j=何個先か)を置く。角の先は右へ折れ、教室は2個ぶんの長さがある"""
    v=np.asarray(v,float)
    if name=='K' and j>0: return np.stack([2.5+L*(j-1)-v[...,2],v[...,1],-2.5+v[...,0]],-1)
    if name=='R' and j>0: j+=1
    return v+np.array([0,0,-L*j])
def lamps(name,d):
    c=[np.array([0,2.46,-2.5])]
    if name=='R' and d==0: c+=[np.array([0,2.46,-7.5]),np.array([-3.5,2.46,-2.5]),np.array([-3.5,2.46,-7.5])]
    return [place(name,q,d) for q in c]
def bake(name,EA=None):
    gA=finish(mod('A'),512); g=finish(mod(name)) if name!='A' else finish(mod('A')); rng=np.random.default_rng(5)
    if EA is None and name!='A': EA=np.load(f'{OUT}/A.npy')
    gA=finish(mod('A')); tris=[];owner=[];prim=[]
    for j in range(-4,5):
        q=g if j==0 else gA; keep=~np.isin(q['mat'][q['idx'][:,0]],(EMIT,GLASS)); I=q['idx'][keep]; tris.append(place(name,q['v'],j)[I]); owner.append(np.full(len(I),j)); prim.append(np.where(keep)[0])
    tris=np.concatenate(tris).astype('f4');owner=np.concatenate(owner);prim=np.concatenate(prim); sc=rs.EmbreeScene(); TriangleMesh(sc,tris)
    P,N,mask,A,cid=texels(g); S=g['S']; p=P[mask];n=N[mask]; K=len(p); E=np.zeros((8,K)); o=(p+n*.004).astype('f4'); NS=20
    for di,d in enumerate(D):
        for s,lp in [(s,lp) for lp in lamps(name,d) for s in range(NS)]:
            u_=rng.normal(size=(K,3)); u_/=np.linalg.norm(u_,axis=1)[:,None]; q=lp+u_*.045; w=q-p; r=np.linalg.norm(w,axis=1); w/=r[:,None]
            c=np.maximum(0,(w*n).sum(1)); em=1.; L0=c*em/np.maximum(r*r,.01); f=L0>1e-6
            if f.any():
                h=sc.run(o[f],w[f].astype('f4'),dists=(r[f]-.012).astype('f4'),query='OCCLUDED'); vis=np.zeros(K); vis[f]=(h==-1) if h.dtype!=bool else ~h; E[di]+=L0*vis/NS
    # 窓: 空からの拡散光は最終値に残し、西日の直射は跳ね返りの光源としてだけ使う(直射は実行時に解析的に描く)
    t0,b0=basis(n); NW=256
    for s in range(NW):
        u1,u2=(rng.random(K)+s)/NW,rng.random(K); r=np.sqrt(u1);ph=6.28318*u2; w=t0*(r*np.cos(ph))[:,None]+b0*(r*np.sin(ph))[:,None]+n*np.sqrt(1-u1)[:,None]; h=sc.run(o,w.astype('f4')); E[7]+=((h<0)&(w[:,0]<0))*(.35+.65*np.clip(1-np.abs(w[:,1]),0,1))/NW
    sd=np.array([-1,.6,.18]); sd/=np.linalg.norm(sd); h=sc.run(o,np.broadcast_to(sd,o.shape).astype('f4')); sun=np.maximum(0,n@sd)*(h<0)*7.
    direct=E.copy(); EXTRA=np.zeros_like(E); EXTRA[7]=sun
    def tomap(e): im=np.zeros((8,S,S)); im[:,mask]=e; return im
    lm={'M':(g['lm'],g['idx'],g['mat']),'A':(gA['lm'],gA['idx'],gA['mat'])}; t,b=basis(n); alb=np.zeros(20); 
    for k,v in ALB.items(): alb[k]=v
    ind=np.zeros_like(E)
    for it in range(3):
        cur=tomap(direct+ind+(EXTRA if 1 else 0)); acc=np.zeros((8,K)); a_=cur if name=='A' else EA
        for s in range(SPP):
            u1,u2=(rng.random(K)+s)/SPP,rng.random(K); r=np.sqrt(u1);ph=6.28318*u2; w=t*(r*np.cos(ph))[:,None]+b*(r*np.sin(ph))[:,None]+n*np.sqrt(1-u1)[:,None]
            h=sc.run(o,w.astype('f4'),output=1); pid=h['primID']; ok=pid>=0; pi=pid[ok]; ow=owner[pi]; tr=prim[pi]; uu,vv=h['u'][ok],h['v'][ok]; res=np.zeros((8,ok.sum()))
            for own in(True,False):
                f=(ow==0) if own else (ow!=0); f&=True
                if not f.any(): continue
                l,ix,mt=lm['M' if own else 'A']; T=ix[tr[f]]; c=l[T[:,0]]*(1-uu[f]-vv[f])[:,None]+l[T[:,1]]*uu[f][:,None]+l[T[:,2]]*vv[f][:,None]; px=np.clip((c*S).astype(int),0,S-1); al=alb[mt[T[:,0]]]; src=cur if own else a_
                for di,d in enumerate(D):
                    k=d-ow[f]+3; kk=(k>=0)&(k<7); v=np.zeros(f.sum()); v[kk]=src[k[kk],px[kk,1],px[kk,0]]; tmp=res[di]; tmp[f]=v*al
                tmp=res[7]; tmp[f]=src[7,px[:,1],px[:,0]]*al
            acc[:,ok]+=res/SPP
        ind=acc
        # チャート内でのみ平滑化
        im=tomap(ind); w=np.zeros((S,S))
        for X,Y,cw,ch,_ in g['charts']:
            for d in range(8): im[d,Y:Y+ch,X:X+cw]=gaussian_filter(im[d,Y:Y+ch,X:X+cw],2.2 if it==2 else 1.2,mode='nearest')
        ind=im[:,mask]; print(name,it,ind.mean(),direct.mean(),flush=True)
    im=tomap(direct)
    for X,Y,cw,ch,_ in g['charts']:
        if min(cw,ch)>12:
            for d in range(8): im[d,Y:Y+ch,X:X+cw]=gaussian_filter(im[d,Y:Y+ch,X:X+cw],1.5,mode='nearest')
    direct=im[:,mask]; full=tomap(direct+ind); 
    if name=='A': np.save(f'{OUT}/A.npy',tomap(direct+ind+EXTRA).astype('f4'))
    # 余白を外側へ伸ばす
    from scipy.ndimage import distance_transform_edt
    ii=distance_transform_edt(~mask,return_distances=False,return_indices=True); full=full[:,ii[0],ii[1]]
    ch=np.stack([full[3],full[2],full[4],full[0]+full[1]+full[5]+full[6],full[7]]); np.save(f'{OUT}/lm_{name}.npy',ch.astype('f4'))
    np.savez(f'{OUT}/geo_{name}.npz',**{k:g[k] for k in('v','n','uv','lm','mat','idx')}); print(name,'verts',len(g['v']),'tris',len(g['idx']),'texels',K)
bake(sys.argv[1])
