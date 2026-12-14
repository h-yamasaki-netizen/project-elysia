import {
  stride,
  firstCut,
  followCut,
  twinCut,
  evade,
  strides,
  samples,
} from "./steps";
import * as T from "three";
import { pi } from "../../src/actorContext";
import {
  abilities,
  dodgeSeconds,
  firstStrike,
  crossSlash,
  eclipse,
} from "../../src/combat";
type Pose = Record<string, number[]>;
const { sin, cos, max, abs } = Math;
// Author in the VRM normalized T-pose. All tracks share a rest skeleton.
function pose(mode: string, t: number): Pose {
  const gait = ["walk", "run", "sprint"].indexOf(mode),
    moving = gait >= 0;
  const twin = mode === crossSlash.clip || mode === eclipse.clip;
  if (moving || twin || mode.startsWith("strike0") || mode === "dodge") {
    const p: Pose = {};
    if (moving) stride(p, gait, t);
    else if (mode === "dodge") evade(p, t);
    else if (twin) twinCut(p, mode, t);
    else if (mode === firstStrike.clip) firstCut(p, t);
    else followCut(p, +mode[7], t);
    return grip(p);
  }
  const wave = sin(t * 2 * pi),
    step = cos(t * 2 * pi),
    pace = moving ? [0.46, 0.84, 1.04][gait] : 0;
  const air = mode === "jump",
    land = mode === "landing",
    dead = mode === "death" ? t : 0,
    dodge = mode === "dodge" ? sin(pi * t) : 0,
    hit = mode === "hit" ? sin(pi * t) : 0;
  const attack = mode.startsWith("strike"),
    k = attack ? +mode[6] : 0,
    combo = attack ? +mode[7] : 0;
  const slash = attack ? sin(pi * t) : 0,
    spin = k === 3 || combo === 5 || k === 5;
  const side = combo % 2 ? 1 : -1;
  const beat = !attack
    ? 0
    : abilities[k].beats.reduce(
        (a, b) => a + Math.exp(-((t - b) ** 2) / 0.004),
        0,
      );
  const twist = attack
    ? side * (0.75 * sin(t * 2 * pi) - 0.34 * beat)
    : wave * pace * 0.24;
  const crouch =
    (land ? 0.63 : 0) * (1 - t) + dodge * 0.76 + dead * 1.16 + slash * 0.33;
  const p: Pose = {
    hips: [
      0.05 * pace + dead * 0.84,
      0.27 * twist +
        (spin
          ? 2 * pi * T.MathUtils.smoothstep(t, k === 5 ? 0.36 : 0.04, 0.95)
          : 0),
      moving ? 0.062 * wave : 0.02 * wave,
    ],
    spine: [
      gait < 1 ? 0.02 : 0.16 + gait * 0.05,
      twist * 0.5,
      -0.1 * slash * side,
    ],
    chest: [
      0.02 * wave + 0.5 * crouch - 0.41 * hit + 0.2 * slash,
      twist * 0.53,
      hit * 0.22,
    ],
    neck: [-0.13 * pace - 0.15 * crouch, -0.28 * twist, 0],
    head: [
      -0.035 + 0.029 * wave + dead * 0.64 + (k === 5 ? 0.13 * slash : 0),
      -0.29 * twist,
      0.035 * sin(pi * 2 * t + 0.8),
    ],
    offset: [
      0.021 * wave * pace,
      (moving ? 0.06 * (step ** 2 - 0.56) * pace : 0.005 * wave) -
        0.19 * crouch -
        0.4 * dead,
      0,
    ],
  };
  for (const s of [-1, 1]) {
    const h = s > 0 ? "left" : "right",
      swing = step * s,
      wind = attack ? (k === 2 ? sin(t * pi * 8) : sin(t * pi * 2)) : 0;
    const leading = k || combo === 5 || s === side;
    const cut = leading ? slash : slash * 0.33;
    const lift = air ? (s > 0 ? 1.1 : 0.12) : 0;
    p[h + "UpperLeg"] = [
      -swing * pace - 0.26 * pace - lift - crouch * (1 + s * 0.54) - hit * 0.26,
      -0.1 * s,
      s * (0.078 + slash * 0.26 + dodge * 0.18),
    ];
    p[h + "LowerLeg"] = [
      max(0, wave * s) * pace * 1.46 +
        0.22 * pace +
        (air ? 0.8 : 0) +
        1.65 * crouch +
        0.27 * hit,
      0,
      0,
    ];
    p[h + "Foot"] = [-0.32 * crouch + pace * 0.45 * max(0, wave * s), 0, 0];
    p[h + "Shoulder"] = [0, -s * cut * 0.21, s * (0.04 * cut - 0.058)];
    p[h + "UpperArm"] = [
      0.07 * wave,
      -s *
        (swing * pace * 0.52 -
          0.14 -
          0.31 * pace +
          cut * (0.72 - wind * 1.42) +
          beat * 0.42),
      s *
        (-1.29 +
          0.057 * wave +
          (air ? 0.58 : 0) +
          0.48 * dodge +
          cut * (spin ? 1.36 : 0.99) +
          hit * 0.53 -
          dead * 0.13),
    ];
    p[h + "LowerArm"] = [
      0,
      -s * (0.18 + 0.34 * pace + 0.4 * cut + 0.41 * hit),
      s * 0.06,
    ];
    p[h + "Hand"] = [0.05, -s * cut * 0.23, -s * 0.14];
  }

  if (mode === "idle") {
    p.offset = [0.012 + 0.009 * wave, -0.006 + 0.0035 * wave, 0];
    p.hips = [0, 0.042, 0.007 * wave];
    p.spine = [0.023, -0.056, 0.017];
    p.head = [
      -0.012 + 0.02 * wave,
      0.023 * step,
      0.022 * sin(2 * pi * t + 0.8),
    ];
    p.leftUpperLeg = [0.035, 0, 0.057];
    p.rightUpperLeg = [-0.156, 0.06, -0.097];
    p.rightLowerLeg = [0.142, 0, 0];
    p.rightFoot = [0.014, -0.071, 0.097];
    p.leftFoot = [-0.035, 0.056, -0.057];
  }
  return grip(p);
}
function grip(p: Pose) {
  for (const s of [-1, 1]) {
    const h = s > 0 ? "left" : "right";
    for (const digit of ["Index", "Middle", "Ring", "Little"])
      for (const [j, angle] of [
        ["Proximal", 0.92],
        ["Intermediate", 1.18],
        ["Distal", 0.51],
      ] as const)
        p[h + digit + j] = [0, 0, -s * angle];
    p[h + "ThumbProximal"] = [0, s * 0.55, -s * 0.52];
  }
  return p;
}
export function choreography(
  scene: T.Group,
  bone: (n: string) => T.Object3D,
  authored: T.AnimationClip[],
) {
  const mixer = new T.AnimationMixer(scene),
    clips = new Map<string, T.AnimationAction>();
  const rest = bone("hips").position.clone();
  function make(name: string) {
    const source = authored.find((a) => a.name === name);
    if (source) {
      // Blender bakes identity keys on every joint. Let the runtime own fingers, sockets and secondary motion.
      const clip = source.clone();
      clip.tracks = clip.tracks.filter(
        (track) =>
          track.name === "hips.position" ||
          (track.name.endsWith(".quaternion") &&
            !/Index|Middle|Little|Ring|Thumb|Locks|Ends|Pleat|Ribbon|Socket/.test(
              track.name,
            )),
      );
      for (const t of clip.tracks) {
        t.name =
          bone(t.name.split(".")[0]).uuid + t.name.slice(t.name.indexOf("."));
        t.scale(1 / source.duration);
      }
      clip.duration = 1;
      const hands = grip({});
      for (const [key, angles] of Object.entries(hands)) {
        const q = new T.Quaternion().setFromEuler(
          new T.Euler(...(angles as [number, number, number]), "YXZ"),
        );
        clip.tracks.push(
          new T.QuaternionKeyframeTrack(
            bone(key).uuid + ".quaternion",
            [0, 1],
            [...q.toArray(), ...q.toArray()],
          ),
        );
      }
      const baked = mixer.clipAction(clip);
      baked.clampWhenFinished = true;
      baked.setLoop(T.LoopOnce, 1);
      clips.set(name, baked);
      return;
    }
    const times = samples(name);
    const frames = times.map((t) => pose(name, t));
    const tracks: T.KeyframeTrack[] = [];
    for (const n of Object.keys(frames[0])) {
      if (n === "offset") {
        tracks.push(
          new T.VectorKeyframeTrack(
            bone("hips").uuid + ".position",
            times,
            frames.flatMap((f) =>
              rest
                .clone()
                .add(new T.Vector3(...f[n]))
                .toArray(),
            ),
          ),
        );
        continue;
      }
      const joint = bone(n);
      if (!joint) continue;
      tracks.push(
        new T.QuaternionKeyframeTrack(
          joint.uuid + ".quaternion",
          times,
          frames.flatMap((f) =>
            new T.Quaternion()
              .setFromEuler(new T.Euler(f[n][0], f[n][1], f[n][2], "YXZ"))
              .toArray(),
          ),
        ),
      );
    }
    const action = mixer.clipAction(new T.AnimationClip(name, 1, tracks));
    action.clampWhenFinished = true;
    action.setLoop(T.LoopOnce, 1);
    clips.set(name, action);
  }
  for (const name of [
    "idle",
    "walk",
    "run",
    "sprint",
    "jump",
    "landing",
    "hit",
    "death",
    "dodge",
    firstStrike.clip,
    "strike02",
    "strike03",
    "strike04",
    "strike05",
    crossSlash.clip,
    "strike20",
    "strike30",
    "strike40",
    eclipse.clip,
  ])
    make(name);
  let active: T.AnimationAction | undefined,
    phase = 0,
    age = 0;
  return (
    dt: number,
    speed: number,
    air: number,
    dodge: number,
    hit: number,
    dead: boolean,
    a: number,
    k: number,
    combo: number,
    land: number,
    sample?: number,
  ) => {
    const mode = dead
      ? "death"
      : dodge
        ? "dodge"
        : a
          ? "strike" + k + combo
          : hit
            ? "hit"
            : air
              ? "jump"
              : land
                ? "landing"
                : speed > 6
                  ? "sprint"
                  : speed > 3
                    ? "run"
                    : speed > 0.25
                      ? "walk"
                      : "idle";
    const next = clips.get(mode)!;
    if (sample !== undefined && active !== next) {
      mixer.stopAllAction();
      active = undefined;
    }
    if (next !== active) {
      // Retire stale third clips when inputs change during an unfinished fade.
      for (const old of clips.values())
        if (old !== active && old.enabled && old.isScheduled()) old.stop();
      age = 0;
      next.stopFading().reset().setEffectiveWeight(1).play();
      if (active)
        next.crossFadeFrom(
          active,
          a || dodge || hit || land ? 0.032 : speed > 0 ? 0.063 : 0.091,
          false,
        );
      active = next;
    }
    age += dt;
    phase =
      (phase + (dt * speed) / strides[speed <= 3 ? 0 : speed <= 6 ? 1 : 2]) % 1;
    next.paused = true;
    next.time = dead
      ? Math.min(0.999, age / 0.82)
      : dodge
        ? 1 - dodge / dodgeSeconds
        : a ||
          (hit
            ? 1 - hit
            : air
              ? Math.min(age * 2, 0.99)
              : land
                ? 1 - land
                : mode === "idle"
                  ? (age / 3.6) % 1
                  : phase);
    if (sample !== undefined) next.time = sample;
    next.time = T.MathUtils.clamp(next.time, 0, 1);
    mixer.update(dt);
  };
}
