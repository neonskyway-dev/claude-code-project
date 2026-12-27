// 設定・画面まわり。物語の説明はしない。
const $=i=>document.getElementById(i);
const KEY='dnlb.v1';
export const S=Object.assign({sens:1,vol:.85,bri:1,fov:68,q:'auto',inv:false,soft:false,guide:true,runs:0},(()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return{}}})());
export const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
export const show=(id,v)=>$(id).classList.toggle('off',!v);
export function bindSettings(onChange){
  const fmt={sens:v=>(+v).toFixed(2),vol:v=>Math.round(v*100),bri:v=>Math.round(v*100),fov:v=>v+'°'};
  for(const k of ['sens','vol','bri','fov']){const e=$(k),o=e.parentNode.querySelector('output');e.value=S[k];o.textContent=fmt[k](S[k]);e.oninput=()=>{S[k]=+e.value;o.textContent=fmt[k](S[k]);save();onChange(k)}}
  $('q').value=S.q;$('q').onchange=()=>{S.q=$('q').value;save();onChange('q')};
  for(const k of ['inv','soft','guide']){$(k).checked=S[k];$(k).onchange=()=>{S[k]=$(k).checked;save();onChange(k)}}
}
// いま何をすればよいかの案内。条件が満たされるまで出し続け、済んだら消す
const G_={
  click:['クリック','視点を動かす'],walk:['W','歩く'],look:['マウス','見回す'],turn:['Space','振り返る'],run:['Shift','速く歩く'],
  front:['Space','前へ向き直る'],gate:['Space','行き止まり。うしろを見る'],room:['','左の教室を通り抜ける'],freeze:['','動いてはいけない']};
const TOUCH={walk:'左側をなぞる',look:'右側をなぞる',turn:'右下',front:'右下',gate:'右下'};
let now='';
export function guide(id,mode=''){const h=$('hint');if(id===now)return;now=id;if(!id){h.style.opacity=0;return}
  let [k,t]=G_[id];if(mode==='touch')k=TOUCH[id]||'';if(mode==='drag'&&id==='look')k='ドラッグ';h.innerHTML=(k?`<kbd>${k}</kbd>`:'')+`<span>${t}</span>`;h.style.opacity=1}
const KJ='零一二三四五六七八九十';
export const kanji=n=>n<=10?KJ[n]:n<20?'十'+KJ[n-10]:n<100?KJ[n/10|0]+'十'+(n%10?KJ[n%10]:''):'数えきれないほど';
export const endLine=(n,c,t)=>line1(n)+(t?'\n'+(c===0?'あなたは、一度も見つからなかった。':`あの人は、${kanji(c)}度あなたを見つけた。`):'');
const line1=n=>n===0?'あなたは一度も振り返らなかった。だから、ここまで近づけた。':`あなたは${n>=100?'':''}${kanji(n)}${n>=100?'':'度'}、振り返った。`;
export {$};
