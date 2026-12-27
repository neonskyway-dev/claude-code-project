import {Gfx,T} from './gfx.js';import {loadPack} from './assets.js';import {World} from './world.js';import {Audio} from './audio.js';import {Game} from './game.js';
import {$,S,save,show,bindSettings} from './ui.js';
(async()=>{
  const cv=$('c');let A,g;
  try{A=await loadPack(p=>{$('bar').firstChild.style.width=p*100+'%'});g=new Gfx(cv,A)}catch(e){console.error(e);$('lt').textContent=e.net?'素材を読み込めませんでした。電波のよい所で、もう一度開いてください。':'この環境では3D描画(WebGL2)を開始できませんでした。';return}
  const w=new World(g),au=new Audio(),G=window.__G=new Game(g,w,au);
  const touch=matchMedia('(pointer:coarse)').matches&&!matchMedia('(pointer:fine)').matches;const applyQ=()=>{g.setQuality(S.q==='auto'?'mid':S.q,touch);sk=0;acc=n=0;was=null;goal=22.5};let was=null,goal=22.5,acc=0,n=0,sk=0;applyQ();
  // 自動画質: 24コマの平均が目標より遅ければ下げる。切り替え直後のコマは数えない
  G.adapt=raw=>{if(S.q!=='auto'||raw>400||sk-->0)return;acc+=raw;if(++n<24)return;const m=acc/n;acc=n=0;
    if(was&&m>was.m*.93&&m<37){goal=37;g.setLevel(was.lv);was=null;sk=12;return}was=null;      // 下げても速くならない=端末側が毎秒30コマに抑えている(省電力など)。元の画質に戻す
    if(m>goal&&g.lv<5){was={m,lv:g.lv};g.setLevel(Math.min(5,g.lv+(m>50?3:m>33?2:1)));sk=12}};
  bindSettings(k=>{if(k==='vol')au.setVol(S.vol);if(k==='q')applyQ();if(k==='soft')w.soft=S.soft});w.soft=S.soft;
  addEventListener('resize',()=>g.resize());
  // ---- 入力
  const K=G.keys;G.touch=touch;let locked=false,drag=false,noLock=false,lastUnlock=0;
  const lock=async()=>{if(touch||noLock)return;try{await cv.requestPointerLock()}catch(e){if(performance.now()-lastUnlock>1600)noLock=true}};
  const look=(dx,dy,k=1)=>{if(G.paused||(G.state!=='play'&&G.state!=='finale'))return;G.look(-dx*.0021*S.sens*k,-dy*.0021*S.sens*k*(S.inv?-1:1))};
  document.addEventListener('mousemove',e=>{if(locked||(drag&&noLock)){if(Math.abs(e.movementX)<600)look(e.movementX,e.movementY)}});
  document.addEventListener('pointerlockchange',()=>{const l=document.pointerLockElement===cv;if(locked&&!l){lastUnlock=performance.now();if((G.state==='play'||G.state==='finale')&&!G.paused)pause(true)}locked=l});
  document.addEventListener('pointerlockerror',()=>{if(performance.now()-lastUnlock>1600)noLock=true});
  cv.addEventListener('mousedown',()=>{drag=true;if(!locked&&!G.paused&&(G.state==='play'||G.state==='finale'))lock()});addEventListener('mouseup',()=>drag=false);
  addEventListener('keydown',e=>{if(e.code==='Escape'){if(G.state==='play'||G.state==='finale'){if(!locked)pause(!G.paused)}else if(!$('pause').classList.contains('off'))show('pause',false);return}if(e.code==='Space'&&!G.paused&&(G.state==='play'||G.state==='finale')){e.preventDefault();if(!e.repeat)G.turnAround();return}if(/^(Key[WASD]|Arrow|Shift)/.test(e.code)){K[e.code]=1;if(!G.paused&&/Arrow/.test(e.code)&&G.state!=='title')e.preventDefault()}});
  addEventListener('keyup',e=>{K[e.code]=0});addEventListener('blur',()=>{for(const k in K)K[k]=0;G.joy=[0,0];if((G.state==='play'||G.state==='finale')&&!G.paused)pause(true)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(G.state==='play'||G.state==='finale')&&!G.paused)pause(true)});
  // タッチ端末: 左半分で移動、右半分で視点
  const tp={};if(touch){$('ctl').innerHTML='<b>左半分</b>歩く<b>右半分</b>見る';$('pc').textContent='行き止まりに着いたら、うしろを見る。';$('tb').onclick=()=>G.turnAround();$('tp').onclick=()=>pause(true)}
  cv.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;tp[e.pointerId]={x:e.clientX,y:e.clientY,l:e.clientX<innerWidth*.45,lx:e.clientX,ly:e.clientY}});
  cv.addEventListener('pointermove',e=>{const p=tp[e.pointerId];if(!p)return;if(p.l)G.joy=[Math.max(-1,Math.min(1,(e.clientX-p.x)/46)),Math.max(-1,Math.min(1,(e.clientY-p.y)/46))];else look(e.clientX-p.lx,e.clientY-p.ly,2.5);p.lx=e.clientX;p.ly=e.clientY});
  for(const n of ['pointerup','pointercancel'])cv.addEventListener(n,e=>{if(tp[e.pointerId]?.l)G.joy=[0,0];delete tp[e.pointerId]});
  // ---- 画面
  function pause(p){G.paused=p;$('ph').textContent='休んでいる';$('quit').style.display='';$('resume').textContent='続ける';$('prog').style.display='';$('prog').style.setProperty('--p',G.state==='finale'?.96:Math.min(.95,G.maxD/265));show('pause',p);au.pause(p);if(p)document.exitPointerLock?.();else lock()}
  $('resume').onclick=()=>{if(G.state==='title'){show('pause',false);return}pause(false)};
  $('quit').onclick=()=>{show('pause',false);G.paused=false;au.pause(false);document.exitPointerLock?.();G.toTitle()};
  $('opt').onclick=()=>{$('ph').textContent='設定';$('quit').style.display=$('prog').style.display='none';$('resume').textContent='閉じる';show('pause',true)};
  let starting=false;$('start').onclick=async()=>{if(starting)return;starting=true;$('start').blur();lock();try{if(!au.ok)await au.init(A.snd,S.vol)}catch(e){console.warn(e)}G.start();starting=false};
  $('end').onclick=()=>{if(G.canLeave){G.toTitle()}};
  G.onUI={title:v=>{show('title',v);if(touch)$('tp').style.display=$('tb').style.display=v?'none':'block'},end:v=>{show('end',v);if(v)$('tp').style.display=$('tb').style.display='none'}};
  G.toTitle();g.warmup();G.frame(1/60);
  await new Promise(r=>setTimeout(r,30));$('bar').firstChild.style.width='100%';show('load',false);
  let ul=0,last=performance.now();const manual=location.hash==='#manual';
  const tick=now=>{requestAnimationFrame(tick);if(manual)return;let dt=Math.min(.05,(now-last)/1000);const raw=now-last;last=now;if(G.paused){return}G.drag=noLock;const live=G.state==='play'||G.state==='finale';ul=live&&!locked&&!noLock&&!touch?ul+dt:0;G.needClick=ul>.5;G.frame(dt);
    G.adapt(raw)};
  requestAnimationFrame(tick);
})();
