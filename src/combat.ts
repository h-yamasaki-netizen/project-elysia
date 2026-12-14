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
export type Cue =
  | "trailOn"
  | "swing"
  | "hit"
  | "trailOff"
  | "push"
  | "charge"
  | "release"
  | "tempo";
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
// Twin cuts are separate strikes. The effect and the matching arm share
// the same contact time, including when a frame spans two event boundaries.
export const crossSlash: CombatTimeline = {
  clip: "strike10",
  duration: 0.78,
  windup: [0, 0.132],
  active: [0.21, 0.41],
  recovery: [0.49, 0.78],
  cancel: [0.65, 0.78],
  root: [
    [0, 0],
    [0.077, 0],
    [0.171, 0.21],
    [0.234, 0.47],
    [0.326, 0.52],
    [0.38, 0.68],
    [0.44, 0.71],
    [0.78, 0.71],
  ],
  events: [
    { at: 0.078, cue: "push" },
    { at: 0.132, cue: "trailOn" },
    { at: 0.166, cue: "swing" },
    { at: 0.196, cue: "release", index: 0 },
    { at: 0.234, cue: "hit", index: 0 },
    { at: 0.305, cue: "swing" },
    { at: 0.342, cue: "release", index: 1 },
    { at: 0.38, cue: "hit", index: 1 },
    { at: 0.49, cue: "trailOff" },
  ],
};
export const eclipse: CombatTimeline = {
  clip: "strike50",
  duration: 1.72,
  windup: [0, 0.683],
  active: [0.9, 1.34],
  recovery: [1.43, 1.72],
  cancel: [1.72, 1.72],
  root: [
    [0, 0],
    [1.72, 0],
  ],
  events: [
    { at: 0.07, cue: "charge" },
    { at: 0.683, cue: "trailOn" },
    { at: 0.784, cue: "swing" },
    { at: 0.826, cue: "release", index: 0 },
    { at: 0.9, cue: "tempo" },
    { at: 0.932, cue: "hit", index: 0 },
    { at: 1.12, cue: "swing" },
    { at: 1.198, cue: "release", index: 1 },
    { at: 1.303, cue: "hit", index: 1 },
    { at: 1.426, cue: "trailOff" },
  ],
};
export const eclipseTempo = eclipse.events.find((e) => e.cue === "tempo")!.at;
export const tempo = (t: number) => (t < eclipseTempo - 1e-8 ? 0.445 : 1);
export function hitsOf(plan: CombatTimeline) {
  return plan.events.filter((e) => e.cue === "hit").map((e) => e.at);
}
function timing(plan: CombatTimeline) {
  return {
    length: plan.duration,
    beats: hitsOf(plan).map((t) => t / plan.duration),
  };
}
export const abilities = [
  {
    cd: 0,
    length: firstStrike.duration,
    beats: [contact / firstStrike.duration],
    damage: 24,
    r: 2.8,
  },
  { cd: 4, ...timing(crossSlash), damage: 49, r: 4.4 },
  { cd: 7, length: 0.84, beats: [0.34, 0.47, 0.61, 0.75], damage: 32, r: 3.1 },
  { cd: 9, length: 1, beats: [0.2, 0.4, 0.6, 0.8], damage: 36, r: 5 },
  { cd: 12, length: 1.16, beats: [0.74], damage: 195, r: 6 },
  { cd: 2, ...timing(eclipse), damage: 210, r: 9 },
];
// Re-time the planted cut without moving the existing combo's damage beat.
export const comboBeat = 0.46;
export const comboTime = (t: number) => {
  const relative = contact / firstStrike.duration;
  return t < relative
    ? (t / relative) * comboBeat
    : comboBeat + ((t - relative) * (1 - comboBeat)) / (1 - relative);
};
export function comboPoseTime(t: number) {
  const relative = contact / firstStrike.duration;
  return t < comboBeat
    ? (t / comboBeat) * relative
    : relative + ((t - comboBeat) * (1 - relative)) / (1 - comboBeat);
}
function timeline(k: number, combo: number): CombatTimeline {
  if (!k && combo === 1) return firstStrike;
  if (k === 1) return crossSlash;
  if (k === 5) return eclipse;
  const duration = (!k ? 0.37 : abilities[k].length) + (combo === 5 ? 0.16 : 0);
  if (!k) {
    const at = (s: number) => duration * comboTime(s / firstStrike.duration);
    return {
      clip: "strike0" + combo,
      duration,
      windup: [0, at(0.15)],
      active: [at(0.24), at(0.29)],
      recovery: [at(0.35), duration],
      cancel: [duration, duration],
      root: firstStrike.root.map(([sec, x]) => [at(sec), x]),
      events: firstStrike.events
        .filter((e) => e.cue !== "push" || combo === 5)
        .map((e) => ({ ...e, at: at(e.at) })),
    };
  }
  const times = abilities[k].beats.map((b) => b * duration);
  return {
    clip: "strike" + k + combo,
    duration,
    windup: [0, times[0]],
    active: [times[0], times[times.length - 1]],
    recovery: [times[times.length - 1], duration],
    cancel: [duration, duration],
    root: [
      [0, 0],
      [duration * 0.32, (k === 2 ? 29 : 0) * duration * 0.32],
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
  buffered = false;
  get active() {
    return this.elapsed < this.duration;
  }
  get progress() {
    return this.active ? this.elapsed / this.duration : 0;
  }
  start(k: number): boolean {
    // At most one tap in the last 120 ms of a dodge. Consume on exit, never during invulnerability lock.
    if (this.hp > 0 && k === 0 && this.dodge > 0 && this.dodge <= 0.12000001)
      this.buffered = true;
    if (
      this.hp <= 0 ||
      this.dodge > 0 ||
      this.cd[k] > 0 ||
      (k === 5 && this.energy < 100)
    )
      return false;
    if (this.active) {
      if (!k && this.progress > (this.first ? 0.16 : 0.28)) {
        if (this.elapsed + 1e-8 >= this.plan.cancel[0]) {
          this.elapsed = this.duration;
          this.queued = false;
          return this.start(0);
        }
        this.queued = true;
      }
      return false;
    }
    if (k === 5) this.energy = 0;
    this.buffered = false;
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
    this.buffered = this.trail = this.queued = false;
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
      this.buffered = this.trail = this.queued = false;
      this.dodge = 0;
    }
    return true;
  }
  tick(
    dt: number,
    hit: (n: number, r: number, index: number) => void,
    cue?: (kind: Cue, index: number) => void,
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
      cue?.(e.cue, e.index ?? 0);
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
