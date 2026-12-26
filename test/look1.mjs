import {open,shot,run} from './h.mjs';const {b,p,err}=await open();
console.log(err.slice(0,6).join('\n'));await shot(p,'00title');
await p.evaluate(()=>{__G.start()});await run(p,3);await shot(p,'01start');await run(p,9,{KeyW:1});await shot(p,'02walk');await run(p,15,{KeyW:1});await run(p,.5,{KeyW:0});await shot(p,'03walk');
console.log(await p.evaluate(()=>[__G.p.z,__G.state,__G.g.r.info.render.calls,__G.g.r.info.render.triangles]));console.log(err.slice(0,8).join('\n'));await b.close();
