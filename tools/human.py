"""MakeHuman(CC0)の人体を、骨の重みで姿勢づけして手・人物を切り出す。Blender(bpy)で細分割と布シミュレーションを行う。
使い方: python human.py <dl/mh> <出力geo> hands|man|robe"""
import bpy,json,sys,os,numpy as np
MH,OUT,W=sys.argv[1:4]; os.makedirs(OUT,exist_ok=True)
A=lambda *a:np.array(a,float); nrm=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True)
def load():
    V,F,G=[],[],[];g=''
    for l in open(MH+'/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '): F.append([int(x.split('/')[0])-1 for x in l.split()[1:]]); G.append(g)
    V=np.array(V)
    for t,k in TG:
        for l in open(f'{MH}/{t}.target'):
            q=l.split()
            if len(q)==4 and q[0][0]!='#': V[int(q[0])]+=k*np.array([float(x) for x in q[1:]])
    return V*.1,F,np.array(G)
TG=[('asian-male-young',1.),('universal-male-young-averagemuscle-averageweight',1.)]
V,F,G=load(); SK=json.load(open(MH+'/default.mhskel')); WT=json.load(open(MH+'/default_weights.mhw'))['weights']; J={k:V[v].mean(0) for k,v in SK['joints'].items()}
head=lambda b:J[SK['bones'][b]['head']]; tail=lambda b:J[SK['bones'][b]['tail']]
def rot(ax,a): ax=nrm(np.asarray(ax,float)); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def pose(R):
    """R: 骨名→その骨の付け根まわりの回転(静止姿勢の世界軸)"""
    M={}
    def mat(b):
        if b in M: return M[b]
        p=SK['bones'][b]['parent']; P=mat(p) if p else np.eye(4); L=np.eye(4)
        if b in R: h=head(b); L[:3,:3]=R[b]; L[:3,3]=h-R[b]@h
        M[b]=P@L; return M[b]
    acc=np.zeros((len(V),4,4)); s=np.zeros(len(V))
    for b,w in WT.items():
        if b not in SK['bones']: continue
        w=np.array(w); i=w[:,0].astype(int); acc[i]+=w[:,1,None,None]*mat(b); s[i]+=w[:,1]
    k=s>1e-6; acc[k]/=s[k][:,None,None]; acc[~k]=np.eye(4); vh=np.c_[V,np.ones(len(V))]; return np.einsum('nij,nj->ni',acc,vh)[:,:3],mat
def sub(faces): i=np.unique(np.concatenate([np.array(f) for f in faces])); m={a:k for k,a in enumerate(i)}; return i,[[m[a] for a in f] for f in faces]
def newmesh(v,f,name='m'):
    me=bpy.data.meshes.new(name); me.from_pydata(v.tolist(),[],f); me.update(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o
def ev(o):
    d=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(d); m=e.to_mesh(); m.calc_loop_triangles(); v=np.empty(len(m.vertices)*3); m.vertices.foreach_get('co',v); n=np.empty(len(m.vertices)*3); m.vertices.foreach_get('normal',n); t=np.empty(len(m.loop_triangles)*3,int); m.loop_triangles.foreach_get('vertices',t); return v.reshape(-1,3),n.reshape(-1,3),t.reshape(-1,3)
def ao(v,n,t,dist,K=64):
    from mathutils.bvhtree import BVHTree; from mathutils import Vector
    b=BVHTree.FromPolygons(v.tolist(),t.tolist()); r=np.random.default_rng(1); D=nrm(r.normal(size=(K,3))); o=np.zeros(len(v))
    for i in range(len(v)):
        p=Vector(v[i]+n[i]*.0015)
        for d in D:
            w=d+n[i]
            if b.ray_cast(p,Vector(w).normalized(),dist)[0] is not None: o[i]+=1
    return 1-o/K
def out(name,v,n,t,c,dist,K=48):
    np.savez(f'{OUT}/{name}.npz',v=v,n=n,c=np.c_[c,ao(v,n,t,dist,K)],idx=t); print(name,len(v),len(t),v.min(0).round(3),v.max(0).round(3),flush=True)
def smooth(v,f,lv,tris):
    o=newmesh(v,f); s=o.modifiers.new('s','SUBSURF'); s.levels=lv; d=o.modifiers.new('d','DECIMATE'); 
    for p in o.data.polygons: p.use_smooth=True
    n0=sum(len(q)-2 for q in f)*4**lv; d.ratio=min(1,tris/n0); return ev(o)
def fingeruv(v,bn):
    """u: 付け根0→関節1,2→先3(掌は-1) / v: 指の幅を±1とした横の位置"""
    best=np.full(len(v),9.); uv=np.zeros((len(v),2)); 
    for b in bn:
        tipd=((v-b[3])@nrm(b[3]-b[2])); 
        for j in range(3):
            d=b[j+1]-b[j]; L=np.linalg.norm(d); d=d/L; s=(v-b[j])@d/L; lo=-.25 if j==0 else 0; sc_=np.clip(s,lo,1.25 if j==2 else 1); r=v-b[j]-np.outer(sc_*L,d); D=np.linalg.norm(r,axis=1); k=(D<best)&(D<.028); X=nrm(np.cross(d,A(0,0,1)))
            best[k]=D[k]; uv[k,0]=j+sc_[k]; uv[k,1]=(r[k]@X)/.0125
    uv[best>8.5,0]=-1; return uv
if W=='hands':
    S='L'; wr=head('wrist.'+S); fb=[f'finger{i}-{j}.{S}' for i in range(1,6) for j in(1,2,3)]
    Y=nrm(head(f'finger3-1.{S}')-wr); side=head(f'finger2-1.{S}')-head(f'finger5-1.{S}'); Z=nrm(np.cross(Y,side)); tip=tail(f'finger3-3.{S}')
    if Z@(tip-head(f'finger3-1.{S}')-Y*((tip-head(f'finger3-1.{S}'))@Y))<0: Z=-Z          # 掌の側へ曲がっているはず
    X=np.cross(Y,Z); B=np.stack([X,Y,Z]); flip=(B@(head(f'finger1-2.{S}')-wr))[0]>0; print('flip',flip,'len',np.linalg.norm(tip-wr))
    arm={b for b in SK['bones'] if b.endswith('.'+S) and (b.startswith(('finger','metacarpal','wrist')))}; w=np.zeros(len(V))
    for b in arm: q=np.array(WT.get(b,[]) or np.zeros((0,2))); w[q[:,0].astype(int)]+=q[:,1]
    rel=(V-wr)@Y; body=[f for f,g in zip(F,G) if g=='body' and all(np.linalg.norm(V[a]-wr)<.30 for a in f)]
    keep=[f for f in body if min(rel[a] for a in f)>-.10 and (max(w[a] for a in f)>.3 or np.linalg.norm((V[f].mean(0)-wr)-((V[f].mean(0)-wr)@Y)*Y)<.065)]
    ids,fs=sub(keep)
    def hand(name,curl,spread,thumb,sc=1.72,tris=5200,longer=1.16):
        R={}
        for i in range(2,6):
            c=curl[i-2]; ax=X
            for j in(1,2,3): R[f'finger{i}-{j}.{S}']=rot(ax,c[j-1])@(rot(Z,spread*(i-3.4)*(1 if not flip else -1)*-1) if j==1 else np.eye(3))
        td=nrm(tail(f'finger1-3.{S}')-head(f'finger1-1.{S}')); ta=nrm(np.cross(td,Z))
        for j in(1,2,3): R[f'finger1-{j}.{S}']=rot(ta,thumb[j-1])@(rot(Y,thumb[3]) if j==1 else np.eye(3))
        P,mt=pose(R); q=(P[ids]-wr)@B.T
        bn=[]          # 指の骨(姿勢後)。節の皺と爪の位置決めに使う
        for i in range(1,6):
            m=[mt(f'finger{i}-{j}.{S}') for j in(1,2,3)]; pt=[m[j]@np.r_[head(f'finger{i}-{j+1}.{S}'),1] for j in range(3)]+[m[2]@np.r_[tail(f'finger{i}-3.{S}'),1]]; bn.append([(x[:3]-wr)@B.T for x in pt])
        bn=np.array(bn)
        if flip: bn[...,0]*=-1
        if flip: q[:,0]*=-1
        f=[a[::-1] for a in fs] if flip else fs
        yb=.075; k=np.clip((q[:,1]-yb)/.03,0,1); k=k*(1 if name in('handcover','handwrap') else np.clip((.065-q[:,2])/.03,0,1)); q[:,1]+=(q[:,1]-yb)*(longer-1)*k; q*=sc
        kb=np.clip((bn[...,1]-yb)/.03,0,1); bn[...,1]+=(bn[...,1]-yb)*(longer-1)*kb; bn*=sc
        v,n,t=smooth(q,f,2,tris)
        if name[4:].isdigit(): t=t[(v[t][:,:,1]>-.062).all(1)]; u,i=np.unique(t,return_inverse=True); v,n,t=v[u],n[u],i.reshape(-1,3)
        h=v[:,1]/sc; tipk=np.clip((h-.135)/.045,0,1)**1.5; c=A(.80,.765,.70)*(1-tipk[:,None])+A(.36,.05,.035)*tipk[:,None]; out(name,v,n,t,c,.08)
        if name in('handcover','handwrap'): z=dict(np.load(f'{OUT}/{name}.npz')); np.savez(f'{OUT}/{name}.npz',**z,uv=fingeruv(v,bn))
    op=[.02,.04,.03]; cl=[1.25,1.55,.9]; order=[2,3,4,5]
    for k in range(6):
        cu=[op if (i-1)<=k else cl for i in order]; hand(f'hand{k}',cu,.09 if k>1 else .02,[0,0,0,0] if k==5 else [.35,.55,.7,0],tris=2600)
    hand('handwrap',[[.34,.52,.42],[.36,.54,.44],[.38,.56,.46],[.42,.60,.50]],-.035,[.02,.05,.10,0],1.36,7000,1.42)      # 指を閉じ、顔に沿って丸めた手
    hand('handcover',[[.06,.10,.12]]*4,.075,[0,.05,.1,0],1.36,11000,1.42); hand('handgrip',[[.5,.75,.45],[.55,.75,.5],[.58,.75,.5],[.6,.8,.5]],.05,[.1,.2,.2,0],1.55,4600)
if W=='man':
    e=lambda s:'.'+s; X0=A(1,0,0);Y0=A(0,1,0);Z0=A(0,0,1)
    def aim(b0,b1,to): d=nrm(head(b1)-head(b0)); to=nrm(A(*to)); ax=np.cross(d,to); s=np.linalg.norm(ax); return rot(ax,np.arctan2(s,d@to))
    R={}; ua=aim('upperarm01.R','lowerarm01.R',(-.22,-1,-.08)); R['upperarm01.R']=ua       # 右腕: 懐中電灯
    d=nrm(ua@(head('wrist.R')-head('lowerarm01.R'))); to=nrm(A(.16,-.12,1.)); ax=np.cross(d,to); Q=rot(ax,np.arctan2(np.linalg.norm(ax),d@to)); R['lowerarm01.R']=ua.T@Q@ua
    ul=aim('upperarm01.L','lowerarm01.L',(.20,-1,.0)); R['upperarm01.L']=ul; d=nrm(ul@(head('wrist.L')-head('lowerarm01.L'))); to=nrm(A(.05,-1,.22)); ax=np.cross(d,to); R['lowerarm01.L']=ul.T@rot(ax,np.arctan2(np.linalg.norm(ax),d@to))@ul
    for s in 'LR':      # 指を軽く握る
        wr=head('wrist.'+s); Y=nrm(head(f'finger3-1.{s}')-wr); Zp=nrm(np.cross(Y,head(f'finger2-1.{s}')-head(f'finger5-1.{s}'))); tp=tail(f'finger3-3.{s}')-head(f'finger3-1.{s}'); Zp=Zp if Zp@tp>0 else -Zp; ax=np.cross(Y,Zp)
        for i in range(2,6):
            for j,a in((1,.95),(2,1.15),(3,.7)): R[f'finger{i}-{j}.{s}']=rot(ax,a*(1. if s=='R' else .35))
    P,mat=pose(R); gy=V[[a for f,g in zip(F,G) if g=='body' for a in f]][:,1].min(); P[:,1]-=gy; H=P[[a for f,g in zip(F,G) if g=='body' for a in f]][:,1].max(); k=1.76/H; P*=k; P[:,[0,2]]*=-1; body=[f for f,g in zip(F,G) if g=='body']; c=np.array([P[f].mean(0) for f in body]); print('H',H,'wristR',((mat('wrist.R')@np.r_[head('wrist.R'),1])[:3]-A(0,gy,0))*k*A(-1,1,-1))
    wt=np.zeros((len(V),2))
    for b,q in WT.items():
        q=np.array(q)
        if not len(q): continue
        if b.startswith(('finger','metacarpal','wrist')): wt[q[:,0].astype(int),0]+=q[:,1]
        if b.startswith(('head','neck','jaw','oris','oculi','orbic','levator','special','tempor','risor','tongue','eye')): wt[q[:,0].astype(int),1]+=q[:,1]
    hnd=np.array([wt[f,0].mean() for f in body]); hed=np.array([wt[f,1].mean() for f in body])
    # 上着: 体をふくらませた布を落として皺を作る
    jf=[f for f,a,b,cc in zip(body,hnd,hed,c) if a<.35 and b<.55 and cc[1]>.885]; ids,fs=sub(jf); o=newmesh(P[ids],fs,'jk'); vn=np.empty(len(ids)*3); o.data.vertices.foreach_get('normal',vn); vn=vn.reshape(-1,3); q=P[ids]+vn*.020; q[:,1]=np.where(q[:,1]<.95,q[:,1]-.05*np.clip((.95-q[:,1])/.08,0,1),q[:,1]); o.data.vertices.foreach_set('co',q.ravel()); o.data.update()
    col=newmesh(P,body,'col'); col.modifiers.new('c','COLLISION'); col.collision.thickness_outer=.006
    s=o.modifiers.new('s','SUBSURF'); s.levels=2; g=o.vertex_groups.new(name='pin'); 
    for i,p in enumerate(q): 
        nk=np.clip((p[1]-1.42)/.05,0,1)*(abs(p[0])<.12); g.add([i],float(nk),'ADD')
    cm=o.modifiers.new('cl','CLOTH'); cs=cm.settings; cs.vertex_group_mass='pin'; cs.quality=8; cs.mass=.5; cs.tension_stiffness=25; cs.compression_stiffness=12; cs.shear_stiffness=8; cs.bending_stiffness=.6; cs.use_dynamic_mesh=False; cm.collision_settings.distance_min=.006; cs.shrink_min=-.035
    sc=bpy.context.scene; sc.gravity=(0,-9.8,0); sc.frame_start=1; sc.frame_end=45; cm.point_cache.frame_end=45
    for fr in range(1,46): sc.frame_set(fr)
    so=o.modifiers.new('so','SOLIDIFY'); so.thickness=.008; so.offset=1; so.use_rim_only=True; d=o.modifiers.new('d','DECIMATE'); d.ratio=.10
    v,n,t=ev(o); out('mtorso',v,n,t,np.broadcast_to(A(.10,.105,.13),v.shape)*(1-.0*v[:,:1]),.12)
    hf=[f for f,a,b,cc in zip(body,hnd,hed,c) if b>.35 and cc[1]>1.36]; ids,fs=sub(hf); v,n,t=smooth(P[ids],fs,1,9000)
    x,y,z=v.T; top=v[:,1].max(); hl=(y>top-.095+.035*np.clip(z*12+.2,-1,1)*0)&(z>-.075); hl|=(z>.0)&(y>top-.215)&(np.abs(x)<.075); hl|=(y>top-.055); r=np.random.default_rng(2); v2=v+n*np.where(hl,.012+.004*np.sin(np.arctan2(x,z)*40+y*90),0)[:,None]
    out('mhead',v2,n,t,np.where(hl[:,None],A(.022,.02,.02),A(.46,.33,.26)),.08)
    hf=[f for f,a in zip(body,hnd) if a>.12]; ids,fs=sub(hf); v,n,t=smooth(P[ids],fs,1,3000); out('mhands',v,n,t,np.broadcast_to(A(.44,.31,.25),v.shape),.05)
if W=='robe':
    # だるまの緋の衣。円錐の布を、後ろ手に組んだ体へ落とす。+Zが背中(プレイヤー側)
    def uv(c,r,seg=32):
        u=np.linspace(0,2*np.pi,seg+1)[:-1]; p=np.linspace(-np.pi/2,np.pi/2,18); v=np.array([[c[0]+r[0]*np.cos(q)*np.cos(a),c[1]+r[1]*np.sin(q),c[2]+r[2]*np.cos(q)*np.sin(a)] for q in p for a in u]); f=[[i*seg+j,(i+1)*seg+j,(i+1)*seg+(j+1)%seg,i*seg+(j+1)%seg] for i in range(17) for j in range(seg)]; return v,f
    def capv(a,b,ra,rb): 
        vs,fs,k=[],[],0
        for t in np.linspace(0,1,7): v,f=uv(A(*a)*(1-t)+A(*b)*t,(ra*(1-t)+rb*t,)*3,16); vs.append(v); fs+=[[i+k for i in q] for q in f]; k+=len(v)
        return np.concatenate(vs),fs
    parts=[uv((0,1.55,0),(.235,.20,.15)),uv((0,1.1,.0),(.19,.55,.145)),uv((0,.45,-.01),(.21,.62,.17))]
    for s in(-1,1): parts+=[capv((s*.20,1.60,0),(s*.335,1.20,.10),.085,.075),capv((s*.335,1.20,.10),(s*.125,.90,.20),.075,.062)]
    vs,fs,k=[],[],0
    for v,f in parts: vs.append(v); fs+=[[i+k for i in q] for q in f]; k+=len(v)
    col=newmesh(np.concatenate(vs),fs,'col'); col.modifiers.new('c','COLLISION'); col.collision.thickness_outer=.012; col.collision.cloth_friction=12
    fl=newmesh(A((-3,0,-3),(-3,0,3),(3,0,3),(3,0,-3)),[[0,1,2,3]],'fl'); fl.modifiers.new('c','COLLISION'); fl.collision.thickness_outer=.006; fl.collision.cloth_friction=30
    NA,NS=200,110; Sg=np.linspace(0,1.86,NS); th=np.linspace(0,2*np.pi,NA+1)[:-1]; ang=np.where(Sg<.24,.62,1.02); r=.085+np.r_[0,np.cumsum(np.diff(Sg)*np.sin(np.pi/2*np.interp(Sg[1:],[0,.2,.32,1.86],[.80,.72,.40,.36])))]; y=1.80-np.r_[0,np.cumsum(np.diff(Sg)*np.cos(np.pi/2*np.interp(Sg[1:],[0,.2,.32,1.86],[.80,.72,.40,.36])))]
    v=np.array([[r[i]*np.cos(a)*(1.12),y[i],r[i]*np.sin(a)] for i in range(NS) for a in th]); v+=np.random.default_rng(3).normal(0,.0015,v.shape); f=[[i*NA+j,(i+1)*NA+j,(i+1)*NA+(j+1)%NA,i*NA+(j+1)%NA] for i in range(NS-1) for j in range(NA)]
    o=newmesh(v,f,'robe'); g=o.vertex_groups.new(name='pin'); g.add(list(range(NA*3)),1.,'ADD'); cm=o.modifiers.new('cl','CLOTH'); cs=cm.settings; cs.vertex_group_mass='pin'; cs.quality=8; cs.mass=.35; cs.tension_stiffness=40; cs.compression_stiffness=40; cs.shear_stiffness=20; cs.bending_stiffness=6.; cs.air_damping=2; cm.collision_settings.distance_min=.010; cm.collision_settings.use_self_collision=True; cm.collision_settings.self_distance_min=.008
    sc=bpy.context.scene; sc.gravity=(0,-9.8,0); sc.frame_start=1; sc.frame_end=110; cm.point_cache.frame_end=110
    for fr in range(1,111): sc.frame_set(fr)
    sm=o.modifiers.new('sm','SMOOTH'); sm.iterations=2; sm.factor=.4; v,n,t=ev(o); s=np.repeat(Sg,NA); a=np.tile(th,NS); L=o.modifiers.new('d','DECIMATE'); 
    c=np.broadcast_to(A(.40,.022,.014),v.shape).copy(); gold=A(.50,.33,.11)
    # 褪せた金泥の筋: 裾と、背から脇へ流れる太い筆筋
    w=lambda d,k:np.clip(1.4-np.abs(d)/k,0,1)[:,None]
    g=np.maximum(w(s-1.70,.016),w(s-1.63,.007)); b=np.abs(((a-np.pi/2+np.pi)%(2*np.pi))-np.pi)
    for q,wd in((.95,.022),(1.12,.030),(1.29,.022)): g=np.maximum(g,w(s-(q-.30*np.cos(b*1.0)**2*1.0+.36*(b/1.6)**2),wd*.7)*np.clip((1.9-b)/.3,0,1)[:,None]*np.clip((b-.0)/.05,0,1)[:,None])
    c=c*(1-g)+gold*g; c*=(1-.55*np.clip((s-1.55)/.3,0,1))[:,None]
    np.savez(f'{OUT}/_robe_raw.npz',v=v,n=n,c=c,idx=t); out('body',v,n,t,c,.30,40)
