export const names = [
  "連斬",
  "クロススラッシュ",
  "ファントムラッシュ",
  "ブレードストーム",
  "エリアルバースト",
  "エクリプスブレイカー",
];
export const abilities = [
  { cd: 0, length: 0.37, beats: [0.46], damage: 24, r: 2.8 },
  { cd: 4, length: 0.56, beats: [0.35, 0.52], damage: 49, r: 4.4 },
  { cd: 7, length: 0.84, beats: [0.34, 0.47, 0.61, 0.75], damage: 32, r: 3.1 },
  { cd: 9, length: 1, beats: [0.2, 0.4, 0.6, 0.8], damage: 36, r: 5 },
  { cd: 12, length: 1.16, beats: [0.74], damage: 195, r: 6 },
  { cd: 2, length: 1.65, beats: [0.54, 0.74], damage: 210, r: 9 },
];
export class Combat {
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
      if (!k && this.progress > 0.35) this.queued = true;
      return false;
    }
    if (k === 5) this.energy = 0;
    this.kind = k;
    this.combo = k ? 0 : this.timeout > 0 ? (this.combo % 5) + 1 : 1;
    this.duration = abilities[k].length + (this.combo === 5 ? 0.16 : 0);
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
    this.queued = false;
    this.stamina -= 24;
    this.iframe = 0.45;
    this.dodge = 0.32;
    return true;
  }
  damage(n: number) {
    if (this.iframe > 0 || !this.hp) return false;
    this.hp = Math.max(0, this.hp - n);
    this.hurt = 0.29;
    this.iframe = 0.62;
    if (!this.hp) this.duration = 0;
    return true;
  }
  tick(dt: number, hit: (n: number, r: number, index: number) => void) {
    for (let key of ["dodge", "hurt", "iframe", "timeout"] as const)
      this[key] = Math.max(0, this[key] - dt);
    if (!this.dodge) this.stamina = Math.min(100, this.stamina + 16 * dt);
    this.cd.forEach((v, i) => (this.cd[i] = Math.max(0, v - dt)));
    if (!this.active) return;
    const prev = this.progress,
      a = abilities[this.kind];
    this.elapsed += dt;
    a.beats.forEach((t, i) => {
      if (prev < t && this.elapsed >= t * this.duration)
        hit(a.damage + (this.combo === 5 ? 31 : this.combo * 2), a.r, i);
    });
    if (!this.active && this.queued) {
      this.queued = false;
      this.start(0);
    }
  }
}
