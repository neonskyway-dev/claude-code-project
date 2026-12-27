// 性格の違う自動プレイヤーで、開始からエンディングまで通す(描画なし・60Hz固定)
import {open} from './h.mjs';
const P={never:{},normal:{every:9,hold:1.6,turn:.7},often:{every:3.2,hold:1.0,turn:.5},snap:{every:7,hold:.5,turn:.22},gaze:{every:11,hold:11,turn:.8},backer:{every:14,hold:9,turn:.7,back:1},half:{every:4,hold:.6,turn:.5,ang:1.75},random:{rnd:1},random2:{rnd:1},random3:{rnd:1},idle:{every:9,hold:1.6,turn:.7,stop:1}};
const names=(process.argv[2]||Object.keys(P).join()).split(',');
await Promise.all([0,1,2].map(async q=>{const mine=names.filter((_,i)=>i%3===q);if(!mine.length)return;const {b,p,err}=await open();for(const n of mine){const r=await p.evaluate(([n,o])=>{const G=__G;G.noRender=true;G.toTitle();G.start();if(!window.__keepJoy)G.joy=[0,0];const D=1/60;let t=0,lt=0,ph='walk',pt=0,log=[],seen=new Set(),y0=0,every=o.every||1e9,hold=o.hold,turn=o.turn,stuck=0,zz=G.p.z,ev=[];
   const s0=G.scareTurn.bind(G);G.scareTurn=d=>{ev.push('頭'+(d>0?'後':'前')+'@'+t.toFixed(0));s0(d)};const h0=G.scareHands.bind(G);G.scareHands=()=>{ev.push('手@'+t.toFixed(0));h0()};
   while(t<900&&G.state!=='title'&&!(G.state==='end'&&G.canLeave)){t+=D;pt+=D;const fin=G.state==='finale';
     if(o.rnd){if(ph==='walk'&&Math.random()<D/5){ph='turn';pt=0;y0=G.p.yaw;hold=Math.random()*6;turn=.15+Math.random();o.back=Math.random()<.3}}else if(ph==='walk'&&pt>every&&!G.lookLock){ph='turn';pt=0;y0=G.p.yaw}
     if(ph==='turn'){if(!G.lookLock)G.p.yaw+=(o.ang||Math.PI)/turn*D;if(pt>=turn){ph='hold';pt=0}}else if(ph==='hold'){if(pt>hold){ph='ret';pt=0}}else if(ph==='ret'){const a=((G.p.yaw-(G.path||0)+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;if(!G.lookLock)G.p.yaw-=Math.sign(a)*Math.min(Math.abs(a),3.14/turn*D);if(Math.abs(a)<.02){ph='walk';pt=0}}
     if(ph==='walk'&&!G.lookLock&&(G.inZone||G._z2)){const a=((G.p.yaw-(G.path||0)+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;G.p.yaw-=Math.sign(a)*Math.min(Math.abs(a),5*D);G._z2=G.inZone||Math.abs(a)>.02}
     G.keys.KeyW=(ph==='walk'&&!(o.stop&&pt<3))||(ph==='hold'&&o.back)?1:0;if(o.rnd&&Math.random()<.01)G.joy=[Math.random()*2-1,0];
     G.frame(D);if(G.beat&&!seen.has(G.beat)){seen.add(G.beat);log.push(G.beat+'@'+t.toFixed(0)+'s/'+G.dist.toFixed(0)+'m')}
     if(!isFinite(G.p.z)||!isFinite(G.p.yaw))return n+' NaN';}
   G.scareTurn=s0;G.scareHands=h0;return `${n}: ${G.state} t=${t.toFixed(0)}s d=${G.dist.toFixed(0)} looks=${G.look_.count} gate=${G.gate} | ${log.join(' ')} | ${ev.join(' ')}`},[n,P[n]]);console.log(r)}if(err.length)console.log(err.slice(0,3));await b.close()}));
