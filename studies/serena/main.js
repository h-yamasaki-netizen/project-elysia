import * as T from "three";
import {figure,files,unit} from "../fit/figure.js";
import {style} from "../atelier/materials.js";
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
const canvas = document.querySelector("#model");
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
const scene = new T.Scene();
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 12);
const sun = new T.DirectionalLight(0xfff1e7, 1.77);
sun.position.set(-3, 6, 5);
scene.add(new T.HemisphereLight(0xfffbff, 0xc9c1dd, 1.84), sun);
const frames = {
  face: [141, 61], base: [129, 61], bust: [342, 146],
  hair: [305, 142],
  body: [714, 334],
  action: [930, 310],
  cloth: [345, 245],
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
  const [h, y] = frames[view],
    aspect = width / height;
  const half =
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
  camera.top = half;
  camera.bottom = -half;
  camera.right = half * aspect;
  camera.left = -camera.right;
  const a = (angle * Math.PI) / 180;
  camera.position.set(4 * Math.sin(a), (668 - y) * unit, 4 * Math.cos(a));
  camera.lookAt(0, (668 - y) * unit, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  styles.get(model)(
    { ...state, pose, swords: !["T", "stand", "idle"].includes(pose) },
    camera,
    (2 * half) / height,
  );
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
  return {calls,triangles,expressions:[...new Set(model.parts.flatMap(p=>Object.keys(p.morphTargetDictionary||{})))]};
}
if(new URLSearchParams(location.search).has('capture')){
 window.study={draw};
}else init(draw,canvas);
