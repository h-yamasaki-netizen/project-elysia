import * as T from "three";
import { load, span } from "./models.js";
import { draw } from "./guide.js";

const id = (k) => document.getElementById(k);
const canvas = id("model"),
  plate = id("plate");
const renderer = new T.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  powerPreference: "low-power",
});
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 4);
const scene = new T.Scene();
const sun = new T.DirectionalLight(0xfff1e7, 1.77);
sun.position.set(-3, 6, 5);
scene.add(new T.HemisphereLight(0xfffbff, 0xc9c1dd, 1.84), sun);
let state = {
  version: "061",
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
  source = null;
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
  const unit = span / (2 * zoom * Math.min(w, h));
  camera.left = -w * unit;
  camera.right = w * unit;
  camera.top = h * unit;
  camera.bottom = -h * unit;
  const a = (angle * Math.PI) / 180;
  const y = (-0.022 * (zoom - 1)) / 1.5;
  camera.position.set(
    Math.sin(a) * Math.cos(pitch),
    Math.sin(pitch) + y,
    Math.cos(a) * Math.cos(pitch),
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
        String(state[k]) === b.dataset[k] && (k !== "angle" || !pitch),
      );
    });
  id("guide").checked = guide;
  id("diagnostic").hidden = !(
    angle === 30 ||
    (angle === 45 && (guide || source))
  );
  const svg = id("outline");
  draw(svg, guide ? angle : -1, zoom);
  svg.setAttribute(
    "viewBox",
    [-165 / zoom, -165 / zoom - (y * 330) / span, 330 / zoom, 330 / zoom].join(
      " ",
    ),
  );
  // The optional reference stays in the browser as a blob. Never upload or persist it.
  if (source) {
    const cx = { 0: 197, 30: 492, 45: 492, 90: 800, 180: 1094 }[angle];
    if (cx && !pitch) {
      const layer = document.createElementNS(svg.namespaceURI, "image");
      for (const [key, value] of Object.entries({
        x: -cx,
        y: -309.5,
        width: 1280,
        height: 720,
        href: source,
        opacity: +id("opacity").value / 100,
      })) {
        layer.setAttribute(key, value);
      }
      const clip = document.createElementNS(svg.namespaceURI, "clipPath");
      clip.id = "sheetClip";
      clip.innerHTML = '<rect x="-132" y="-146.5" width="264" height="293"/>';
      svg.prepend(clip);
      layer.setAttribute("clip-path", "url(#sheetClip)");
      svg.insertBefore(layer, clip.nextSibling);
      id("info").textContent = "端末内のみ";
    } else id("info").textContent = "定位置で表示";
  }
  id("weight").value = 100 * weight;
  id("gaze").value = 100 * gaze;
  id("strength").textContent = Math.round(100 * weight) + "%";
  id("eye").textContent = gaze
    ? (gaze > 0 ? "右" : "左") + Math.abs(Math.round(gaze * 100))
    : "正面";
  id("weight").disabled = pose === "Neutral";
  id("poses").hidden = version !== "061";
  document.querySelector(".legacy").hidden = version === "061";
  id("modeltag").textContent = {
    "061": "v0.6.1",
    "060": "v0.6",
    "052": "v0.5.2",
  }[version];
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
    (![0, 30, 45, 90, 180].includes(state.angle) || state.pitch)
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
            ? { angle: +v, pitch: 0 }
            : k === "pose"
              ? { pose: v, weight: 1 }
              : { [k]: v },
        );
      }),
  );
id("guide").onchange = (e) =>
  set(
    e.target.checked
      ? {
          guide: true,
          angle: [0, 30, 45, 90, 180].includes(state.angle) ? state.angle : 0,
          pitch: 0,
        }
      : { guide: false },
  );
id("weight").oninput = (e) => set({ weight: e.target.value / 100 });
id("gaze").oninput = (e) => set({ gaze: e.target.value / 100 });
id("pick").onclick = () => id("upload").click();
id("opacity").oninput = paint;
id("unload").onclick = () => {
  if (source) URL.revokeObjectURL(source);
  source = null;
  id("info").textContent = "端末内のみ";
  id("alpha").hidden = true;
  paint();
};
id("upload").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  const url = URL.createObjectURL(file);
  const probe = new Image();
  try {
    if (!["image/png", "image/webp", "image/jpeg"].includes(file.type))
      throw Error();
    probe.src = url;
    await probe.decode();
    if (Math.abs(probe.width / probe.height - 16 / 9) > 0.02) throw Error();
  } catch {
    URL.revokeObjectURL(url);
    id("info").textContent = "16:9 の画像を選択";
    return;
  }
  if (source) URL.revokeObjectURL(source);
  source = url;
  id("alpha").hidden = false;
  set({
    angle: [0, 30, 45, 90, 180].includes(state.angle) ? state.angle : 0,
    pitch: 0,
    guide: false,
  });
};
const zoom = (x) => set({ zoom: T.MathUtils.clamp(x, 0.7, 2.85) });
id("zoomIn").onclick = () => zoom(state.zoom * 1.2);
id("zoomOut").onclick = () => zoom(state.zoom / 1.2);
id("reset").onclick = () => set({ angle: 0, pitch: 0, zoom: 1 });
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
  const path = "./" + key + ".jpg";
  id("provided").hidden = !source || !["comparison", "overlay"].includes(key);
  if (!id("provided").hidden) id("sheet").src = source;
  else id("sheet").removeAttribute("src");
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
  angle: [0, 30, 45, 90, 180].includes(+q.get("view")) ? +q.get("view") : 0,
  guide: q.has("outline"),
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
if (q.has("compare")) id("compare").click();
