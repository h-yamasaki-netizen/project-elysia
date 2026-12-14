import * as T from "three";
import { time } from "./actorContext";
import { strides } from "../assets/animations/steps";
import { abilities } from "./combat";

const byId = (id: string) => document.getElementById(id)!;
const canvas = byId("actor") as HTMLCanvasElement;
const seek = byId("seek") as HTMLInputElement;
const test = new URLSearchParams(location.search).has("test");
const renderer = new T.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: test,
});
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(22, 1, 0.02, 30);
const key = new T.DirectionalLight(0xffefdf, 2.21);
key.position.set(-12, 20, 9);
scene.add(new T.HemisphereLight(0xfff7ff, 0xa1a2ee, 1.51), key);
for (let i = 0; i < 180; i++) {
  const dust = document.createElement("i");
  const s = 1 + 2 * T.MathUtils.seededRandom(i + 3);
  Object.assign(dust.style, {
    width: s + "px",
    height: s + "px",
    top: T.MathUtils.seededRandom() * 100 + "%",
    left: T.MathUtils.seededRandom() * 100 + "%",
    opacity: T.MathUtils.seededRandom() ** 2 * 0.87,
  });
  byId("dust").append(dust);
}
const { hero } = await import("./hero").catch((e) => {
  byId("loading").textContent =
    "読み込めません。ページを再読み込みしてください。";
  throw e;
});
const actor = hero(scene);
const skeleton = new T.SkeletonHelper(actor.root);
skeleton.visible = false;
skeleton.renderOrder = 30;
const lines = skeleton.material as T.LineBasicMaterial;
lines.depthTest = false;
lines.transparent = true;
scene.add(skeleton);
function inspect() {
  const value = (id: string) => (byId(id) as HTMLSelectElement).value;
  actor.lod(value("detailLevel") === "low");
  actor.express(value("expression"));
  actor.material.wireframe = value("meshView") === "wire";
  skeleton.visible = value("meshView") === "skeleton";
  if (test) draw(0, true);
}
byId("inspect").onchange = inspect;
const shadow = new T.Mesh(
  new T.PlaneGeometry(2.1, 1.4),
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 coord;void main(){coord=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 coord;void main(){float r=length(coord);gl_FragColor=vec4(.013,.029,.087,.47*exp(-r*r*23.)+.4*exp(-r*r*83.));}",
  }),
);
shadow.rotation.x = -Math.PI / 2;
scene.add(shadow);
const views = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-angle]"),
);
const motions = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-m]"),
);
const duration = {
  idle: 3.6,
  walk: strides[0] / 2.1,
  run: strides[1] / 5.1,
  dodge: 0.32,
  strike: abilities[0].length,
};
type Mode = keyof typeof duration;
let mode: Mode = "idle",
  playing = true,
  spin = false,
  speed = 1,
  phase = 0,
  angle = 0,
  zoom = 1,
  goal = 0,
  goalZoom = 1,
  pitch = 0;
const { clamp, damp, lerp, smoothstep } = T.MathUtils;
function size() {
  renderer.setPixelRatio(
    Math.min(
      matchMedia("(pointer:coarse)").matches ? 1.55 : 2,
      devicePixelRatio,
    ),
  );
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
size();
addEventListener("resize", size);
let resetHair = false;
function draw(dt: number, snap = false) {
  if (spin) goal += dt * 0.45;
  angle = snap ? goal : damp(angle, goal, 11, dt);
  zoom = snap ? goalZoom : damp(zoom, goalZoom, 11, dt);
  const tick = playing ? dt * speed : 0;
  // Large changes of pose invalidate the previous spring velocities.
  // Advance the same rig in bounded steps on low refresh displays.
  const steps = Math.max(1, Math.ceil(tick * 60));
  for (let i = 0; i < steps; i++) {
    const step = tick / steps;
    time.value += step;
    phase = (phase + step / duration[mode]) % 1;
    const strike = mode === "strike" ? Math.max(phase, 0.0001) : 0;
    actor.animate(
      step,
      mode === "walk" ? 2.1 : mode === "run" ? 5.1 : 0,
      0,
      mode === "dodge" ? 0.32 * (1 - phase) : 0,
      0,
      false,
      strike,
      0,
      strike ? 1 : 0,
      0,
      phase,
    );
    if (resetHair) {
      actor.settle();
      resetHair = false;
    }
  }
  const portrait = camera.aspect < 1;
  const close = smoothstep(Math.log(zoom), 0, Math.log(4.68));
  const fraction = portrait
    ? Math.min(camera.aspect * 0.84, Math.max(0.47, 0.86 - 180 / innerHeight))
    : 0.93 - Math.min(0.23, 116 / innerHeight);
  canvas.classList.toggle("detail", zoom > 1.32);
  const range =
    1.89 /
    lerp(
      fraction,
      portrait ? Math.min(0.61, camera.aspect * 1.02) : fraction,
      close,
    ) /
    (2 * Math.tan((camera.fov * Math.PI) / 360) * zoom);
  const subject = new T.Vector3(0, 0.94, 0).lerp(actor.face(), close);
  const yaw = angle,
    tilt = pitch + lerp(0.064, 0.028, close);
  camera.position
    .set(
      Math.sin(yaw) * Math.cos(tilt),
      Math.sin(tilt),
      -Math.cos(yaw) * Math.cos(tilt),
    )
    .multiplyScalar(range)
    .add(subject);
  camera.lookAt(subject);
  const offset = portrait
    ? 0.022
    : Math.min(0.09, (innerHeight <= 650 ? 32 : 46) / innerHeight);
  camera.setViewOffset(
    innerWidth,
    innerHeight,
    0,
    innerHeight * offset,
    innerWidth,
    innerHeight,
  );
  renderer.render(scene, camera);
  seek.value = String(Math.round(phase * 1000));
  seek.style.setProperty("--progress", phase * 100 + "%");
}
function setPlay(value: boolean) {
  playing = value;
  byId("play").textContent = playing ? "Ⅱ" : "▶";
  byId("play").ariaLabel = playing ? "一時停止" : "再生";
}
function freeView() {
  for (const b of views) b.ariaPressed = "false";
}
function setSpin(enabled: boolean) {
  if (enabled) freeView();
  spin = enabled;
  byId("spin").ariaPressed = String(spin);
}
function choose(value: string) {
  setSpin(false);
  goal = ((value === "face" ? 0 : Number(value)) * Math.PI) / 180;
  goal += Math.round((angle - goal) / (Math.PI * 2)) * Math.PI * 2;
  pitch = 0;
  goalZoom = value === "face" ? 4.68 : 1;
  for (const b of views) b.ariaPressed = String(b.dataset.angle === value);
}
function select(name: Mode) {
  mode = name;
  phase = 0;
  resetHair = true;
  for (const b of motions) b.ariaPressed = String(b.dataset.m === mode);
  if (name !== "idle" && goalZoom > 2) choose("0");
}
for (const b of views)
  b.onclick = () => {
    choose(b.dataset.angle!);
    if (test) draw(0, true);
  };
for (const b of motions)
  b.onclick = () => {
    select(b.dataset.m as Mode);
    setPlay(true);
    if (test) draw(0, true);
  };
byId("speed").onclick = () => {
  speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1;
  byId("speed").textContent = speed + "×";
};
byId("play").onclick = () => setPlay(!playing);
seek.oninput = () => {
  resetHair = true;
  setPlay(false);
  phase = Math.min(0.999, Number(seek.value) / 1000);
  draw(0);
};
byId("spin").onclick = () => setSpin(!spin);
byId("clean").onclick = () => document.body.classList.toggle("clean");
addEventListener("keydown", (e) => {
  if (e.code === "Escape") document.body.classList.remove("clean");
  if (e.code === "Space" && e.target === document.body) {
    e.preventDefault();
    setPlay(!playing);
  }
});
function scale(factor: number) {
  freeView();
  goalZoom = clamp(goalZoom * factor, 0.75, 7);
}
byId("in").onclick = () => scale(1.3);
byId("out").onclick = () => scale(1 / 1.3);
canvas.onwheel = (e) => {
  e.preventDefault();
  scale(Math.exp(-e.deltaY * 0.0014));
};
const pointers = new Map<number, T.Vector2>();
let dragged = false;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  setSpin(false);
  dragged = pointers.size > 0;
  pointers.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
};
canvas.onpointermove = (e) => {
  const prev = pointers.get(e.pointerId);
  if (!prev) return;
  const next = new T.Vector2(e.clientX, e.clientY);
  const other = Array.from(pointers.values()).find((p) => p !== prev);
  if (other)
    scale(next.distanceTo(other) / Math.max(1, prev.distanceTo(other)));
  else {
    goal += (e.clientX - prev.x) * 0.009;
    pitch = clamp(pitch + (e.clientY - prev.y) * 0.004, -0.26, 0.46);
  }
  freeView();
  dragged = true;
  pointers.set(e.pointerId, next);
};
canvas.onpointerup = (e) => {
  if (!dragged) document.body.classList.remove("clean");
  pointers.delete(e.pointerId);
};
canvas.onpointercancel = (e) => pointers.delete(e.pointerId);
Object.assign(window, {
  advanceTime(ms: number) {
    draw(ms / 1000, true);
  },
  render_game_to_text: () =>
    JSON.stringify({
      mode,
      phase,
      angle,
      zoom,
      speed,
      playing,
      spin,
      units: "phase 0..1, yaw radians from -Z, Y up",
      ankle: actor.ankle(true).toArray(),
      tip: actor.blades[0]
        .localToWorld(new T.Vector3(-0.093, 0.918, 0))
        .toArray(),
      ...renderer.info.render,
    }),
});
draw(0, true);
byId("loading").remove();
if (!test) {
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = clamp((now - last) / 1000, 0, 0.08);
    last = now;
    draw(dt);
  });
}
