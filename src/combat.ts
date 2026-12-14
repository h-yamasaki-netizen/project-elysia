export const names = [
  "連斬",
  "クロススラッシュ",
  "ファントムラッシュ",
  "ブレードストーム",
  "エリアルバースト",
  "エクリプスブレイカー",
];
// All times below are seconds on the simulation clock. Only contact stop
// and camera impulses run on unscaled time.
export type Cue = "trailOn" | "swing" | "hit" | "trailOff" | "push";
export interface CombatTimeline {
  clip: string;
  duration: number;
  windup: [number, number];
  active: [number, number];
  recovery: [number, number];
  cancel: [number, number];
  root: readonly (readonly [number, number])[];
  events: { at: number; cue: Cue; index?: number }[];
}
export const firstStrike: CombatTimeline = {
  clip: "strike01",
  duration: 0.75,
  windup: [0, 0.15],
  active: [0.24, 0.29],
  recovery: [0.35, 0.75],
  cancel: [0.49, 0.75],
  root: [
    [0, 0],
    [0.09, 0],
    [0.15, 0.115],
    [0.205, 0.36],
    [0.25, 0.5],
    [0.305, 0.545],
    [0.75, 0.545],
  ],
  events: [
    { at: 0.105, cue: "push" },
    { at: 0.15, cue: "trailOn" },
    { at: 0.171, cue: "swing" },
    { at: 0.258, cue: "hit", index: 0 },
    { at: 0.361, cue: "trailOff" },
  ],
};
export const contact = firstStrike.events.find((e) => e.cue === "hit")!.at;
export const dodgeSeconds = 0.32,
  hitSeconds = 0.29,
  landSeconds = 0.2,
  stopSeconds = 0.049;
export function displacement(t: number, curve = firstStrike.root) {
  for (let i = 1; i < curve.length; i++) {
    const [at, d] = curve[i],
      [prev, from] = curve[i - 1];
    if (t <= at)
      return from + (d - from) * Math.max(0, (t - prev) / (at - prev));
  }
  return curve[curve.length - 1][1];
}
export const abilities = [
  {
    cd: 0,
    length: firstStrike.duration,
    beats: [contact / firstStrike.duration],
    damage: 24,
    r: 2.8,
  },
  { cd: 4, length: 0.56, beats: [0.35, 0.52], damage: 49, r: 4.4 },
  { cd: 7, length: 0.84, beats: [0.34, 0.47, 0.61, 0.75], damage: 32, r: 3.1 },
  { cd: 9, length: 1, beats: [0.2, 0.4, 0.6, 0.8], damage: 36, r: 5 },
  { cd: 12, length: 1.16, beats: [0.74], damage: 195, r: 6 },
  { cd: 2, length: 1.65, beats: [0.54, 0.74], damage: 210, r: 9 },
];
function timeline(k: number, combo: number): CombatTimeline {
  if (!k && combo === 1) return firstStrike;
  const duration = (!k ? 0.37 : abilities[k].length) + (combo === 5 ? 0.16 : 0);
  const times = (!k ? [0.46] : abilities[k].beats).map((b) => b * duration);
  return {
    clip: "strike" + k + combo,
    duration,
    windup: [0, times[0]],
    active: [times[0], times[times.length - 1]],
    recovery: [times[times.length - 1], duration],
    cancel: [duration, duration],
    root: [
      [0, 0],
      [duration * 0.32, (k === 2 ? 29 : k < 2 ? 4 : 0) * duration * 0.32],
    ],
    events: [
      { at: 0.1 * duration, cue: "trailOn" },
      ...times.map((at, index) => ({ at, cue: "hit" as const, index })),
      { at: 0.94 * duration, cue: "trailOff" },
    ],
  };
}
export class Combat {
  plan = firstStrike;
  id = 0;
  trail = false;
  private contacts = new Set<string>();
  register(enemy: number, index: number) {
    const key = this.id + "/" + enemy + "/" + index;
    if (this.contacts.has(key)) return false;
    this.contacts.add(key);
    return true;
  }
  get first() {
    return this.active && this.plan === firstStrike;
  }
  get nextBoundary() {
    if (!this.active) return Infinity;
    const next =
      this.plan.events.find((e) => e.at > this.elapsed + 1e-8)?.at ??
      this.duration;
    return (
      Math.min(next, this.queued ? this.plan.cancel[0] : this.duration) -
      this.elapsed
    );
  }

  hp = 1200;
  stamina = 100;
  energy = 100;
  combo = 0;
  cd = abilities.map(() => 0);
  kind = 0;
  elapsed = 0;
  duration = 0;
  timeout = 0;
  dodge = 0;
  hurt = 0;
  iframe = 0;
  queued = false;
  get active() {
    return this.elapsed < this.duration;
  }
  get progress() {
    return this.active ? this.elapsed / this.duration : 0;
  }
  start(k: number) {
    if (
      this.hp <= 0 ||
      this.dodge > 0 ||
      this.cd[k] > 0 ||
      (k === 5 && this.energy < 100)
    )
      return false;
    if (this.active) {
      if (!k && this.progress > (this.first ? 0.26 : 0.35)) this.queued = true;
      return false;
    }
    if (k === 5) this.energy = 0;
    this.kind = k;
    this.combo = k ? 0 : this.timeout > 0 ? (this.combo % 5) + 1 : 1;
    this.plan = timeline(k, this.combo);
    this.duration = this.plan.duration;
    this.id++;
    this.trail = false;
    this.contacts.clear();
    this.elapsed = 0;
    this.timeout = this.duration + 0.65;
    this.cd[k] = abilities[k].cd;
    if (k >= 4) this.iframe = this.duration;
    return true;
  }
  evade() {
    if (
      this.stamina < 24 ||
      this.dodge > 0 ||
      this.hp <= 0 ||
      (this.active && this.kind >= 4)
    )
      return false;
    this.duration = 0;
    this.trail = this.queued = false;
    this.stamina -= 24;
    this.iframe = 0.45;
    this.dodge = dodgeSeconds;
    return true;
  }
  damage(n: number) {
    if (this.iframe > 0 || !this.hp) return false;
    this.hp = Math.max(0, this.hp - n);
    this.hurt = hitSeconds;
    this.iframe = 0.62;
    if (!this.hp) {
      this.duration = 0;
      this.trail = this.queued = false;
      this.dodge = 0;
    }
    return true;
  }
  tick(
    dt: number,
    hit: (n: number, r: number, index: number) => void,
    cue?: (kind: Cue) => void,
  ) {
    for (let key of ["dodge", "hurt", "iframe", "timeout"] as const)
      this[key] = Math.max(0, this[key] - dt);
    if (!this.dodge) this.stamina = Math.min(100, this.stamina + 16 * dt);
    this.cd.forEach((v, i) => (this.cd[i] = Math.max(0, v - dt)));
    if (!this.active) return;
    const prev = this.elapsed,
      a = abilities[this.kind];
    this.elapsed = Math.min(this.duration, prev + dt);
    if (this.duration - this.elapsed < 1e-8) this.elapsed = this.duration;
    for (const e of this.plan.events) {
      if (prev + 1e-8 >= e.at || this.elapsed + 1e-8 < e.at) continue;
      if (e.cue === "trailOn") this.trail = true;
      if (e.cue === "trailOff") this.trail = false;
      cue?.(e.cue);
      if (e.cue === "hit")
        hit(a.damage + (this.combo === 5 ? 31 : this.combo * 2), a.r, e.index!);
    }
    if (this.queued && this.elapsed + 1e-8 >= this.plan.cancel[0]) {
      this.elapsed = this.duration;
      this.queued = false;
      this.start(0);
    }
  }
}
