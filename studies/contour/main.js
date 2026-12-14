import * as T from "three";
import { load, span, files } from "./models.js";

const id = (k) => document.getElementById(k);
const canvas = id("model"),
  plate = id("plate");
const renderer = new T.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  powerPreference: "low-power",
});
const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 12);
const perspective = new T.PerspectiveCamera(4, 1, 0.1, 12);
const scene = new T.Scene();
const sun = new T.DirectionalLight(0xfff1e7, 1.77);
sun.position.set(-3, 6, 5);
scene.add(new T.HemisphereLight(0xfffbff, 0xc9c1dd, 1.84), sun);
let state = {
  version: "C",
  distance: 0,
  angle: 0,
  pitch: 0,
  zoom: 1,
  mode: "color",
  pose: "Neutral",
  weight: 1,
  gaze: 0,
  guide: false,
};
let displayed,
  token = 0,
  opacity = 0.4;
const options = {
  angle: "angle",
  mode: "mode",
  version: "version",
  pose: "pose",
};
function paint() {
  if (!displayed) return;
  const { version, angle, pitch, mode, pose, weight, gaze, guide, zoom } =
    state;
  const w = plate.clientWidth,
    h = plate.clientHeight;
  if (!w || !h) return;
  const studyCrop = state.crop && document.body.classList.contains("capture");
  const unit = studyCrop
    ? ((span / (2 * 404)) * 252) / w
    : span / (2 * zoom * Math.min(w, h));
  const camera = state.distance ? perspective : ortho;
  const distance = state.distance * 0.23 || 1;
  camera.aspect = w / h;
  camera.fov = (2 * Math.atan((h * unit) / distance) * 180) / Math.PI;
  id("projection").textContent = state.distance ? "弱透視" : "正投影";
  id("lens").value = String(state.distance);
  camera.left = -w * unit;
  camera.right = w * unit;
  camera.top = h * unit;
  camera.bottom = -h * unit;
  const a = (angle * Math.PI) / 180;
  const y = studyCrop ? (-10 * span) / 404 : (-0.022 * (zoom - 1)) / 1.5;
  camera.position.set(
    distance * Math.sin(a) * Math.cos(pitch),
    distance * Math.sin(pitch) + y,
    distance * Math.cos(a) * Math.cos(pitch),
  );
  camera.lookAt(0, y, 0);
  camera.updateProjectionMatrix();
  displayed.animate(pose, weight, gaze);
  displayed.display(mode);
  renderer.render(scene, camera);
  id("degree").textContent =
    String(Math.round((angle + 360) % 360)).padStart(3, "0") + "°";
  for (const k in options)
    document.querySelectorAll("[data-" + k + "]").forEach((b) => {
      b.ariaPressed = String(
        String(state[k]) === b.dataset[k] &&
          (k !== "angle" ||
            (!pitch && state.distance === (+b.dataset.angle === 28 ? 16 : 0))),
      );
    });
  id("guide").checked = guide;
  id("alpha").hidden = !guide;
  id("opacity").value = 100 * opacity;
  id("percentage").textContent = Math.round(100 * opacity) + "%";
  const svg = id("outline");
  svg.setAttribute(
    "viewBox",
    [-202 / zoom, -202 / zoom - (y * 404) / span, 404 / zoom, 404 / zoom].join(
      " ",
    ),
  );
  const x0 = { 0: 237, 28: 591, 30: 591, 45: 591, 90: 961, 180: 1313 }[angle];
  const html =
    guide && x0
      ? '<clipPath id="crop"><rect x="-164" y="-176" width="328" height="344"/></clipPath><image href="./02_head_base.webp" x="-' +
        (x0 + 0.5) +
        '" y="-371.5" width="1536" height="864" opacity="' +
        opacity +
        '" clip-path="url(#crop)" />'
      : "";
  if (svg.dataset.last !== html) {
    svg.innerHTML = html;
    svg.dataset.last = html;
  }
  id("save").href = files[version];
  id("blend").href = files[version].replace(".glb", ".blend");
  id("modeltag").textContent = {
    "061": "v0.6.1",
    A: "v0.6.2 A",
    B: "v0.6.2 B",
    C: "v0.6.3",
  }[version];
  id("weight").value = 100 * weight;
  id("gaze").value = 100 * gaze;
  id("strength").textContent = Math.round(100 * weight) + "%";
  id("eye").textContent = gaze
    ? (gaze > 0 ? "右" : "左") + Math.abs(Math.round(gaze * 100))
    : "正面";
  id("weight").disabled = pose === "Neutral";
}
function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(plate.clientWidth, plate.clientHeight, false);
  paint();
}
async function set(opts = {}) {
  const next = { ...state, ...opts };
  if (!displayed || opts.version !== undefined) {
    const key = ++token;
    id("loading").hidden = false;
    id("loading").textContent = "モデルを読み込み中…";
    try {
      const model = await load(next.version);
      if (key !== token) return;
      if (displayed) scene.remove(displayed.group);
      displayed = model;
      scene.add(displayed.group);
      id("loading").hidden = true;
    } catch (e) {
      id("loading").textContent =
        "読み込めません。モデルを選び直してください。";
      console.error(e);
      return;
    }
  }
  state = next;
  if (
    state.guide &&
    (![0, 28, 30, 45, 90, 180].includes(state.angle) || state.pitch)
  )
    state.guide = false;
  paint();
}
for (const k in options)
  document.querySelectorAll("[data-" + k + "]").forEach(
    (btn) =>
      (btn.onclick = () => {
        const v = btn.dataset[k];
        set(
          k === "angle"
            ? { angle: +v, pitch: 0, distance: +v === 28 ? 16 : 0 }
            : k === "pose"
              ? { pose: v, weight: 1 }
              : { [k]: v },
        );
      }),
  );
id("lens").onchange = (e) => set({ distance: +e.target.value });
id("guide").onchange = (e) =>
  set({
    guide: e.target.checked,
    angle: [0, 28, 30, 45, 90, 180].includes(state.angle) ? state.angle : 0,
    pitch: 0,
  });
id("opacity").oninput = (e) => {
  opacity = Number(e.target.value) / 100;
  paint();
};
id("weight").oninput = (e) => set({ weight: e.target.value / 100 });
id("gaze").oninput = (e) => set({ gaze: e.target.value / 100 });
const zoom = (x) => set({ zoom: T.MathUtils.clamp(x, 0.7, 2.85) });
id("zoomIn").onclick = () => zoom(state.zoom * 1.2);
id("zoomOut").onclick = () => zoom(state.zoom / 1.2);
id("reset").onclick = () => set({ angle: 0, pitch: 0, zoom: 1, distance: 0 });
canvas.onwheel = (e) => {
  e.preventDefault();
  zoom(state.zoom * Math.exp(-e.deltaY * 0.0014));
};
const points = new Map();
const distance = () => {
  const [a, b] = points.values();
  return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
};
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  points.set(e.pointerId, e);
};
canvas.onpointermove = (e) => {
  const last = points.get(e.pointerId);
  if (!last) return;
  const d = points.size === 2 ? distance() : null;
  points.set(e.pointerId, e);
  if (d) zoom((state.zoom * distance()) / d);
  else
    set({
      angle: (state.angle - (e.x - last.x) * 0.45 + 360) % 360,
      pitch: T.MathUtils.clamp(
        state.pitch + (e.y - last.y) * 0.005,
        -1.16,
        1.16,
      ),
      guide: false,
    });
};
canvas.onlostpointercapture = (e) => points.delete(e.pointerId);
canvas.ondblclick = id("reset").onclick;
const dialog = document.querySelector("dialog");
function board(key) {
  const path = "./" + key + (/^0/.test(key) ? ".webp" : ".png");
  id("caption").textContent = /^0/.test(key)
    ? "提供されたWebP原画（1536 × 864）。画像を選ぶと原寸で開きます。"
    : "画像を選ぶと原寸で開きます。角度と条件は各図に記載しています。";
  id("board").src = path;
  id("original").href = path;
  for (const b of document.querySelectorAll("[data-img]"))
    b.ariaPressed = String(b.dataset.img === key);
}
document
  .querySelectorAll("[data-img]")
  .forEach((btn) => (btn.onclick = () => board(btn.dataset.img)));
id("compare").onclick = () => {
  board("comparison");
  dialog.showModal();
};
id("close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
const q = new URLSearchParams(location.search);
if (q.has("capture")) document.body.classList.add("capture");
new ResizeObserver(resize).observe(plate);
resize();
await set({
  angle: [0, 28, 30, 45, 90, 180].includes(+q.get("view")) ? +q.get("view") : 0,
  version: Object.hasOwn(files, q.get("model")) ? q.get("model") : "C",
  guide: q.has("outline"),
  distance: +q.get("view") === 28 ? 16 : 0,
});
if (q.has("capture"))
  window.study = {
    set,
    state: () => ({
      ...state,
      draws: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    }),
  };
if (q.has("compare")) {
  id("compare").click();
  const key = q.get("compare");
  if (
    [...document.querySelectorAll("[data-img]")].some(
      (el) => el.dataset.img === key,
    )
  )
    board(key);
}
