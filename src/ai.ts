import * as T from "three";
import { V } from "./render";
import { body, move, height } from "../assets/environment/valley";
import { enemyModel } from "../assets/enemies/guardian";
type State =
  "idle" | "patrol" | "alert" | "chase" | "attack" | "hurt" | "down" | "dead";
export class Enemy {
  state: State = "idle";
  age = 0;
  pattern = 0;
  radius = 0;
  wind = 1;
  hits = 0;
  cool = 0;
  model;
  home;
  p;
  b;
  max;
  hp;
  type;
  target = new V();
  constructor(type: number, x: number, z: number) {
    this.type = type;
    this.model = enemyModel(type);
    this.p = this.model.root.position;
    this.model.root.rotation.y = Math.PI;
    this.p.set(x, height(x, z), z);
    this.home = this.p.clone();
    this.b = body(type === 2 ? 0.81 : 0.41);
    this.hp = this.max = [166, 200, 1450][type];
  }
  set(state: State) {
    this.state = state;
    this.age = 0;
    this.model.warn.visible = false;
    this.model.warn.userData.baked = false;
  }
  hurt(n: number) {
    this.hp = Math.max(0, this.hp - n);
    this.hits++;
    if (!this.hp) this.set("dead");
    else if (this.type !== 2 || this.hits % 12 === 0) {
      this.set(this.hits % 4 === 0 ? "down" : "hurt");
      this.model.pose(0, true, this.state === "down", 1);
    }
  }
  tick(
    dt: number,
    player: T.Vector3,
    hit: (p: T.Vector3, r: number, n: number) => void,
  ) {
    const { p, home, type, model, state } = this,
      boss = type === 2;
    const d = p.distanceTo(player),
      delta = player.clone().sub(p).setY(0),
      reach = [1.9, 6.4, 4][type];
    this.age += dt;
    this.cool -= dt;
    let phase = 0;
    switch (state) {
      case "dead":
        if (model.update) {
          model.update(state, this.age, this.wind, dt);
          model.root.scale.setScalar(
            0.88 * (1 - T.MathUtils.smoothstep(this.age, 0.49, 0.79)),
          );
        } else model.root.scale.multiplyScalar(Math.exp(-dt * 6));
        model.root.visible = this.age < 0.8;
        return;
      case "down":
      case "hurt":
        if (this.age > (state === "hurt" ? 0.21 : 1.3)) this.set("chase");
        break;
      case "patrol":
      case "idle":
        if (d < (boss ? 14 : 9)) {
          this.set("alert");
          break;
        }
        if (this.age > 2.4) this.set(state === "idle" ? "patrol" : "idle");
        if (state === "patrol" && !boss)
          move(
            p,
            this.b,
            new V(
              Math.sin(home.x + this.age * 2.618),
              0,
              Math.cos(home.x + this.age * 2.618),
            ).multiplyScalar(dt * 0.72),
          );
        break;
      case "alert":
        if (this.age > 0.46) this.set("chase");
        break;
      case "chase":
        if (d > 24) {
          this.set("idle");
          break;
        }
        if (d > reach)
          move(
            p,
            this.b,
            delta.normalize().multiplyScalar(dt * (boss ? 2.3 : 2.04)),
          );
        else if (this.cool <= 0) {
          this.pattern = boss ? (this.pattern + 1) % 3 : type === 1 ? 1 : 0;
          this.target.copy(this.pattern === 1 ? player : p);
          this.target.y = height(this.target.x, this.target.z);
          this.radius = boss
            ? [4.8, 2.5, 6.2][this.pattern]
            : type === 1
              ? 1.56
              : 2.37;
          this.wind = boss ? [0.96, 0.81, 1.38][this.pattern] : 0.84;
          this.set("attack");
        }
        break;
      case "attack":
        phase = this.age / this.wind;
        model.warn.visible = true;
        model.warn.position.copy(this.target);
        model.warn.position.y += 0.09;
        const attr = model.warn.geometry.attributes.position;
        if (!model.warn.userData.baked)
          for (let i = 0; i < attr.count; i++) {
            const h = height(
              this.target.x + attr.getX(i) * this.radius,
              this.target.z - attr.getY(i) * this.radius,
            );
            attr.setZ(i, h - this.target.y);
          }
        if (!model.warn.userData.baked) {
          attr.needsUpdate = true;
          model.warn.userData.baked = true;
        }
        model.warn.scale.setScalar(this.radius);
        model.warn.material.opacity = 0.48 + 0.48 * phase;
        if (phase >= 1) {
          hit(
            this.target,
            this.radius,
            boss ? [190, 142, 265][this.pattern] : type ? 85 : 68,
          );
          this.cool = boss ? 0.71 : 1.16;
          this.set("chase");
        }
    }
    if (state === "chase" || state === "alert")
      model.root.rotation.y = Math.atan2(-delta.x, -delta.z);
    if (model.update) model.update(this.state, this.age, this.wind, dt);
    else
      model.pose(
        phase,
        state === "hurt",
        state === "down",
        state === "hurt" ? Math.max(0, 1 - this.age / 0.21) : 0,
      );
  }
}
