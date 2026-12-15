import {changes,length,sampleRate} from './sequence.js';

const sheets=document.documentElement.hasAttribute('data-checkout')?
  ["01_face_turnaround.webp","02_head_base.webp","03_hair_breakdown.webp","04_facial_details.webp","05_fullbody.webp","06_costume_parts.webp"].map(name=>'../../docs/references/serena/'+name):
  Object.values(import.meta.glob('../../docs/references/serena/0*.webp',{eager:true,query:'?url',import:'default'}));
const $=id=>document.getElementById(id);
const movies={turntable:'一周',front:'正面',side:'側面',back:'背面'};
function resources(){
  function link(id,label,url){
    const a=document.createElement('a');
    a.textContent=label;a.href=url;$(id).append(a);return a;
  }
  const plates={face:'顔',head:'髪なし',outline:'輪郭',angles:'左右の斜め',hair:'背面の髪',cascade:'後ろ髪と③',parts:'目と口・肩',full:'全身',clay:'無彩色',expression:'表情',poses:'連続動作'};
  for(const [k,v] of Object.entries(plates))link('plates',v,'../../docs/v074/'+k+'.jpg');
  for(const [k,v] of Object.entries(movies))for(const suffix of k==='turntable'?['']:['','-half']){
    const a=link('films',v+(suffix?' · 0.5倍':' · 等速'),'../../docs/v074/'+k+suffix+'.mp4');
    a.onclick=e=>{
      if(e.ctrlKey||e.metaKey)return;
      e.preventDefault();
      const p=$('player');p.src=a.href;p.hidden=false;
      p.play().catch(()=>{});p.scrollIntoView({block:'nearest'});
    };
  }
  ['顔','頭部','髪','目と口','全身','衣装'].forEach((name,i)=>link('references','0'+(i+1)+'  '+name,sheets[i]));
}
const originals=new Map();
async function original(view,angle,zoom,canvas,w,h,pose){
  const a=Math.abs(angle),i=a<16?0:a<69?1:a<137?2:3;
  const [id,centres,y,height,cap]=({
    face:[0,[240,604,947,1318],168,359,354],
    base:[1,[236,591,958,1317],118,508,323],
    bust:[4,[261,624,950,1286],108,342,466],
    body:[4,[261,624,952,1286],104,718,466]
  })[view];
  if(!originals.has(id)){
    const im=new Image();im.src=sheets[id];originals.set(id,im.decode().then(()=>im));
  }
  const img=await originals.get(id);
  const aspect=view==='body'?(pose==='T'?.84:.53):.79;
  const scale=zoom*Math.min(h,w/aspect)/height;
  canvas.width=w;canvas.height=h;
  const g=canvas.getContext('2d');
  g.translate(w/2,h/2);
  g.scale((angle<0&&i>0&&i<3?-1:1)*scale,scale);
  g.drawImage(img,centres[i]-cap/2,y,cap,height,-cap/2,-height/2,cap,height);
}
export function init(draw,canvas){
  resources();
  const params=new URLSearchParams(location.search);
  // Input is evaluated at the beginning of a step. The two releases,
  // however, are observed on the first sample at or beyond the end.
  const jumpFrame=changes.map(([time],i)=>{
    const f=time*sampleRate;
    return i===0?0:i===6||i===8?Math.ceil(f-1e-6):Math.floor(f+1e-6)+1;
  });
  let model='New',view=params.has('action')?'action':'face',angle=0,t=0,playing=false;
  let dirty=false,revision=0,waiting=false,lastKey='',previous;
  const size=node=>{
    const s=Math.min(devicePixelRatio,2,1650/Math.max(1,node.clientHeight,node.clientWidth));
    return [Math.max(1,Math.round(node.clientWidth*s)),Math.max(1,Math.round(node.clientHeight*s))];
  };
  $('seek').max=length*sampleRate;
  for(const [time,label] of changes)$('moment').add(new Option(label,time));
  const normalize=a=>((a%360+540)%360)-180;
  const mark=(key,value)=>document.querySelectorAll('[data-'+key+']').forEach(b=>{
    b.setAttribute('aria-pressed',String(b.dataset[key]===String(value)));
  });
  function stop(){
    playing=false;previous=undefined;
    $('spin').checked=false;
  }
  function update(){
    if(!dirty&&!waiting)requestAnimationFrame(paint);
    dirty=true;
  }
  function scrub(s){
    stop();t=Math.max(0,Math.min(length,Math.round(s*sampleRate)/sampleRate));update();
  }
  async function paint(now){
    if(waiting)return;
    waiting=true;dirty=false;
    const ticket=++revision;
    const dt=previous==null?0:(now-previous)/1000;
    previous=now;
    const anim=view==='action',ref=model==='Ref',pair=!anim&&!ref&&$('pair').checked;
    if(playing){
      t=Math.min(length,t+dt*Number($('speed').value));
      if(t>=length)stop();
    }
    if($('spin').checked&&!anim)angle=normalize(angle+dt*33);
    $('art').hidden=!ref&&!pair;$('live').hidden=ref;
    $('timeline').hidden=!anim;$('static').hidden=anim;
    $('pair').disabled=ref;$('clay').disabled=ref;$('spin').disabled=ref;
    $('pose').disabled=ref;$('expression').disabled=ref;$('quality').disabled=ref;
    $('deg').value=Math.round(angle)+'°';
    mark('angle',angle===-180?180:angle);mark('model',model);mark('v',view);
    $('play').textContent=playing?'Ⅱ 停止':t>=length?'▶ 最初から':'▶ 再生';
    $('seek').value=Math.round(t*sampleRate);
    $('clock').value=t.toFixed(2)+' s  /  '+Math.round(t*sampleRate)+' コマ';
    $('moment').selectedIndex=jumpFrame.filter(f=>f<=Math.round(t*sampleRate)).length-1;
    $('label').textContent=(model==='New'?'新版 07.4':model+' 07.3')+'   '+$('quality').value;
    const frame=view==='face'&&!$('hair').checked?'base':view;
    const zoom=Number($('zoom').value),pose=$('pose').value;
    const key=model+$('quality').value;
    if(lastKey!==key){$('wait').hidden=false;$('wait').textContent='読み込み中…'}
    try{
      if(pair||ref)await original(frame,angle,zoom,$('original'),...size($('original')),pose);
      const info=ref?null:await draw({view:frame,angle,pose,zoom,
        variant:model,version:$('quality').value,expression:$('expression').value,
        mode:$('clay').checked?'clay':'color',hair:$('hair').checked,sway:false,
        seconds:anim?t:null,follow:$('follow').checked},...size(canvas));
      if(ticket===revision){
        $('wait').hidden=true;lastKey=key;
        $('source').textContent=ref?'最も近い向きの原案を表示しています。':
          anim?info.source+'  ·  '+info.mode:
          info.triangles.toLocaleString('ja')+' 面　ドラッグで回転'+(pair?'　原画は最寄りの角度':'');
      }
    }catch(e){
      stop();$('wait').hidden=false;$('wait').textContent='表示できません。下の比較資料をご利用ください。';console.error(e);
    }finally{
      waiting=false;
      if(dirty||playing||$('spin').checked){dirty=true;requestAnimationFrame(paint)}
    }
  }
  for(const b of document.querySelectorAll('[data-model],[data-angle],[data-v]')){
    b.onclick=()=>{
      stop();
      if(b.dataset.model){
        model=b.dataset.model;
        if(model==='Ref'&&view==='action')view='body';
      }
      if(b.dataset.v){
        view=b.dataset.v;
        if(view==='action'&&model==='Ref')model='New';
        $('zoom').value=1;
      }
      if(b.dataset.angle)angle=Number(b.dataset.angle);
      update();
    };
  }
  $('play').onclick=()=>{
    if(t>=length)t=0;
    playing=!playing;previous=undefined;update();
  };
  $('back').onclick=()=>scrub(t-1/sampleRate);
  $('next').onclick=()=>scrub(t+1/sampleRate);
  $('seek').oninput=()=>scrub(Number($('seek').value)/sampleRate);
  $('moment').onchange=()=>scrub(jumpFrame[$('moment').selectedIndex]/sampleRate);
  for(const id of ['zoom','pair','spin','pose','hair','expression','quality','clay','follow','speed']){
    $(id).oninput=()=>{previous=undefined;update()};
  }
  const points=new Map(),viewport=$('window');
  const span=()=>{const [a,b]=points.values();return Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))};
  viewport.onpointerdown=e=>{viewport.setPointerCapture(e.pointerId);points.set(e.pointerId,e)};
  viewport.onpointermove=e=>{
    if(!points.has(e.pointerId))return;
    const dx=e.x-points.get(e.pointerId).x,dist=points.size===2?span():0;
    points.set(e.pointerId,e);
    if(dist&&!playing)$('zoom').value=Number($('zoom').value)*span()/dist;
    else if(!dist){angle=normalize(angle+dx*.55);$('spin').checked=false}
    update();
  };
  viewport.onlostpointercapture=viewport.onpointercancel=viewport.onpointerup=e=>points.delete(e.pointerId);
  new ResizeObserver(update).observe(viewport);
  update();
}
