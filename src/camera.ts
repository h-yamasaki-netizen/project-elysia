import { MathUtils, Vector3, type Quaternion } from "three";
import R from "@dimforge/rapier3d-compat";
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

// A normalized shot track over the existing ultimate, including a short
// portrait cut. Evaluation is stateless: cancellation cannot strand the HUD.
export class CinematicDirector {
  rate(t: number) {
    return t > 0 && t < 0.56 ? 0.47 : 1;
  }
  shot(
    t: number,
    actor: Actor,
    position: Vector3,
    focus: Vector3,
    fov: number,
  ) {
    const portrait = t > 0 && t < 0.41;
    document.body.classList.toggle("cutin", portrait);
    if (portrait) {
      const face = actor.face(),
        u = t / 0.41;
      const offset = new Vector3(
        lerp(-0.12, 0.08, ease(u, 0, 1)),
        0.017 - 0.024 * u,
        0.56 - 0.278 * ease(u, 0, 0.64) + 0.092 * ease(u, 0.8, 1),
      ).applyQuaternion(actor.gaze());
      position.copy(face).add(offset);
      focus.copy(face).addScaledVector(up, 0.009);
      fov = 43 - 6 * ease(u, 0.07, 0.79);
    } else if (t > 0.41) {
      const weight = 1 - ease(t, 0.73, 1);
      const arm = position
        .clone()
        .sub(focus)
        .applyAxisAngle(up, weight * lerp(-0.49, 0.33, ease(t, 0.41, 0.69)));
      const wide = ease(t, 0.41, 0.56);
      arm.multiplyScalar(1 + weight * (wide * 0.75 - 0.18));
      arm.y += weight * (0.53 + 1.88 * wide);
      position.copy(focus).add(arm);
      fov += weight * lerp(-4, 12, wide);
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
    document.body.classList.remove("cutin");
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
    this.base.lerp(goal, first ? 1 : follow(real, this.input ? 28 : 12));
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
    const shot = this.cinema.shot(t, actor, pos, focus, this.lens);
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
