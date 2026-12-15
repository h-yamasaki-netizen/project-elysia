// Applies to the existing Serena06 and the 071-derived study skeleton.
// World distance comes exclusively from the caller. Never move the collider.
import * as T from "three";
import {displacement as displacement074,contact,dodgeSeconds,firstStrike} from "../../src/combat";

export const travelSpeed={walk:2.1,run:5.1,sprint:8,dodge:12} as const;
export const source074 = {
  idle:"074 · breath + balance", run:"074 · stride + contact IK",
  dodge:"074 · vault + recovery", strike:"074 · weight transfer + follow-through",
};
export function actionClock(dodgeRemaining:number, firstProgress:number, speed:number){
  if(dodgeRemaining>1e-8)return {id:"dodge" as const,t:dodgeSeconds-dodgeRemaining};
  if(firstProgress>0 && firstProgress<1)return {id:"strike" as const,t:firstStrike.duration*firstProgress};
  return {id:speed>.05?"run" as const:"idle" as const,t:0};
}
const {sin,cos,PI,min,max,abs,atan2,sqrt}=Math;
const tau=PI*2, clamp=(x:number)=>max(0,min(1,x));
const bell=(x:number,c:number,w:number)=>Math.exp(-(((x-c)/w)**2));
const ease=(x:number,a=0,b=1)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const approach=(v:number,u:number,w:number,dt:number)=>v+(u-v)*(1-Math.exp(-w*dt));
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const Q=()=>new T.Quaternion();
const world=(b:T.Object3D)=>b.getWorldPosition(V());
const worldQ=(b:T.Object3D)=>b.getWorldQuaternion(Q());
const euler=(x:number,y:number,z:number)=>Q().setFromEuler(new T.Euler(x,y,z,"YXZ"));
const wrap=(a:number)=>atan2(sin(a),cos(a));

// Time-indexed keys. Monotonic slopes prevent elbow recoil from overshooting.
function channel(t:number,keys:number[][]){
  let i=0;while(i<keys.length-2&&t>keys[i+1][0])i++;
  const a=keys[i], b=keys[i+1], d=b[0]-a[0], u=clamp((t-a[0])/d);
  const slope=(i:number,k:number)=>(keys[i+1][k]-keys[i][k])/(keys[i+1][0]-keys[i][0]);
  const tangent=(i:number,k:number)=>{
    if(i===0||i===keys.length-1)return 0;
    const l=slope(i-1,k),r=slope(i,k);return l*r>0?2*l*r/(l+r):0;
  };
  return a.slice(1).map((v,j)=>v+(b[j+1]-v)*ease(u)+d*u*(1-u)*((1-u)*tangent(i,j+1)-u*tangent(i+1,j+1)));
}
// Seconds, pelvis yaw, shoulder girdle relative yaw, right shoulder swing,
// relaxed arm drop, elbow flexion, pelvis compression, lateral loading, wrist.
const cut=[
 [0,0,0,-.07,1.31,.19,.025,0,0],
 [.055,-.16,-.14,-.36,1.13,.44,.052,.03,-.10],
 [.121,-.39,-.59,-.55,.56,.88,.123,.052,-.25],
 [.161,-.23,-.72,-.51,.09,.78,.131,.026,-.32],
 [.211,.095,-.33,.06,-.14,.48,.111,-.015,-.19],
 [contact,.31,.23,.94,-.13,.28,.152,-.056,-.02],
 [.323,.39,.66,1.51,.35,.39,.157,-.067,.235],
 [.403,.33,.71,1.46,.68,.65,.136,-.058,.29],
 [.513,.19,.38,1.06,.84,.71,.092,-.012,.10],
 [.64,.025,.06,.19,1.20,.46,.053,.015,-.066],
 [firstStrike.duration,0,0,-.07,1.31,.19,.025,0,0]
];
// Seconds normalized ONLY over dodgeSeconds: dip, drive, float, landing.
const vault=[
 [0,0,0,0,0],[.13,.134,.27,-.12,.26],[.29,.105,.47,-.24,.71],
 [.51,.008,.54,-.17,1],[.73,.064,.46,.14,.69],[.9,.163,.26,.12,.21],[1,.114,.15,.045,0]
];

export type Movement074={speed:number;dodge:number;strike:number;enabled:boolean;sway?:boolean};
export const gait074={stepIn:.071,afterStrike:.071,clearance:.129,unroll:17.8,turnDecay:24};
export function weightShift(root:T.Object3D,gait=gait074){
  const lookup=new Map<string,T.Object3D>();
  root.traverse(b=>{if(b.name)lookup.set(b.name,b)});
  const get=(n:string)=>lookup.get(n)!;
  const hips=get("hips"),home=hips.position.clone();
  root.updateWorldMatrix(true,true);
  const legs=[1,-1].map(s=>{
    const prefix=s===1?"left":"right";
    const U=get(prefix+"UpperLeg"), L=get(prefix+"LowerLeg"), F=get(prefix+"Foot");
    const rel=(obj:T.Object3D)=>root.worldToLocal(world(obj));
    const ankle=rel(F),shin=rel(L),upper=rel(U);
    const toe=V(0,-ankle.y,.076);
    return {s,prefix,U,L,F,ankle,toe,lenA:upper.distanceTo(shin),lenB:shin.distanceTo(ankle),
      anchor:world(F),bearing:worldQ(F),position:world(F),rotation:worldQ(F),
      support:false,groundY:0,stopFrom:world(F),stopQ:worldQ(F),
      stopDelay:0,settle:false};
  });
  const chain=["hips","spine","chest","neck","head",...legs.flatMap(({prefix:p})=>
    ["Shoulder","UpperArm","LowerArm","Hand","UpperLeg","LowerLeg","Foot","Locks","Ends",
     "Ribbon","Train","Tassel","Temple","Pleat","Counter"].map(s=>p+s))].map(get).filter(Boolean);
  const previous=chain.map(b=>b.quaternion.clone());
  const saved=home.clone();
  let time=0,cycle=.072,load=0,braking=0,bank=0,accel=0,headTurn=0,drive=0,tail=0,ends=0;
  let catchStep=false;
  let turnLag=0,oldSpeed=0,lastYaw=0,entry=0,landing=0,prevMode="",previousRoot=world(root);
  const reset=()=>{
    prevMode=""; turnLag=0;time=load=braking=bank=accel=headTurn=drive=tail=ends=oldSpeed=landing=entry=0;
    cycle=.072;
    for(const l of legs)l.support=l.settle=false;
  };
  // Invert a two-segment leg in world space. The pole comes from the pelvis,
  // not the view. Bone axes and lengths are read independently from each rig.
  function solve(l:typeof legs[number], goal:T.Vector3, orient:T.Quaternion, pole:T.Vector3, scale:number){
    const {U,L,F}=l;
    const origin=world(U),a=l.lenA*scale,b=l.lenB*scale;
    const direction=goal.clone().sub(origin);
    const d=Math.max(Math.abs(a-b)+.0001,Math.min(direction.length(),a+b-.0002));
    direction.normalize();
    const h=(a*a+d*d-b*b)/(2*d);
    const knee=origin.clone().addScaledVector(direction,h)
      .addScaledVector(pole.addScaledVector(direction,-pole.dot(direction)).normalize(),sqrt(max(0,a*a-h*h)));
    const point=(joint:T.Object3D,child:T.Object3D,target:T.Vector3)=>{
      const local=joint.parent!.worldToLocal(target.clone()).sub(joint.position).normalize();
      joint.quaternion.setFromUnitVectors(child.position.clone().normalize(),local);
    };
    point(U,L,knee);point(L,F,goal);
    F.quaternion.copy(worldQ(L).invert().multiply(orient));
  }
  function step(dt:number,state:Movement074){
    dt=Math.max(0,dt);
    const {speed,dodge,strike}=state;
    const clock=actionClock(dodge,strike,speed),mode=state.enabled?clock.id:"base";
    const now=world(root),orientation=worldQ(root),scale=root.getWorldScale(V()).y;
    const heading=V(0,0,1).applyQuaternion(orientation),angle=atan2(heading.x,heading.z);
    const first=!prevMode||now.distanceTo(previousRoot)>1.4;
    const turn=first?0:wrap(angle-lastYaw);
    const distance=first?0:Math.hypot(now.x-previousRoot.x,now.z-previousRoot.z)/scale;
    if(prevMode!==mode)entry=0;
    const prev=prevMode;
    if(prev!==mode)catchStep=prev==="strike"&&mode==="run";
    if(prev==="dodge" && mode!=="dodge")landing=1;
    previousRoot=now;lastYaw=angle;prevMode=mode;time+=dt;entry+=dt;
    const savePose=()=>{saved.copy(hips.position);chain.forEach((b,i)=>previous[i].copy(b.quaternion))};
    const blendPose=(t:number)=>{
      for(const [i,b] of chain.entries())b.quaternion.slerp(previous[i],1-t);
      hips.position.lerp(saved,1-t);
    };
    if(mode==="base"){
      if(!first&&entry<.105)blendPose(1-Math.exp(-42*dt));
      for(const l of legs)l.support=l.settle=false;
      savePose();return mode;
    }
    const cutOn=mode==="strike",jump=mode==="dodge",moving=mode==="run";
    if(prev!==mode&&moving)cycle=prev==="strike"?gait.afterStrike:gait.stepIn;
    turnLag=first?0:wrap(turnLag+turn)*Math.exp(-(cutOn?38:gait.turnDecay)*dt);
    if(abs(turnLag)<.0002)turnLag=0;
    const travelAxis=orientation.clone().multiply(euler(0,-turnLag,0));
    const t=cutOn?clock.t:0, u=jump?clamp(clock.t/dodgeSeconds):0;
    const [twist,thorax,swing,drop,fold,down,transfer,flick]=channel(t,cut);
    const [dip,bow,wind,float]=channel(u,vault);
    const v=moving?clamp(speed/5.1):0;
    load=approach(load,v,moving?17:15,dt);
    bank=approach(bank,Math.max(-1,min(1,turn/max(dt,.001)/6)),12,dt);
    headTurn=approach(headTurn,bank,19,dt);
    braking=approach(braking,!moving&&!jump&&!cutOn?load:0,23,dt);
    accel=approach(accel,moving?max(0,v-oldSpeed):0,13,dt);
    oldSpeed=v;
    landing*=Math.exp(-13*dt);
    if(moving){
      const stride=1.56+1.19*ease(speed,1.8,5.1)+.74*ease(speed,5.1,8);
      cycle=(cycle+distance/stride)%1;
    }
    const phase=cycle*tau;
    const run=load*(jump?1-ease(u,0,.22):cutOn?1-ease(t,0,.14):1);
    const pump=cos(phase-.72)*run, sway=cos(phase-.58)*run;
    const breath=sin(time*1.97), stagger=sin(time*1.97-.55);
    const force=jump?1:cutOn?bell(t,contact,.157):run;
    drive=approach(drive,force,15,dt);tail=approach(tail,drive,9,dt);ends=approach(ends,tail,7,dt);
    const fall=.027*run*cos(2*phase-1.25);
    const compress=down+dip+fall+.036*run+.066*braking+.108*landing+.034*accel;
    hips.position.copy(home).add(V(
      transfer+.02*sway+.01*breath*(1-run)+bank*.036,
      -compress+.003*breath, .03*run+.032*float-.036*braking));
    const lean=.205*run+bow+.16*braking+.08*landing+.16*accel+.12*bell(t,.33,.16);
    const set=(name:string,x:number,y:number,z:number)=>{
      const b=get(name);if(b)b.rotation.set(x,y,z,"YXZ");
    };
    set("hips",lean*.17,twist+wind-.128*pump-turnLag,.028*sway-.081*bank);
    set("spine",.018+lean*.56,thorax*.49+.158*run*cos(phase-.98),-.057*sway-.083*bank);
    set("chest",lean*.29+.018*stagger,thorax*.51+.218*run*cos(phase-1.26),.047*run*cos(phase-1.33)-.065*bank+transfer*1.23);
    set("neck",-lean*.56,-.39*(twist+thorax)+.14*bank-.091*pump,.062*headTurn);
    set("head",-.022-lean*.35+.013*sin(time*1.97-1.1),-.36*(twist+thorax)+.14*headTurn-.09*run*cos(phase-1.47),.012*stagger+.06*headTurn);
    const sideAxis=V(1,0,0).applyQuaternion(travelAxis);
    heading.set(0,0,1).applyQuaternion(travelAxis);
    for(const l of legs){
      const {s,prefix:p}=l;
      const f=(cycle+(s>0?0:.5))%1;
      const beat=f*tau;
      const arm=cos(beat-.95)*run, elbow=cos(beat-1.36)*run;
      const reach=bell(t,.244,.144);
      const other=s>0, attack=cutOn?ease(t,0,.038)*(1-ease(t,.65,firstStrike.duration)):0;
      const windmill=other?-.11-.92*reach:swing;
      // Delayed reach through elbow and wrist; palms keep the authored grip.
      set(p+"Shoulder",.032*arm,-.11*pump-s*.133*attack*windmill,-s*(.048-.044*arm)+s*.12*attack);
      set(p+"UpperArm",.62*arm+.55*float-.07*run-.05,
        s*(.105+.26*arm+.28*float)-s*attack*(windmill+.1),
        s*(-1.29+.21*run+.025*arm+.39*float+attack*(other?.52*reach:1.29-drop)));
      set(p+"LowerArm",-.14*elbow, -s*(.214+.51*run+.25*elbow+.21*float+
        attack*(other?.22*reach:fold-.21)),s*(.018+.15*run+.02*elbow+.11*float));
      set(p+"Hand",.028+.085*run*sin(beat-1.63)+float*.12,
        -s*(.06+.13*run+.23*float+attack*(other?-.18*reach:flick)),
        -s*(.055+.072*run+.078*float+.19*attack*reach));
      const slow=ease(speed,3.2,1.9);
      const stance=.222+.24*slow-.046*ease(speed,5.1,8);
      const swingTime=clamp((f-stance)/(1-stance));
      const stride=1.56+1.19*ease(speed,1.8,5.1)+.74*ease(speed,5.1,8);
      const span=stride*stance;
      let offset=(s>0?.055:-.047), roll=0, height=0, lateral=.023;
      let support=true;
      if(moving){
        const w=swingTime, peak=sin(PI*w)**2;
        support=f<stance;
        offset=span*.5-stride*f+stride*ease(w) - .065*peak*sin(tau*w);
        height=(peak*(.08+.116*load+.068*cos(PI*w))+gait.clearance*sin(PI*w))*(1-.55*slow);
        roll=peak*(1.28-.74*slow)*cos(2.61*w-.29);
        lateral=.008+.037*peak;
      }else if(jump){
        offset=s*(.305*float-.128*bell(u,.924,.13));
        height=(s>0?.133:.289)*float;
        lateral=.07+.047*float; roll=(s>0?.235:.96)*float;
        support=u>.963||u<.04;
      }else if(cutOn){
        const lead=s<0, start=lead?.044:.299, finish=lead?.249:.566;
        const walk=ease(t,start,finish);
        // One foot crosses the travel curve, the other follows through.
        support=t<=start||t>=finish;
        offset=lead?-.047+.68*walk:.055+.354*walk;
        offset-=displacement074(t);
        lateral+=lead?.077*walk:.068*walk;
        height=(lead?.14:.081)*sin(PI*walk);
        roll=(lead?.29:.46)*sin(tau*walk);
      }
      const goal=V(l.ankle.x+s*lateral,l.ankle.y+height,l.ankle.z+offset)
        .applyQuaternion(travelAxis).multiplyScalar(scale).add(now);
      const rotation=travelAxis.clone().multiply(euler(roll,s*.059,0));
      // Deceleration: keep the supporting heel down while the other leg
      // completes its arc. Never replace a raised knee with the idle pose.
      if(!first && mode==="idle" && prev!==mode && prev!=="base"){
        l.stopFrom.copy(l.position);l.stopQ.copy(l.rotation);
        l.stopDelay=l.support?.119:0;
        l.settle=!l.support||goal.distanceTo(l.position)>.145*scale;
      }
      if(l.settle&&mode==="idle"){
        const reach=clamp((entry-l.stopDelay)/.19);
        const h=ease(reach);
        goal.lerpVectors(l.stopFrom,goal,h);
        goal.y+=.028*scale*sin(PI*h);
        rotation.slerp(l.stopQ,1-h);
        support=reach>=1||reach===0;
        if(reach>=1)l.settle=false;
      }else l.settle=false;
      const dist=world(l.U).distanceTo(l.anchor);
      // Run input is already moving the capsule near the end of the cut.
      // Release the trailing ankle before it hits the extension limit.
      if(cutOn && t>.575 && distance>.008){
        const release=ease(t,.575,.755);
        if(s<0){
          support=false;
          goal.y+=.052*scale*release;
          goal.z-=.048*scale*release*heading.z;
          goal.x-=.048*scale*release*heading.x;
        }else if(l.support&&dist>(l.lenA+l.lenB-.017)*scale) support=false;
      }
      if(catchStep&&entry<.082 && s<0) support=false;
      if(first||prev==="base"||!l.support||!support||
          (prev!==mode && (jump||prev==="dodge"))||dist>(l.lenA+l.lenB)*scale*1.29){
        if(support){
          if(!first && prev!=="base" && l.support && prev!==mode && !jump && prev!=="dodge" &&
             dist<(l.lenA+l.lenB)*scale){
            goal.x=l.position.x;goal.z=l.position.z;
          }else if(!first&&prev!=="base"&&mode==="idle"&&l.support){
            goal.x=l.position.x;goal.z=l.position.z;
          }
          l.anchor.copy(goal);l.bearing.copy(rotation);l.groundY=now.y;
        }
      }
      if(support){
        l.anchor.y+=now.y-l.groundY;l.groundY=now.y;
        goal.copy(l.anchor);rotation.copy(l.bearing);
      }
      if(!first&&entry<.127&&prev!=="base"&&!support&&mode!=='idle'){
        const k=1-Math.exp(-(jump?39:catchStep?13+entry*310:32)*dt);
        goal.lerp(l.position,1-k);rotation.slerp(l.rotation,1-k);
      }
      l.support=support;
      l.position.copy(goal);l.rotation.copy(rotation);
    }
    // Lower the pelvis enough to keep a planted foot reachable. Solve
    // after both goals have been selected so the second cannot undo the first.
    let sink=0;
    for(const l of legs)if(l.support){
      const q=world(l.U).sub(l.position),d=(l.lenA+l.lenB-.002)*scale;
      sink=max(sink,q.y-sqrt(max(0,d*d-q.x*q.x-q.z*q.z)));
    }
    hips.position.y-=min(.19,sink/scale);
    for(const l of legs){
      const {s,prefix:p}=l;
      solve(l,l.position,l.rotation,heading.clone().addScaledVector(sideAxis,s*(.11+.12*float)),scale);
      // A swinging leg carries angular velocity through the exit. Bound the
      // unweighted arc only; contact positions are still solved exactly.
      if(!first && prev!=="base" && !l.support){
        for(const joint of [l.U,l.L,l.F]){
          const i=chain.indexOf(joint);
          const limit=joint===l.L?gait.unroll:gait.unroll*1.12;
          const d=previous[i].angleTo(joint.quaternion);
          if(d>limit*dt)joint.quaternion.slerp(previous[i],1-limit*dt/d);
        }
      }
      const hair=state.sway===false?0:1;
      const wave=sin(time*2.33+s*.65);
      set(p+"Locks",hair*(.26*tail+.028*wave),-bank*.09*hair,s*(.034*wave+.057*drive)*hair);
      set(p+"Ends",hair*(.31*ends+.052*sin(time*2.33+s*.65-.94)),0,hair*(s*.055*wave+.066*bank));
      set(p+"Ribbon",hair*(.62*tail+.066*wave),s*.085*tail*hair,hair*s*(.036+.041*wave));
      set(p+"Train",hair*(.4*ends+.077*sin(time*2.33+s*.65-1.34)),bank*.056*hair,hair*s*.047*wave);
      set(p+"Tassel",hair*(.14*wave-.22*drive),0,hair*(s*.117*wave+.1*bank));
      set(p+"Temple",hair*(-.091*tail+.039*wave),0,hair*s*.063*wave);
      set(p+"Pleat",min(0,l.U.rotation.x*.77),0,0);
      set(p+"Counter",max(0,l.U.rotation.x*.75),0,0);
    }
    // Inertial hand-off between poses, with no bind-pose frame.
    if(!first&&entry<.135){
      const k=1-Math.exp(-(jump?31:23)*dt);
      for(const [i,b] of chain.entries()){
        if(legs.some(l=>l.support&&(b===l.F||b===l.U||b===l.L)))continue;
        if(b!==hips&&!legs.some(l=>b===l.F||b===l.U||b===l.L))b.quaternion.slerp(previous[i],1-k);
      }
    }
    savePose();root.updateWorldMatrix(true,true);
    return mode;
  }
  return {step,reset,legs,source:()=>prevMode};
}
