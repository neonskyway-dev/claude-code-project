// pack.bin(HTMLに埋め込み済み)を展開する
import * as T from 'three';
export async function loadPack(progress){
  const s=document.getElementById('pack').textContent.trim(),bin=atob(s),u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  document.getElementById('pack').textContent='';
  const n=new DataView(u.buffer).getUint32(0,true),man=JSON.parse(new TextDecoder().decode(u.subarray(4,4+n))),base=4+n;
  const sub=(e)=>u.subarray(base+e[0],base+e[0]+e[1]),ab=e=>u.buffer.slice(base+e[0],base+e[0]+e[1]);
  const uq=(e,k)=>{const q=new Uint16Array(ab(e)),o=new Float32Array(q.length);for(let i=0;i<q.length;i++){const c=i%k;o[i]=q[i]/65535*e[3][c]+e[2][c]}return o};
  const geo={};
  for(const k in man.mesh){const m=man.mesh[k],g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(uq(m.v,3),3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(ab(m.nr)),3,true));
    if(m.uv)g.setAttribute('uv',new T.BufferAttribute(uq(m.uv,2),2));if(m.lm)g.setAttribute('lm',new T.BufferAttribute(uq(m.lm,2),2));
    if(m.mat)g.setAttribute('mat',new T.BufferAttribute(Float32Array.from(sub(m.mat)),1));
    const c=m.c?new Uint8Array(ab(m.c)):new Uint8Array(m.n*4).fill(255);g.setAttribute('color',new T.BufferAttribute(c,4,true));
    if(!m.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(m.n*2),2));
    g.setIndex(new T.BufferAttribute(new Uint16Array(ab(m.idx)),1));geo[k]=g}
  let done=0;const names=Object.keys(man.img),px={};
  const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
  for(const k of names){const e=man.img[k],b=await createImageBitmap(new Blob([sub(e)],{type:e[2]}),{premultiplyAlpha:'none',colorSpaceConversion:'none'});
    cv.width=b.width;cv.height=b.height;cx.drawImage(b,0,0);px[k]={w:b.width,h:b.height,d:cx.getImageData(0,0,b.width,b.height).data};b.close();progress(++done/names.length*.8)}
  const arr=(list,srgb)=>{const {w,h}=px[list[0]],d=new Uint8Array(w*h*4*list.length);list.forEach((k,i)=>d.set(px[k].d,i*w*h*4));const t=new T.DataArrayTexture(d,w,h,list.length);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t};
  const R=[0,1,2,3,4,5,6,7],alb=arr(R.map(i=>'alb'+i),true),nrm=arr(R.map(i=>'nrm'+i),false);
  const LS=768,lmd=new Uint8Array(LS*LS*4*man.mods.length*2);
  man.mods.forEach((m,i)=>{const s=px['lm_'+m].d,o=i*LS*LS*4;for(let c=0;c<4;c++)for(let j=0;j<LS*LS;j++)lmd[o+j*4+c]=s[(c*LS*LS+j)*4];const q=px['wn_'+m].d,o2=(i+man.mods.length)*LS*LS*4;for(let j=0;j<LS*LS*4;j++)lmd[o2+j]=q[j]});
  const lm=new T.DataArrayTexture(lmd,LS,LS,man.mods.length*2);lm.minFilter=lm.magFilter=T.LinearFilter;lm.needsUpdate=true;
  const tex=(k,srgb,flip)=>{const p=px[k],t=new T.DataTexture(new Uint8Array(p.d.buffer.slice(0)),p.w,p.h);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t};
  for(const k of ['ui','tx']){const ft=new FontFace(k,ab(man.font[k]));try{await ft.load();document.fonts.add(ft)}catch{}}
  return{geo,alb,nrm,lm,lmScale:man.lmScale,wScale:man.wScale,mods:man.mods,decal:tex('decal'),tex:{face0:tex('t_face0',true),face1:tex('t_face1',true),daruma:tex('t_daruma',true)},snd:Object.fromEntries(Object.entries(man.snd).map(([k,e])=>[k,ab(e)]))};
}
