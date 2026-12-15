// Probe the actual public copy (including lazy GLBs and video bytes).
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url=process.argv[2];
assert(url?.startsWith('https://'));
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
 page.on('pageerror',error=>console.log(error.message.slice(0,180)));
 page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url().split('?')[0].slice(0,180))});
 page.setDefaultTimeout(50000);
 const response=await page.goto(url,{waitUntil:'domcontentloaded'});
 console.log('page',response.status(),await page.title());assert(response.ok());
 await page.waitForFunction(()=>document.querySelector('#source')?.textContent.includes('面'));
 await page.tap('#pair');
 await page.waitForFunction(()=>document.querySelector('#original')?.width>0&&!document.querySelector('#art').hidden);
 await page.tap('[data-model=B]');
 await page.waitForFunction(()=>document.querySelector('#label').textContent.includes('B ')&&document.querySelector('#wait').hidden);
 await page.tap('[data-model=New]');
 await page.tap('[data-v=action]');
 await page.waitForFunction(()=>document.querySelector('#source').textContent.includes('074'));
 await page.tap('#next');
 await page.waitForFunction(()=>document.querySelector('#seek').value==='1');
 console.log('Online 3D controls OK');
 const links=await page.evaluate(()=>Array.from(document.querySelectorAll('.links a'),a=>a.href));
 for(const href of links){
   const r=await page.request.get(href,{headers:{Range:'bytes=0-255'}});
   const bytes=await r.body();
   const media=href.endsWith('.mp4')?bytes.toString('ascii',4,8)==='ftyp':
     href.endsWith('.jpg')?bytes[0]===255&&bytes[1]===216:bytes.toString('ascii',0,4)==='RIFF';
   assert(r.ok()&&media,href.split('/').at(-1)+' HTTP '+r.status());
   await r.dispose();
 }
 console.log('Linked media OK',links.length);
}finally{await browser.close()}
