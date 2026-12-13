import { frameSeconds } from "./timestep";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import { V, scene, camera, quality, time, sun, render, canvas } from "./render";
import { height, field, world, body, move } from "../assets/environment/valley";
import { hero } from "./hero";
import { Combat } from "./combat";
import { Enemy } from "./ai";
import {
  sigil,
  pillars,
  echo,
  trail,
  wave,
  sound,
  burst,
  number,
  effects,
} from "../assets/vfx/effects";
export const player = hero(scene),
  p = player.root.position,
  c = new Combat(),
  foes = [
    new Enemy(0, -2, -10),
    new Enemy(1, 2.7, -13),
    new Enemy(0, -4, -22),
    new Enemy(1, 4, -24),
    new Enemy(2, -1.35, -32),
  ];
export const boss = foes[4],
  state = {
    menu: "",
    yaw: 0,
    pitch: 0.118,
    won: false,
    stick: new V(),
    held: false,
    air: 0,
  };
const twilight = new T.Mesh(
  new T.PlaneGeometry(4, 3),
  new T.ShaderMaterial({
    uniforms: { time },
    vertexShader: `varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time;varying vec2 q;void main(){
 vec2 p=(q-.5)*vec2(4.,3.);
 float sky=.14+.42*exp(-abs(p.y+.24)*6.);
 vec3 c=mix(vec3(.009,.006,.054),vec3(.13,.045,.4),sky);
 vec2 cells=p*10.+vec2(-time*.34,time*.41);
 float v=fract(sin(dot(floor(cells),vec2(23.7,54.9)))*3632.2);
 vec2 d=abs(fract(cells)-v);
 c+=vec3(.93,.68,1.)*step(.74,v)*pow(max(0.,1.-length(d)*9.),4.);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
  }),
);
twilight.visible = false;
scene.add(twilight);
const traces = player.blades.map(trail);
let lastEcho = 0,
  charged = false;
const collider = body(0.32),
  keys = new Set<string>(),
  dash = new V(),
  forward = new V(0, 0, -1),
  up = new V(0, 1, 0);
let vy = 0,
  land = 0,
  freeze = 0,
  shake = 0,
  cinema = 0,
  speed = 0;
const facing = () => forward.clone().applyAxisAngle(up, player.root.rotation.y);
const dir = () =>
  state.stick
    .clone()
    .add(
      new V(
        +keys.has("KeyD") - +keys.has("KeyA"),
        0,
        +keys.has("KeyS") - +keys.has("KeyW"),
      ),
    )
    .clampLength(0, 1)
    .applyAxisAngle(up, state.yaw);
function aim() {
  return foes
    .filter((e) => e.hp && p.distanceTo(e.p) < 10)
    .sort((a, b) => p.distanceTo(a.p) - p.distanceTo(b.p))[0];
}
export function action(k: number) {
  if (state.menu || !c.hp || state.won) return;
  if (k === 6) {
    if (!state.air && !vy && !c.active) {
      vy = 7.7;
      sound(0);
    }
  } else if (k === 7) {
    if (c.evade()) {
      dash.copy(dir());
      if (!dash.length()) dash.copy(facing());
      dash.normalize();
      sound(0);
    }
  } else if (c.start(k)) {
    const enemy = aim();
    if (enemy)
      player.root.rotation.y = Math.atan2(p.x - enemy.p.x, p.z - enemy.p.z);
    charged = false;
    if (k === 3 || k === 4) sigil(p, 3, false);
    sound(k === 5 ? 3 : k ? 2 : 0);
  }
}
function strike(n: number, r: number, i: number) {
  const kind = c.kind,
    a = player.root.rotation.y;
  wave(
    p,
    r,
    a,
    kind >= 3 ? 0 : (i + c.combo) % 2 ? 0.69 : -0.69,
    kind >= 4,
    kind === 5 ? 0xffbf64 : 0x55ecff,
  );
  if (kind === 3 || kind === 5)
    wave(p, r, a + Math.PI, 0.09, false, kind === 5 ? 0xffcb61 : 0x57cfff);
  if (kind === 4 || kind === 5) {
    if (!i) sigil(p, r * 0.82, kind === 5);
    if (kind === 4 || i === 0) pillars(p, r * 0.78);
    wave(p, r * 0.74, a + 0.84, 0.59, false, kind === 5 ? 0xff8629 : 0x55cbff);
    wave(p, r * 0.82, a - 0.64, -0.65, false, kind === 5 ? 0xffce56 : 0x72faff);
  }
  if (kind >= 4) {
    burst(p);
    shake = 0.32;
    sound(3);
  }
  for (const e of foes) {
    const dist = e.p.distanceTo(p);
    if (
      !e.hp ||
      dist > r + e.type * 0.3 ||
      (kind < 3 &&
        dist > 1 &&
        facing().dot(e.p.clone().sub(p).normalize()) < -0.14)
    )
      continue;
    const line = e.p.clone().sub(p);
    if (
      world.castRay(
        new R.Ray(p.clone().add(up), line.normalize()),
        dist,
        true,
        R.QueryFilterFlags.EXCLUDE_SENSORS,
      )
    )
      continue;
    e.hurt(n);
    number(e.p, n);
    burst(e.p);
    sound(1);
    if (kind !== 5) c.energy = Math.min(100, c.energy + 9);
    freeze = 0.049;
    shake = 0.18;
    if (!e.hp) c.hp = Math.min(1200, c.hp + 125);
  }
}
function incoming(q: T.Vector3, r: number, n: number) {
  wave(q, r, 0, 0, true, 0xff4333);
  burst(q, 0xff714a);
  if (q.distanceTo(p) < r + 0.18 && state.air < 1 && c.damage(n)) {
    number(p, n, true);
    sound(1);
    shake = 0.24;
  }
}
export function look(dx: number, dy: number) {
  if (state.menu) return;
  state.yaw -= dx * 0.005;
  state.pitch = T.MathUtils.clamp(state.pitch + dy * 0.004, -0.13, 1.1);
}
export function pause(menu: string) {
  state.menu = menu;
  keys.clear();
  state.held = false;
  state.stick.setScalar(0);
}
const mapping: Record<string, number> = {
  Digit1: 1,
  Digit2: 2,
  Digit3: 3,
  Digit4: 4,
  KeyR: 5,
  Space: 6,
  ShiftLeft: 7,
  ShiftRight: 7,
};
addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "Escape") {
    pause(state.menu ? "" : "設定");
    return;
  }
  if (state.menu) return;
  keys.add(e.code);
  if (e.code in mapping) {
    e.preventDefault();
    action(mapping[e.code]);
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  pointer = -1;
  pause(state.menu);
});
canvas.oncontextmenu = (e) => e.preventDefault();
let pointer = -1,
  x = 0,
  y = 0;
canvas.onpointerdown = (e) => {
  if (pointer !== -1) return;
  pointer = e.pointerId;
  canvas.setPointerCapture(pointer);
  x = e.clientX;
  y = e.clientY;
  if (e.pointerType === "mouse" && e.button === 0) {
    state.held = true;
    action(0);
  }
};
canvas.onpointermove = (e) => {
  if (pointer === e.pointerId) {
    look(e.clientX - x, e.clientY - y);
    x = e.clientX;
    y = e.clientY;
  }
};
canvas.onlostpointercapture = (e) => {
  if (pointer === e.pointerId) {
    pointer = -1;
    state.held = false;
  }
};
export function step(real: number) {
  if (state.menu) return;
  const ult = c.active && c.kind === 5;
  const dt = freeze > 0 ? 0 : real * (ult && c.progress < 0.56 ? 0.47 : 1);
  freeze -= real;
  time.value += dt;
  if (c.hp && !state.won) {
    if (state.held && !c.active) action(0);
    const d = dir(),
      moving = d.length(),
      run = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const pace =
      run && c.stamina > 2 && moving ? 8 : keys.has("ControlLeft") ? 2.1 : 5.1;
    speed = T.MathUtils.damp(speed, moving * pace, 18, dt);
    if (pace === 8) c.stamina = Math.max(0, c.stamina - 31 * dt);
    if (moving && !c.active && !c.dodge) {
      const angle = Math.atan2(-d.x, -d.z) - player.root.rotation.y;
      player.root.rotation.y +=
        Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-dt * 19));
    }
    d.normalize().multiplyScalar(speed * (c.active ? 0.26 : 1));
    if (c.dodge) d.copy(dash).multiplyScalar(12);
    if (c.active && c.progress < 0.32) {
      const enemy = aim();
      if (!enemy || p.distanceTo(enemy.p) > 1.32)
        d.addScaledVector(facing(), c.kind === 2 ? 29 : c.kind < 2 ? 4 : 0);
    }
    move(p, collider, d.multiplyScalar(dt));
    for (const e of foes) {
      const v = p.clone().sub(e.p).setY(0),
        min = e.type === 2 ? 1.55 : 0.87;
      if (e.hp && v.length() < min)
        move(p, collider, v.normalize().multiplyScalar(min - v.length()));
    }
    land = Math.max(0, land - dt * 5);
    vy -= 20 * dt;
    state.air += vy * dt;
    if (state.air <= 0) {
      if (vy < -2) land = 1;
      vy = state.air = 0;
    }
    c.tick(dt, strike);
    for (const e of foes) e.tick(dt, p, incoming);
    world.step();
    if (!boss.hp) state.won = true;
  }
  const lift =
    c.active && c.kind === 4
      ? Math.sin(Math.min(1, c.progress / 0.74) * Math.PI) * 2.6
      : 0;
  p.y = height(p.x, p.z) + state.air + lift;
  player.animate(
    dt,
    speed,
    Math.min(1, (state.air + lift) * 2),
    +!!c.dodge,
    c.hurt * 3,
    !c.hp,
    c.progress,
    c.kind,
    c.combo,
    land,
  );
  for (const trace of traces)
    trace((c.active && c.progress > 0.1) || !!c.dodge);
  if (
    time.value - lastEcho > (quality ? 0.105 : 0.21) &&
    (c.dodge || (c.active && c.kind === 2 && c.progress < 0.52))
  ) {
    lastEcho = time.value;
    echo(player.root);
  }
  if (ult && !charged && c.progress > 0.39) {
    charged = true;
    sigil(p, 4.6, true);
    burst(p, 0xffda84);
  }
  shake = Math.max(0, shake - real);
  cinema = T.MathUtils.damp(
    cinema,
    ult ? Math.sin(c.progress * Math.PI) : 0,
    9,
    real,
  );
  const pitch = state.pitch + 0.52 * cinema,
    angle = state.yaw + cinema * 1.28;
  const focus = p.clone();
  focus.y += 1.37 - 0.58 * (state.air + lift);
  const ray = new V(
    Math.sin(angle) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(angle) * Math.cos(pitch),
  );
  const obstruction = world.castRay(
    new R.Ray(focus, ray),
    5.4,
    true,
    R.QueryFilterFlags.EXCLUDE_SENSORS,
  );
  camera.position
    .copy(focus)
    .addScaledVector(
      ray,
      Math.min(
        5.18 + cinema * 4,
        obstruction ? Math.max(0.55, obstruction.timeOfImpact - 0.16) : 8,
      ),
    );
  camera.position.y =
    Math.max(
      height(camera.position.x, camera.position.z) + 0.36,
      camera.position.y,
    ) +
    shake * (Math.random() - 0.5);
  const close = ult && c.progress > 0 && c.progress < 0.41;
  document.body.classList.toggle("cutin", close);
  if (close) {
    const t = c.progress / 0.41,
      face = player.face(),
      d = 0.54 - 0.3 * Math.sin(Math.PI * t);
    const view = new V((t - 0.5) * 0.29, 0.032 - 0.04 * t, d).applyQuaternion(
      player.gaze(),
    );
    camera.position.copy(face).add(view);
    focus.copy(face).addScaledVector(up, 0.009);
  }
  camera.lookAt(focus);
  twilight.visible = close;
  if (close) {
    twilight.position
      .copy(focus)
      .addScaledVector(focus.clone().sub(camera.position).normalize(), 0.28);
    twilight.quaternion.copy(camera.quaternion);
  }
  camera.updateMatrixWorld();
  sun.target.position.copy(p);
  sun.position.copy(p).add(new V(-12, 20, 9));
  effects(dt);
  field();
}
export function loop(update: () => void) {
  if (import.meta.env.DEV && location.search === "?test") {
    step(0.016);
    render();
    update();
    Object.assign(window, {
      update,
      game: { player, step, p, c, state, foes, boss, action },
    });
    return;
  }
  let last = performance.now(),
    ui = 0;
  function frame(now: number) {
    const dt = frameSeconds(last, now);
    last = Math.max(last, now);
    if (!state.menu) {
      const n = Math.max(1, Math.ceil(dt * 60));
      for (let i = 0; i < n; i++) step(dt / n);
      render();
    }
    if (now - ui >= 70) {
      update();
      ui = now;
    }
    requestAnimationFrame(frame);
  }
  frame(last);
}
