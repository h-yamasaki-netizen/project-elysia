import { MathUtils } from "three";
import { firstStrike, contact, displacement } from "../../src/combat";
const { sin, acos, atan2, hypot, PI } = Math;
type Pose = Record<string, number[]>;
export const strides = [1.7, 3.35, 4.2];
const thigh = 0.353,
  shin = 0.4155,
  height = thigh + shin;
const smooth = (t: number) => t * t * (3 - 2 * t);
// In the normalized +Z forward bind frame, match the supporting ankle to
// the floor velocity. Solve the knee rather than interpolating shin angles.
function plant(
  p: Pose,
  side: number,
  z: number,
  up: number,
  roll: number,
  spread: number,
) {
  const leg = side > 0 ? "left" : "right",
    yaw = p.hips[1];
  const y = height + p.offset[1] - up;
  z += side * 0.0772 * sin(yaw) - p.offset[2];
  const d = MathUtils.clamp(hypot(y, z), 0.075, height - 0.00005);
  const hip =
    -atan2(z, y) -
    acos((d * d + thigh * thigh - shin * shin) / (2 * d * thigh));
  const knee =
    PI - acos((thigh * thigh + shin * shin - d * d) / (2 * thigh * shin));
  p[leg + "UpperLeg"] = [hip, -yaw, spread * side];
  p[leg + "LowerLeg"] = [knee, 0, 0];
  p[leg + "Foot"] = [roll - hip - knee, 0, -spread * side];
}
// Hand-authored channel values. PCHIP-like limited tangents keep planted
// contacts flat, and preserve momentum through the middle of a swing.
function sample(keys: number[][], t: number) {
  const at = MathUtils.clamp(t, keys[0][0], keys[keys.length - 1][0]);
  const i = Math.max(
      1,
      keys.findIndex((k) => k[0] >= at),
    ),
    a = keys[i - 1],
    b = keys[i],
    dt = b[0] - a[0],
    x = (at - a[0]) / dt;
  return a.map((v, j) => {
    const slope = (k: number) =>
      (keys[k + 1][j] - keys[k][j]) / (keys[k + 1][0] - keys[k][0]);
    function tangent(k: number) {
      if (k === 0 || k === keys.length - 1) return 0;
      const u = slope(k - 1),
        w = slope(k);
      return u * w <= 0 ? 0 : (2 * u * w) / (u + w);
    }
    return (
      MathUtils.lerp(v, b[j], smooth(x)) +
      dt * x * (1 - x) * ((1 - x) * tangent(i - 1) - x * tangent(i))
    );
  });
}
// gait phase, pelvis yaw driver, lateral transfer, ribcage pitch, elbow pump
const run = [
  [0, -0.74, 0.89, -0.025, -0.65],
  [0.105, 0, 1, 0.035, 0.08],
  [0.215, 0.81, 0.6, 0.003, 0.83],
  [0.295, 1, 0.11, -0.04, 1],
  [0.415, 0.96, -0.5, -0.045, 0.86],
  [0.5, 0.74, -0.89, -0.025, 0.65],
  [0.605, 0, -1, 0.035, -0.08],
  [0.715, -0.81, -0.6, 0.003, -0.83],
  [0.795, -1, -0.11, -0.04, -1],
  [0.915, -0.96, 0.5, -0.045, -0.86],
  [1, -0.74, 0.89, -0.025, -0.65],
];
// non-support phase, foot height, toe angle
const swingFoot = [
  [0, 0, 0],
  [0.11, 0.107, 0.51],
  [0.31, 0.273, 0.87],
  [0.46, 0.28, 0.66],
  [0.66, 0.179, 0.134],
  [0.84, 0.054, -0.095],
  [1, 0, 0],
];
const lift = [
  [0, -0.008],
  [0.16, -0.031],
  [0.54, -0.069],
  [0.87, -0.022],
  [1, -0.008],
];
const float = [
  [0, 0],
  [0.4, 0.103],
  [0.66, 0.087],
  [1, 0],
];
export function stride(p: Pose, gait: number, t: number) {
  const fast = gait > 0,
    stance = [0.421, 0.219, 0.185][gait],
    step = strides[gait] / 1.14;
  const [, yaw, shift, pitch, pump] = sample(run, t),
    phase = t % 0.5;
  const depth = Math.min(stance, phase) - stance * 0.5;
  const y =
    Math.sqrt(height * height - (step * depth) ** 2) -
    height +
    sample(lift, phase / stance)[1] * (fast ? 1 : 0.26) +
    sample(float, (phase - stance) / (0.5 - stance))[1] * (fast ? 1 : 0.24);
  const lean = [0.045, 0.193, 0.302][gait];
  p.offset = [(fast ? 0.014 : 0.028) * shift, y, 0];
  p.hips = [0, 0.068 * yaw, 0];
  p.spine = [lean + pitch, -0.171 * yaw, 0.03 * shift];
  p.chest = [pitch * 0.43, -0.131 * yaw, -0.05 * shift];
  p.neck = [-lean * 0.65, 0.14 * yaw, 0];
  p.head = [-lean * 0.28 - pitch, 0.081 * yaw, 0.021 * shift];
  for (const s of [-1, 1]) {
    const h = s > 0 ? "left" : "right",
      f = (t + (s > 0 ? 0 : 0.5)) % 1,
      travel = Math.max(0, (f - stance) / (1 - stance));
    const [, rise, roll] = sample(swingFoot, travel);
    plant(
      p,
      s,
      step * (stance * 0.5 - f + smooth(travel)),
      rise * (fast ? 1 : 0.23),
      roll * (fast ? 1 : 0.29),
      0.024,
    );
    const drive = s * pump;
    p[h + "Shoulder"] = [0, -0.11 * pump, -s * 0.06];
    p[h + "UpperArm"] = [
      -0.068 + drive * (fast ? 0.66 : 0.36),
      s * (0.13 + 0.28 * drive),
      -s * (fast ? 1.13 : 1.29),
    ];
    p[h + "LowerArm"] = [
      0,
      -s * ((fast ? 0.55 : 0.23) + drive * 0.18),
      0.06 * s,
    ];
    p[h + "Hand"] = [0, -s * 0.11, -s * 0.13];
  }
}
// seconds, pelvis yaw, sternum yaw, sweep, arm elevation, elbow,
// compression, forward lean, lateral transfer, off-hand counterweight, wrist
const cut = [
  [0, 0, 0, -0.14, 1.29, 0.18, 0.005, 0, 0, 0, 0],
  [0.057, -0.17, -0.33, -0.37, 1.02, 0.52, 0.029, -0.026, 0.033, 0.21, -0.14],
  [0.124, -0.34, -0.93, -0.6, 0.32, 0.87, 0.106, -0.058, 0.051, 0.51, -0.29],
  [0.158, -0.25, -0.95, -0.43, -0.22, 0.74, 0.128, -0.039, 0.028, 0.74, -0.22],
  [0.202, 0.014, -0.54, -0.18, -0.34, 0.41, 0.103, 0.012, -0.012, 0.95, -0.14],
  [0.233, 0.134, -0.023, 0.515, -0.21, 0.22, 0.129, 0.069, -0.037, 1, -0.05],
  [contact, 0.22, 0.29, 1.04, -0.181, 0.19, 0.148, 0.09, -0.05, 1, 0.02],
  [0.289, 0.31, 0.82, 1.351, 0.061, 0.26, 0.152, 0.115, -0.069, 0.95, 0.13],
  [0.344, 0.36, 1.19, 1.51, 0.381, 0.48, 0.153, 0.111, -0.061, 0.85, 0.25],
  [0.417, 0.325, 1.078, 1.4, 0.55, 0.53, 0.143, 0.092, -0.042, 0.68, 0.28],
  [0.508, 0.225, 0.661, 1.11, 0.757, 0.71, 0.103, 0.065, -0.021, 0.5, 0.22],
  [0.615, 0.08, 0.18, 0.38, 1.04, 0.63, 0.053, 0.013, 0.011, 0.22, 0.11],
  [0.692, -0.023, -0.04, -0.11, 1.34, 0.23, 0.011, 0, 0.017, 0.032, 0.01],
  [0.75, 0, 0, -0.14, 1.29, 0.18, 0.005, 0, 0, 0, 0],
];
// Footprints are in ground space; subtract the same advance curve as Rapier.
// Rear heel releases as the forward foot lands. Recover in two steps.
const feet = [
  [0, 0.052, 0, -0.022, 0, 0],
  [0.095, 0.052, 0, -0.022, 0, 0],
  [0.155, 0.333, 0.103, -0.022, 0.015, 0.1],
  [0.211, 0.712, 0.049, 0.01, 0.039, 0.24],
  [0.24, 0.792, 0, 0.069, 0.059, 0.36],
  [0.3, 0.792, 0, 0.146, 0.076, 0.51],
  [0.401, 0.792, 0, 0.146, 0.065, 0.42],
  [0.492, 0.792, 0, 0.29, 0.096, 0.36],
  [0.56, 0.792, 0, 0.51, 0.027, 0.06],
  [0.595, 0.753, 0.021, 0.52, 0, 0],
  [0.653, 0.637, 0.048, 0.52, 0, 0],
  [0.718, 0.597, 0, 0.52, 0, 0],
  [0.75, 0.597, 0, 0.52, 0, 0],
];
export function firstCut(p: Pose, t: number) {
  const sec = t * firstStrike.duration;
  const [, yaw, chest, sweep, arm, elbow, drop, load, x, counter, wrist] =
    sample(cut, sec);
  p.offset = [x, -drop, load];
  p.hips = [0, yaw, 0];
  p.spine = [0.164 * counter, 0.48 * (chest - yaw), 0.094 * counter];
  p.chest = [0.105 * counter, 0.52 * (chest - yaw), -0.054 * counter];
  p.neck = [-0.121 * counter, -0.46 * chest, 0];
  p.head = [-0.064 * counter, -0.39 * chest, 0.047 * counter];
  p.rightShoulder = [0, 0, 0.056];
  p.rightUpperArm = [0, sweep, arm];
  p.rightLowerArm = [0, elbow, -0.06];
  p.rightHand = [wrist, 0.04, 0.13];
  p.leftShoulder = [0, -0.04 * counter, -0.056];
  p.leftUpperArm = [
    0.34 * counter,
    0.14 + 0.63 * counter,
    -1.29 + 0.66 * counter,
  ];
  p.leftLowerArm = [0, -0.18 - 0.21 * counter, 0.062];
  p.leftHand = [0, -0.11, -0.15];
  const [, rz, ry, lz, ly, heel] = sample(feet, sec),
    root = displacement(sec);
  plant(p, -1, (rz - root) / 1.14, ry, 0, 0.087 + 0.12 * counter);
  plant(p, 1, (lz - root) / 1.14, ly, heel, 0.058 + 0.084 * counter);
}
// Drift forward, tuck, open the trailing leg and catch the weight.
const dodge = [
  [0, 0, 0, 0, 0.02, 0, 0, 0],
  [0.083, 0.27, 0.16, 0.072, 0.095, 0.027, 0.031, 0.04],
  [0.215, 0.89, 0.78, 0.172, 0.23, 0.104, 0.085, 0.39],
  [0.402, 1, 1, 0.154, 0.318, 0.29, 0.135, 0.74],
  [0.63, 0.83, 0.94, 0.108, 0.291, 0.269, 0.08, 0.51],
  [0.787, 0.51, 0.71, 0.135, 0.174, 0.147, 0.015, 0.21],
  [0.91, 0.23, 0.37, 0.072, 0.081, 0.054, 0.026, 0.04],
  [1, 0, 0, 0, 0.02, 0, 0, 0],
];
export function evade(p: Pose, t: number) {
  const [, v, lean, drop, reach, knee, rise, heel] = sample(dodge, t);
  p.offset = [0.046 * v, -drop, 0.088 * v];
  p.hips = [0, -0.27 * v, 0];
  p.spine = [0.52 * lean, 0.05 * v, 0.15 * v];
  p.chest = [0.212 * lean, 0.34 * v, -0.095 * v];
  p.neck = [-0.34 * lean, 0, 0];
  p.head = [-0.2 * lean, -0.11 * v, 0];
  for (const s of [-1, 1]) {
    plant(
      p,
      s,
      -s * reach,
      s > 0 ? knee : rise,
      s > 0 ? heel : 0.035 * v,
      0.065 + 0.097 * v,
    );
    const h = s > 0 ? "left" : "right";
    p[h + "Shoulder"] = [0, 0, -s * 0.056];
    p[h + "UpperArm"] = [
      -0.17 * lean,
      s * (0.14 + 0.74 * v),
      s * (-1.29 + 0.39 * v),
    ];
    p[h + "LowerArm"] = [0, -s * (0.18 + 0.16 * lean), 0.06 * s];
    p[h + "Hand"] = [0, 0, -s * 0.14];
  }
}
// Preserve authored instants and add in-between IK samples for the curved path.
export function samples(name: string) {
  const times =
    name === firstStrike.clip
      ? [...feet, ...cut].map((x) => x[0] / firstStrike.duration)
      : name === "dodge"
        ? dodge.map((k) => k[0])
        : ["walk", "run", "sprint"].includes(name)
          ? run.map((k) => k[0])
          : [];
  return [
    ...new Set([...times, ...Array.from({ length: 41 }, (_, i) => i / 40)]),
  ].sort((a, b) => a - b);
}
