// 画面の案内だけに従う人。案内が無いときは W を押し続けるだけ(wait=案内が出るまで何もしない人)。迷わず結末まで行けること
import {open} from './h.mjs';const {b,p,err}=await open();
for(const mode of ['follow','wait','run','curious'])console.log(await p.evaluate(mode=>{const G=__G,D=1/60;G.noRender=true;G.toTitle();G.start();let t=0,cd=0,stall=0,worst=0,best=0,where='',ids={},bs=new Set(),prev='',look=0;
 while(t<700&&G.state!=='title'&&!(G.state==='end'&&G.canLeave)){t+=D;cd-=D;const id=G.gid||'';if(id!==prev){if(id)ids[id]=(ids[id]||0)+1;prev=id}
  if(['turn','front','gate'].includes(id)&&cd<0){G.turnAround();cd=2}if(id==='look')G.look(.02,0);
  if(mode==='curious'&&(look+=D)>13&&Math.abs(G.p.yaw%6.283)<.5){look=0;G.turnAround()}
  const rel=((G.p.yaw-(G.path||0)+Math.PI)%6.2832+6.2832)%6.2832-Math.PI,back=Math.abs(rel)>1.75;if(!back&&!G.spin&&!G.lookLock&&(G.inZone||G._z2)){G.p.yaw-=Math.sign(rel)*Math.min(Math.abs(rel),4*D);G._z2=G.inZone||Math.abs(rel)>.02}G.keys.ShiftLeft=mode==='run'?1:0;G.keys.KeyW=back||id==='freeze'?0:mode==='wait'?(id==='walk'?1:G.keys.KeyW&&Math.random()>.004?1:0):1;
  G.frame(D);if(G.state==='play'&&G.look_.state==='back'&&G.scene?.beat)bs.add(G.scene.beat);if(G.state==='play'){if(G.maxD>best+.05){best=G.maxD;stall=0}else stall+=D;if(stall>worst){worst=stall;where=best.toFixed(0)+'m'}}}
 G.keys={KeyW:0};G.keys=Object.assign(G.keys,{});return `${mode}: ${G.state} ${t.toFixed(0)}秒 振り返り${G.look_.count} 最長停滞${worst.toFixed(1)}秒@${where} 見た拍${[...bs]} 案内${JSON.stringify(ids)}`},mode));
console.log(err.slice(0,3));await b.close();
