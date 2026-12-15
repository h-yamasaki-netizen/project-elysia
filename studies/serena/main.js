import * as T from "three";
import {figure,files,unit} from "../fit/figure.js";
import {style} from "../atelier/materials.js";
import {applyFrame,length} from './sequence.js';
import {init} from "./ui.js";
files.AGame = new URL(
  "../../assets/characters/v073/Serena073-A-Game.glb",
  import.meta.url,
).href;
files.AMaster = new URL(
  "../../assets/characters/v073/Serena073-A-Master.glb.gz",
  import.meta.url,
).href;
files.BGame = new URL(
  "../../assets/characters/v073/Serena073-B-Game.glb",
  import.meta.url,
).href;
files.BMaster = new URL(
  "../../assets/characters/v073/Serena073-B-Master.glb.gz",
  import.meta.url,
).href;

files.NewGame=new URL("../../assets/characters/v074/Serena074-Game.glb",import.meta.url).href;
files.NewMaster=new URL("../../assets/characters/v074/Serena074-Master.glb.gz",import.meta.url).href;
// Use repository-relative URLs only in the self-contained static document.
// Vite's own build continues to serve content-hashed assets.
if(document.documentElement.hasAttribute('data-checkout')){
  for(const [variant,stem] of Object.entries({A:'v073/Serena073-A-',B:'v073/Serena073-B-',New:'v074/Serena074-'})){
    for(const detail of ['Game','Master']){
      const path='../../assets/characters/'+stem+detail+'.glb'+(detail==='Master'?'.gz':'');
      files[variant+detail]=new URL(path,location.href).href;
    }
  }
}
const canvas = document.querySelector("#model");
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
const scene = new T.Scene();
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 12);
const sun = new T.DirectionalLight(0xfff1e7, 1.77);
sun.position.set(-3, 6, 5);
scene.add(new T.HemisphereLight(0xfffbff, 0xc9c1dd, 1.84), sun);
const floor=new T.Group();
const grid=new T.GridHelper(22,44,0x897493,0xc6bdce);
grid.material.transparent=true;grid.material.opacity=.65;
floor.add(grid);scene.add(floor);
const soft=document.createElement("canvas");soft.width=soft.height=96;
const context=soft.getContext("2d"),gradient=context.createRadialGradient(48,48,0,48,48,48);
for(const [v,c] of [[0,"#2c203c81"],[.55,"#2c203c50"],[1,"#2c203c00"]])gradient.addColorStop(v,c);
context.fillStyle=gradient;context.fillRect(0,0,96,96);
const stamp=new T.CanvasTexture(soft);
const shade=["leftFoot","rightFoot"].map(name=>{
 const m=new T.Mesh(new T.PlaneGeometry(.27,.48),new T.MeshBasicMaterial({map:stamp,transparent:true,depthWrite:false}));
 m.rotation.x=-Math.PI/2;
 floor.add(m);
 return {name,m};
});
const frames = {
  face: [141, 61], base: [129, 61], bust: [342, 146],
  hair: [305, 142],
  body: [714, 334],
  action: [930, 310],
  cloth: [345, 245], cape:[120,225], eyelid:[24,64], lips:[23,89], backHair:[411,194],
};
// A normal build resolves GLBs through Vite. The offline edition embeds
// gzip blocks under non-executable script tags and inflates only on demand.
const cached = new Map();
function loadFigure(key) {
  if (!cached.has(key))
    cached.set(
      key,
      (async () => {
        const block = document.getElementById("model-" + key);
        let data;
        if (block) {
          const bytes = atob(block.textContent);
          data = new Uint8Array(bytes.length);
          for (let i = 0; i < data.length; i++) data[i] = bytes.charCodeAt(i);
        } else if (/\.gz($|[?#])/.test(files[key])) {
          const r = await fetch(files[key]);
          if (!r.ok)
            throw new Error("Model download failed (" + r.status + ")");
          data = new Uint8Array(await r.arrayBuffer());
        } else return figure(key);
        let modelBlob = new Blob([data]);
        if (data[0] === 31 && data[1] === 139) {
          const stream = modelBlob
            .stream()
            .pipeThrough(new DecompressionStream("gzip"));
          modelBlob = await new Response(stream).blob();
        }
        const url = URL.createObjectURL(modelBlob);
        files[key] = url;
        try {
          return await figure(key);
        } finally {
          URL.revokeObjectURL(url);
        }
      })(),
    );
  return cached.get(key);
}
const grey=new T.MeshStandardMaterial({color:0xe8e4e3,roughness:.87,side:T.DoubleSide});
const styles = new WeakMap();
let current,
  revision = 0;
async function draw(state, width, height) {
  const ticket = ++revision;
  const variant = state.variant || "New";
  const key = variant + (state.version || "Game");
  const model = await loadFigure(key);
  if (ticket !== revision) return;
  if (current !== model) {
    if (current) scene.remove(current.root);
    current = model;

    scene.add(model.root);
    if (!styles.has(model))
      styles.set(
        model,
        style(model, variant === "New" ? "B" : variant),
      );
  }
  if (canvas.width !== width || canvas.height !== height)
    renderer.setSize(width, height, false);
  const { angle = 0, view = "face", zoom = 1, pose = "stand" } = state;
  const animation=state.seconds!=null;
  floor.visible=animation;
  model.root.position.set(0,0,0);
  model.root.rotation.set(0,0,0);
  const [h, y] = frames[view],
    aspect = width / height;
  let half =
    ((h * unit * 0.5) / zoom) *
    Math.max(
      1,
      (view === "body" && pose === "stand"
        ? 0.53
        : view === "body" && pose === "T"
          ? 0.84
          : view === "action"
            ? 1
            : 0.79) / aspect,
    );
  if(animation)half=state.follow?Math.max(1.32,1.16/aspect):Math.max(1.43,3.82/aspect);
  camera.top = half;
  camera.bottom = -half;
  camera.right = half * aspect;
  camera.left = -camera.right;
  const a = (angle * Math.PI) / 180;
  camera.position.set(4 * Math.sin(a), (668 - y) * unit, 4 * Math.cos(a));
  camera.lookAt(0, (668 - y) * unit, 0);
  // The detail macro uses the exact same orthographic camera on all rigs.
  if(view==='eyelid'){
    camera.position.x-=.041;camera.lookAt(-.041,(668-y)*unit,0);
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  let frame;
  if(animation){
    frame=applyFrame(model,variant!=="New",state.seconds);
    const origin=state.follow?new T.Vector3(...frame.position):new T.Vector3();
    origin.y=.92;
    camera.position.copy(origin).add(new T.Vector3(6*Math.sin(a),.68,6*Math.cos(a)));
    camera.lookAt(origin);camera.far=28;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    for(const {name,m} of shade){
      const foot=model.root.getObjectByName(name);
      const pos=foot.localToWorld(new T.Vector3(0,0,.04));
      m.position.set(pos.x,.006,pos.z);
      m.material.opacity=T.MathUtils.clamp(1-(pos.y-.107)*3,.08,.98);
      m.rotation.set(-Math.PI/2,frame.direction,0,"YXZ");
    }
  }
  // The legacy style helper also applies a pose. Replace that call only for
  // the new sequence so the renderer cannot reset the sampled body.
  const oldApply=model.apply;
  if(frame)model.apply=()=>{
    for(const part of model.parts){
      part.visible=state.hair!==false || !/^Hair_|^Aster/.test(part.userData.key);
      for(const [key,i] of Object.entries(part.morphTargetDictionary||{}))
        part.morphTargetInfluences[i]=key.startsWith('Blink')?Math.exp(-(((frame.t-1.96)/.045)**2)):key==='Resolve'&&frame.mode==='strike'?.63:0;
    }
  };
  try { styles.get(model)(
    { ...state, pose, swords: !["T", "stand", "idle"].includes(pose) },
    camera,
    (2 * half) / height,
  );
  } finally {model.apply=oldApply}
  // Optional continuous samples for the expression review. All morphs
  // belong to the original animation rig; the contour shares their weights.
  if (state.morphs) {
    for (const part of model.parts) {
      for (const [key, index] of Object.entries(
        part.morphTargetDictionary || {},
      )) {
        const value = state.morphs[key] ?? state.morphs[key.split(".")[0]];
        if (value !== undefined)
          part.morphTargetInfluences[index] = T.MathUtils.clamp(value, 0, 1);
      }
    }
  }
  if(state.mode==='clay'){
    for (const part of model.parts) part.material=grey;
  }
  renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  return {calls,triangles,source:frame?.source,mode:frame?.mode,expressions:[...new Set(model.parts.flatMap(p=>Object.keys(p.morphTargetDictionary||{})))]};
}
if(new URLSearchParams(location.search).has('capture')){
 window.study={draw,length};
}else init(draw,canvas);
