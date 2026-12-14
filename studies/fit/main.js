import { handDetail } from "./detail.js";
import * as T from "three";
import { unit, figure, files } from "./figure.js";
const canvas = document.querySelector("#model"),
  plate = document.querySelector("#plate");
const renderer = new T.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
});
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 12);
const sun = new T.DirectionalLight(0xfff1e7, 1.77);
sun.position.set(-3, 6, 5);
scene.add(new T.HemisphereLight(0xfffbff, 0xc9c1dd, 1.84), sun);
let state = {
  version: "Game",
  angle: 0,
  pose: "T",
  phase: 0,
  mode: "color",
  view: "body",
  hair: true,
  swords: false,
  expression: "Neutral",
  sway: true,
};
let current;
const views = {
  body: [710, 334],
  face: [145, 66],
  hair: [311, 141],
  action: [990, 310],
  neck: [112, 109],
  mount: [106, 55, 40, 11],
  arm: [222, 148, 166],
  hang: [245, 243, 76],
  left: [69, 0],
  right: [69, 0],
  suit: [308, 239],
  boots: [244, 551],
};
function draw() {
  // A hidden or transitioning stage can briefly have no drawable area.
  if (!canvas.width || !canvas.height) return;
  const { view, angle, zoom = 1, pitch = 0 } = state;
  const [h, y, x = 0, z = 0] = views[view];
  const aspect = canvas.width / canvas.height;
  const mobileFit =
    view === "body"
      ? Math.max(
          1,
          (state.swords ? 1.07 : state.pose === "T" ? 0.82 : 0.53) / aspect,
        )
      : 1;
  const size = (h * unit * mobileFit) / (2 * zoom),
    w = size * aspect;
  camera.top = size;
  camera.bottom = -size;
  camera.left = -w;
  camera.right = w;
  const a = (angle * Math.PI) / 180;
  current.apply(state);
  handDetail(current, view);
  const target = new T.Vector3(x, 668 - y, z).multiplyScalar(unit);
  const offset = new T.Vector3(
    Math.sin(a) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(a) * Math.cos(pitch),
  );
  camera.up.set(0, 1, 0);
  if (["right", "left"].includes(view)) {
    const s = view === "left" ? 1 : -1;
    const hand = current.root.getObjectByName(view + "Hand");
    const q = hand.getWorldQuaternion(new T.Quaternion());
    hand
      .getWorldPosition(target)
      .add(
        new T.Vector3(s * 21, -7, 0).multiplyScalar(unit).applyQuaternion(q),
      );
    const p = pitch + 0.17;
    offset
      .set(
        s * Math.sin(a) * Math.cos(p),
        -Math.cos(a) * Math.cos(p),
        Math.sin(p),
      )
      .applyQuaternion(q);
    camera.up.set(0, 0, 1).applyQuaternion(q);
  }
  camera.position.copy(target).addScaledVector(offset, 4);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  if (!query.has("capture")) sync(w / unit, size / unit, y);
  return { ...renderer.info.render };
}
async function set(opts) {
  state = { ...state, ...opts };
  let obj = await figure(state.version);
  if (current !== obj) {
    if (current) scene.remove(current.root);
    current = obj;
    scene.add(obj.root);
  }
  return draw();
}
const query = new URLSearchParams(location.search);
if (query.has("capture"))
  window.study = {
    capture: async ({ width, height, params }) => {
      if (canvas.width !== width || canvas.height !== height)
        renderer.setSize(width, height, false);
      const stats = await set(params);
      return { stats, url: canvas.toDataURL("image/png") };
    },
  };

const id = (k) => document.getElementById(k);
const titles = { Master: "MASTER", Game: "GAME LOD", Before: "v0.7" };
let playing = false,
  serial = 0,
  busy = false,
  last = 0;
const angles = [0, 30, 45, 90, 180];
function sync(w, h, y) {
  const {
    angle,
    version,
    pose,
    phase,
    expression,
    guide,
    opacity = 0.4,
  } = state;
  for (const k of ["angle", "version", "view", "mode", "pose"]) {
    for (const b of document.querySelectorAll("[data-" + k + "]"))
      b.ariaPressed = String(
        String(state[k]) === b.dataset[k] && !(k === "angle" && state.pitch),
      );
  }
  id("modeltag").textContent = titles[version];
  const hand = ["left", "right"].includes(state.view);
  id("note").hidden = !hand;
  id("views").setAttribute("aria-label", hand ? "手首を基準に回転" : "視点");
  for (const [angle, text] of [
    [0, hand ? "掌側" : "正面"],
    [180, hand ? "甲側" : "背面"],
  ])
    id("views").querySelector('[data-angle="' + angle + '"]').textContent =
      text;

  id("degree").textContent =
    String(Math.round(angle) % 360).padStart(3, "0") + "°";
  id("stats").textContent =
    renderer.info.render.triangles.toLocaleString("ja-JP") +
    " 三角形　 /　 " +
    renderer.info.render.calls +
    " 回描画";
  id("phase").value = phase * 100;
  id("phaseLabel").textContent = Math.round(phase * 100) + "%";
  id("play").disabled = pose === "T";
  id("play").textContent = playing ? "Ⅱ 停止" : "▶ 再生";
  id("phase").disabled = pose === "T";
  id("expression").value = expression;

  for (const k of ["hair", "swords", "sway", "guide"])
    id(k).checked = !!state[k];
  id("alpha").hidden = !guide;
  id("percent").textContent = Math.round(opacity * 100) + "%";
  const outline = id("outline");
  outline.setAttribute("viewBox", [-w, y - h, 2 * w, 2 * h].join(" "));
  const x0 = { 0: 262, 30: 607, 45: 607, 90: 934, 180: 1286 }[angle];
  const span = angle === 90 ? 137 : 225;
  const svg =
    guide && x0
      ? '<clipPath id="crop"><rect x="-' +
        span +
        '" y="0" width="' +
        span * 2 +
        '" height="673"/></clipPath><image clip-path="url(#crop)" x="-' +
        (x0 + 0.5) +
        '" y="-133.5" width="1536" height="864" opacity="' +
        opacity +
        '" href="./05_fullbody.webp"/>'
      : "";
  if (outline.dataset.imgKey !== svg) {
    outline.innerHTML = svg;
    outline.dataset.imgKey = svg;
  }
  const link = files[version];
  id("save").href = link;
  id("blend").href = link.replace(".glb", ".blend");
}
async function display(change) {
  const serialNow = ++serial;
  state = { ...state, ...change };
  if (change.version || busy || !current) {
    busy = true;
    id("loading").hidden = false;
    try {
      const obj = await figure(state.version);
      if (serialNow !== serial) return;
      if (current) scene.remove(current.root);
      current = obj;
      scene.add(obj.root);
      busy = false;
      id("loading").hidden = true;
    } catch (err) {
      id("loading").textContent =
        "モデルを読み込めませんでした。ページを再読み込みしてください。";
      console.error(err);
      return;
    }
  }
  draw();
}
function resize() {
  const width = plate.clientWidth,
    height = plate.clientHeight;
  if (!width || !height) return;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  if (
    renderer.getPixelRatio() === ratio &&
    canvas.width === Math.floor(width * ratio) &&
    canvas.height === Math.floor(height * ratio)
  )
    return;
  renderer.setPixelRatio(ratio);
  renderer.setSize(width, height, false);
  if (current && !busy) draw();
}
function animate(t) {
  if (!playing) return;
  if (!busy) {
    const seconds =
      { stand: 3.6, run: 0.74, dodge: 0.32, guard: 3.6, strike: 0.75 }[
        state.pose
      ] || 1;
    state.phase = (state.phase + (t - last) / 1000 / seconds) % 1;
    draw();
  }
  last = t;
  requestAnimationFrame(animate);
}
function stop() {
  playing = false;
}
function setZoom(z) {
  display({ zoom: T.MathUtils.clamp(z, 0.42, 3.8) });
}
if (!query.has("capture")) {
  const sel = query.get("model"),
    view = query.get("view"),
    pose = query.get("pose"),
    angle = Number(query.get("angle"));
  state.version = Object.hasOwn(titles, sel)
    ? sel
    : matchMedia("(max-width: 800px)").matches
      ? "Game"
      : "Master";
  state.view = Object.hasOwn(views, view) ? view : "body";
  state.pose = ["T", "stand", "guard", "run", "dodge", "strike"].includes(pose)
    ? pose
    : query.has("overlay")
      ? "T"
      : "stand";
  state.angle = angles.includes(angle) ? angle : 0;
  state.guide = query.has("overlay");
  if (state.guide) {
    state.view = "body";
    state.pose = "T";
  }
  state.swords = ["guard", "run", "dodge", "strike"].includes(state.pose);
  if (["right", "left"].includes(state.view) && !pose) {
    state.pose = "guard";
    state.swords = true;
  }
  if (state.view === "arm" || state.view === "hang") {
    state.pose = state.view === "arm" ? "T" : "stand";
    state.swords = false;
  }
  state.zoom =
    state.view === "body" && ["guard", "strike"].includes(state.pose)
      ? 0.73
      : 1;
  if (["run", "dodge", "strike"].includes(state.pose)) state.phase = 0.345;
  state.pitch = 0;
  for (const k of ["angle", "version", "view", "mode", "pose"])
    for (const b of document.querySelectorAll("[data-" + k + "]")) {
      b.onclick = () => {
        const v = b.dataset[k];
        if (k === "angle") display({ angle: +v, pitch: 0 });
        else if (k === "view") {
          const close = ["right", "left"].includes(v);
          if (v === "arm" || v === "hang") stop();
          display({
            view: v,
            zoom:
              v === "body" && ["guard", "strike"].includes(state.pose)
                ? 0.73
                : 1,
            pitch: 0,
            guide: false,
            ...(close
              ? {
                  angle: 0,
                  swords: true,
                  ...(state.pose === "stand" || state.pose === "T"
                    ? { pose: "guard" }
                    : {}),
                }
              : {}),
            ...(v === "arm"
              ? { pose: "T", swords: false, angle: 0 }
              : v === "hang"
                ? { pose: "stand", swords: false, angle: 0 }
                : {}),
          });
        } else if (k === "pose") {
          stop();
          const move = ["guard", "run", "dodge", "strike"].includes(v);
          display({
            pose: v,
            phase: move ? 0.345 : 0,
            swords: move,
            guide: false,
            zoom: ["right", "left"].includes(state.view)
              ? 1
              : v === "guard" || v === "strike"
                ? 0.73
                : 1,
            view: ["right", "left"].includes(state.view) ? state.view : "body",
            pitch: 0,
          });
        } else display({ [k]: v });
      };
    }
  id("guide").onchange = (e) => {
    stop();
    display(
      e.target.checked
        ? {
            pose: "T",
            guide: true,
            pitch: 0,
            view: "body",
            zoom: 1,
            angle: angles.includes(state.angle) ? state.angle : 0,
            swords: false,
          }
        : { guide: false },
    );
  };
  id("opacity").oninput = (e) => display({ opacity: +e.target.value / 100 });
  for (const key of ["swords", "sway", "hair"])
    id(key).onchange = (e) => display({ [key]: e.target.checked });
  id("expression").onchange = (e) => display({ expression: e.target.value });
  id("phase").oninput = (e) => {
    stop();
    display({ phase: e.target.value / 100 });
  };
  id("play").onclick = () => {
    if (playing) {
      stop();
      draw();
      return;
    }
    playing = true;
    last = performance.now();
    requestAnimationFrame(animate);
  };
  id("reset").onclick = () => display({ zoom: 1, angle: 0, pitch: 0 });
  id("zoomIn").onclick = () => setZoom(state.zoom * 1.18);
  id("zoomOut").onclick = () => setZoom(state.zoom / 1.18);
  canvas.onwheel = (e) => {
    e.preventDefault();
    setZoom(state.zoom * Math.exp(-e.deltaY * 0.001));
  };
  const contacts = new Map();
  function dist() {
    const [a, b] = [...contacts.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  canvas.onpointerdown = (e) => {
    contacts.set(e.pointerId, e);
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onlostpointercapture = (e) => contacts.delete(e.pointerId);
  canvas.onpointermove = (e) => {
    const prev = contacts.get(e.pointerId);
    if (!prev) return;
    const gap = contacts.size === 2 ? dist() : 0;
    contacts.set(e.pointerId, e);
    if (gap) setZoom((state.zoom * dist()) / gap);
    else
      display({
        angle: (state.angle - (e.x - prev.x) * 0.49 + 360) % 360,
        pitch: T.MathUtils.clamp(
          state.pitch + (e.y - prev.y) * 0.005,
          -1.17,
          1.17,
        ),
        guide: false,
      });
  };
  const dialog = document.querySelector("dialog");
  const panels = [...document.querySelectorAll("button[data-img]")];
  function board(k) {
    const path = "./" + k + (/^0/.test(k) ? ".webp" : ".png");
    id("original").href = id("board").src = path;
    for (const b of panels) b.ariaPressed = String(k === b.dataset.img);
  }
  for (const b of panels) b.onclick = () => board(b.dataset.img);
  id("compare").onclick = () => {
    stop();
    board("turn");
    dialog.showModal();
  };
  id("close").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  new ResizeObserver(resize).observe(plate);
  resize();
  await display({});
  if (panels.some((b) => b.dataset.img === query.get("compare"))) {
    board(query.get("compare"));
    dialog.showModal();
  }
}
