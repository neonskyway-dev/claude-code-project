import {build} from 'esbuild';import fs from 'node:fs';import {createHash} from 'node:crypto';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2021',legalComments:'inline'});
// 公開先のURL(LINEなどに貼ったときの絵と題に使う)。Cloudflare Pagesでは、配信ごとの印を外した本番のURLにする
const E=process.env,SITE=E.SITE||(E.CF_PAGES_URL?E.CF_PAGES_URL.replace(/^https:\/\/[^.]+\.(?=[^.]+\.pages\.dev)/,'https://').replace(/\/*$/,'/'):'https://neonskyway-dev.github.io/claude-code-project/');
const js=r.outputFiles[0].text.replace(/<\/script/g,'<\\/script'),pack=fs.readFileSync('assets/pack.bin'),h=fs.readFileSync('src/index.html','utf8').replaceAll('%SITE%',SITE).replace('/*GAME*/',()=>js);
// 公開版: 画面と素材を分け、読み込みの進み具合を見せる(拡張子txtは、配信側で圧縮してもらうため)
fs.mkdirSync('dist',{recursive:true});const v=createHash('sha256').update(pack).digest('hex').slice(0,10);
fs.writeFileSync('dist/pack.txt',pack);fs.writeFileSync('dist/index.html',h.replace('/*PACK*/',`@pack.txt?v=${v} ${pack.length}`));fs.cpSync('public','dist',{recursive:true});if(E.CF_PAGES_COMMIT_SHA)fs.writeFileSync('dist/version.txt',E.CF_PAGES_COMMIT_SHA+'\n');
// 1ファイル版: サーバーなしでそのまま開ける
fs.mkdirSync('offline',{recursive:true});fs.writeFileSync('offline/index.html',h.replace('/*PACK*/',()=>pack.toString('base64')));
console.log('dist',((h.length+pack.length)/1e6).toFixed(2),'MB');
