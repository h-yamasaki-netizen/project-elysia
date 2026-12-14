import * as T from "three";
import { figure, files, unit } from "../fit/figure.js";
import { style } from "./materials.js";

files.Game = new URL(
  "../../assets/characters/v071/Serena071-Game.glb",
  import.meta.url,
).href;
files.Master = new URL(
  "../../assets/characters/v071/Serena071-Master.glb",
  import.meta.url,
).href;
const canvas = document.querySelector("#model");
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
const scene = new T.Scene();
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 12);
const sun = new T.DirectionalLight(0xfff1e7, 1.77);
sun.position.set(-3, 6, 5);
scene.add(new T.HemisphereLight(0xfffbff, 0xc9c1dd, 1.84), sun);
const frames = {
  face: [141, 61],
  hair: [305, 142],
  body: [714, 334],
  action: [930, 310],
  cloth: [345, 245],
};
const styles = new WeakMap();
let current,
  loaded,
  revision = 0;
async function draw(state, width, height) {
  const ticket = ++revision;
  const model = await figure(state.version);
  if (ticket !== revision) return;
  if (current !== model) {
    if (current) scene.remove(current.root);
    current = model;
    loaded = state.version;
    scene.add(model.root);
    if (!styles.has(model)) styles.set(model, style(model));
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
  renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  return { calls, triangles };
}
if (new URLSearchParams(location.search).has("capture")) {
  window.study = {
    draw,
    async capture({ width, height, params }) {
      const stats = await draw(params, width, height);
      return { stats, url: canvas.toDataURL("image/png") };
    },
  };
} else {
  const id = (k) => document.getElementById(k);
  const defaults = {
    version: "Game",
    mode: "color",
    angle: 0,
    view: "face",
    pose: "stand",
    expression: "Neutral",
    zoom: 1,
    phase: 0,
    light: 0,
    lines: true,
  };
  const state = { ...defaults };
  let playing = false,
    turning = false,
    queued = false;
  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(render);
  };
  const controls = document.querySelectorAll(
    "[data-angle],[data-mode],[data-view],[data-version]",
  );
  function sync() {
    for (const el of controls) {
      const key = Object.keys(el.dataset)[0];
      el.ariaPressed = String(String(state[key]) === el.dataset[key]);
    }
    for (const key of ["pose", "expression", "phase", "zoom", "light"])
      id(key).value = state[key];
    id("degrees").textContent = (Math.round(state.angle) % 360) + "°";
    id("badge").textContent =
      state.version.toUpperCase() +
      "　/　" +
      { old: "0.7.1", color: "0.7.2", base: "BASE", shadow: "SHADOW" }[
        state.mode
      ];
    id("lines").disabled = state.mode !== "color";
    id("lines").ariaPressed = String(state.lines && state.mode === "color");
    id("lines").textContent =
      state.mode === "color" ? (state.lines ? "輪郭あり" : "輪郭なし") : "輪郭";
    id("play").ariaPressed = String(playing);
    id("play").textContent = playing ? "停止" : "再生";
    id("turn").ariaPressed = String(turning);
    id("light").disabled = state.mode === "old" || state.mode === "base";
    document.querySelector("output").textContent = state.light + "°";
  }
  let lastTime = 0;
  async function render(now) {
    queued = false;
    const dt = lastTime ? Math.min(0.1, (now - lastTime) / 1000) : 0;
    lastTime = now;
    if (playing)
      state.phase =
        (state.phase +
          dt /
            ({ stand: 3, idle: 3, run: 0.86, dodge: 0.84, strike: 0.9 }[
              state.pose
            ] || 2)) %
        1;
    if (turning) state.angle = (state.angle + dt * 26) % 360;
    sync();
    const dpr = Math.min(
      devicePixelRatio,
      2,
      1400 / Math.max(canvas.clientWidth, canvas.clientHeight),
    );
    const width = Math.round(canvas.clientWidth * dpr),
      height = Math.round(canvas.clientHeight * dpr);
    if (!width || !height) return;
    try {
      if (loaded !== state.version) id("loading").hidden = false;
      const stats = await draw({ ...state }, width, height);
      if (!stats) return;

      id("loading").hidden = true;
      id("info").textContent =
        stats.calls +
        " 描画　·　" +
        stats.triangles.toLocaleString() +
        " 三角形";
      if (playing || turning) request();
      else lastTime = 0;
    } catch (error) {
      console.error(error);
      id("loading").hidden = false;
      id("loading").textContent =
        "読み込みに失敗しました。ページを再読み込みしてください。";
    }
  }

  for (const button of controls)
    button.onclick = () => {
      const key = Object.keys(button.dataset)[0];
      state[key] =
        key === "angle" ? Number(button.dataset[key]) : button.dataset[key];
      if (key === "angle") turning = false;
      if (key === "mode" || key === "version") playing = turning = false;
      if (key === "view") state.zoom = 1;
      if (
        key === "view" &&
        state.view === "action" &&
        ["stand", "T"].includes(state.pose)
      )
        state.pose = "guard";
      request();
    };
  for (const key of ["zoom", "phase", "light", "pose", "expression"])
    id(key).oninput = (e) => {
      state[key] =
        key === "pose" || key === "expression"
          ? e.target.value
          : +e.target.value;
      if (key === "phase") playing = false;
      if (key === "pose") {
        state.phase = 0;
        if (["guard", "run", "dodge", "strike"].includes(state.pose))
          Object.assign(state, { view: "action", zoom: 1 });
        else if (state.view === "action") state.view = "body";
      }
      request();
    };
  id("lines").onclick = () => {
    state.lines = !state.lines;
    request();
  };
  id("turn").onclick = () => {
    turning = !turning;
    request();
  };
  id("play").onclick = () => {
    playing = !playing;
    request();
  };
  id("reset").onclick = () => {
    Object.assign(state, defaults);
    turning = playing = false;
    request();
  };
  let drag = null;
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, angle: state.angle };
    turning = false;
  };
  canvas.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    state.angle = T.MathUtils.euclideanModulo(
      drag.angle + ((drag.x - e.clientX) * 240) / canvas.clientWidth,
      360,
    );
    request();
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.onwheel = (e) => {
    e.preventDefault();
    state.zoom = T.MathUtils.clamp(
      state.zoom * Math.exp(-e.deltaY * 0.001),
      0.75,
      2.2,
    );
    request();
  };
  const sheets = import.meta.glob("../../docs/references/serena/0[1-6]*.webp", {
    eager: true,
    query: "?url",
    import: "default",
  });
  const arts = Object.keys(sheets).sort();
  const sheet = id("sheet"),
    dialog = document.querySelector("dialog");
  arts.forEach((path, i) =>
    sheet.add(
      new Option(
        i +
          1 +
          "　" +
          ["顔の四面図", "頭部", "髪の構造", "目と表情", "全身", "衣装と装飾"][
            i
          ],
        path,
      ),
    ),
  );
  sheet.onchange = () => (id("artwork").src = sheets[sheet.value]);
  id("ref").onclick = () => {
    sheet.selectedIndex = { face: 0, hair: 2, body: 4, cloth: 5, action: 4 }[
      state.view
    ];
    sheet.onchange();
    playing = turning = false;
    request();
    dialog.showModal();
  };
  id("close").onclick = () => dialog.close();
  new ResizeObserver(request).observe(canvas);
  request();
}
