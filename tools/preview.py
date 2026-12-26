import numpy as np,sys
from PIL import Image
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
def render(parts,cam,at,W=360,H=480,fov=30,L=(-.5,.7,.6)):
    tr=np.concatenate([p['v'][p['idx']] for p in parts]).astype('f4'); nn=np.concatenate([p['n'][p['idx']] for p in parts]); cc=np.concatenate([p['c'][p['idx']] for p in parts]); sc=rs.EmbreeScene(); TriangleMesh(sc,tr)
    c=np.array(cam,float);f=np.array(at)-c;f/=np.linalg.norm(f);r=np.cross(f,[0,1,0]);r/=np.linalg.norm(r);u=np.cross(r,f); t=np.tan(np.radians(fov/2)); X,Y=np.meshgrid((np.arange(W)+.5-W/2)/(H/2)*t,-(np.arange(H)+.5-H/2)/(H/2)*t); d=f+X[...,None]*r+Y[...,None]*u; d=d.reshape(-1,3); h=sc.run(np.broadcast_to(c,d.shape).astype('f4').copy(),d.astype('f4'),output=1); ok=h['primID']>=0; pi=h['primID'][ok];a,b=h['u'][ok][:,None],h['v'][ok][:,None]
    N=nn[pi,0]*(1-a-b)+nn[pi,1]*a+nn[pi,2]*b;C=cc[pi,0]*(1-a-b)+cc[pi,1]*a+cc[pi,2]*b; l=np.array(L)/np.linalg.norm(L); s=np.clip(N@l,0,1)*.9+.25; im=np.full((W*H,3),.12); im[ok]=(C[:,:3]*(s*C[:,3])[:,None]*1.3)**.4545; return Image.fromarray((np.clip(im,0,1)*255).astype('u1').reshape(H,W,3))
def ld(n,off=(0,0,0),R=None,mir=False):
    z=dict(np.load(f'{sys.argv[1]}/{n}.npz')); 
    if mir: z['v']=z['v']*[-1,1,1]; z['n']=z['n']*[-1,1,1]
    if R is not None: z['v']=z['v']@R.T; z['n']=z['n']@R.T
    z['v']=z['v']+np.array(off); return z
