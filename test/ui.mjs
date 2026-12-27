// 本物のキー入力と画面。node test/ui.mjs pc|touch|small
import {open,OUT} from './h.mjs';const m=process.argv[2]||'pc';const {b,p,err}=await open({w:m==='small'?1000:m==='touch'?780:1280,h:m==='small'?520:m==='touch'?390:720,hash:'',q:'low',ctx:m==='touch'?{hasTouch:true,isMobile:true}:{}});
const W=ms=>p.waitForTimeout(ms),sh=n=>p.screenshot({path:`${OUT}/g_${m}_${n}.png`,timeout:90000}),st=()=>p.evaluate(()=>JSON.stringify({s:__G.state,gid:__G.gid,yaw:+__G.p.yaw.toFixed(2),d:+__G.dist.toFixed(1),n:__G.look_.count,lock:!!document.pointerLockElement,paused:__G.paused,hint:document.getElementById('hint').textContent}));
await W(1200);await sh('title');await p.click('#start');await W(6000);console.log(m,'開始',await st());await sh('walk');
if(m==='touch'){await p.evaluate(()=>{__G.p.z=-10;__G.lookAcc=1});await W(800);console.log(await st());await sh('turn');await p.click('#tb');await W(2500);console.log('ボタン',await st())}
else{await p.keyboard.down('w');await p.keyboard.down('Shift');await W(3000);await p.keyboard.up('Shift');await p.keyboard.up('w');console.log('走',await st());
await p.keyboard.press('Space');await W(5200);console.log('Space',await st());await sh('front');await p.keyboard.press('Space');await W(2500);console.log('Space再',await st());
await p.keyboard.down('ArrowLeft');await W(600);await p.keyboard.up('ArrowLeft');console.log('矢印左',await st());
await p.evaluate(()=>{const G=__G;G.p.yaw=0;G.beat=5;G.p.z=-104.2;G.maxD=104.2;G.w.dirty=true;G.look_.reset();G.look_.count=3});await W(6500);console.log('行き止まり',await st());await sh('gate');
await p.evaluate(()=>document.exitPointerLock());await W(1000);console.log('休む',await st());await sh('pause');await p.click('#resume');await W(1500);console.log('再開',await st());
await p.evaluate(()=>{const e=document.getElementById('end');__G.state='end';e.querySelector('p').textContent='あなたは三度、振り返った。';__G.onUI.end(true);e.querySelector('h1').classList.add('on');e.querySelector('p').classList.add('on')});await W(4500);await sh('end')}
console.log(err.slice(0,3));await b.close();
