// 立体音響。HRTFで定位し、空間ごとの残響を切り替える。静けさも音として扱う。
export class Audio{
  constructor(){this.ok=false;this.look=0;this.t={bed0:0,bed1:0,bed2:0,hum:0,cic:0,sil:0,cover:0,rate:1,room:0};this.vol=.85}
  async init(snd,vol){
    this.vol=vol;const c=this.c=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});await c.resume().catch(()=>{});
    this.b={};await Promise.all(Object.entries(snd).map(async([k,a])=>{try{this.b[k]=await c.decodeAudioData(a.slice(0))}catch(e){console.warn('audio',k,e)}}));
    const G=v=>{const g=c.createGain();g.gain.value=v;return g};this.out=G(vol);const cp=c.createDynamicsCompressor();cp.threshold.value=-13;cp.ratio.value=5;cp.attack.value=.002;cp.release.value=.18;this.cp=cp;const lim=c.createWaveShaper(),cu=new Float32Array(2049);for(let i=0;i<2049;i++){const x=(i-1024)/1024*2,a=Math.abs(x);cu[i]=Math.sign(x)*(a<.7?a:.7+.27*Math.tanh((a-.7)/.27))}lim.curve=cu;const pre=G(.5);
    this.lpf=c.createBiquadFilter();this.lpf.type='lowpass';this.lpf.frequency.value=20000;this.lpf.Q.value=.4;this.bus=G(1);this.world=G(1);this.world.connect(this.lpf);this.lpf.connect(this.bus);this.bus.connect(cp);cp.connect(pre);pre.connect(lim);lim.connect(this.out);this.out.connect(c.destination);this.head=G(1);this.head.connect(cp);
    // 残響: 0=廊下 1=横穴・縦穴 2=背後(反射が先に届く、あり得ない部屋) 3=密室
    const ir=(d,k,er,lp,rev)=>{const n=c.sampleRate*d|0,b=c.createBuffer(2,n,c.sampleRate);for(let ch=0;ch<2;ch++){const x=b.getChannelData(ch);let y=0;for(let i=0;i<n;i++){const t=i/c.sampleRate,e=rev?Math.pow(t/d,1.6)*Math.exp(-Math.max(0,t-d*.82)*30):Math.exp(-t*k);const a=lp*(rev?1:Math.exp(-t*1.3));y+=((Math.random()*2-1)-y)*a;x[i]=y*e}for(const [t,g] of er){const i=(t*(1+ch*.07))*c.sampleRate|0;if(i<n)x[i]+=g*(ch?-1:1)}let s=0;for(let i=0;i<n;i++)s+=x[i]*x[i];s=1/Math.sqrt(s);for(let i=0;i<n;i++)x[i]*=s}return b};
    const IR=[ir(1.9,3.1,[[.008,.8],[.0165,.6],[.031,.45],[.052,.35]],.62),ir(4.2,1.35,[[.02,.5],[.047,.4]],.42),ir(1.5,1,[],.36,true),ir(.32,17,[[.004,1],[.009,.8]],.55)];
    this.send=G(1);this.rv=IR.map((b,i)=>{const v=c.createConvolver();v.normalize=false;v.buffer=b;const g=G(i?0:.5);this.send.connect(v);v.connect(g);g.connect(this.lpf);return g});
    this.loops={};for(const k of ['bed0','bed1','bed2','cicada'])this.loops[k]=this.loop(k,this.lpf);
    this.hums=[0,1].map(()=>{const p=this.pan(1,1.6),l=this.loop('hum',p);p.connect(this.world);p.connect(this.send);return{p,...l}});
    this.ok=true;
  }
  loop(k,to){const s=this.c.createBufferSource(),g=this.c.createGain();s.buffer=this.b[k]||null;s.loop=true;g.gain.value=0;s.connect(g);g.connect(to);s.start(0,Math.random()*2);return{s,g}}
  pan(ref=1.2,roll=1.15){const p=this.c.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.refDistance=ref;p.rolloffFactor=roll;p.maxDistance=90;return p}
  sp(p,x,y,z){if(p.positionX){const t=this.c.currentTime;p.positionX.setTargetAtTime(x,t,.02);p.positionY.setTargetAtTime(y,t,.02);p.positionZ.setTargetAtTime(z,t,.02)}else p.setPosition(x,y,z)}
  // o: pos,[g]ain,rate,lp,wet,delay,head(頭の内側),dur
  play(n,o={}){if(!this.ok||!this.b[n])return null;const c=this.c,t=c.currentTime+(o.delay||0),s=c.createBufferSource(),g=c.createGain();s.buffer=this.b[n];s.playbackRate.value=(o.rate||1);g.gain.value=o.g??1;let last=s;
    let lp=o.lp;if(o.pos&&this.lis){const d=Math.hypot(o.pos[0]-this.lis[0],o.pos[2]-this.lis[2]);lp=Math.min(lp||2e4,16000/(1+d*.16))}
    if(lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;f.Q.value=.3;last.connect(f);last=f}last.connect(g);
    if(o.head)g.connect(this.head);else if(o.pos){const p=this.pan(o.ref||1.2,o.roll||1.1);if(p.positionX){p.positionX.value=o.pos[0];p.positionY.value=o.pos[1];p.positionZ.value=o.pos[2]}else p.setPosition(...o.pos);g.connect(p);p.connect(this.world);const w=c.createGain();w.gain.value=(o.wet??.8)*.5;
        const dg=c.createGain(),d=this.lis?Math.hypot(o.pos[0]-this.lis[0],o.pos[2]-this.lis[2]):1;dg.gain.value=1/(1+d*.10);g.connect(dg);dg.connect(w);w.connect(this.send)}
    else{g.connect(this.world);const w=c.createGain();w.gain.value=o.wet??.35;g.connect(w);w.connect(this.send)}
    s.start(t);if(o.dur){g.gain.setValueAtTime(o.g??1,t+o.dur-.012);g.gain.linearRampToValueAtTime(0,t+o.dur);s.stop(t+o.dur+.01)}s.onended=()=>{try{g.disconnect()}catch{}};return{s,g}}
  sub(f0,f1,d,g=.6){if(!this.ok)return;const c=this.c,t=c.currentTime,o=c.createOscillator(),a=c.createGain();o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(g,t+.02);a.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(a);a.connect(this.head);o.start(t);o.stop(t+d)}
  // 即座に全てを断ち切る(無音の演出)
  cut(){if(!this.ok)return;const t=this.c.currentTime;for(const b of [this.bus,this.head]){b.gain.cancelScheduledValues(t);b.gain.setTargetAtTime(0,t,.006)}this.cutOn=true}
  uncut(d=.6){if(!this.ok)return;const t=this.c.currentTime;for(const b of [this.bus,this.head]){b.gain.cancelScheduledValues(t);b.gain.setTargetAtTime(1,t,d/3)}this.cutOn=false}
  headOn(){if(!this.ok)return;const t=this.c.currentTime;this.head.gain.cancelScheduledValues(t);this.head.gain.setTargetAtTime(1,t,.004)}
  frame(cam,lamps){if(!this.ok)return;const c=this.c,t=c.currentTime,L=c.listener,p=cam.p,f=cam.f;this.lis=p;
    if(L.positionX){L.positionX.value=p[0];L.positionY.value=p[1];L.positionZ.value=p[2];L.forwardX.value=f[0];L.forwardY.value=f[1];L.forwardZ.value=f[2];L.upX.value=0;L.upY.value=1;L.upZ.value=0}else{L.setPosition(...p);L.setOrientation(...f,0,1,0)}
    const k=(a,v,s=.25)=>a.setTargetAtTime(v,t,s),T=this.t,q=(1-T.sil)*(1-.75*(T.hush||0));     // hush: 立ち止まった時、周りの音が引いて足音だけが残る

    for(const b of ['bed0','bed1','bed2']){k(this.loops[b].g.gain,T[b]*q*{bed0:.27,bed1:.42,bed2:.36}[b],T.sil>.5?.12:T.hush?.16:.5);k(this.loops[b].s.playbackRate,T.rate,.35)}
    k(this.loops.cicada.g.gain,(T.cic||0)*q*.075,T.cic>.01?1.4:.03);
    this.hums.forEach((h,i)=>{const l=lamps[i];if(l){this.sp(h.p,0,2.5,l.z);k(h.g.gain,l.v*T.hum*q*.45,T.hush?.14:.03);k(h.s.playbackRate,l.r||1,.1)}else k(h.g.gain,0,.05)});
    this.rv.forEach((g,i)=>k(g.gain,(i===T.room?[.55,.62,.8,.7][i]:0)*(1-T.sil*.96),.09));k(this.lpf.frequency,T.cover>0?190+(1-T.cover)*6000:20000,.04)}
  setVol(v){this.vol=v;if(this.ok)this.out.gain.setTargetAtTime(this.paused?v*.0:v,this.c.currentTime,.05)}
  pause(p){this.paused=p;if(this.ok){this.setVol(this.vol);if(p)setTimeout(()=>this.paused&&this.c.suspend(),250);else this.c.resume()}}
}
