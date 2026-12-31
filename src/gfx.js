import * as T from 'three';
import {LN,corV,corF,dynV,dynF,fsV,downF,upF,compF} from './shaders.js';
export {T,LN};
export class Gfx{
  constructor(canvas,A){
    this.A=A;const r=this.r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});r.autoClear=true;r.setClearColor(0,1);r.outputColorSpace=T.LinearSRGBColorSpace;r.toneMapping=T.NoToneMapping;r.info.autoReset=false;
    this.scene=new T.Scene();this.scene.matrixWorldAutoUpdate=true;this.cam=new T.PerspectiveCamera(68,1,.03,140);this.scene.add(this.cam);this.mir=new T.PerspectiveCamera();this.mir.matrixAutoUpdate=false;this.mir.matrixWorldAutoUpdate=false;
    this.shCam=new T.PerspectiveCamera(74,1,.15,26);this.shCam.layers.set(1);
    this.shRT=new T.WebGLRenderTarget(1024,1024,{depthTexture:new T.DepthTexture(1024,1024,T.UnsignedIntType)});this.shRT.depthTexture.minFilter=this.shRT.depthTexture.magFilter=T.NearestFilter;
    this.reRT=new T.WebGLRenderTarget(512,512,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    const V3=n=>Array.from({length:n},()=>new T.Vector3());this.lamps=V3(LN);this.sky=V3(LN);this.sunC=V3(LN);this.oc=Array.from({length:5},()=>new T.Vector4());
    const u=this.u={uTN:{value:1},uLamp:{value:this.lamps},uSky:{value:this.sky},uSunC:{value:this.sunC},uFig:{value:new T.Vector2(1,0)},uBk:{value:-1},uMZ:{value:0},uMW:{value:0},uLeg:{value:0},uBT:{value:new T.Matrix4()},uBI:{value:new T.Matrix4()},uCamO:{value:new T.Vector3()},uTPO:{value:new T.Vector3()},uTDO:{value:new T.Vector3()},uRm:{value:new T.Vector2(1e6,-1)},uSunD:{value:new T.Vector3(-1,.4,-.3).normalize()},uOc:{value:this.oc},uTime:{value:0},uAmb:{value:.004},uCam:{value:new T.Vector3()},uTP:{value:new T.Vector3()},uTD:{value:new T.Vector3(0,0,-1)},uTC:{value:new T.Vector3()},uTK:{value:new T.Vector4(.80,.965,.006,1)},uSh:{value:this.shRT.depthTexture},uShM:{value:new T.Matrix4()},
      uW:{value:new T.Vector4(1,0,0,0)},uPl:{value:0},uAlb:{value:A.alb},uNrm:{value:A.nrm},uLm:{value:A.lm},uLS:{value:A.lmScale},uWS:{value:A.wScale},uMir:{value:0},uRef:{value:1},uRefl:{value:this.reRT.texture},uRes:{value:new T.Vector2()}};
    this.depthMat=new T.MeshBasicMaterial({side:T.DoubleSide});
    this.mods={};this.mm={};this.uMZ={value:0};
    A.mods.forEach((m,i)=>{const s=A.geo['mod_'+m],g=new T.InstancedBufferGeometry();for(const k of ['position','normal','uv','lm','mat'])g.setAttribute(k,s.attributes[k]);g.setIndex(s.index);
      const a=(n)=>{const b=new T.InstancedBufferAttribute(new Float32Array(48*n),n);b.setUsage(T.DynamicDrawUsage);return b};g.setAttribute('iS',a(1));g.setAttribute('iA',a(4));g.setAttribute('iB',a(4));
      const me=new T.Mesh(g,new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:corV,fragmentShader:corF,side:T.DoubleSide,uniforms:{...u,uLayer:{value:i},uMods:{value:A.mods.length}}}));me.frustumCulled=false;this.scene.add(me);this.mods[m]=me;
      const mm=new T.Mesh(g,new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:corV,fragmentShader:corF,side:T.DoubleSide,uniforms:{...u,uLayer:{value:i},uMods:{value:A.mods.length},uMZ:this.uMZ,uRef:{value:0}}}));mm.frustumCulled=false;mm.visible=false;mm.renderOrder=1;this.scene.add(mm);this.mm[m]=mm});
    // ポスト処理
    this.fsq=new T.Mesh(new T.PlaneGeometry(2,2));this.fsq.frustumCulled=false;this.fc=new T.Camera();const f=(fs,un)=>new T.ShaderMaterial({glslVersion:T.GLSL3,vertexShader:fsV,fragmentShader:fs,uniforms:un,depthTest:false,depthWrite:false});
    this.mD=f(downF,{t:{value:null},px:{value:new T.Vector2()},first:{value:0}});this.mU=f(upF,{t:{value:null},px:{value:new T.Vector2()},k:{value:1}});this.mU.blending=T.CustomBlending;this.mU.blendSrc=T.OneFactor;this.mU.blendDst=T.OneFactor;this.mU.transparent=true;
    this.p={tC:{value:null},tD:{value:null},tB:{value:null},res:{value:new T.Vector2()},shaft:{value:1},exp_:{value:1},black:{value:1},ca:{value:.012},vig:{value:.50},grain:{value:.045},near:{value:.03},far:{value:140},fog:{value:.023},desat:{value:.12},smear:{value:0},red:{value:0},fogC:{value:new T.Vector3(.0012,.0018,.0016)},ivp:{value:new T.Matrix4()},gl:{value:Array.from({length:12},()=>new T.Vector4())},gc:{value:Array.from({length:12},()=>new T.Vector3())},glare:{value:new T.Vector4(.5,.5,0,0)},hood:{value:new T.Vector2(1,0)}};
    Object.assign(this.p,u);this.mC=f(compF,this.p);this.scale=1;this.q={ms:4,ref:.5,px:1.5,sh:1};this.resize();
  }
  setQuality(n,touch){this.lv=0;this.q={high:{ms:4,ref:.6,px:2,sf:1},mid:{ms:4,ref:.45,px:1.25,sf:1},low:{ms:0,ref:.3,px:.8,sf:0}}[n];if(touch&&n!=='high'){this.q.ref=.35;this.q.sh=512}this.base=this.q;const z=this.q.sh||1024;if(this.shRT.width!==z)this.shRT.setSize(z,z);this.scale=1;this.p.shaft.value=this.q.sf;this.resize()}
  resize(){const W=innerWidth||1280,H=innerHeight||720;let pr=Math.min(devicePixelRatio||1,this.q.px)*this.scale;const cap=Math.sqrt(3.4e6/(W*H*pr*pr));if(cap<1)pr*=cap;const w=Math.max(2,W*pr|0),h=Math.max(2,H*pr|0);
    this.r.setPixelRatio(1);this.r.setSize(w,h,false);this.cam.aspect=W/H;this.cam.updateProjectionMatrix();this.w=w;this.h=h;
    this.rt?.dispose();this.rt?.depthTexture?.dispose();this.rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:this.q.ms,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)});
    this.bl?.forEach(b=>b.dispose());this.bl=[];let a=w,b=h;for(let i=0;i<6;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.bl.push(new T.WebGLRenderTarget(a,b,{type:T.HalfFloatType,depthBuffer:false}))}
    this.reRT.setSize(Math.max(64,w*this.q.ref|0),Math.max(64,h*this.q.ref|0));this.p.res.value.set(w,h);this.u.uRes.value.set(w,h)}
  // 動的オブジェクト用マテリアル
  mat(o={}){const m=new T.ShaderMaterial({glslVersion:T.GLSL3,vertexColors:true,vertexShader:dynV.replace('uniform vec4 uShift;','uniform vec4 uShift;'),fragmentShader:dynF,side:T.DoubleSide,transparent:!!o.decal||!!o.tr,depthWrite:!o.decal,defines:{...(o.map&&!o.decal?{MAP:1}:{}),...(o.decal?{DECAL:1}:{}),...(o.lines?{SKINUV:1}:{})},
      uniforms:{...this.u,...(o.mir?{uMZ:this.uMZ}:{}),uHu:{value:0},uMap:{value:o.map||null},uK:{value:new T.Vector4(o.layer??-1,o.rough??.7,o.skin?1:0,o.sc??1)},uTint:{value:new T.Vector3(...(o.tint||[1,1,1]))},uEmi:{value:new T.Vector3(...(o.emi||[0,0,0]))},uOp:{value:o.op??1},uWin:{value:o.win?1:0},uUV:{value:new T.Vector4(0,0,1,1)},uShift:{value:new T.Vector4(0,0,0,0)}}});
    if(o.decal){m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-2}return m}
  mesh(geo,m,cast=true){const me=new T.Mesh(typeof geo==='string'?this.A.geo[geo]:geo,m);me.frustumCulled=false;if(cast)me.layers.enable(1);return me}
  pass(m,t){this.fsq.material=m;this.r.setRenderTarget(t);this.r.render(this.fsq,this.fc)}
  // 遊んでいる途中で初めて使う物の準備を、読み込み中に済ませておく(途中のひっかかりを防ぐ)
  warmup(){const r=this.r;r.setRenderTarget(this.rt);r.compile(this.scene,this.cam);r.setRenderTarget(null);this.scene.traverse(o=>{const u=o.material?.uniforms;if(u?.uMap?.value)r.initTexture(u.uMap.value)})}
  // 自動画質: 重ければ段を下げる。0が元の画質
  setLevel(k){const b=this.base,L=[[1],[.86],[.74,.35],[.64,.3,2],[.54,.26,0,0],[.44,.22,0,0,1]][this.lv=k];this.scale=L[0];this.q={...b,ref:Math.min(b.ref,L[1]??1),ms:Math.min(b.ms,L[2]??9),half:!!L[4]};this.p.shaft.value=L[3]===0?0:b.sf;this.resize()}
  render(){
    const r=this.r,u=this.u,c=this.cam;r.info.reset();c.updateMatrixWorld(true);u.uCam.value.setFromMatrixPosition(c.matrixWorld);if(u.uBk.value>=0){u.uCamO.value.copy(u.uCam.value).applyMatrix4(u.uBI.value);u.uTPO.value.copy(u.uTP.value).applyMatrix4(u.uBI.value);u.uTDO.value.copy(u.uTD.value).transformDirection(u.uBI.value)}
    // 影
    if(u.uTC.value.x>0){const s=this.shCam;s.position.copy(u.uTP.value);s.up.set(0,1,0);s.lookAt(u.uTP.value.clone().add(u.uTD.value));s.updateMatrixWorld(true);u.uShM.value.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse);this.scene.overrideMaterial=this.depthMat;r.setRenderTarget(this.shRT);r.clear();r.render(this.scene,s);this.scene.overrideMaterial=null}
    // 床の映り込み
    u.uTK.value.w=this.noSh?0:1;const m=this.mir,S=new T.Matrix4().makeScale(1,-1,1);m.projectionMatrix.copy(c.projectionMatrix);m.projectionMatrixInverse.copy(c.projectionMatrixInverse);m.matrixWorldInverse.copy(c.matrixWorldInverse).multiply(S);m.matrixWorld.copy(m.matrixWorldInverse).invert();
    const cy=u.uCam.value.y;u.uMir.value=1;u.uCam.value.y=-cy;u.uCamO.value.y*=-1;const rt=u.uRefl.value;u.uRefl.value=null;const mm=[];for(const k in this.mm){const q=this.mm[k];if(q.visible){mm.push(q);q.visible=false}}      // 床の映り込みの中の鏡までは描かない
    if(!this.q.half||!(this.fr=(this.fr||0)+1&1)){r.setRenderTarget(this.reRT);r.render(this.scene,m)}for(const q of mm)q.visible=true;u.uRefl.value=rt;u.uMir.value=0;u.uCam.value.y=cy;u.uCamO.value.y*=-1;
    r.setRenderTarget(this.rt);r.render(this.scene,c);
    let src=this.rt;this.bl.forEach((b,i)=>{this.mD.uniforms.t.value=src.texture;this.mD.uniforms.px.value.set(1/src.width,1/src.height);this.mD.uniforms.first.value=i?0:1;this.pass(this.mD,b);src=b});
    const ac=r.autoClear;r.autoClear=false;for(let i=this.bl.length-1;i>0;i--){this.mU.uniforms.t.value=this.bl[i].texture;this.mU.uniforms.px.value.set(1/this.bl[i].width,1/this.bl[i].height);this.mU.uniforms.k.value=.78;this.pass(this.mU,this.bl[i-1])}r.autoClear=ac;
    const p=this.p;p.tC.value=this.rt.texture;p.tD.value=this.rt.depthTexture;p.tB.value=this.bl[0].texture;p.ivp.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).invert();this.pass(this.mC,null)
  }
}
