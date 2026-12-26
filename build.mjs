import {build} from 'esbuild';import fs from 'node:fs';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2021',legalComments:'inline'});
const js=r.outputFiles[0].text.replace(/<\/script/g,'<\\/script');
let h=fs.readFileSync('src/index.html','utf8');
h=h.replace('/*PACK*/',()=>fs.readFileSync('assets/pack.bin').toString('base64')).replace('/*GAME*/',()=>js);
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',h);fs.cpSync('public','dist',{recursive:true});console.log('dist/index.html',(h.length/1e6).toFixed(2),'MB');
