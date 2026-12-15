import * as T from 'three';
import {Combat, firstStrike, displacement, dodgeSeconds} from '../../src/combat';
import {weightShift, actionClock, source074,travelSpeed} from '../../assets/animations/weightShift';
import {strides} from '../../assets/animations/steps';
export const length=5.6;
export const changes=[
 [0,'待機'], [.4,'発進'], [1.0,'左へ'],[1.4,'右へ'], [1.8,'減速'],[2.3,'回避'],[2.3+dodgeSeconds,'待機へ'],
 [3.2,'初段'], [3.2+firstStrike.duration,'走行へ'], [4.5,'停止']
];
const vec=(...v)=>new T.Vector3(...v);
const origin=vec(-.60,0,-2.30);
export const sampleRate=60;
function drive(time){
 if(time>=.4 && time<1.8) return time<1?0:time<1.4?1.14:-1.14;
 if(time>=3.8&&time<4.5)return 0;
 return null;
}
export function simulate(model, old, hz=60, interrupt=Infinity,gait){
 const {root,joints}=model;
 root.position.copy(origin);root.rotation.set(0,0,0);
 model.apply({pose:'T',swords:true,sway:false});
 root.updateMatrixWorld(true);
 const c=new Combat(), controller=weightShift(root,gait), data=[];
 const footMarkers=controller.legs.map(l=>[
   l.F.worldToLocal(vec(l.position.x,0,l.position.z-.018)),
   l.F.worldToLocal(vec(l.position.x,0,l.position.z+.084))
 ]);
 const pos=()=>root.position.toArray(),trial=drive(interrupt-1e-5);
 let direction=0,speed=0,phase=0, dash=vec(),age=0,prior='';
 for(let i=0;i<=Math.round(hz*length);i++){
   const t=i/hz,dt=i?1/hz:0,from=(i-1)/hz;
   const heading=from>=interrupt?trial:drive(from), moving=heading!=null;
   if(i===Math.round(2.3*hz)+1 && interrupt>2.3){
     c.evade();
     // Input is backward in this turn. Orientation remains unchanged.
     dash.set(0,0,-1);
   }
   if(i===Math.round(3.2*hz)+1 && interrupt>3.2)c.start(0);
   speed=T.MathUtils.damp(speed,moving?travelSpeed.run:0,moving?18:52,dt);
   let pace=moving&&!c.active&&!c.dodge?speed:0;
   if(moving&&!c.active&&!c.dodge){
     const angle=heading-direction;
     direction+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-30*dt));
   }
   const delta=vec();
   if(moving)delta.set(Math.sin(heading),0,Math.cos(heading)).multiplyScalar(
     speed*dt*(c.active?T.MathUtils.smoothstep(c.elapsed,c.plan.cancel[0],c.duration):1));
   if(c.dodge)delta.copy(dash).multiplyScalar(travelSpeed.dodge*Math.min(dt,c.dodge));
   if(c.active)delta.addScaledVector(vec(Math.sin(direction),0,Math.cos(direction)),
     displacement(c.elapsed+dt)-displacement(c.elapsed));
   root.position.add(delta);root.rotation.y=direction;
   c.tick(dt,()=>{});
   if(!c.dodge&&!c.active&&moving)pace=speed;
   const state={speed:pace,dodge:c.dodge,strike:c.progress,enabled:true};
   const clock=actionClock(c.dodge,c.progress,pace);
   const mode=clock.id;
   if(prior!==mode)age=0;
   age+=dt;
   phase=(phase+dt*pace/strides[pace<=3?0:1])%1;
   const source=old?({idle:'073 · motion/idle',run:'073 · GLB/run',strike:'073 · GLB/strike01',dodge:'073 · steps/evade'})[mode]:source074[mode];
   if(old)model.apply({pose:mode,swords:true,sway:true,
     phase:mode==='idle'?age/3.6%1:mode==='run'?phase:mode==='dodge'?clock.t/dodgeSeconds:c.progress});
   else controller.step(dt,state);
   root.updateMatrixWorld(true);
   const feet=controller.legs.map((l,k)=>footMarkers[k].map(p=>l.F.localToWorld(p.clone()).toArray()));
   data.push({t,mode,source,feet,stance:controller.legs.map(l=>l.support),position:pos(),direction,
     rotation:joints.map(j=>j.quaternion.clone()),hip:root.getObjectByName('hips').position.clone()});
   prior=mode;
 }
 root.position.set(0,0,0);root.rotation.set(0,0,0);
 model.apply({pose:'T',swords:true,sway:false});
 return data;
}
const cached=new WeakMap();
export function applyFrame(model,old,seconds){
 if(!cached.has(model))cached.set(model,simulate(model,old));
 const track=cached.get(model),frame=track[T.MathUtils.clamp(Math.round(seconds*sampleRate),0,track.length-1)];
 model.root.position.fromArray(frame.position);
 model.root.rotation.y=frame.direction;
 model.joints.forEach((j,k)=>j.quaternion.copy(frame.rotation[k]));
 model.root.getObjectByName('hips').position.copy(frame.hip);
 model.root.updateMatrixWorld(true);
 return frame;
}
