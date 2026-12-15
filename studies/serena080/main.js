import * as T from "three";
import { figure, files } from "../fit/figure.js";
import { style } from "../atelier/materials.js";
import expressions from "./expressions.json";
import { surface } from "./surface.js";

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
async function build(old) {
  const id = old ? "Comparison074" : "Study080";
  const url = old
    ? new URL(
        "../../assets/characters/v074/Serena074-Master.glb.gz",
        import.meta.url,
      )
    : new URL("../../assets/characters/v080/svg/Serena080-SVG.glb", import.meta.url);
  if (old) {
    const response = await fetch(url);
    if (!response.ok) throw Error("旧モデルを取得できません");
    let b = await response.blob();
    if (new Uint8Array(await b.slice(0, 1).arrayBuffer())[0] === 31)
      b = await new Response(
        b.stream().pipeThrough(new DecompressionStream("gzip")),
      ).blob();
    files[id] = URL.createObjectURL(b);
  } else files[id] = url.href;
  const model = await figure(id);
  if (old) URL.revokeObjectURL(files[id]);
  const paint = style(model, "B");
  paint({ pose: "T", sway: false }, camera, 0.00045);
  const head = model.parts.find(
    (p) =>
      p.userData.color.name === "Porcelain" &&
      p.morphTargetDictionary?.Smile != null,
  );
  for (const p of model.parts)
    if (p.material.map) p.material.map.anisotropy = 1;
  const update = old ? () => {} : await surface(model, head);
  const pivot = model.root.getObjectByName("head");
  const rest = pivot.scale.clone();
  scene.add(model.root);
  model.root.visible = false;
  return { model, paint, head, update, pivot, rest };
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
  version: "C",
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
  scale: 1,
  full: false,
  time: 0,
};
let serial = 0,
  active;
async function draw(state) {
  const ticket = ++serial,
    s = sample({ ...defaults, ...state });
  const old = s.version.toLowerCase() === "old";
  if (!cache.has(old)) cache.set(old, build(old));
  const rig = await cache.get(old);
  if (ticket !== serial) return s;
  if (active) active.model.root.visible = false;
  active = rig;
  const { model, paint, head, update, pivot, rest } = rig;
  model.root.visible = true;
  const ratio = s.pixelRatio || Math.min(window.devicePixelRatio, 2.25);
  const w = s.width || Math.max(1, Math.round(canvas.clientWidth * ratio));
  const h = s.height || Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
  renderer.setClearColor(s.dark ? 0x211c35 : 0xffffff, test ? 1 : 0);
  const texel = (s.full ? 1.96 : 0.43505) / Math.min(w, h) / s.zoom;
  camera.left = (-w * texel) / 2;
  camera.right = -camera.left;
  camera.top = (h * texel) / 2;
  camera.bottom = -camera.top;
  const y = s.full ? 0.92 : 1.6592168;
  const look = s.motion === "look";
  const turn = (s.yaw * Math.PI) / 180;
  const yaw = look ? turn * 0.4 : turn,
    pitch = (s.pitch * Math.PI) / 180;
  camera.position.set(
    4 * Math.sin(yaw) * Math.cos(pitch),
    y + 4 * Math.sin(pitch),
    4 * Math.cos(yaw) * Math.cos(pitch),
  );
  camera.lookAt(0, y, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  // The bind point is the base of the skull. Every lock and tassel inherits this scale.
  pivot.scale.copy(rest).multiplyScalar(s.scale);
  paint(
    { pose: s.full ? "T" : "stand", sway: false, hair: s.hair },
    camera,
    texel,
  );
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
    yaw: Math.atan2(local.x, local.z),
    pitch: Math.asin(T.MathUtils.clamp(local.y, -1, 1)),
  });
  canvas.style.filter = s.gray && !test ? "grayscale(1)" : "";
  renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  return { ...s, calls, triangles };
}
if (test) window.render080 = draw;
else import("./ui.js").then(({ init }) => init(draw, canvas));
