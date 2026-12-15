// Capture the comparison viewer. The fixed camera is never reset on a cut.
import {chromium} from 'playwright';
import {preview} from 'vite';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const file=process.argv[2],out='docs/v074/',dir=mkdtempSync(tmpdir()+'/serena-rushes-');
const angles={front:0,side:90,back:180,turntable:null};
assert(Object.hasOwn(angles,file));
const revolving=file==='turntable';
const host=await preview({root:'studies/serena',configFile:false,preview:{host:'127.0.0.1',port:5396}});
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
let count;
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(host.resolvedUrls.local[0]+'?capture');
 await page.waitForFunction(()=>window.study);
 count=await page.evaluate(({file,angle})=>{
  const board=document.createElement('canvas'),g=board.getContext('2d',{alpha:false});
  const source=document.querySelector('#model');
  const spin=angle===null;
  board.width=spin?740:918;board.height=spin?824:820;
  const label=(str,x,y,size=19)=>{
    g.fillStyle='#403252';g.font='500 '+size+'px sans-serif';g.fillText(str,x,y);
  };
  window.renderFrame=async index=>{
    const t=index/30;
    g.fillStyle='#efeaf3';g.fillRect(0,0,board.width,board.height);
    if(spin){
      const a=index*2;
      const blink=Math.exp(-(((index-13)/1.6)**2));
      const s={variant:'New',version:'Game',angle:a,view:'bust',pose:'T',zoom:1.12,
        morphs:{Blink:blink,Smile:.72*Math.max(0,1-index/45),Resolve:.68*Math.max(0,(index-141)/39)}};
      const info=await window.study.draw(s,882,940);
      if(!info.calls)throw Error('No geometry');
      g.fillStyle='#fffdf9';g.fillRect(10,48,720,766);
      g.drawImage(source,10,48,720,766);
      label('SERENA    /    07.4     TURN',25,31);
      label(a+'°',646,31);
    }else{
      for(const [j,variant] of ['B','New'].entries()){
        const info=await window.study.draw({angle,variant,version:'Game',view:'action',follow:false,seconds:t},898,354);
        if(!info.source||info.calls<2)throw Error('No pose source');
        const y=44+j*398;
        g.fillStyle='#fffdf9';g.fillRect(10,y,898,354);g.drawImage(source,10,y);
        label(j?'07.4   NEW':'07.3   B',24,y-13,21);
        label(info.mode.toUpperCase(),188,y-13,18);
        label(file.toUpperCase()+'     /     '+t.toFixed(2)+' s',685,y-13,17);
      }
    }
    return board.toDataURL('image/jpeg',.962);
  };
  return spin?180:Math.round(30*window.study.length);
 },{file,angle:angles[file]});
 assert(count>90&&count<=300);
 for(let i=0;i<count;i++){
   const uri=await page.evaluate(i=>window.renderFrame(i),i);
   writeFileSync(dir+'/'+String(i).padStart(4,'0')+'.jpg',Buffer.from(uri.split(',')[1],'base64'));
   if(i%30===0)console.log(file,i,count);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await host.close()}
const ff=(...args)=>execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
for(const fps of revolving?[30]:[30,15]){
 const path=out+file+(fps===30?'':'-half')+'.mp4';
 const filters=revolving?[]:['-vf',"drawtext=text='"+(fps===30?'1.0x':'0.5x')+"':x=430:y=13:fontsize=19:fontcolor=0x443451"];
 ff('-framerate',String(fps),'-i',dir+'/%04d.jpg',...filters,'-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','16','-movflags','+faststart',path);
 const movie=JSON.parse(execFileSync('ffprobe',['-loglevel','error','-show_streams','-of','json',path])).streams[0];
 console.log(path,movie.nb_frames,movie.duration,movie.avg_frame_rate);
 assert.equal(Number(movie.nb_frames),count);
 assert(Math.abs(Number(movie.duration)-count/fps)<.003);
}
const skip=revolving?15:14;
ff('-i',out+file+'.mp4','-vf',"select='not(mod(n,"+skip+"))',scale=392:-2,tile=3x4",'-frames:v','1','-q:v','2',out+'decoded-'+file+'.jpg');
if(!revolving){
 ff('-i',out+file+'-half.mp4','-vf',"select='eq(n,14)+eq(n,18)+eq(n,23)+eq(n,29)+eq(n,43)+eq(n,54)+eq(n,70)+eq(n,74)+eq(n,79)+eq(n,101)+eq(n,104)+eq(n,119)',crop=898:354:10:442,scale=500:-2,tile=3x4",'-frames:v','1','-q:v','2',out+'detail-'+file+'.jpg');
}
