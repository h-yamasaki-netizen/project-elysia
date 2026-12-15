import {createServer} from 'vite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({close(){}});
globalThis.ProgressEvent??=class extends Event{};
const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
const measured={};
const rnd=x=>+x.toFixed(4);
const stats=a=>{
 const sorted=a.slice().sort((a,b)=>a-b);
 return {count:a.length,mean:rnd(a.reduce((s,v)=>s+v,0)/Math.max(a.length,1)),p95:rnd(sorted[Math.floor(.95*sorted.length)]||0),max:rnd(sorted.at(-1)||0)};
};
try{
 const {figure,files}=await server.ssrLoadModule('/studies/fit/figure.js');
 const {simulate,changes}=await server.ssrLoadModule('/studies/serena/sequence.js');
 const {dodgeSeconds,firstStrike}=await server.ssrLoadModule('/src/combat.ts');
 const read=async name=>{
   const asset='assets/characters/'+(name==='New'?'v074/Serena074-Game.glb':'v073/Serena073-'+name+'-Game.glb');
   files[name]=URL.createObjectURL(new Blob([readFileSync(asset)]));
   return figure(name);
 };
 const {gait074}=await server.ssrLoadModule('/assets/animations/weightShift.ts');
 const model=await read("New");
 const names=model.joints.map(b=>b.name);
 const candidates=[];
 for(const stepIn of [.071,.095,.044])for(const afterStrike of [.071,.125,.155,.191,.23])for(const clearance of [.09,.129,.16])for(const unroll of [17.8,23])for(const turnDecay of [15,24]){
   const gait={stepIn,afterStrike,clearance,unroll,turnDecay};
   let score=0,statsByRate={};
   for(const hz of [30,60]){
      const track=simulate(model,false,hz,Infinity,gait);
      const near=[],contact=[],deltas=[];
      const angular=(a,b)=>Math.max(...a.rotation.map((q,i)=>/Upper|Lower|Foot|hips|chest/.test(names[i])?q.angleTo(b.rotation[i])*180/Math.PI:0));
      for(let i=1;i<track.length;i++){
        const row=track[i],prev=track[i-1];
        deltas.push(angular(row,prev));
        if(row.mode!=='run'||prev.mode!=='run')continue;
        for(let j=0;j<2;j++){
          const f=row.feet[j],k=f[0][1]<f[1][1]?0:1;
          const a=f[k],b=prev.feet[j][k];
          const drift=1000*Math.hypot(a[0]-b[0],a[2]-b[2]);
          if(Math.abs(a[1])<.035&&Math.abs(b[1])<.035)near.push(drift);
          if(row.stance[j]&&prev.stance[j])contact.push(drift);
        }
      }
      const n=stats(near),c=stats(contact),d=stats(deltas);
      statsByRate[hz]=[n.mean,n.p95,n.max,c.mean,c.max,d.p95,d.max];
      score+=(n.mean+.1*n.p95+.05*n.max+3*c.mean+.135*c.max+.64*d.p95+.84*d.max)*(hz/60);
   }
   candidates.push({gait,score:rnd(score),statsByRate});
 }
 candidates.sort((a,b)=>a.score-b.score);
 console.log('base',JSON.stringify(candidates.find(o=>JSON.stringify(o.gait)===JSON.stringify(gait074))));
 for(const row of candidates.slice(0,10))console.log('candidate',JSON.stringify(row));
}finally{await server.close()}
