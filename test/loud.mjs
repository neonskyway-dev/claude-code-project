// 音の大きさを実測する: 歩き・目隠し・顔・見つかった時の最大値と、直前の静けさとの差(dBFS)
import {open} from './h.mjs';const {b,p,err}=await open();
const rec=async(name,setup,sec)=>{const r=await p.evaluate(async([f,sec])=>{const G=__G,A=G.au,c=A.c;if(!A.ok)return 'no audio '+(c&&c.state);if(!A._an){A._an=c.createAnalyser();A._an.fftSize=16384;A.out.connect(A._an)}const a=A._an,x=new Float32Array(a.fftSize);G.noRender=true;new Function('G',f)(G);let pk=0,mx=-99,sm=0,n=0,clip=0;const t0=c.currentTime;let last=performance.now();while(c.currentTime-t0<sec){await new Promise(r=>setTimeout(r,30));const now=performance.now();let dt=(now-last)/1000;last=now;while(dt>0){G.frame(Math.min(dt,1/30));dt-=1/30}a.getFloatTimeDomainData(x);let s=0;for(const v of x){s+=v*v;const q=Math.abs(v);pk=Math.max(pk,q);if(q>.98)clip++}const d=10*Math.log10(s/x.length+1e-9);mx=Math.max(mx,d);sm+=s/x.length;n++}const D=v=>(20*Math.log10(v+1e-9)).toFixed(1);return `最大 ${D(pk)} 平均 ${(10*Math.log10(sm/n+1e-9)).toFixed(1)} 一番大きい瞬間 ${mx.toFixed(1)} 音割れ ${clip}`},[setup,sec]);console.log(name,r)};
await p.evaluate(()=>document.getElementById('start').click());await p.waitForFunction(()=>__G.au.ok,null,{timeout:20000});
await rec('開始','G.start()',4);await rec('歩き','G.keys.KeyW=1',5);
await rec('目隠し','G.keys.KeyW=0;G.cues=[];G.p.z=-60;G.scareHands()',4);
await rec('顔','G.cues=[];G.beat=9;G.gate=2;G.scareTurn(-1)',4);
await rec('見つかった','G.look_.log=[{t:3},{t:3}];G.look_.count=9;G.p.z=-253;G.beginFinale(0);for(let i=0;i<900;i++)G.frame(1/60);const F=G.finale;F.k=0;F.dir=1;F.d=.7;F.ph="look";F.t=.3;G.p.z=G.man.z+4;G.p.vz=-1;G.keys.KeyW=1',3);
console.log(err.slice(0,2));await b.close();
