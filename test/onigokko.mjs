// 終幕の「だるまさんがころんだ」: node test/onigokko.mjs care|rush|never [撮影名]
import {open,shot,run} from './h.mjs';const [,,m,pre]=process.argv;const {b,p,err}=await open();
await p.evaluate(m=>{const G=__G;G.start();G.w.reset(11);G.beat=9;G.gate=2;G.p.z=-253;G.cues=[];G.look_.count=m==='never'?0:9;G.look_.log=m==='never'?[]:[{t:1.5,snap:false},{t:3,snap:true},{t:2.2,snap:false},{t:2,snap:false}];G.beginFinale(0)},m);
await run(p,9);const t0=await p.evaluate(()=>__G.time);let last='',n=0;
for(let i=0;i<900;i++){await run(p,.12,{},m==='care'?"const F=G.finale;G.keys.KeyW=['stop','turn','look','fake'].includes(F.ph)&&(F.ph!=='stop'||F.t>.5)?0:1":"G.keys.KeyW=1");
 const s=await p.evaluate(()=>{const G=__G,F=G.finale;return[F.ph,F.k,G.state,(G.p.z-G.man.z).toFixed(2),(G.time).toFixed(1),F.caught,F.un,G.gid]});const k=s.slice(0,3).join();if(k!==last){last=k;console.log(m,s.join(' '));if(pre&&n<20){await run(p,.12);await shot(p,pre+n++)}}if(s[2]==='end'){await run(p,14);console.log(await p.evaluate(t0=>[document.querySelector('#end p').textContent.replace('\n','/'),(__G.time-t0-14).toFixed(0)+'秒'],t0));if(pre)await p.waitForTimeout(8000);if(pre)await p.screenshot({path:`${process.env.OUT}/${pre}end.png`});break}}
console.log(err.slice(0,3));await b.close();
