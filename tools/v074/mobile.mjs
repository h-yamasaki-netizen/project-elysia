import {chromium} from 'playwright';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const local=!process.argv[2];
const server=local&&await preview({root:'studies/serena',configFile:false,preview:{host:'127.0.0.1',port:5370}});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const url=local?server.resolvedUrls.local[0]:process.argv[2];
try {
 for(const [width,height,key] of [[390,844,'mobile'],[844,390,'landscape'],[1280,800,'desktop']]){
   const errors=[];
   const page=await browser.newPage({isMobile:width<1000,hasTouch:true,viewport:{width,height},deviceScaleFactor:1});
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,205))});
   page.on('response',r=>{if(r.status()>=400)console.log('http',r.status(),r.url().slice(0,150))});
   page.setDefaultTimeout(45000);
   await page.goto(url);
   const ready=async()=>page.waitForFunction(()=>document.querySelector('#wait')?.hidden);
   const check=async(label)=>{
     await page.waitForFunction(s=>document.querySelector('#source')?.textContent.includes(s),label);
     await ready();
   };
   await check('面');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const tap=async s=>{await page.tap(s);await page.waitForTimeout(130);await ready()};
   if(key!=='mobile')await tap('#pair');
   if(local)await page.screenshot({path:'docs/v074/'+key+'.jpg',quality:93});
   for(const model of ['Ref','A','B','New']){
    await tap('[data-model='+model+']');
    await page.waitForFunction(v=>document.querySelector('[data-model='+v+']').getAttribute('aria-pressed')==='true',model);
    if(model==='Ref')await check('原案');
    else await check('面');
   }
   await tap('[data-angle="45"]');
   await tap('#hair');
   await tap('#hair');
   if(key==='desktop'){
    await page.selectOption('#quality','Master');
    await page.waitForFunction(()=>document.querySelector('#label').textContent.includes('Master'));
    await ready();
   }
   await tap('[data-v=action]');
   await check('074');
   await tap('#next');await page.waitForFunction(()=>document.querySelector('#seek').value==='1');
   await tap('#back');await page.waitForFunction(()=>document.querySelector('#seek').value==='0');
   await tap('#play');
   await page.waitForFunction(()=>Number(document.querySelector('#seek').value)>5);
   await tap('#play');
   for(const [choice,mode] of [[5,'dodge'],[6,'idle'],[7,'strike'],[8,'run'],[9,'idle'],[7,'strike']]){
     await page.selectOption('#moment',{index:choice});
     await check(mode);
   }
   await tap('#next');await check('strike');
   if(local&&key==='mobile')await page.screenshot({path:'docs/v074/touch.jpg',quality:91});
   assert.deepEqual(errors,[]);await page.close();console.log(key,'OK');
 }
}finally{await browser.close();if(local)await server.close()}
