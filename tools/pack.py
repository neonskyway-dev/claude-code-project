"""全素材を1つのバイナリ(assets/pack.bin)へまとめる。"""
import numpy as np,json,io,sys,glob,os
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from scipy.ndimage import gaussian_filter
W=sys.argv[1]; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
blob=bytearray(); man=dict(mesh={},img={},snd={},font={})
def put(b):
    while len(blob)%4: blob.append(0)
    o=len(blob); blob.extend(b); return [o,len(b)]
def dz(a):
    """成分ごとの差分→ジグザグ→上位/下位バイトに分ける。配信時のgzipがよく効く"""
    a=np.asarray(a).astype(np.int64); d=np.diff(a,axis=0,prepend=np.zeros_like(a[:1])); d=((d+32768)&65535)-32768; z=((d<<1)^(d>>63))&65535; z=z.T.reshape(-1); return put((z>>8).astype('u1').tobytes()+(z&255).astype('u1').tobytes())
def q16(a): lo,hi=a.min(0),a.max(0); s=np.maximum(hi-lo,1e-9); return dz(np.round((a-lo)/s*65535))+[lo.tolist(),s.tolist()]
def mesh(n,v,nr,idx,uv=None,lm=None,mat=None,c=None):
    idx=np.asarray(idx).reshape(-1); u,f=np.unique(idx,return_index=True); od=u[np.argsort(f)]; rm=np.zeros(len(v),int); rm[od]=np.arange(len(od)); idx=rm[idx]     # 使う順に頂点を並べ直す
    v,nr=v[od],nr[od]; uv,lm,mat,c=[None if x is None else x[od] for x in(uv,lm,mat,c)]
    assert len(v)<65536; e=dict(n=len(v),v=q16(v),nr=put(np.round(np.clip(nr,-1,1)*127).astype('i1').tobytes()),idx=dz(idx[:,None]),ni=len(idx))
    if uv is not None: e['uv']=q16(uv)
    if lm is not None: e['lm']=q16(lm)
    if mat is not None: e['mat']=put(mat.astype('u1').tobytes())
    if c is not None: e['c']=put(np.round(np.clip(c,0,1)*255).astype('u1').tobytes())
    man['mesh'][n]=e
def img(n,im,fmt='JPEG',**k): b=io.BytesIO(); im.save(b,fmt,**k); man['img'][n]=put(b.getvalue())+['image/'+fmt.lower()]
MODS=['A','A2','B','C','D','E','H','K','R','S']; man['mods']=MODS
lms=[np.load(f'{W}/bake2/lm_{m}.npy') for m in MODS]; LS=float(max(np.percentile(l[0],99.7) for l in lms)); man['lmScale']=LS; WS=float(max(np.percentile(l[4],99.8) for l in lms)); man['wScale']=WS
for m,l in zip(MODS,lms):
    g=np.load(f'{W}/bake2/geo_{m}.npz'); mesh('mod_'+m,g['v'],g['n'],g['idx'].reshape(-1),g['uv'],g['lm'],g['mat'])
    s=np.sqrt(np.clip(l[:4]/np.array([1,.25,.25,.12])[:,None,None]/LS,0,1))*255   # 平方根符号化
    img('lm_'+m,Image.fromarray(np.concatenate(list(s)).round().astype('u1')),'WEBP',quality=90,method=5); img('wn_'+m,Image.fromarray((np.sqrt(np.clip(l[4]/WS,0,1))*255).round().astype('u1')),'WEBP',quality=90,method=5)
for f in sorted(glob.glob(f'{W}/geo2/*.npz'))+[f'{W}/geo/mthigh.npz',f'{W}/geo/mshin.npz']:
    n=os.path.basename(f)[:-4]
    if n[0]=='_': continue
    g=np.load(f); mesh(n,g['v'],g['n'],g['idx'].reshape(-1),uv=g['uv'] if 'uv' in g else None,c=g['c'])
for n in('face0','face1','daruma'): im=Image.open(f'{W}/geo2/{n}.png'); img('t_'+n,im,quality=86,subsampling=0)
# 材質(アルベド / 法線XY+粗さ)
for i,n in enumerate('painted_plaster_wall cracked_concrete_wall dark_wooden_planks wood_cabinet_worn_long old_planks_02 wood_table_worn rust_coarse_01 rough_linen'.split()):
    T=f'{W}/dl/tex/{n}'; a=Image.open(T+'.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS); N=np.array(Image.open(T+'_nor_gl.jpg').convert('RGB').resize((1024,1024))).astype(int); R=np.array(Image.open(T+'_rough.jpg').convert('L').resize((1024,1024)))
    img(f'alb{i}',a,'WEBP',quality=80,method=6); N=gaussian_filter(N.astype(float),(.9,.9,0),mode='wrap') if i==7 else N; img(f'nrm{i}',Image.fromarray(np.concatenate([N[...,0],N[...,1],gaussian_filter(R.astype(float),1,mode='wrap')]).round().astype('u1')),'WEBP',quality=40 if i==7 else 62,method=6)   # 法線は3枚を縦に並べた濃淡画像
# 小道具(Poly Haven CC0)
def gltf(n,out,texn):
    P=f'{W}/dl/props/{n}'; g=json.load(open(P+'.gltf')); B=open(P+'.bin','rb').read(); ty={5126:'<f4',5123:'<u2',5125:'<u4'}; nc=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4)
    def acc(i): a=g['accessors'][i]; b=g['bufferViews'][a['bufferView']]; c=nc[a['type']]; r=np.frombuffer(B,ty[a['componentType']],a['count']*c,b.get('byteOffset',0)+a.get('byteOffset',0)); return r.reshape(-1,c) if c>1 else r
    V,N,U,I=[],[],[],[];k=0
    for p in g['meshes'][0]['primitives'][:1 if 'fire' in n else 9]: v=acc(p['attributes']['POSITION']);V.append(v);N.append(acc(p['attributes']['NORMAL']));U.append(acc(p['attributes']['TEXCOORD_0']));I.append(acc(p['indices']).astype(int)+k);k+=len(v)
    V=np.concatenate(V).astype(float); print(out,V.min(0),V.max(0),len(V)); mesh(out,V,np.concatenate(N),np.concatenate(I),uv=np.concatenate(U).astype(float)); img('t_'+out,Image.open(f'{W}/dl/props/{texn}').convert('RGB').resize((512,512),Image.LANCZOS),quality=84)
# デカール: 煤で書かれた文字・手形・番号
F=f'{W}/dl/font/'; rng=np.random.default_rng(11); D=2048; at=np.zeros((D,D))
def nz(s,sh): a=gaussian_filter(rng.normal(size=sh),s); return (a-a.min())/(a.max()-a.min())
def put_t(t,x,y,w,h,size,rough=1,rot=0,font='YujiBoku-Regular.ttf'):
    im=Image.new('L',(w,h)); d=ImageDraw.Draw(im); f=ImageFont.truetype(F+font,size); b=d.textbbox((0,0),t,font=f); d.text(((w-b[2]+b[0])/2-b[0],(h-b[3]+b[1])/2-b[1]),t,font=f,fill=255); im=im.rotate(rot,Image.BICUBIC); a=np.array(im)/255.
    if rough:
        from scipy.ndimage import map_coordinates
        yy,xx=np.mgrid[0:h,0:w]; a=map_coordinates(a,[yy+(nz(5,(h,w))-.5)*16,xx+(nz(5,(h,w))-.5)*16],order=1)
        dr=np.zeros_like(a)          # 滴り
        for _ in range(16):
            c=rng.integers(8,w-8); col=np.where(a[:,c]>.6)[0]
            if len(col): L=int(rng.exponential(h*.10)); y0=col[-1]; y1=min(h-4,y0+L); dr[y0-6:y1,c-1:c+2]=np.linspace(.85,.25,y1-y0+6)[:,None]
        a=np.maximum(a,gaussian_filter(dr,.8)); a*=np.clip(.35+1.5*nz(2.2,(h,w))**1.2,0,1); a=np.maximum(a,.22*gaussian_filter(a,9))
    at[y:y+h,x:x+w]=np.maximum(at[y:y+h,x:x+w],a)
def crayon(t,x,y,w,h,size,seed,chalk=False,wd=13,font='Yomogi-Regular.ttf'):   # 子どもの手で、何度もなぞったクレヨン / 白墨
    from scipy.ndimage import map_coordinates; f=ImageFont.truetype(F+font,size); acc=np.zeros((h,w)); r=np.random.default_rng(seed); yy,xx=np.mgrid[0:h,0:w]
    for k in range(1 if chalk else 3):
        im=Image.new('L',(w,h)); d=ImageDraw.Draw(im); b=d.textbbox((0,0),t,font=f); d.text(((w-b[2]+b[0])/2-b[0]+r.normal(0,5*(not chalk)),(h-b[3]+b[1])/2-b[1]+r.normal(0,5*(not chalk))),t,font=f,fill=255,stroke_width=wd,stroke_fill=255); im=im.rotate(r.uniform(-3,3)*(not chalk),Image.BICUBIC); a=np.array(im)/255.; g=gaussian_filter(r.normal(size=(h,w)),28); g2=gaussian_filter(r.normal(size=(h,w)),28); a=map_coordinates(a,[yy+g/g.std()*4,xx+g2/g2.std()*4],order=1); acc=1-(1-acc)*(1-a*(.55 if not chalk else .95))
    n=gaussian_filter(r.normal(size=(h,w)),(1.1,1.6)); n/=n.std(); st=gaussian_filter(r.normal(size=(h,w)),(.7,5)); st/=st.std(); acc=acc*np.clip((.86+.20*n+.16*st) if chalk else (.76+.34*n+.24*st),0,1); acc=np.maximum(acc,.10*gaussian_filter(acc,10)) if chalk else acc; at[y:y+h,x:x+w]=np.maximum(at[y:y+h,x:x+w],acc)
for i,c in enumerate('だるまさんがころ'): crayon(c,(i%4)*512,(i//4)*512,512,512,400,20+i,**(dict(wd=9,font='ShipporiMincho-Regular.ttf') if c=='ろ' else {}))   # よもぎの「ろ」は3に見える
crayon('振り返るな',0,1024,2048,512,350,3,True,8); crayon('おかえり',1536,1536,512,128,104,9,True,2)      # 二周目の黒板
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
g=np.load(f'{W}/geo/hand5.npz'); sc=rs.EmbreeScene(); TriangleMesh(sc,g['v'][g['idx']].astype('f4')); X,Y=np.meshgrid(np.linspace(-.27,.23,512),np.linspace(.42,-.08,512)); o=np.stack([X,Y,np.full_like(X,1)],-1).reshape(-1,3).astype('f4'); h=sc.run(o,np.broadcast_to(np.array([0,0,-1],'f4'),o.shape).copy(),output=1); a=((h['primID']>=0)&(1-h['tfar']>-.01)).reshape(512,512).astype(float); a*=np.clip((Y+.06)/.05,0,1); a=gaussian_filter(a,2.5)*np.clip(.15+1.5*nz(7,a.shape)*nz(2,a.shape)**.5*1.5,0,1); at[1536:,0:512]=a
for i in range(10): put_t(str(i),512+(i%5)*204,1536+(i//5)*256,204,256,215,0,0,'ZenAntique-Regular.ttf')
img('decal',Image.fromarray((np.clip(at,0,1)*255).astype('u1')).resize((1024,1024),Image.LANCZOS),'WEBP',quality=88)
for f in sorted(glob.glob(f'{W}/audio/*.mp3')): man['snd'][os.path.basename(f)[:-4]]=put(open(f,'rb').read())
from fontTools import subset
import re
TXT=re.sub(r'/\*.*?\*/|(?<![:\'"])//[^\n]*','',''.join(open(HERE+'/../src/'+f).read() for f in('index.html','ui.js','main.js','game.js','assets.js')),flags=re.S)      # 注釈の漢字は含めない
o=subset.Options(); o.flavor='woff2'; o.layout_features=['*']; fo=subset.load_font(F+'YujiBoku-Regular.ttf',o); s=subset.Subsetter(o); s.populate(text=''.join(c for c in TXT+'一二三四五六七八九十百度振返零あなたは、。っ' if ord(c)>127)+''.join(map(chr,range(32,127)))); s.subset(fo); subset.save_font(fo,W+'/f.woff2',o); man['font']['ui']=put(open(W+'/f.woff2','rb').read())
# 小さい文字用の読みやすい明朝
o=subset.Options(); o.flavor='woff2'; o.layout_features=['*']; fo=subset.load_font(F+'ShipporiMincho-Regular.ttf',o); s=subset.Subsetter(o); s.populate(text=''.join(c for c in TXT+'一二三四五六七八九十百度振返零あなたは、。っ' if ord(c)>127)+''.join(map(chr,range(32,127)))); s.subset(fo); subset.save_font(fo,W+'/f.woff2',o); man['font']['tx']=put(open(W+'/f.woff2','rb').read())
h=json.dumps(man,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); os.makedirs(HERE+'/../assets',exist_ok=True)
open(HERE+'/../assets/pack.bin','wb').write(len(h).to_bytes(4,'little')+h+bytes(blob)); print('pack',(len(blob)+len(h))/1e6,'MB lmScale',LS)
