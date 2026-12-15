// Local head-space field in mm. Kept continuous across the separate sclera,
// eyelid, skin, and eyebrow meshes. Positive Z looks forward in the bind pose.
import { Matrix3, Vector3 } from 'three';
const bell=(v,c,w)=> Math.exp(-(((v-c)/w)**2));
const smooth=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t)};
function profile(x,y,z){
  const a=Math.abs(x), side=Math.sign(x), front=smooth(z,14,59);
  const cheek=bell(y,-38,29), orbit=bell(y,-13,22)*front;
  const corners=bell(a,58,13), eye=bell(a,39,31);
  // Slightly lower and separate the eyes. Taper the wing before the temple.
  const ox=orbit*(2.2*eye-.62*corners);
  const oy=orbit*(1.54*eye+.66*corners+.62*bell(a,22,9)+.068*(y+13)*eye);
  const jaw=smooth(z,-22,42)*smooth(a,4,42);
  const X = x+side*(ox+1.2*bell(y,5,32)*smooth(a,57,85)-
      (1.1*cheek+1.06*bell(y,-76,16)+.98*bell(y,-98,13))*jaw);
  const Y = y+oy-1.65*bell(y,-114,11)*bell(a,0,21)
      -.77*bell(y,-75,12)*bell(a,0,22)*front;
  // Relax the rim lateral to the far eye. Keep a convex cheek below it
  // and a short plane under the nasal tip. Avoid camera-dependent deltas.
  const Z = z+front*(
     2.25*eye*bell(y,-16,24)+2.8*corners*bell(y,-11,24)
     -2.4*bell(a,61,17)*cheek-1.5*bell(y,-61,18)*bell(a,40,16)
     +1.05*bell(a,0,7)*bell(y,-44,5)-1.15*bell(a,0,11)*bell(y,-53,6)
     -.85*bell(a,0,13)*bell(y,-87,7)+1.2*bell(a,0,17)*bell(y,-111,12));
  return [X,Y,Z];
}
function deformPoint(pt,n){
  const [x,y,z]=pt, p=profile(x,y,z), step=.025;
  if(!n)return [p,null];
  const J = [];
  for(let k=0;k<3;k++){
    const a=[x,y,z]; a[k]+=step;
    J.push(...profile(...a).map((s,i)=>(s-p[i])/step));
  }
  const m=new Matrix3().fromArray(J);
  if(m.determinant()<.18)throw Error('Folded facial field');
  return [p,new Vector3(...n).applyMatrix3(m.invert().transpose()).normalize().toArray()];
}
export function sculpt(g){
  for(const m of g.json.meshes)for(const p of m.primitives){
    if(p.attributes.JOINTS_0!=null)continue;
    const P=g.data(p.attributes.POSITION), N=g.data(p.attributes.NORMAL);
    const shapes=(p.targets||[]).map(t=>[g.data(t.POSITION),t.NORMAL==null?null:g.data(t.NORMAL)]);
    for(let k=0;k<P.length;k+=3){
      const at=(arr,s=1)=>[arr[k]*s,arr[k+1]*s,arr[k+2]*s];
      const base=at(P,1000),normal=at(N);
      const [b,n]=deformPoint(base,normal);
      for(const [d,dn] of shapes){
        if(!at(d).some(Boolean)&&(!dn||!at(dn).some(Boolean)))continue;
        const [target,tn]=deformPoint(base.map((v,j)=>v+d[k+j]*1000),
          dn&&normal.map((v,j)=>v+dn[k+j]));
        for(let j=0;j<3;j++){
          d[k+j]=(target[j]-b[j])/1000;
          if(dn)dn[k+j]=tn[j]-n[j];
        }
      }
      P.set(b.map(v=>v/1000),k); N.set(n,k);
    }
  }
}

// Rotate the stone, frame and feathers as a unit about the temple, keeping
// each tassel on its own bone. Keep the existing skeleton and weights.
export function fittings(g){
  let ornaments=0,collar=0;
  for(const m of g.json.meshes)for(const p of m.primitives){
    if(p.attributes.JOINTS_0==null)continue;
    const P=g.data(p.attributes.POSITION), N=g.data(p.attributes.NORMAL),
      u=g.data(p.attributes.TEXCOORD_0);
    const jewel=/^Aster|^Hair_/.test(m.name);
    for(let k=0;k<P.length;k+=3){
      const x=P[k]*1000,y=P[k+1]*1000,z=P[k+2]*1000;
      const tile=Math.floor(8*u[k*2/3])+8*Math.floor(4*(1-u[k*2/3+1]));
      if(jewel && tile>3 && y>1460 && Math.abs(x)>55){
        const s=Math.sign(x), ang=-s*.276,c=Math.cos(ang),sn=Math.sin(ang);
        const X=x-111*s,Z=z-30;
        // Keep the vane trim and the vane on one continuous transform.
        const wing=smooth(-Z,31,97);
        const radius=1-.21*wing;
        const fall=smooth(1750-y,48,149);
        P[k]=((113+fall*5)*s+radius*(c*X+sn*Z)-s*wing*13)*.001;
        P[k+1]=(1760+(y-1756)*(1-.07*wing-.032*fall))*.001;
        P[k+2]=(1+(c*Z-sn*X)-wing*20-fall*14)*.001;
        const nx=N[k],nz=N[k+2];
        N[k]=c*nx+sn*nz; N[k+2]=c*nz-sn*nx;
        ornaments++;
      }
      // Raise the high collar only; do not translate the neck or jaw.
      if(!jewel && y>1480 && y<1592 && Math.abs(x)<102 && tile!==10){
        const f=smooth(y,1480,1555)*(1-smooth(Math.abs(x),64,100));
        P[k+1]+=.007*f; collar++;
      }
    }
  }
  return {ornaments,collar};
}
