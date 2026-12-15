import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {validateBytes} from 'gltf-validator';
import {GLB} from '../v073/glb.mjs';
import {faceB} from '../v073/faceB.mjs';
import {silk as bakeSilk} from '../v073/silk.mjs';
import {costume} from '../v073/costume.mjs';
import {recutHair} from './hair.mjs';
import {sculpt,fittings} from './sculpt.mjs';
const out='assets/characters/v074', docs='docs/v074';
for (const path of [out,docs])fs.mkdirSync(path,{recursive:true});
const digest=d=>createHash('sha256').update(d).digest('hex');
const info={};
for(const lod of ['Game','Master']){
 const origin='assets/characters/v071/Serena071-'+lod+'.glb';
 const g=new GLB(origin), old=new GLB(origin);
 recutHair(g,lod);
 sculpt(g);
 await costume(g,lod,'B');
 const fitted=fittings(g);
 await faceB(g,lod); // reproject UVs, bake irradiance matte after the last vertex change
 bakeSilk(g,lod,'B'); // visibility and seed on the actual individual new locks
 for(const n of g.json.nodes)if(n.extras?.source?.includes('Serena-B'))n.extras.source='Serena 074';
 const file=out+'/Serena074-'+lod+'.glb';
 g.save(file);
 const buf=fs.readFileSync(file);
 if(lod==='Master')fs.writeFileSync(file+'.gz',gzipSync(buf,{level:9}));
 const re=new GLB(file), doc=re.json;
 const {issues}=await validateBytes(buf,{maxIssues:3000});
 const errors=issues.messages.filter(m=>m.severity===0);
 console.log(lod, fitted, errors.slice(0,3));
 assert.equal(issues.numErrors,0);
 assert.deepEqual(doc.skins[0].joints,old.json.skins[0].joints);
 assert.deepEqual(re.data(doc.skins[0].inverseBindMatrices),old.data(old.json.skins[0].inverseBindMatrices));
 const names=new Set(),meshes={},silk=[];
 for(const m of doc.meshes){
   const base=old.json.meshes.find(a=>a.name===m.name);
   assert.deepEqual(m.extras?.targetNames,base.extras?.targetNames);
   for(const n of m.extras?.targetNames||[])names.add(n);
   for(const p of m.primitives){
     const count=re.data(p.indices).length/3;
     meshes[m.name]=(meshes[m.name]||0)+count;
     if(m.name.startsWith('Hair_')){
       const v=re.data(p.attributes._SILK);
       assert(v.length===re.data(p.attributes.POSITION).length/3*4);
       silk.push(digest(v));
     }
     for (const t of p.targets||[]) for(const j of Object.values(t))assert(re.data(j).every(Number.isFinite));
   }
 }
 assert.equal(names.size,11);
 const b=new GLB('assets/characters/v073/Serena073-B-'+lod+'.glb');
 for (const i of [0,1,2,3])assert.equal(digest(re.png(i)),digest(b.png(i)));
 assert.notEqual(digest(re.png(4)),digest(b.png(4)));
 info[lod]={sha256:digest(buf),bytes:buf.length,images:doc.images.map((_,i)=>digest(re.png(i))),
   triangles:Object.values(meshes).reduce((a,b)=>a+b,0),meshes,joints:doc.skins[0].joints.length,
   expressions:[...names],fitted,silk,errors:issues.numErrors,warnings:issues.numWarnings,
   notes:issues.messages.filter(m=>m.severity===1).slice(0,8),
   clips:doc.animations.map(a=>a.name)};
 info[lod].bones=doc.skins[0].joints.map(i=>doc.nodes[i]).filter(n=>!/(Thumb|Index|Ring|Little|Middle|right)/.test(n.name)).map(n=>[n.name,n.translation?.map(a=>+a.toFixed(5))]);
}
fs.writeFileSync(docs+'/assets.json',JSON.stringify(info,null,2)+'\n');
