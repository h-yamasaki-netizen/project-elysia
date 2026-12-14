import { MathUtils, Vector3, type Quaternion } from "three";
import R from "@dimforge/rapier3d-compat";
import { eclipse, tempo } from "./combat";
import { camera, mobile } from "./render";
import { world, height } from "../assets/environment/valley";

type Actor = { face: () => Vector3; gaze: () => Quaternion };
const { damp, smoothstep, lerp } = MathUtils;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number, a: number, b: number) => smoothstep(v, a, b);
const follow = (dt: number, k: number) => 1 - Math.exp(-dt * k);
const ray = (yaw: number, pitch: number) =>
  new Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  );
const up = new Vector3(0, 1, 0);

// Seconds on the attack clock. Two intentional cuts: to the portrait
// and back to the overhead blade path. The follow rig keeps integrating.
export class CinematicDirector {
  rate(t: number) {
    return tempo(t * eclipse.duration);
  }
  shot(
    phase: number,
    actor: Actor,
    position: Vector3,
    focus: Vector3,
    fov: number,
    reduced: boolean,
  ) {
    const t = phase * eclipse.duration;
    const portrait = t > 0 && t < 0.675;
    const active = t > 0 && t < 1.46;
    document.body.classList.toggle("cutin", portrait);
    document.body.classList.toggle("eclipsing", active);
    if (portrait) {
      const face = actor.face(),
        q = actor.gaze();
      const reveal = ease(t, 0.025, 0.268),
        charge = ease(t, 0.257, 0.502),
        pull = ease(t, 0.553, 0.675);
      // Shoulder-height charge, eyes opening, then the blades separate.
      const width = Math.max(1, 1.48 / camera.aspect);
      const distance =
        (1.22 - 0.643 * reveal - 0.258 * charge + 0.556 * pull) * width;
      const turn = -0.485 + 0.403 * reveal + 0.066 * charge + 0.406 * pull;
      const eye = new Vector3(
        Math.sin(turn) * distance,
        0.011 - 0.16 * (1 - reveal) - 0.075 * pull,
        Math.cos(turn) * distance,
      ).applyQuaternion(q);
      position.copy(face).add(eye);
      focus
        .copy(face)
        .add(
          new Vector3(
            0.035 * (1 - reveal),
            0.009 - 0.173 * (1 - reveal) - 0.125 * pull,
            0,
          ).applyQuaternion(q),
        );
      fov = 43 - 5 * charge + 9 * pull;
    } else if (t >= 0.675) {
      const w = 1 - ease(t, 1.315, eclipse.duration),
        wind = ease(t, 0.675, 0.951),
        rise = ease(t, 1.078, 1.315);
      const arm = position.clone().sub(focus),
        direction = arm.clone().normalize();
      const turn = lerp(-0.746, 0.074, wind) - rise * 0.162;
      direction.applyAxisAngle(up, turn * (reduced ? 0.42 : 1));
      direction.y = 0.105 + wind * 0.36 + rise * 0.24;
      const boom = lerp(3.75, 7.26, wind) + 1.61 * rise;
      const target = direction.normalize().multiplyScalar(boom);
      arm.lerp(target, w);
      focus.y += w * (0.236 - 0.455 * rise);
      position.copy(focus).add(arm);
      fov += w * (-5 + 13.3 * wind + 2.5 * rise);
    }
    return { portrait, fov };
  }
}

export class CameraDirector {
  cinema = new CinematicDirector();
  reduced =
    localStorage.elysiaShake === undefined
      ? mobile || matchMedia("(prefers-reduced-motion: reduce)").matches
      : localStorage.elysiaShake === "1";
  private focus = new Vector3();
  private base = new Vector3();
  private lens = 51;
  private distance = 5.18;
  private initialized = false;
  private age = 1;
  private force = 0;
  private push = 0;
  private input = 0;
  private battle = 0;
  setReduced(value: boolean) {
    this.reduced = value;
    localStorage.elysiaShake = value ? "1" : "0";
  }
  manual() {
    this.input = 0.62;
  }
  anticipate() {
    this.push = 1;
  }
  kick(strength: number) {
    this.force = strength;
    this.age = 0;
  }
  reset() {
    this.initialized = false;
    this.force = this.push = this.battle = this.input = 0;
    this.age = 1;
    this.lens = 51;
    this.distance = 5.18;
    document.body.classList.remove("cutin", "eclipsing");
  }
  update(
    real: number,
    p: Vector3,
    yaw: number,
    pitch: number,
    lift: number,
    enemy: Vector3 | undefined,
    combat: boolean,
    t: number,
    actor: Actor,
  ) {
    this.input = Math.max(0, this.input - real);
    this.age += real;
    this.push *= Math.exp(-5.1 * real);
    this.battle = damp(
      this.battle,
      combat && enemy && !this.input ? 1 : 0,
      combat ? 8 : 4.7,
      real,
    );
    const target = p.clone().addScaledVector(up, 1.34 - 0.58 * lift);
    const delta = enemy?.clone().sub(p).setY(0).clampLength(0, 4);
    if (delta) target.addScaledVector(delta, 0.34 * this.battle);
    // Advance the composition, never the input yaw. Offset the pair
    // slightly to avoid hiding the enemy directly behind the avatar.
    const shoulder = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    target.addScaledVector(shoulder, 0.55 * this.battle);
    target.y -= this.battle * 0.38;
    const desired = ray(yaw + 0.372 * this.battle, pitch + 0.271 * this.battle);
    const ideal = 5.18 - 0.41 * this.battle - 0.32 * this.push;
    const first =
      !this.initialized || this.focus.distanceToSquared(target) > 36;
    this.initialized = true;
    this.focus.lerp(target, first ? 1 : follow(real, 16));
    const goal = this.focus.clone().addScaledVector(desired, ideal);
    this.base.lerp(goal, first ? 1 : follow(real, this.input ? 78 : 14));
    const offset = this.base.clone().sub(this.focus);
    const len = Math.max(0.001, offset.length());
    const out = offset.divideScalar(len);
    const obstruct = world.castRay(
      new R.Ray(this.focus, out),
      len + 0.21,
      true,
      R.QueryFilterFlags.EXCLUDE_SENSORS,
    );
    const limit = obstruct ? Math.max(0.41, obstruct.timeOfImpact - 0.21) : len;
    // Ease on the clearance margin. Clamp to the actual near plane at a wall.
    this.distance = first
      ? limit
      : Math.min(
          limit + 0.12,
          damp(this.distance, limit, limit < this.distance ? 34 : 6, real),
        );
    const pos = this.focus
      .clone()
      .addScaledVector(out, Math.min(this.distance, len));
    const focus = this.focus.clone();
    this.lens = damp(
      this.lens,
      51 - 3.6 * this.battle - 3.6 * this.push,
      10,
      real,
    );
    const shot = this.cinema.shot(
      t,
      actor,
      pos,
      focus,
      this.lens,
      this.reduced,
    );
    if (!shot.portrait) {
      const actual = pos.clone().sub(focus);
      const d = actual.length();
      const wall = world.castRay(
        new R.Ray(focus, actual.normalize()),
        d,
        true,
        R.QueryFilterFlags.EXCLUDE_SENSORS,
      );
      if (wall)
        pos
          .copy(focus)
          .addScaledVector(actual, Math.max(0.3, wall.timeOfImpact - 0.085));
      pos.y = Math.max(pos.y, height(pos.x, pos.z) + 0.36);
      const envelope =
        this.force *
        (this.reduced ? 0.15 : 1) *
        (1 - clamp(this.age / 0.235)) ** 2;
      const shift = shoulder.multiplyScalar(
        Math.sin(this.age * 109) * envelope,
      );
      shift.y = Math.sin(this.age * 83) * envelope * 0.7;
      pos.add(shift);
      focus.addScaledVector(shift, -0.36);
    }
    camera.position.copy(pos);
    camera.fov = shot.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    return shot.portrait ? focus : undefined;
  }
}
