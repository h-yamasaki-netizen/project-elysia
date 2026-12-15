// Production captures. The source sheets are unmodified reference panels;
// every 3D panel and angle uses the same viewer as the interactive study.
import { chromium } from "playwright";
import { preview } from "vite";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const out = "docs/v074",
  dist = process.env.STUDY_DIST || "dist";
await mkdir(out, { recursive: true });
const ui = await preview({
  root: "studies/serena",
  configFile: false,
  build: { outDir: dist },
  preview: { host: "127.0.0.1", port: 5344 },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const report = {
  browser: browser.version(),
  fixedFrames: true,
  hardwareTested: false,
  boards: {},
};
try {
  await page.goto(ui.resolvedUrls.local[0] + "?capture");
  await page.waitForFunction(() => window.study?.draw);
  const art = await Promise.all(
    ["01_face_turnaround", "05_fullbody","02_head_base","03_hair_breakdown","04_facial_details","06_costume_parts"].map(
      async (n) =>
        "data:image/webp;base64," +
        (await readFile("docs/references/serena/" + n + ".webp")).toString(
          "base64",
        ),
    ),
  );
  await page.evaluate(async (art) => {
    const refs = await Promise.all(
      art.map(async (src) => {
        let im = new Image();
        im.src = src;
        await im.decode();
        return im;
      }),
    );
    const panel = document.createElement("canvas"),
      ctx = panel.getContext("2d"),
      source = document.getElementById("model");
    const fill = (c, x, y, w, h) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w, h);
    };
    const text = (str, x, y, font, col = "#3b2c54") => {
      ctx.font = font;
      ctx.fillStyle = col;
      ctx.fillText(str, x, y);
    };
    window.widths = async () => {
      // Uniform px per 05 unit. Hair measurements deliberately include
      // the outline ink and trim at the temples (no skin colour threshold).
      const sheet=refs[1], x=document.createElement('canvas');
      x.width=1536;x.height=864;
      const c=x.getContext('2d',{willReadFrequently:true});
      c.drawImage(sheet,0,0);
      const refsData=c.getImageData(0,0,1536,864).data, step=3;
      const sides=[[261,0],[950,90],[1286,180]];
      const out={};
      for(const [cx,angle] of sides){
        const sample=(pixel)=>{
          const rows={};
          for(const [key,y] of Object.entries({crown:161,temple:193,cheek:219,aboveShoulder:247,scapula:316,waist:356,hem:378})){
            const scans=[];
            for(let v=y-2;v<=y+2;v++){
              const hits=[];let holes=0;
              for(let u=-135;u<136;u++)if(pixel(u,v)){
                if(hits.length&&u-hits.at(-1)>3)holes+=u-hits.at(-1)-1;
                hits.push(u);
              }
              if(hits.length)scans.push({span:hits.at(-1)-hits[0]+1,holes});
            }
            const median=k=>scans.map(a=>a[k]).sort((a,b)=>a-b)[scans.length>>1]??null;
            rows[key]={span:median('span'),holes:median('holes')};
          }
          return rows;
        };
        const orig=(u,v)=>{
          const k=4*(v*1536+cx+u),R=refsData[k],G=refsData[k+1],B=refsData[k+2];
          return (B-G>9 && B>R+2 && G<234)|| G<110;
        };
        out[angle]={design:sample(orig)};
        for(const variant of ['A','B','New']){
          await window.study.draw({version:'Master',variant,view:'bust',angle,pose:'T',sway:false},342*step,342*step);
          c.clearRect(0,0,x.width,x.height);
          x.width=x.height=342*step; c.drawImage(source,0,0);
          const data=c.getImageData(0,0,x.width,x.height).data;
          out[angle][variant]=sample((u,v)=>data[4*((v-108)*step*x.width+(u+171)*step)+3]>150);
        }
      }
      return out;
    };
    window.layout = async ({
      title,
      w,
      h,
      cols,
      rows,
      ss = 1,
      gap = 14,
      note = "",
      heading = 114,
    }) => {
      const pad = 22;
      panel.width = 2 * pad + cols.length * (w + gap) - gap;
      panel.height =
        heading + rows.length * (h + gap) - gap + pad + (note ? 44 : 0);
      const width = panel.width,
        height = panel.height;
      fill("#f2f0f4", 0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      text("SERENA", pad + 3, 44, "32px Georgia,serif");
      text(
        "07.4    /    " + title,
        pad + 176,
        43,
        "500 21px sans-serif",
        "#795f84",
      );
      let measures = [];
      for (const [i, col] of cols.entries()) {
        const x = pad + (w + gap) * i;
        text(
          col.label,
          x + 6,
          heading - 18,
          '500 24px "Noto Sans CJK JP",sans-serif',
        );
        for (const [j, row] of rows.entries()) {
          const y = heading + j * (h + gap);
          fill("#fcfaf7", x, y, w, h);
          if (col.variant === "Ref") {
            const [id, cx, top, sh] = row.ref,
              sw = (sh * w) / h;
            const panelWidth = Math.min([354,466,323,320,512,500][id], sw);
            const rw = (panelWidth * w) / sw;
            ctx.save();
            if(row.reverse){ctx.translate(2*x+w,0);ctx.scale(-1,1)}
            ctx.drawImage(
              refs[id],
              cx - panelWidth * 0.5,
              top,
              panelWidth,
              sh,
              x + (w - rw) * 0.5,
              y,
              rw,
              h,
            );
            ctx.restore();
          } else {
            const state = {
              variant: col.variant || "B",
              version: "Game",
              mode: "color",
              pose: "stand",
              phase: 0,
              view: "face",
              angle: 0,
              ...row,
              ...col,
            };
            if (row.baseAngle != null) {
              state.angle += row.baseAngle;
              delete state.baseAngle;
            }
            delete state.ref;
            delete state.label;
            delete state.caption;
            const ww = Math.round(w * ss),
              hh = Math.round(h * ss);
            const stats = await window.study.draw(state, ww, hh);
            measures.push({ ...state, ww, hh, ...stats });
            ctx.drawImage(source, x, y, w, h);
            if(stats.expressions.length!==11)throw Error('Missing morph targets');
            if(col.overlay){
              const ref=ctx.getImageData(pad,y,w,h).data;
              const tmp=document.createElement("canvas");tmp.width=w;tmp.height=h;
              const q=tmp.getContext("2d");q.drawImage(source,0,0,w,h);
              const pixels=q.getImageData(0,0,w,h).data;
              const real=i=>pixels[4*i+3]>127;
              const design=i=>ref[4*i+1]<223 && ref[4*i+2]<232;
              ctx.fillStyle="#fffbf4ab";ctx.fillRect(x,y,w,h);
              for(let v=1;v<h-1;v++)for(let u=1;u<w-1;u++){
                const i=v*w+u;
                for(const f of [real,design])if(f(i)&&[1,-1,w,-w].some(k=>!f(i+k))){
                  ctx.fillStyle=f===real?'#166591':'#e04634';
                  ctx.fillRect(x+u,y+v,1.25,1.25);
                }
              }
            }
          }
          if (row.caption && col.variant!=="Ref") {
            text(
              row.baseAngle == null
                ? row.caption
                : row.baseAngle + col.angle + "°",
              x + 15,
              y + 31,
              '500 19px "Noto Sans CJK JP",sans-serif',
              "#584574",
            );
          }
        }
      }
      if (note)
        text(
          note,
          pad + 5,
          height - 23,
          '500 19px "Noto Sans CJK JP",sans-serif',
          "#645971",
        );
      return { measures, uri: panel.toDataURL("image/jpeg", 0.959) };
    };
  }, art);

  const ABN = [{variant:'A',label:'A　07.3'},{variant:'B',label:'B　07.3'},{variant:'New',label:'新版　07.4'}];
  const reference=[{variant:'Ref',label:'原案'},...ABN];
  async function board(name, opts) {
    if (process.env.BOARDS && !process.env.BOARDS.split(",").includes(name))
      return;
    const { measures, uri } = await page.evaluate(
      (c) => window.layout(c),
      opts,
    );
    assert(measures.every((x) => x.calls > 0 && x.triangles > 0));
    assert.deepEqual(errors, []);
    report.boards[name] = measures;
    await writeFile(
      out + "/" + name + ".jpg",
      Buffer.from(uri.split(",")[1], "base64"),
    );
    console.log(name, measures.length);
  }

  const angles=[0,31,-31,45,-45,90,180];
  const portrait=angles.map((angle,i)=>({
    angle,version:'Master',pose:'T',sway:false,
    ref:[0,[240,604,604,604,604,947,1318][i],168,359],
    reverse:angle<0,caption:angle+'°'
  }));
  const skull=portrait.map((row,i)=>({...row,view:'base',hair:false,
    ref:[2,[236,591,591,591,591,958,1317][i],118,508]}));
  const standard={w:426,h:425,ss:1.45,cols:reference};
  const note='①② 斜めの原画は1枚。左右の比較では原画のみ反転。3Dは同一形状・同じ正投影。';
  await board('face',{...standard,rows:[0,1,5].map(i=>portrait[i]),title:'PORTRAIT    01',note});
  await board('angles',{...standard,rows:portrait.slice(1,5),title:'TURN    ±31°   ±45°',note});
  await board('head',{...standard,rows:[0,1,3,5].map(i=>skull[i]),title:'HEAD    02',note});
  await board('outline',{...standard,rows:[0,1,5].map(i=>skull[i]),cols:[reference[0],...ABN.map(o=>({...o,overlay:true}))],title:'CONTOUR   02',note:'赤は原画の濃色境界、青は立体の外周。原画の補助線と内側の描線も赤で表示。'});
  await board('clay',{...standard,rows:[skull[1],portrait[0],portrait[5],portrait[6]].map(r=>({...r,mode:'clay'})),title:'CLAY',note});
  await board('full',{w:500,h:568,ss:1.35,cols:reference,rows:[0,31,90,180].map((angle,i)=>({
    angle,view:'body',version:'Master',sway:false,pose:'T',ref:[1,[261,624,952,1286][i],104,718]
  })),title:'BODY    05',note:'⑤の肩幅と股下を基準に原画を等方拡大。原画の腕先は隣の人物と一部重なる。'});
  await board('hair',{w:422,h:474,ss:1.32,cols:reference,rows:[180,90,0].map((angle,i)=>({
    angle,view:'bust',version:'Master',pose:'T',sway:false,ref:[1,[1286,950,261][i],108,342]
  })),title:'HAIR    05',note:'外側のカール、肩越しの抜け、背中の交差を比較。'});
  await board('parts',{...standard,w:422,h:275,cols:reference,rows:[
    {view:'eyelid',expression:'Neutral',pose:'T',ref:[4,924,160,220]},
    {view:'eyelid',expression:'Blink',pose:'T',ref:[4,1172,160,220]},
    {view:'lips',expression:'Neutral',pose:'T',ref:[4,124,696,98]},
    {view:'lips',expression:'Smile',pose:'T',ref:[4,949,696,98]},
    {view:'cape',pose:'T',ref:[5,158,134,169]},
  ],title:'DETAIL    04   /   06',note:'④⑥は部品図。部分を等方拡大した比較。まぶた・微笑み・肩当ての形を確認。'});
  await board('cascade',{...standard,w:375,h:474,cols:reference,rows:[
    {view:'backHair',angle:180,pose:'T',ref:[3,1048,158,407]},
    {view:'backHair',angle:180,pose:'T',ref:[3,1342,158,407],mode:'clay'},
  ],title:'WAVES    03',note:'③は髪単体の分解図。3Dは全身に取り付けたまま同じ位置で撮影。'});
  await board('expression',{...standard,w:352,h:362,cols:ABN,rows:['Neutral','Blink','Smile','Resolve','Open'].map(expression=>({expression,version:'Game',angle:22,pose:'T'})),title:'EXPRESSION'});
  await writeFile(out+'/sections.json', JSON.stringify(await page.evaluate(()=>window.widths()),null,2)+'\n');
  await writeFile(out+'/renders.json',JSON.stringify(report,null,2)+'\n');
}finally{await browser.close();await ui.close()}
