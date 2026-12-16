import * as T from "three";
import { figure, files } from "../fit/figure.js";
import { style } from "../atelier/materials.js";
import { surface as previous } from "../serena080/surface.js";
import { frame, articulate, silhouette } from "./framing.js";
import expressions from "./expressions.json";
import { surface } from "./surface.js";
import { setDepth } from "./depth.js";

const test = new URLSearchParams(location.search).has("capture");
const canvas = document.querySelector("#model");
const renderer = new T.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: test,
});
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 12);
const key = new T.DirectionalLight(0xfff1e7, 1.77);
key.position.set(-3, 6, 5);
scene.add(new T.HemisphereLight(0xfffbff, 0xc9c1dd, 1.84), key);
const cache = new Map();
const files081 = import.meta.glob("../../assets/characters/v081/*.glb", {
  query: "?url",
  import: "default",
  eager: true,
});
const base = new URL(
  "../../assets/characters/v080/svg/Serena080-SVG.glb",
  import.meta.url,
).href;
// Only the packaged site uses the lossless .gz sibling. A CDN may have
// already unwrapped it; examine the magic before attempting decompression.
async function loadFigure(id, url) {
  if (import.meta.env.VITE_PACKED !== "1") {
    files[id] = url;
    return figure(id);
  }
  const response = await fetch(url + ".gz");
  if (!response.ok) throw Error("モデルを読み込めません " + response.status);
  let payload = await response.blob();
  const header = new Uint8Array(await payload.slice(0, 2).arrayBuffer());
  if (header[0] === 31 && header[1] === 139) {
    if (typeof DecompressionStream === "function") {
      payload = await new Response(
        payload.stream().pipeThrough(new DecompressionStream("gzip")),
      ).blob();
    } else {
      const { gunzipSync } =
        await import("three/examples/jsm/libs/fflate.module.js");
      payload = new Blob([
        gunzipSync(new Uint8Array(await payload.arrayBuffer())),
      ]);
    }
  }
  const uri = URL.createObjectURL(payload);
  files[id] = uri;
  try {
    return await figure(id);
  } finally {
    URL.revokeObjectURL(uri);
  }
}

async function build(id) {
  const old = id === "old";
  const url = old
    ? base
    : files081["../../assets/characters/v081/Serena081-" + id + ".glb"];
  const model = await loadFigure(id, url);
  const paint = style(model, "B");
  paint({ pose: "T", sway: false }, camera, 0.00045);
  const head = model.parts.find(
    (p) =>
      p.userData.color.name === "Porcelain" &&
      p.morphTargetDictionary?.Smile != null,
  );
  for (const p of model.parts)
    if (p.material.map) p.material.map.anisotropy = 1;
  const update = await (old ? previous : surface)(model, head);
  const pivot = model.root.getObjectByName("head");

  scene.add(model.root);
  model.root.visible = false;
  return { model, paint, head, update, pivot, boxes: new Map() };
}

const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
function sample(s) {
  if (s.motion === "turn") s.yaw = s.time * 45;
  if (s.motion === "arc" || s.motion === "look") {
    const t = s.time % 6;
    s.yaw = (s.motion === "look" ? 43 : 66) * Math.sin((t * Math.PI) / 3);
    const blink = (c) =>
      ease(t, c - 0.089, c) * (1 - ease(t, c + 0.035, c + 0.178));
    s.blink = blink(0.4333) + blink(2.7333) + blink(4.8333);
    s.smile = ease(t, 0.86, 1.72) * (1 - ease(t, 4.36, 5.53));
    s.talk =
      ease(t, 2.04, 2.38) *
      (1 - ease(t, 3.95, 4.26)) *
      (0.37 + 0.23 * Math.sin(15 * t) + 0.097 * Math.cos(23 * t));
  }
  return s;
}
const defaults = {
  version: "new",
  panX: 0,
  panY: 0,
  pose: "stand",
  light: "diagonal",
  quality: "high",
  depth: 0.2,
  shade: true,
  outline: true,
  yaw: 0,
  pitch: 0,
  zoom: 1,
  hair: true,
  gems: true,
  gray: false,
  dark: false,
  expression: 0,
  correction: 1,
  blink: 0,
  smile: 0,
  talk: 0,

  time: 0,
};
let serial = 0,
  active;
async function draw(state) {
  const ticket = ++serial,
    s = sample({ ...defaults, ...state });
  const old = s.version.toLowerCase() === "old";
  const id = old ? "old" : s.quality === "mobile" ? "Game" : "Master";
  if (!cache.has(id))
    cache.set(
      id,
      build(id).catch((e) => {
        cache.delete(id);
        throw e;
      }),
    );
  const rig = await cache.get(id);
  if (ticket !== serial) return s;
  if (active) active.model.root.visible = false;
  active = rig;
  const { model, paint, head, update, pivot, boxes } = rig;
  model.root.visible = true;
  const ratio =
    s.pixelRatio ||
    Math.min(window.devicePixelRatio, s.quality === "mobile" ? 1.5 : 2.5);
  const w = s.width || Math.max(1, Math.round(canvas.clientWidth * ratio));
  const h = s.height || Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
  renderer.setClearColor(s.dark ? 0x211c35 : 0xffffff, test ? 1 : 0);
  if (!old) setDepth(model, s.depth);
  const box = silhouette(model, s.pose, boxes);
  const { texel, y, span } = frame(camera, s, box, w, h);
  const look = s.motion === "look",
    turn = T.MathUtils.degToRad(s.yaw);
  const idle = s.pose === "idle";
  paint(
    {
      pose: s.pose === "T" || s.pose === "A" ? "T" : "stand",
      phase: (s.time / 6) % 1,
      sway: idle,
      hair: s.hair,
      lines: s.outline,
      light: { diagonal: 0, front: 41, side: -49, back: -139 }[s.light],
    },
    camera,
    texel,
  );
  articulate(model, s.pose, s.time);
  if (idle) {
    const t = s.time % 6;
    for (const c of [1.5, 4.85])
      s.blink = Math.max(
        s.blink,
        ease(t, c - 0.085, c) * (1 - ease(t, c + 0.04, c + 0.17)),
      );
  }
  const expression = { ...expressions[s.expression] };
  expression.Blink = (expression.Blink || 0) * (1 - s.blink) + s.blink;
  expression.Smile = (expression.Smile || 0) * (1 - s.smile) + s.smile;
  expression.Open = (expression.Open || 0) * (1 - s.talk) + s.talk;
  for (const p of model.parts) {
    if (/^Aster/.test(p.userData.key)) p.visible = s.gems;
    for (const [key, i] of Object.entries(p.morphTargetDictionary || {}))
      p.morphTargetInfluences[i] = expression[key.replace(/\.[LR]$/, "")] || 0;
  }
  if (look) {
    // The viewer only. Use the real neck and skull bones, with an eased
    // dip at the blink. Keep the shoulder rig and the stored clips intact.
    const neck = model.root.getObjectByName("neck");
    neck.rotation.y = -turn * 0.18;
    pivot.rotation.set(
      0.014 * s.blink - 0.008 * s.smile,
      -turn * 0.42,
      0.022 * turn,
      "YXZ",
    );
    const speed = Math.cos((s.time * Math.PI) / 3);
    for (const side of ["left", "right"]) {
      const joint = (name) => model.root.getObjectByName(side + name);
      joint("Tassel").rotation.z = 0.048 * speed + 0.012 * turn;
      joint("Temple").rotation.y = 0.25 * turn + 0.033 * speed;
      joint("Temple").rotation.x = -0.31 * turn * turn;
      joint("Locks").rotation.y = 0.25 * turn + 0.043 * speed;
      joint("Ends").rotation.y = 0.138 * turn + 0.058 * speed;
    }
    model.root.updateMatrixWorld(true);
  }
  const local = new T.Vector3()
    .setFromMatrixColumn(camera.matrixWorld, 2)
    .applyQuaternion(head.getWorldQuaternion(new T.Quaternion()).invert());
  update({
    ...s,
    version: "C",
    texel,
    yaw: Math.atan2(local.x, local.z),
    pitch: Math.asin(T.MathUtils.clamp(local.y, -1, 1)),
  });
  canvas.style.filter = s.gray && !test ? "grayscale(1)" : "";
  renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  return {
    ...s,
    calls,
    triangles,
    box,
    span,
    y,
    w,
    h,
    programs: renderer.info.programs.length,
    textures: renderer.info.memory.textures,
  };
}
if (test) window.render081 = draw;
else import("./ui.js").then(({ init }) => init(draw, canvas));
