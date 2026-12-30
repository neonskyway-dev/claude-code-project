"""木造校舎の廊下モジュールの形状生成。左=窓、右=漆喰壁と教室。各モジュールは z=0..-5m、断面は共通なので任意の順に連結できる。"""
import numpy as np
L=5.0; HW=1.3
WALL,GLASS,FLOOR,WAINS,CEIL,TIMB,RUST,EMIT,BLACK,PIPE,STEEL,PAPER,BOARD,TIMBV,CLOTH,CORK,TILE,MIRROR,SHOE,SHOER=range(20)
ALB={WALL:.50,GLASS:.05,FLOOR:.20,WAINS:.19,CEIL:.22,TIMB:.13,TIMBV:.13,RUST:.18,EMIT:.8,BLACK:.02,PIPE:.5,STEEL:.35,PAPER:.6,BOARD:.06,CLOTH:.3,CORK:.25,TILE:.5,MIRROR:.1,SHOE:.5,SHOER:.2}
class M:
    def __init__(s): s.p=[]           # patches: (P[nv,nu,3],N[nv,nu,3],UV[nv,nu,2],mat,wm,hm)
    def grid(s,P,N,UV,mat,w,h): s.p.append((np.asarray(P,float),np.asarray(N,float),np.asarray(UV,float),mat,w,h))
    def quad(s,o,eu,ev,mat,n,step=.5,uvo=None):
        o,eu,ev,n=map(lambda a:np.asarray(a,float),(o,eu,ev,n)); w,h=np.linalg.norm(eu),np.linalg.norm(ev)
        if w<1e-4 or h<1e-4: return
        nu=max(1,round(w/step)) if abs(eu[2])>1e-6 else 1; nv=max(1,round(h/step)) if abs(ev[2])>1e-6 else 1
        u,v=np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1)); P=o+u[...,None]*eu+v[...,None]*ev
        a=np.argmax(np.abs(n)); UV=P[...,[2,1]] if a==0 else (P[...,[0,2]] if a==1 else P[...,[0,1]])
        s.grid(P,np.broadcast_to(n,P.shape),UV,mat,w,h)
    def box(s,a,b,mat,skip=''):
        a,b=np.minimum(a,b),np.maximum(a,b); d=b-a; X,Y,Z=np.diag(d)
        f={'-x':(a,Z,Y,(-1,0,0)),'+x':(a+X,Z,Y,(1,0,0)),'-y':(a,X,Z,(0,-1,0)),'+y':(a+Y,X,Z,(0,1,0)),'-z':(a,X,Y,(0,0,-1)),'+z':(a+Z,X,Y,(0,0,1))}
        for k,(o,u,v,n) in f.items():
            if k not in skip.split(','): s.quad(o,u,v,mat,n)
    def tube(s,pts,r,mat,ns=9):
        pts=np.asarray(pts,float); t=np.gradient(pts,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]
        up=np.array([0,1,0.]) if abs(t[0][1])<.9 else np.array([1,0,0.])
        a=np.cross(t,up); a/=np.linalg.norm(a,axis=1)[:,None]; b=np.cross(t,a)
        th=np.linspace(0,2*np.pi,ns+1); N=a[:,None]*np.cos(th)[None,:,None]+b[:,None]*np.sin(th)[None,:,None]
        P=pts[:,None]+N*r; ln=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]
        UV=np.stack(np.broadcast_arrays(th[None]*max(r,.05),ln[:,None]),-1); s.grid(P,N,UV,mat,2*np.pi*r,ln[-1])
    def cyl(s,p,q,r,mat,ns=9,step=.5):
        p,q=np.array(p,float),np.array(q,float); n=max(1,round(np.linalg.norm(q-p)/step)) if abs(q[2]-p[2])>.1 else 1
        s.tube(p+(q-p)*np.linspace(0,1,n+1)[:,None],r,mat,ns)
def rev(m,prof,c,mat,ns=16,yaw=0):
    """回転体。prof=[(r,y)..]"""
    pr=np.asarray(prof,float); th=np.linspace(0,2*np.pi,ns+1); d=np.gradient(pr,axis=0); n=np.stack([d[:,1],-d[:,0]],-1); n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
    P=np.stack([c[0]+pr[:,:1]*np.cos(th),c[1]+pr[:,1:]+0*th,c[2]+pr[:,:1]*np.sin(th)],-1); N=np.stack([n[:,:1]*np.cos(th),n[:,1:]+0*th,n[:,:1]*np.sin(th)],-1)
    ln=np.r_[0,np.cumsum(np.hypot(*np.diff(pr,axis=0).T))]; UV=np.stack(np.broadcast_arrays(th[None]*pr[:,0].max(),ln[:,None]),-1); m.grid(P,N,UV,mat,2*np.pi*pr[:,0].max(),ln[-1])
CE=2.78; Z0,Z1=-.07,-L+.07
def lwall(m,sx,parts):
    for a,b,y0,y1,mt in parts: m.quad((sx*HW,y0,a),(0,0,b-a),(0,y1-y0,0),mt,(-sx,0,0))
def strip(m,sx,a,b,y0,y1,d,mat=TIMB): m.box((sx*HW,y0,a),(sx*(HW-d),y1,b),mat,skip=('+x' if sx>0 else '-x'))
def plain(m,sx,holes=(),rail=True):
    """漆喰+腰板の壁。holes=[(z上端,z下端,高さ)]"""
    zs=[Z0]; segs=[]
    for a,b,h in holes: segs.append((zs[-1],a)); zs.append(b)
    segs.append((zs[-1],Z1))
    for a,b in segs:
        lwall(m,sx,[(a,b,0,.95,WAINS),(a,b,.95,CE,WALL)]); strip(m,sx,a,b,0,.10,.022); strip(m,sx,a,b,.93,.985,.03)
        if rail: strip(m,sx,a,b,2.20,2.265,.022)
    for a,b,h in holes: lwall(m,sx,[(a,b,h,CE,WALL)])
WB=(.88,2.02); WT=(2.12,2.52); GX=.045
def windows(m,sx=-1):
    lwall(m,sx,[(Z0,Z1,0,.84,WAINS),(Z0,Z1,2.58,CE,WALL)]); strip(m,sx,Z0,Z1,0,.10,.022); strip(m,sx,Z0,Z1,.835,.88,.055)
    def b(y0,y1,z0,z1,x0=0.,x1=.075,mt=TIMB): m.box((sx*(HW+x0),y0,z0),(sx*(HW+x1),y1,z1),mt)
    b(2.02,2.12,Z0,Z1); b(2.52,2.58,Z0,Z1)
    for z0,z1 in((Z0,-.12),(-2.43,-2.57),(-4.88,Z1)): b(.88,2.52,z0,z1,mt=TIMBV)
    for z0 in(-.12,-2.57):
        for (y0,y1),rows in((WB,3),(WT,1)):
            for k in range(1,4): w=.03 if k==2 else .011; z=z0-.5775*k; b(y0,y1,z+w,z-w,.015,.042,TIMBV)
            for z in(z0-.012,z0-2.31+.012): b(y0,y1,z+.012,z-.012,.015,.042,TIMBV)
            for k in range(1,rows): y=y0+(y1-y0)*k/rows; b(y-.011,y+.011,z0,z0-2.31,.017,.040)
            for y in(y0+.014,y1-.014): b(y-.014,y+.014,z0,z0-2.31,.015,.042)
            m.quad((sx*(HW+GX),y0,z0),(0,0,-2.31),(0,y1-y0,0),GLASS,(-sx,0,0))
def lamp(m,zc=-2.5,top=CE):
    m.cyl((0,2.56,zc),(0,top,zc),.006,BLACK,5); rev(m,[(.028,.17),(.034,.155),(.036,.12),(.075,.105),(.15,.06),(.195,.0)],(0,2.43,zc),PIPE,22); rev(m,[(.195,0),(.199,.004),(.195,.008)],(0,2.43,zc),STEEL,22)
    rev(m,[(.002,.0),(.022,.006),(.034,.03),(.030,.055),(.016,.08),(.014,.10)],(0,2.435,zc),EMIT,12)
def frame_ends(m,post=True):
    for z0,z1 in((0,Z0),(Z1,-L)):
        for sx in(-1,1): m.box((sx*(HW+.02),0,z0),(sx*(HW-.045),CE,z1),TIMBV)
        m.box((-HW,2.60,z0),(HW,CE,z1),TIMB,skip='+y')
def ceiling(m,a=Z0,b=Z1):
    m.quad((-HW,CE,a),(2*HW,0,0),(0,0,b-a),CEIL,(0,-1,0))
    for x in(-.87,-.43,0,.43,.87): m.box((x-.013,CE-.028,a),(x+.013,CE,b),TIMB,skip='+y')
    for z in(-1.3,-3.7):
        if b<z<a: m.box((-HW,CE-.02,z-.03),(HW,CE,z+.03),TIMB,skip='+y')
def shell(m,left='win',right='wall',lh=(),rh=(),ceil=True):
    m.quad((-HW,0,0),(2*HW,0,0),(0,0,-L),FLOOR,(0,1,0)); frame_ends(m)
    windows(m) if left=='win' else plain(m,-1,lh,not lh); plain(m,1,rh,not rh)
    if ceil: ceiling(m)
DOOR=(-1.6,-3.4,2.0)
def frame(m,sx,h,tr=True):
    a,b,t=h; x=sx*HW; p=.02
    for z0,z1 in((a,a-.05),(b+.05,b)): m.box((x-sx*p,0,z0),(x+sx*.14,2.52,z1),TIMBV)
    m.box((x-sx*p,t-.05,a),(x+sx*.14,t+.03,b),TIMB); m.box((x-sx*p,2.47,a),(x+sx*.14,2.53,b),TIMB); m.box((x-sx*.004,0,a),(x+sx*.14,.012,b),TIMB)
    if tr:
        for k in range(1,6): z=a+(b-a)*k/6; m.box((x+sx*.05,t+.03,z+.012),(x+sx*.08,2.47,z-.012),TIMBV)
def room(m,sx,h,d,w,win):
    """教室の内側。左側の教室には窓がある"""
    a,b,t=h; x0,x1=sx*(HW+.14),sx*(HW+d); za,zb=a+w,b-w; H=2.7
    m.quad((sx*HW,0,a),(sx*.14,0,0),(0,0,b-a),FLOOR,(0,1,0)); m.quad((x0,0,za),(x1-x0,0,0),(0,0,zb-za),FLOOR,(0,1,0)); m.quad((x0,H,za),(x1-x0,0,0),(0,0,zb-za),CEIL,(0,-1,0))
    for z,n in((za,-1),(zb,1)): m.quad((x0,0,z),(x1-x0,0,0),(0,.95,0),WAINS,(0,0,n)); m.quad((x0,.95,z),(x1-x0,0,0),(0,H-.95,0),WALL,(0,0,n))
    for q0,q1 in((za,a),(b,zb)): m.quad((x0,0,q0),(0,0,q1-q0),(0,H,0),WALL,(sx,0,0))
    if win:
        m.quad((x1,0,za),(0,0,zb-za),(0,.84,0),WAINS,(-sx,0,0)); m.quad((x1,2.3,za),(0,0,zb-za),(0,H-2.3,0),WALL,(-sx,0,0)); m.quad((x1,.84,za),(0,0,zb-za),(0,1.46,0),GLASS,(-sx,0,0))
        for k in range(8): z=za+(zb-za)*k/7; e=.05 if k%2==0 else .015; m.box((x1-sx*.05,.84,z-e),(x1,2.3,z+e),TIMBV)
        for y in(.84,1.3,1.78,2.27): m.box((x1-sx*.045,y,za),(x1,y+.03,zb),TIMB)
    else:
        m.quad((x1,0,za),(0,0,zb-za),(0,H,0),WALL,(-sx,0,0)); m.quad((x1-sx*.03,.95,za-.3),(0,0,zb-za+.6),(0,1.05,0),BOARD,(-sx,0,0))
        for y in(.90,2.0): m.box((x1-sx*.06,y,za-.25),(x1,y+.05,zb+.25),TIMB)
    rng=np.random.default_rng(int(d*10+sx))
    for ix in range(int((d-.9)/.95)):
        for z in np.arange(za-.55,zb+.4,-1.05): desk(m,x0+sx*(.75+ix*.95),z,rng.normal(0,.05))
def desk(m,x,z,j):
    m.box((x-.2,.62,z-.3+j),(x+.2,.645,z+.3+j),TIMB); m.box((x-.17,.50,z-.27+j),(x+.17,.515,z+.27+j),TIMB); m.box((x-.19,.5,z-.28+j),(x+.19,.62,z-.26+j),TIMB); m.box((x-.19,.5,z+.26+j),(x+.19,.62,z+.28+j),TIMB)
    for dx in(-.18,.18):
        for dz in(-.27,.27): m.box((x+dx-.016,0,z+dz-.016+j),(x+dx+.016,.62,z+dz+.016+j),TIMBV)
def paper(m,sx,z,y,w,h,k,rot,mat=PAPER,d=.012):
    c,s=np.cos(rot),np.sin(rot); q=np.array([[-w/2,-h/2],[w/2,-h/2],[-w/2,h/2],[w/2,h/2]])@np.array([[c,s],[-s,c]]); P=np.stack([np.full(4,sx*(HW-d)),y+q[:,1],z-sx*-q[:,0]],-1).reshape(2,2,3)
    u=np.array([[[k+.02,.0],[k+.98,0]],[[k+.02,1],[k+.98,1]]],float); m.grid(P,np.broadcast_to((-sx,0,0.),P.shape),u,mat,w,h)
def bag(m,x,z,y,s=1.):
    rev(m,[(.004,-.30*s),(.07*s,-.295*s),(.105*s,-.25*s),(.11*s,-.17*s),(.085*s,-.09*s),(.03*s,-.05*s),(.02*s,-.035*s),(.045*s,-.0*s)],(x,y,z),CLOTH,12); m.cyl((x,y-.04*s,z),(x+.05,y+.10,z),.004,CLOTH,4)
def rbox(m,c,s,rot,mat):
    """z軸まわりに傾けた板"""
    k=M(); k.box([-v/2 for v in s],[v/2 for v in s],mat); a,b=np.cos(rot),np.sin(rot); R=np.array([[a,-b,0],[b,a,0],[0,0,1]])
    for P,N,UV,mt,w,h in k.p: m.grid(P@R.T+c,np.asarray(N)@R.T,UV+np.array([c[1]*1.7,c[0]]),mt,w,h)
def seat(m,x,z,ry=0):
    """黒板(-z)を向いた机と椅子"""
    m.box((x-.30,.62,z-.20),(x+.30,.645,z+.20),TIMB); m.box((x-.27,.49,z-.17),(x+.27,.62,z+.17),TIMB)
    for dx in(-.27,.27):
        for dz in(-.16,.16): m.box((x+dx-.016,0,z+dz-.016),(x+dx+.016,.49,z+dz+.016),TIMBV,skip='-y,+y')
    q=z+.42; m.box((x-.18,.39,q-.17),(x+.18,.415,q+.17),TIMB); m.box((x-.18,.62,q+.155),(x+.18,.76,q+.175),TIMB)
    for dx in(-.165,.165):
        m.box((x+dx-.014,0,q-.165),(x+dx+.014,.39,q-.137),TIMBV,skip='-y,+y'); m.box((x+dx-.014,0,q+.15),(x+dx+.014,.78,q+.178),TIMBV,skip='-y')
def zwall(m,z,x0,x1,n,rail=True):
    """廊下を横切る向きの漆喰壁。n=±1 は法線の向き"""
    w=x1-x0; m.quad((x0,0,z),(w,0,0),(0,.95,0),WAINS,(0,0,n)); m.quad((x0,.95,z),(w,0,0),(0,CE-.95,0),WALL,(0,0,n))
    for y0,y1,d in((0,.10,.022),(.93,.985,.03),(2.20,2.265,.022)): m.box((x0,y0,z),(x1,y1,z+n*d),TIMB,skip='-z' if n>0 else '+z')
MW=.62
def shoe(m,x,y,z,sx,yaw,L=.255,W=.050):
    """踵を手前にした上履き。UV=(横, 縦)で、履き口・底・爪先の色は実行時に塗り分ける"""
    t=np.array([0,.004,.03,.12,.35,.58,.78,.93,1.]); w=W*np.array([.40,.42,.68,.80,.76,.92,1.,.78,.30]); h=np.array([0,.066,.076,.078,.066,.060,.046,.034,.016]); a=np.linspace(0,np.pi,9); A_,T_=np.meshgrid(a,np.arange(9))
    lx=t[T_]*L; lz=w[T_]*np.sign(np.cos(A_))*np.abs(np.cos(A_))**.6; ly=h[T_]*np.sin(A_)**.55
    P=np.stack([x+sx*(lx*np.cos(yaw)-lz*np.sin(yaw)),y+ly,z+lz*np.cos(yaw)+lx*np.sin(yaw)],-1); du=np.gradient(P,axis=1); dv=np.gradient(P,axis=0); N=np.cross(du,dv); N/=np.linalg.norm(N,axis=-1,keepdims=True)+1e-9; N*=np.sign(N[4,4,1]); N[:2]=N[:2]*.4+np.array([-sx,0,0])*.8; N/=np.linalg.norm(N,axis=-1,keepdims=True)
    m.grid(P,N,np.stack([A_/np.pi,t[T_]],-1),SHOE,.16,.25)
def lockers(m):
    """昇降口の下駄箱。両側に並ぶ。上履きは実行時に消せるよう別の材質"""
    h=(-.35,-4.65,2.1); d=.40; shell(m,'wall',lh=[h],rh=[h]); lamp(m); rng=np.random.default_rng(8); nc,nr=10,5; w=(h[0]-h[1])/nc; y0=.12; hh=(2.04-y0)/nr
    for sx in(-1,1):
        a,b=sx*(HW-.03),sx*(HW+d); m.quad((sx*(HW+d),0,h[0]),(0,0,h[1]-h[0]),(0,h[2],0),WAINS,(-sx,0,0)); m.box((a,0,h[0]),(b,y0,h[1]),TIMB,skip='-y'); m.box((sx*(HW-.05),2.04,h[0]+.03),(b,h[2],h[1]-.03),TIMB)
        for k in range(nc+1): z=h[0]-w*k; e=.022 if k in(0,nc//2,nc) else .011; m.box((a,y0,z+e),(b,2.04,z-e),TIMBV,skip='-y,+y')
        for k in range(1,nr): y=y0+hh*k; m.box((a,y-.011,h[0]),(b,y+.011,h[1]),TIMB)
        for c in range(nc):
            for r in range(nr):
                if rng.random()<.22: continue
                z=h[0]-w*(c+.5)+rng.normal(0,.018); y=y0+hh*r+.0112
                for q in(-1,1):
                    x=sx*(HW+.035+abs(rng.normal(0,.012))); shoe(m,x,y,z+q*.062,sx,rng.normal(0,.06))
def corner(m):
    """右へ折れる角。z=0 から入り x=2.5 へ抜ける。灯は角の中央"""
    m.quad((-HW,0,0),(2*HW,0,0),(0,0,-3.8),FLOOR,(0,1,0)); m.quad((HW,0,-1.2),(1.2,0,0),(0,0,-2.6),FLOOR,(0,1,0))
    m.quad((-HW,CE,0),(2*HW,0,0),(0,0,-3.8),CEIL,(0,-1,0)); m.quad((HW,CE,-1.2),(1.2,0,0),(0,0,-2.6),CEIL,(0,-1,0))
    for sx,b in((-1,-3.8),(1,-1.2)):
        lwall(m,sx,[(Z0,b,0,.95,WAINS),(Z0,b,.95,CE,WALL)]); strip(m,sx,Z0,b,0,.10,.022); strip(m,sx,Z0,b,.93,.985,.03); strip(m,sx,Z0,b,2.20,2.265,.022)
        m.box((sx*(HW+.02),0,0),(sx*(HW-.045),CE,Z0),TIMBV)
    zwall(m,-3.8,-HW,-MW,1); zwall(m,-3.8,MW,2.43,1); m.quad((-MW,2.12,-3.8),(2*MW,0,0),(0,CE-2.12,0),WALL,(0,0,1)); m.box((-MW,2.20,-3.8),(MW,2.265,-3.778),TIMB,skip='-z'); m.quad((-MW,0,-3.8),(2*MW,0,0),(0,.14,0),WAINS,(0,0,1)); zwall(m,-1.2,HW,2.43,-1)
    m.box((-HW,2.60,0),(HW,CE,Z0),TIMB,skip='+y'); m.box((2.43,2.60,-1.2),(2.5,CE,-3.8),TIMB,skip='+y')
    for z0,z1 in((-1.18,-1.245),(-3.755,-3.82)): m.box((2.43,0,z0),(2.5,CE,z1),TIMBV)
    m.box((HW-.045,0,-1.155),(HW+.05,CE,-1.245),TIMBV); m.box((-HW,0,-3.755),(-HW+.045,CE,-3.8),TIMBV)
    for x in(-.87,-.43,0,.43,.87): m.box((x-.013,CE-.028,Z0),(x+.013,CE,-3.8),TIMB,skip='+y')
    # 突き当たりの大鏡。鏡の面は実行時に抜いて、向こう側に反転した廊下を描く
    lamp(m); m.quad((-MW,.14,-3.77),(2*MW,0,0),(0,1.98,0),MIRROR,(0,0,1))
    for x0,x1 in((-MW-.07,-MW),(MW,MW+.07)): m.box((x0,.07,-3.80),(x1,2.19,-3.735),TIMBV)
    for y0,y1 in((.07,.14),(2.12,2.19)): m.box((-MW,y0,-3.80),(MW,y1,-3.735),TIMB)
RD=((-1.6,-2.9,2.0),(-7.2,-8.5,2.0)); RX=6.6
def classroom(m):
    """10mぶん(2スロット)。廊下は中央で板に塞がれ、左の教室を通って抜ける"""
    m.quad((-HW,0,0),(2*HW,0,0),(0,0,-2*L),FLOOR,(0,1,0))
    for o in(0,-L):
        k=M(); frame_ends(k); plain(k,1); ceiling(k); lamp(k); h=RD[0] if o==0 else tuple(v+L if i<2 else v for i,v in enumerate(RD[1])); plain(k,-1,[h],False); frame(k,-1,h)
        rev(k,[(.028,.17),(.034,.155),(.036,.12),(.075,.105),(.15,.06),(.195,.0)],(-3.5,2.43,-2.5),PIPE,22); k.cyl((-3.5,2.56,-2.5),(-3.5,2.72,-2.5),.006,BLACK,5); rev(k,[(.002,.0),(.022,.006),(.034,.03),(.030,.055),(.016,.08),(.014,.10)],(-3.5,2.435,-2.5),EMIT,12)
        for P,N,UV,mt,w,q in k.p: P=P+np.array([0,0,o]); m.grid(P,N,UV+(np.array([o,0]) if abs(N[0,0][0])>.9 else np.array([0,o]) if abs(N[0,0][1])>.9 else 0),mt,w,q)
    x0,x1=-HW-.14,-RX; za,zb=-.3,-9.7; H=2.72
    for h in RD: m.quad((-HW,0,h[0]),(-.14,0,0),(0,0,h[1]-h[0]),FLOOR,(0,1,0))
    m.quad((x0,0,za),(x1-x0,0,0),(0,0,zb-za),FLOOR,(0,1,0)); m.quad((x0,H,za),(x1-x0,0,0),(0,0,zb-za),CEIL,(0,-1,0))
    for z,n in((za,-1),(zb,1)): m.quad((x0,0,z),(x1-x0,0,0),(0,.95,0),WAINS,(0,0,n)); m.quad((x0,.95,z),(x1-x0,0,0),(0,H-.95,0),WALL,(0,0,n)); m.box((x1,.93,z),(x0,.985,z+n*.03),TIMB)
    cuts=[za,RD[0][0],RD[0][1],RD[1][0],RD[1][1],zb]
    for a,b in((cuts[0],cuts[1]),(cuts[2],cuts[3]),(cuts[4],cuts[5])): m.quad((x0,0,a),(0,0,b-a),(0,.95,0),WAINS,(-1,0,0)); m.quad((x0,.95,a),(0,0,b-a),(0,H-.95,0),WALL,(-1,0,0))
    for h in RD: m.quad((x0,2.52,h[0]),(0,0,h[1]-h[0]),(0,H-2.52,0),WALL,(-1,0,0))
    m.quad((x1,0,za),(0,0,zb-za),(0,.84,0),WAINS,(1,0,0)); m.quad((x1,2.3,za),(0,0,zb-za),(0,H-2.3,0),WALL,(1,0,0)); m.quad((x1,.84,za),(0,0,zb-za),(0,1.46,0),GLASS,(1,0,0))
    for k in range(17): z=za+(zb-za)*k/16; e=.06 if k%4==0 else .03 if k%2==0 else .012; m.box((x1+.05,.84,z-e),(x1,2.3,z+e),TIMBV)
    for y in(.84,1.3,1.78,2.27): m.box((x1+.045,y,za),(x1,y+.03,zb),TIMB)
    # 黒板と教卓
    m.quad((-5.6,.98,zb+.03),(3.4,0,0),(0,1.10,0),BOARD,(0,0,1))
    for y in(.93,2.08): m.box((-5.65,y,zb),(-2.15,y+.05,zb+.07),TIMB)
    for x in(-5.65,-2.2): m.box((x,.93,zb),(x+.05,2.13,zb+.045),TIMBV)
    m.box((-5.55,.60,-8.95),(-4.65,.90,-9.35),TIMB); m.box((-5.60,.90,-8.92),(-4.60,.93,-9.38),TIMB); m.box((-5.5,0,-9.0),(-4.7,.60,-9.3),TIMB)
    for z in DZ:
        for x in DX: seat(m,x,z)
    # 廊下を塞ぐ板と、積まれた机
    rng=np.random.default_rng(3)
    for k,y in enumerate(np.arange(.16,2.75,.235)): rbox(m,(rng.normal(0,.03),y,-5.0+(k%2)*.022),(2.62,.17+.03*rng.random(),.02),rng.normal(0,.035),WAINS)
    for x in(-.75,.7): m.box((x-.05,0,-5.05),(x+.05,CE,-5.01),TIMBV)
    rbox(m,(0,1.35,-4.95),(2.9,.16,.022),.62,TIMB); rbox(m,(0,1.35,-4.925),(2.9,.16,.022),-.62,TIMB)
    for x,y,z in((-.85,0,-4.62),(-.05,0,-4.66),(.80,0,-4.6),(-.45,.66,-4.66)): k=M(); seat(k,x,z); [m.grid(np.asarray(P)+[0,y,0],N,UV,mt,w,q) for P,N,UV,mt,w,q in k.p[:28]]
DX=(-1.95,-2.62,-4.40,-5.07,-5.74); DZ=(-3.55,-4.65,-5.75,-6.85)
def mod(name):
    m=M()
    if name=='S': lockers(m)
    if name=='K': corner(m)
    if name=='R': classroom(m)
    if name=='A': shell(m); lamp(m)
    if name=='A2':   # 掲示板と袋掛け
        shell(m); lamp(m); m.box((HW,1.10,-1.35),(HW-.025,2.0,-3.65),TIMB); m.quad((HW-.026,1.14,-1.39),(0,0,-2.22),(0,.82,0),CORK,(-1,0,0)); rng=np.random.default_rng(4); k=0
        for r in range(2):
            for c in range(6):
                if (r,c) in((0,4),(1,1)): continue
                paper(m,1,-1.62-c*.355+rng.normal(0,.012),1.76-r*.40+rng.normal(0,.012),.24,.33,k%5,rng.normal(0,.045),PAPER,.030+.001*k); k+=1
        m.box((HW,.955,-1.35),(HW-.04,.99,-3.65),TIMB)
        for z,s in((-1.7,1.),(-2.28,.86),(-3.2,1.08)): m.cyl((HW-.03,.93,z),(HW-.10,.95,z),.006,STEEL,5); bag(m,HW-.115,z,.86,s)
    if name=='B': shell(m,'wall',lh=[DOOR]); lamp(m); frame(m,-1,DOOR); room(m,-1,DOOR,4.2,1.0,True); m.box((-HW,1.55,-1.33),(-HW+.012,1.70,-1.53),PIPE)
    if name=='C': shell(m,rh=[DOOR]); lamp(m); frame(m,1,DOOR); room(m,1,DOOR,3.6,1.0,False); m.box((HW,1.55,-3.47),(HW-.012,1.70,-3.67),PIPE)
    if name=='D':    # 手洗い場
        h=(-1.0,-4.0,2.1); shell(m,rh=[h]); lamp(m); d=.62; x0,x1=HW,HW+d
        m.quad((x0,0,h[0]),(d,0,0),(0,0,-3),FLOOR,(0,1,0)); m.quad((x0,h[2],h[0]),(d,0,0),(0,0,-3),CEIL,(0,-1,0)); m.quad((x1,0,h[0]),(0,0,-3),(0,h[2],0),TILE,(-1,0,0))
        for z,n in((h[0],-1),(h[1],1)): m.quad((x0,0,z),(d,0,0),(0,h[2],0),TILE,(0,0,n))
        for z0,z1 in((h[0]+.07,h[0]),(h[1],h[1]-.07)): m.box((x0-.02,0,z0),(x0+.02,h[2]+.07,z1),TIMBV)
        m.box((x0-.02,h[2],h[0]),(x0+.02,h[2]+.07,h[1]),TIMB)
        a,b=x0+.08,x1; z0,z1=-1.05,-3.95
        m.quad((a,.30,z0),(0,0,z1-z0),(0,.48,0),TILE,(-1,0,0)); m.quad((a,.78,z0),(.05,0,0),(0,0,z1-z0),TILE,(0,1,0)); m.quad((a+.05,.58,z0),(0,0,z1-z0),(0,.20,0),TILE,(1,0,0)); m.quad((a+.05,.58,z0),(b-a-.05,0,0),(0,0,z1-z0),TILE,(0,1,0)); m.quad((a,.30,z0),(b-a,0,0),(0,0,z1-z0),TILE,(0,-1,0))
        m.cyl((x1-.03,1.05,z0),(x1-.03,1.05,z1),.014,STEEL,7)
        for z in np.linspace(-1.4,-3.6,5): m.cyl((x1-.03,1.05,z),(x1-.15,1.05,z),.012,STEEL,7); m.cyl((x1-.15,1.055,z),(x1-.165,.96,z),.011,STEEL,7); m.cyl((x1-.10,1.05,z),(x1-.10,1.10,z),.007,STEEL,6); m.cyl((x1-.10,1.10,z-.03),(x1-.10,1.10,z+.03),.007,STEEL,6)
        m.quad((x1-.012,1.28,-1.35),(0,0,-2.3),(0,.55,0),MIRROR,(-1,0,0))
        for y in(1.255,1.83): m.box((x1-.025,y,-1.32),(x1,y+.028,-3.68),TIMB)
    if name=='E':    # 木格子の横廊下
        h=(-1.7,-3.3,2.0); shell(m,'wall',lh=[h],rh=[h]); lamp(m)
        for sx in(-1,1):
            frame(m,sx,h,False); x0,x1=sx*(HW+.14),sx*(HW+4.5)
            m.quad((sx*HW,0,h[0]),(x1-sx*HW,0,0),(0,0,-1.6),FLOOR,(0,1,0)); m.quad((x0,2.52,h[0]),(x1-x0,0,0),(0,0,-1.6),CEIL,(0,-1,0)); m.quad((x1,0,h[0]),(0,0,-1.6),(0,2.52,0),WAINS,(-sx,0,0))
            for z,n in((h[0],-1),(h[1],1)): m.quad((x0,0,z),(x1-x0,0,0),(0,.95,0),WAINS,(0,0,n)); m.quad((x0,.95,z),(x1-x0,0,0),(0,1.57,0),WALL,(0,0,n))
            for z in np.linspace(h[0]-.14,h[1]+.14,12): m.box((sx*1.34,0,z-.017),(sx*1.375,2.5,z+.017),TIMBV)
            for y in np.arange(.16,2.0,.23): m.box((sx*1.33,y-.014,h[0]-.05),(sx*1.35,y+.014,h[1]+.05),TIMB)
    if name=='H':    # 天井板が落ち、小屋組が見える
        shell(m,ceil=False); ceiling(m,Z0,-1.1); ceiling(m,-3.9,Z1); z0,z1=-1.1,-3.9; T=6.2
        for sx in(-1,1): m.quad((sx*HW,CE,z0),(0,0,z1-z0),(0,.5,0),WALL,(-sx,0,0)); s=np.array([-sx*HW,T-CE-.5,0]); n=np.array([-sx*s[1],-HW,0.])/np.hypot(s[1],HW); m.quad((sx*HW,CE+.5,z0),(0,0,z1-z0),s,CEIL,n)
        for z,n in((z0,-1),(z1,1)):
            P=np.array([[[-HW,CE,z],[HW,CE,z]],[[-HW,CE+.5,z],[HW,CE+.5,z]]],float); m.grid(P,np.broadcast_to((0,0,float(n)),P.shape),P[...,:2],WAINS,2.6,.5)
            P=np.array([[[-HW,CE+.5,z],[HW,CE+.5,z]],[[-.01,T,z],[.01,T,z]]],float); m.grid(P,np.broadcast_to((0,0,float(n)),P.shape),P[...,:2],WAINS,2.6,T-CE-.5)
        for z in(-1.75,-2.5,-3.25):
            m.cyl((-HW,3.25,z),(HW,3.30,z),.085,TIMB,9); m.cyl((0,3.3,z),(0,T-.2,z),.05,TIMB,7)
            for sx in(-1,1): m.cyl((sx*.85,3.3,z),(0,4.6,z),.04,TIMB,6)
        m.cyl((-.55,3.38,z0),(-.55,3.38,z1),.05,TIMB,7); m.cyl((.55,3.38,z0),(.55,3.38,z1),.05,TIMB,7)
        for x,z,a in((-.8,-1.35,.5),(.7,-3.6,-.6),(.25,-1.2,.25)): m.box((x-.10,CE-.45,z-.006),(x+.10,CE+.02,z+.006),CEIL)
        lamp(m,top=3.22)
    return m
MODS=['A','A2','B','C','D','E','H','K','R','S']
def finish(m,S=768,pad=2):
    """三角形化とライトマップUVのパッキング"""
    a=sum(max(p[4],.02)*max(p[5],.02) for p in m.p); dens=np.sqrt(S*S*.80/a)
    while 1:
        r=[]; 
        for i,p in enumerate(m.p):
            w=max(3,int(np.ceil(p[4]*dens))); h=max(3,int(np.ceil(p[5]*dens))); r.append((i,w,h,0) if h<=w else (i,h,w,1))
        r.sort(key=lambda t:-t[2]); x=y=rh=0; pos={}; ok=True
        for i,w,h,t in r:
            if w+2*pad>S: ok=False;break
            if x+w+2*pad>S: x=0;y+=rh;rh=0
            pos[i]=(x+pad,y+pad,w,h,t); x+=w+2*pad; rh=max(rh,h+2*pad)
            if y+rh>S: ok=False;break
        if ok: break
        dens*=.97
    V,N,U,T2,Mt,I=[],[],[],[],[],[]; base=0; charts=[]
    for i,(P,Nn,UV,mat,_,_) in enumerate(m.p):
        nv,nu=P.shape[:2]; X,Y,w,h,t=pos[i]; u,v=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv)); s,q=(v,u) if t else (u,v)
        lm=np.stack([(X+.5+s*(w-1))/S,(Y+.5+q*(h-1))/S],-1)
        V.append(P.reshape(-1,3));N.append(Nn.reshape(-1,3));U.append(UV.reshape(-1,2));T2.append(lm.reshape(-1,2));Mt.append(np.full(nu*nv,mat))
        k=np.arange(nu*nv).reshape(nv,nu)+base; a,b,c,d=k[:-1,:-1].ravel(),k[:-1,1:].ravel(),k[1:,1:].ravel(),k[1:,:-1].ravel()
        t1=np.stack([a,b,c],1);t2=np.stack([a,c,d],1); g=np.cross(P[0,1]-P[0,0],P[1,0]-P[0,0])
        if g@Nn[0,0]<0: t1=t1[:,::-1];t2=t2[:,::-1]
        I+= [t1,t2]; base+=nu*nv; charts.append((X,Y,w,h,t))
    return dict(v=np.concatenate(V),n=np.concatenate(N),uv=np.concatenate(U),lm=np.concatenate(T2),mat=np.concatenate(Mt),idx=np.concatenate(I),charts=charts,m=m,S=S)
