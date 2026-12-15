import {chromium} from 'playwright';
import {preview} from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const host=await preview({root:'studies/serena',configFile:false,preview:{host:'127.0.0.1',port:5371}});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(host.resolvedUrls.local[0]+'?capture');
 await p.waitForFunction(()=>window.study);
 const file=await p.evaluate(async()=>{
  const c=document.createElement('canvas'),g=c.getContext('2d');
  c.width=1540;c.height=1460;g.fillStyle='#f1eef4';g.fillRect(0,0,c.width,c.height);
  const cuts=[.2,.45,.61,.77,.95,1.08,1.46,1.87,2.1,2.36,2.47,2.58,2.64,2.79,3.32,3.46,3.61,3.9,4.06,4.66];
  for(const [i,seconds] of cuts.entries()){
    const x=(i%5)*308+4,y=Math.floor(i/5)*365;
    g.fillStyle='#fefcf9';g.fillRect(x,y+5,300,357);
    const info=await window.study.draw({seconds,follow:true,view:'action',variant:'New',angle:i<5?90:i<10?32:i<14?90:40},450,483);
    if(!info.calls||!info.source)throw Error('unsampled pose '+seconds);
    g.drawImage(document.querySelector('#model'),x,y+15,300,322);
    g.fillStyle='#493862';g.font='18px sans-serif';g.fillText(seconds.toFixed(2)+' s     '+info.mode,x+10,y+350);
  }
  return c.toDataURL('image/jpeg',.935);
 });
 assert.deepEqual(errors,[]);
 fs.writeFileSync('docs/v074/poses.jpg',Buffer.from(file.split(',')[1],'base64'));
}finally{await browser.close();await host.close()}
