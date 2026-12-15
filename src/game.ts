import { travelSpeed } from "../assets/animations/weightShift";
import { meter } from "./meter";
import { frameSeconds } from "./timestep";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
import {
  V,
  scene,
  camera,
  quality,
  time,
  sun,
  render,
  canvas,
  solarEclipse,
} from "./render";
import { height, field, world, body, move } from "../assets/environment/valley";
import { hero } from "./hero";
import {
  Combat,
  displacement,
  landSeconds,
  hitSeconds,
  stopSeconds,
} from "./combat";
import { arts } from "../assets/vfx/arts";
import { contactShadows } from "../assets/environment/contact";
import { CameraDirector } from "./camera";
import {
  axis,
  trail,
  contactFx,
  tickContacts,
  resetContacts,
  vfxGroup,
  type Axis,
} from "../assets/vfx/aurora";
import { Enemy } from "./ai";
import {
  sigil,
  pillars,
  echo,
  wave,
  sound,
  burst,
  number,
  effects,
  projectDamage,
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
    uniforms: { time, reveal: { value: 0 } },
    vertexShader: `varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time,reveal;varying vec2 q;void main(){
 vec2 p=(q-.5)*vec2(4.,3.);
 p.y+=.035;
 float sky=.14+.42*exp(-abs(p.y+.24)*6.);
 vec3 c=mix(vec3(.009,.006,.054),vec3(.13,.045,.4),sky);
 vec2 cells=p*10.+vec2(-time*.34,time*.41);
 float v=fract(sin(dot(floor(cells),vec2(23.7,54.9)))*3632.2);
 vec2 d=abs(fract(cells)-v);
 c+=vec3(.93,.68,1.)*step(.74,v)*pow(max(0.,1.-length(d)*9.),4.);
 vec2 z=p+vec2(.168,.006);
 float radius=.207+.089*reveal;
 float r=length(z), angle=atan(z.y,z.x);
 float ticks=abs(fract(angle*15.27887+time*.11)-.5);
 float arc=exp(-abs(r-radius)*291.);
 float rim=exp(-abs(r-radius)*42.)*(.5+.35*sin(angle+time));
 float shafts=exp(-ticks*18.)*exp(-abs(r-radius-.037)*81.);
 c+=vec3(1.,.46,.112)*(arc+rim+.48*shafts)+vec3(.17,.035,.6)*exp(-abs(r-radius)*12.);
 c+=vec3(1.,.61,.21)*exp(-abs(p.y-.023)*250.)*reveal*.52;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
  }),
);
twilight.visible = false;
scene.add(twilight);
const shadows = contactShadows(player, foes);
// The portrait pass excludes foreground enemies, leaves and foliage. The
// character and the environment still use the same GLB, lens and renderer.
player.root.traverse((o) => o.layers.enable(1));
twilight.layers.enable(1);
scene.children.forEach((o) => {
  if (o instanceof T.Light) o.layers.enable(1);
});
export const director = new CameraDirector();
const traces = player.blades.map(() => trail());
let lastBlade: Axis | undefined;
let lastEcho = 0;
const collider = body(0.32),
  keys = new Set<string>(),
  dash = new V(),
  forward = new V(0, 0, -1),
  up = new V(0, 1, 0);
let vy = 0,
  land = 0,
  freeze = 0,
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
  let best = 100,
    picked: Enemy | undefined;
  for (const e of foes) {
    if (!e.hp) continue;
    const d = p.distanceToSquared(e.p);
    if (d < best) {
      best = d;
      picked = e;
    }
  }
  return picked;
}
let dirty = false;
const feedback = () => {
  dirty = true;
};
export function action(k: number) {
  if (state.menu || !c.hp || state.won) return;

  if (k === 6) {
    if (!state.air && !vy && !c.active) {
      feedback();
      vy = 7.7;
      sound(0);
    }
  } else if (k === 7) {
    if (c.evade()) {
      freeze = 0;
      feedback();
      arts.clear();
      dash.copy(dir());
      if (!dash.length()) dash.copy(facing());
      dash.normalize();
      sound(0);
    }
  } else if (c.start(k)) {
    feedback();
    const enemy = aim();
    if (enemy)
      player.root.rotation.y = Math.atan2(p.x - enemy.p.x, p.z - enemy.p.z);
    if (k === 5) arts.clear();
    if (k === 3 || k === 4) sigil(p, 3, false);
    if (k > 0 && k !== 5) sound(2);
  }
}
function nearestContact(blade: Axis, enemy: Enemy) {
  // Swept blade against a forgiving sphere around the shoulder or core.
  const center = enemy.p
    .clone()
    .addScaledVector(
      up,
      enemy.type === 2 ? 1.49 : enemy.type === 0 ? 0.793 : 1.08,
    );
  if (c.elapsed < c.plan.active[0] || c.elapsed > c.plan.active[1]) return;
  const prev = lastBlade ?? blade;
  const closest = new V(),
    candidate = new V();
  const segments = [
    new T.Line3(prev.base, prev.tip),
    new T.Line3(prev.tip, blade.tip),
    new T.Line3(blade.base, blade.tip),
  ];
  let best = Infinity;
  for (const edge of segments) {
    edge.closestPointToPoint(center, true, candidate);
    const d = candidate.distanceTo(center);
    if (d < best) {
      closest.copy(candidate);
      best = d;
    }
  }
  return best < [0.68, 0.78, 1.42][enemy.type]
    ? closest.lerp(center, 0.32)
    : undefined;
}
function strike(n: number, r: number, i: number, blade: Axis) {
  const kind = c.kind,
    a = player.root.rotation.y;
  const special = kind === 1 || kind === 5;
  if (kind > 1 && !special)
    wave(
      p,
      r,
      a,
      kind >= 3 ? 0 : (i + c.combo) % 2 ? 0.69 : -0.69,
      kind >= 4,
      0x55ecff,
    );
  if (kind === 3) wave(p, r, a + Math.PI, 0.09, false, 0x57cfff);
  if (kind === 4) {
    sigil(p, r * 0.82, false);
    pillars(p, r * 0.78);
    wave(p, r * 0.74, a + 0.84, 0.59, false, 0x55cbff);
    wave(p, r * 0.82, a - 0.64, -0.65, false, 0x72faff);
    burst(p);
    director.kick(0.155);
    sound(3);
  }
  if (kind === 5) sound(i === 0 ? 3 : 5);
  let landed = false;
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
    const contact = c.first ? nearestContact(blade, e) : undefined;
    if ((c.first && !contact) || !c.register(foes.indexOf(e), i)) continue;
    e.hurt(n);
    number(e.p, n);
    if (contact) contactFx(contact, a);
    else if (special || kind === 0) {
      const center = e.p
        .clone()
        .addScaledVector(up, e.type === 2 ? 1.46 : e.type === 0 ? 0.78 : 1.12);
      if (kind <= 1 && center.distanceTo(blade.tip) < 0.85)
        center.lerp(blade.tip, 0.32);
      contactFx(center, a);
    } else burst(e.p);
    // Keep clustered impacts at the volume of a single confirmed beat.
    if (!landed) sound(1);
    landed = true;
    if (kind !== 5) c.energy = Math.min(100, c.energy + 9);
    freeze = stopSeconds;
    director.kick(
      c.first
        ? 0.086
        : kind === 5
          ? i
            ? 0.171
            : 0.115
          : kind === 1
            ? 0.102
            : 0.068,
    );
    if (!e.hp) c.hp = Math.min(1200, c.hp + 125);
  }
}
function incoming(q: T.Vector3, r: number, n: number) {
  wave(q, r, 0, 0, true, 0xff4333);
  burst(q, 0xff714a);
  if (q.distanceTo(p) < r + 0.18 && state.air < 1 && c.damage(n)) {
    number(p, n, true);
    sound(1);
    director.kick(0.093);
  }
}
export function look(dx: number, dy: number) {
  if (state.menu) return;
  director.manual();
  state.yaw -= dx * 0.005;
  state.pitch = T.MathUtils.clamp(state.pitch + dy * 0.004, -0.13, 1.1);
}
export function pause(menu: string) {
  dirty = true;
  state.menu = menu;
  keys.clear();
  state.held = false;
  c.buffered = false;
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
  if (/^(Key[WASDR]|Shift|Space|Digit)/.test(e.code)) meter?.input(e.code, e);
  keys.add(e.code);
  if (e.code in mapping) {
    e.preventDefault();
    action(mapping[e.code]);
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  pointer = -1;
  canvasAttack = false;
  pause(state.menu);
});
canvas.oncontextmenu = (e) => e.preventDefault();
let canvasAttack = false,
  pointer = -1,
  x = 0,
  y = 0;
canvas.onpointerdown = (e) => {
  if (pointer !== -1) return;
  pointer = e.pointerId;
  canvas.setPointerCapture(pointer);
  x = e.clientX;
  y = e.clientY;
  if (e.pointerType === "mouse" && e.button === 0) {
    canvasAttack = true;
    meter?.input("attack", e);
    state.held = true;
    action(0);
  }
};
canvas.onpointermove = (e) => {
  if (pointer === e.pointerId) {
    meter?.input("view", e);
    look(e.clientX - x, e.clientY - y);
    x = e.clientX;
    y = e.clientY;
  }
};
canvas.onlostpointercapture = (e) => {
  if (pointer === e.pointerId) {
    pointer = -1;
    if (canvasAttack) state.held = false;
    canvasAttack = false;
  }
};
// Split a browser tick at cue timestamps. A contact can consume part of the
// remaining wall time as freeze, without simulating a second hit or trail point.
export function step(real: number) {
  if (state.menu || !Number.isFinite(real)) return;
  let remaining = real;
  while (remaining > 1e-8) {
    if (freeze > 0) {
      const pause = Math.min(freeze, remaining);
      remaining -= pause;
      freeze -= pause;
      updateCamera(pause);
      continue;
    }
    if ((state.held || c.buffered) && !c.active && !c.dodge) action(0);
    if (state.held && c.first && c.elapsed > 0.2) c.queued = true;
    const rate =
      c.active && c.kind === 5 ? director.cinema.rate(c.progress || 1e-6) : 1;
    const boundary = c.nextBoundary;
    const poseStep =
      c.active &&
      (c.kind <= 1 || c.kind === 5) &&
      c.elapsed >= c.plan.windup[1] &&
      c.elapsed < c.plan.recovery[0]
        ? 1 / 120
        : 1 / 60;
    const dt = Math.min(
      remaining * rate,
      poseStep,
      boundary > 1e-8 ? boundary : poseStep,
    );
    advance(dt);
    remaining -= dt / rate;
    updateCamera(dt / rate);
  }
  field();
  shadows();
  projectDamage();
}
function advance(dt: number) {
  meter?.step();
  time.value += dt;
  let paceNow = 0;
  let release: number | undefined;
  let strikeEvent: [number, number, number] | undefined;
  if (c.hp && !state.won) {
    const d = dir(),
      moving = d.length(),
      run = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const pace =
      run && c.stamina > 2 && moving ? travelSpeed.sprint : keys.has("ControlLeft") ? travelSpeed.walk : travelSpeed.run;
    // Keep stride distance and enemy alert timing. Start the pose immediately and settle on release.
    speed = T.MathUtils.damp(speed, moving * pace, moving ? 18 : 52, dt);
    if (pace === 8) c.stamina = Math.max(0, c.stamina - 31 * dt);
    if (moving && !c.active && !c.dodge) {
      const angle = Math.atan2(-d.x, -d.z) - player.root.rotation.y;
      player.root.rotation.y +=
        Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-dt * 30));
    }
    const before = p.clone();
    d.normalize().multiplyScalar(
      speed *
        dt *
        (c.active && (c.kind <= 1 || c.kind === 5)
          ? T.MathUtils.smoothstep(c.elapsed, c.plan.cancel[0], c.duration)
          : c.active
            ? 0.26
            : 1),
    );
    if (c.dodge) d.copy(dash).multiplyScalar(travelSpeed.dodge * Math.min(dt, c.dodge));
    if (c.active) {
      const enemy = aim();
      const room = enemy
        ? Math.max(0, p.distanceTo(enemy.p) - (enemy.type === 2 ? 1.58 : 1.11))
        : Infinity;
      const curve = c.plan.root;
      const travel =
        displacement(c.elapsed + dt, curve) - displacement(c.elapsed, curve);
      d.addScaledVector(facing(), Math.min(room, travel));
    }
    const physicsStart = meter ? performance.now() : 0;
    move(p, collider, d);
    for (const e of foes) {
      const v = p.clone().sub(e.p).setY(0),
        min = e.type === 2 ? 1.55 : 0.87;
      if (e.hp && v.length() < min)
        move(p, collider, v.normalize().multiplyScalar(min - v.length()));
    }
    land = Math.max(0, land - dt / landSeconds);
    vy -= 20 * dt;
    state.air += vy * dt;
    if (state.air <= 0) {
      if (vy < -2) land = 1;
      vy = state.air = 0;
    }
    c.tick(
      dt,
      (n, r, i) => {
        strikeEvent = [n, r, i];
      },
      (cue, index) => {
        if (cue === "charge") sound(4);
        if (cue === "release") release = index;
        if (cue === "swing") sound(0);
        if (cue === "push") director.anticipate();
      },
    );
    // Resolve the exit of a single-shot action before choosing a gait.
    paceNow =
      moving && !c.active && !c.dodge
        ? Math.min(pace, Math.hypot(p.x - before.x, p.z - before.z) / dt)
        : 0;
    for (const e of foes) e.tick(dt, p, incoming);
    world.step();
    meter?.split("physics", physicsStart);
  }
  const lift =
    c.active && c.kind === 4
      ? Math.sin(Math.min(1, c.progress / 0.74) * Math.PI) * 2.6
      : 0;
  p.y = height(p.x, p.z) + state.air + lift;
  const actorStart = meter ? performance.now() : 0;
  player.lod(quality === 0 && !(c.active && c.kind === 5 && c.elapsed < 0.72));
  player.animate(
    dt,
    paceNow,
    Math.min(1, (state.air + lift) * 2),
    c.dodge,
    c.hurt / hitSeconds,
    !c.hp,
    c.progress,
    c.kind,
    c.combo,
    land,
  );
  // Animation and world matrices must be current before any sweep or VFX.
  meter?.split("actor", actorStart);
  const vfxStart = meter ? performance.now() : 0;
  const axes = player.blades.map(axis);
  if (release !== undefined && c.hp) {
    const enemy = aim();
    arts.fire(
      release,
      p,
      player.root.rotation.y,
      c.kind === 5,
      enemy ? enemy.p.distanceTo(p) : 2.35,
      axes[release],
    );
  }
  traces.forEach((trace, i) =>
    trace.sample(
      time.value,
      (c.trail &&
        (c.kind !== 0 || c.combo === 5 || i === (c.combo + 1) % 2) &&
        (c.kind !== 1 || (i === 0 ? c.elapsed < 0.319 : c.elapsed > 0.276))) ||
        !!c.dodge,
      c.dodge ? -1 : c.id,
      axes[i],
      c.active && c.kind <= 1,
    ),
  );
  if (
    time.value - lastEcho > (quality ? 0.105 : 0.21) &&
    (c.dodge || (c.active && c.kind === 2 && c.progress < 0.52))
  ) {
    lastEcho = time.value;
    echo(player.root);
  }
  effects(dt);
  tickContacts(dt);
  if (strikeEvent && c.hp)
    strike(
      ...strikeEvent,
      axes[
        c.kind === 1 ? strikeEvent[2] : c.kind === 0 ? (c.combo + 1) % 2 : 0
      ],
    );
  lastBlade = axes[0];
  if (!boss.hp) state.won = true;
  arts.tick(
    dt,
    !state.won && c.hp && c.active && c.kind === 5 ? c.elapsed : 0,
    p,
  );
  meter?.split("vfx", vfxStart);
}
function updateCamera(real: number) {
  const enemy = aim();
  const close = director.update(
    real,
    p,
    state.yaw,
    state.pitch,
    p.y - height(p.x, p.z),
    enemy?.p,
    !!c.hp && !state.won && !!enemy && enemy.p.distanceTo(p) < 4.8,
    c.hp && !state.won && c.kind === 5 ? c.progress : 0,
    player,
  );
  meter?.camera();
  const phase = c.hp && !state.won && c.kind === 5 ? c.progress : 0;
  solarEclipse(phase);
  twilight.material.uniforms.reveal.value = T.MathUtils.smoothstep(
    phase,
    0.17,
    0.3,
  );
  twilight.visible = !!close;
  camera.layers.set(close ? 1 : 0);
  if (close) {
    twilight.position
      .copy(close)
      .addScaledVector(close.clone().sub(camera.position).normalize(), 0.28);
    twilight.quaternion.copy(camera.quaternion);
  }
  sun.target.position.copy(p);
  sun.position.copy(p).add(new V(-12, 20, 9));
}
export function loop(update: () => void) {
  if (
    import.meta.env.DEV &&
    (location.search === "?test" || location.search === "?lab")
  ) {
    step(0.016);
    render();
    update();
    Object.assign(window, {
      update,
      game: {
        player,
        step,
        p,
        c,
        state,
        foes,
        boss,
        action,
        director,
        traces,
        world,
        resetEncounter,
        wall: (rear = false) => {
          const o = world.createCollider(
            R.ColliderDesc.cuboid(2, 3, 0.12).setTranslation(
              0,
              1,
              rear ? 2.25 : -1,
            ),
          );
          world.step();
          return o;
        },
        get freeze() {
          return freeze;
        },
      },
      render_game_to_text: () =>
        JSON.stringify({
          p: p.toArray(),
          hp: c.hp,
          target: foes[0].hp,
          combo: c.combo,
          attack: c.id,
          clip: c.plan.clip,
          elapsed: c.elapsed,
          trail: c.trail,
          freeze,
          axes: "Y up, -Z forward",
        }),
      advanceTime: (ms: number) => {
        step(ms / 1000);
        update();
        render();
      },
    });
    if (location.search === "?lab")
      void import("./lab").then(({ mount }) => mount());
    return;
  }
  if (import.meta.env.DEV && new URLSearchParams(location.search).has("trial"))
    Object.assign(window, {
      trial: { resetEncounter, c, foes, state, player, action },
    });
  let last = performance.now(),
    ui = 0;
  function frame(now: number) {
    const dt = frameSeconds(last, now);
    last = Math.max(last, now);
    if (!state.menu) {
      meter?.begin(now);
      // step already slices at physics and combat boundaries. Cull once per display frame.
      step(dt);
      meter?.draw();
      render();
      meter?.end();
    }
    if (dirty || now - ui >= 70) {
      dirty = false;
      const started = meter ? performance.now() : 0;
      update();
      meter?.split("hud", started);
      ui = now;
    }
    requestAnimationFrame(frame);
  }
  frame(last);
}
// The lab always rewinds through the same simulation as the game. No
// state is loaded from a remote source, nor is the lab bundled in production.
export function resetEncounter(distance = 1.87) {
  if (!import.meta.env.DEV) return;
  state.yaw = state.air = 0;
  state.pitch = 0.118;
  state.won = false;
  pause("");
  effects(3);
  resetContacts();
  arts.clear();
  vfxGroup.visible = true;
  traces.forEach((t) => t.clear());
  lastBlade = undefined;
  p.set(0, 0, 0);
  player.root.rotation.y = 0;
  player.settle();
  time.value = vy = land = freeze = lastEcho = speed = 0;
  Object.assign(c, new Combat());
  director.reset();
  foes.forEach((e, i) => {
    e.hp = e.max;
    e.hits = e.cool = e.pattern = 0;
    e.p.copy(e.home);
    e.model.root.visible = i === 0;
    e.model.root.scale.setScalar([0.88, 0.94, 1.92][e.type]);
    e.model.root.rotation.y = Math.PI;
    e.set("idle");
  });
  foes[0].p.set(0, height(0, -distance), -distance);
  player.animate(0, 0, 0, 0, 0, false, 0, 0, 0, 0, 0);
  player.settle();
  step(0.016);
  step(0.1);
}
