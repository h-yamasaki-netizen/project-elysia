import {createServer} from 'vite';
import {readFileSync,writeFileSync} from 'node:fs';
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
 const prior={};
 for(const hz of [30,60]){
   const frames={};
   for(const name of ['A','B','New']){
    const model=await read(name),old=name!=='New';
    const track=simulate(model,old,hz);
    frames[name]=track;
    const names=model.joints.map(b=>b.name);
    let byMode=[],contacts=[],nearGround=[],rotations=[],turns=[],drift=[],latency=[],worst=[],floats=[];
    const ids=names.map((n,i)=>/hips|spine|neck|chest|UpperArm|LowerArm|Foot|Hand|UpperLeg|LowerLeg|head/.test(n)?i:-1).filter(i=>i>=0);
    const angular=(a,b)=>{let peak=-1,joint='';
      for(const j of ids){const d=a.rotation[j].angleTo(b.rotation[j])*180/Math.PI;
        if(d>peak){peak=d;joint=names[j]}}
      return {peak,joint};
    };
    for(const [i,row] of track.entries()){
      assert([...row.position,...row.rotation.flatMap(q=>q.toArray()),...row.feet.flat(2)].every(Number.isFinite));
      assert(row.rotation.every(q=>Math.abs(1-q.length())<.0002));
      const prev=track[i-1];
      if(!i||prev.mode!==row.mode)byMode.push({at:rnd(row.t),action:row.mode,source:row.source});
      if(!i)continue;
      const {peak,joint}=angular(row,prev);
      rotations.push(peak);
      if(changes.some(([t])=>Math.abs(row.t-t)<.1))turns.push(peak);
      worst.push([rnd(peak),joint,rnd(row.t)]);
      if(row.mode==='run'&&prev.mode==='run')for(let j=0;j<2;j++){
        const foot=row.feet[j],other=prev.feet[j];
        const low=foot[0][1]<foot[1][1]?0:1;
        const a=foot[low],b=other[low],slide=1000*Math.hypot(a[0]-b[0],a[2]-b[2]);
        if(Math.abs(a[1])<.035&&Math.abs(b[1])<.035)nearGround.push(slide);
        if(row.stance[j]&&prev.stance[j]){
          contacts.push(slide);floats.push(Math.abs(a[1]*1000));
        }
      }
    }
    // Counterfactual has the very same history up to the input edge, then
    // continues holding the previous input. Ignore breathing and root travel.
    for(const sec of [.4,1,1.4,1.8,2.3,3.2,3.8,4.5]){
      const hold=simulate(model,old,hz,sec);
      const start=Math.round(sec*hz);
      const found=track.findIndex((f,i)=>i>start && i<=start+hz*.42 &&
        (angular(f,hold[i]).peak>.22 || f.hip.distanceTo(hold[i].hip)>.0006));
      latency.push([sec,found===-1?null:rnd((found-start)*1000/hz)]);
    }
    assert.equal(byMode.find(m=>m.action==='idle').source,old?'073 · motion/idle':'074 · breath + balance');
    assert.equal(byMode.find(m=>m.action==='run').source,old?'073 · GLB/run':'074 · stride + contact IK');
    for(const [kind,start,duration,next] of [['dodge',2.3,dodgeSeconds,'idle'],['strike',3.2,firstStrike.duration,'run']]){
      const event=byMode.findIndex(m=>m.action===kind);
      assert(event>=0);
      assert.equal(byMode[event].source,old?
        (kind==='dodge'?'073 · steps/evade':'073 · GLB/strike01'):
        (kind==='dodge'?'074 · vault + recovery':'074 · weight transfer + follow-through'));
      const exit=byMode[event+1];
      assert.equal(exit.action,next);
      assert(Math.abs(exit.at-start-duration)<=1/hz+.0002);
      byMode[event].elapsed=rnd(exit.at-start);
    }
    if(!old)assert(contacts.length>5);
    const rec={byMode,below35mmTravelPerFrameMM:stats(nearGround),plantedSlidingMM:stats(contacts),
      plantedHeightErrorMM:stats(floats),jointStepDegrees:stats(rotations),transitionDegrees:stats(turns),
      largestJumps:worst.sort((a,b)=>b[0]-a[0]).slice(0,8),responseMilliseconds:latency,
      path:track.filter((_,i)=>i%(hz/10)===0).map(f=>[rnd(f.t),...f.position.map(rnd)])};
    measured[name+hz]=rec;
    console.log(name,hz,rec.below35mmTravelPerFrameMM,rec.transitionDegrees,rec.largestJumps.slice(0,3));
   }
   // Sample the same sole points on both models during the new IK support
   // intervals. Also report the independent height-based test above.
   for(const which of ['A','B','New']){
    const samples=[];
    frames.New.forEach((f,i)=>{
      if(!i||f.mode!=='run'||frames.New[i-1].mode!=='run')return;
      for(let j=0;j<2;j++)if(f.stance[j]&&frames.New[i-1].stance[j]){
       const a=frames[which][i].feet[j][1],b=frames[which][i-1].feet[j][1];
       samples.push(Math.hypot(a[0]-b[0],a[2]-b[2])*1000);
      }
    });
    measured[which+hz].matchingSupportWindowsMM=stats(samples);
    assert.deepEqual(measured[which+hz].path,measured['New'+hz].path);
   }
 }
 writeFileSync('docs/v074/motion.json',JSON.stringify(measured,null,2)+'\n');
}finally{await server.close()}
