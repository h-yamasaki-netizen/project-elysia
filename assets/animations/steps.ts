import { MathUtils } from "three";
import {
  firstStrike,
  contact,
  displacement,
  crossSlash,
  eclipse,
  comboPoseTime,
  comboTime,
} from "../../src/combat";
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
export function followCut(p: Pose, combo: number, phase: number) {
  const u = comboPoseTime(phase);
  firstCut(p, u);
  const w =
    MathUtils.smoothstep(u, 0.03, 0.315) *
    (1 - MathUtils.smoothstep(u, 0.47, 0.974));
  if (combo === 3 || combo === 4) {
    // Third cut scoops up; the left hand returns on a shallower plane.
    p.rightUpperArm[2] +=
      w *
      (combo === 3 ? 0.24 : -0.164) *
      MathUtils.clamp((0.345 - u) * 7, -1, 1);
    p.rightHand[0] += (combo === 3 ? 0.16 : -0.125) * w;
  }
  if (combo === 5) {
    p.leftUpperArm = [
      0,
      -p.rightUpperArm[1] - 0.171 * w,
      -p.rightUpperArm[2] - 0.193 * w,
    ];
    p.leftLowerArm = [0, -p.rightLowerArm[1] - 0.089 * w, 0.06];
    p.leftHand = [p.rightHand[0], -0.04, -0.13];
    p.spine[0] += 0.09 * w;
  }
  if (combo % 2 === 0) {
    const paired: Pose = {};
    for (const [joint, v] of Object.entries(p)) {
      const mirror = joint.startsWith("left")
        ? "right" + joint.slice(4)
        : joint.startsWith("right")
          ? "left" + joint.slice(5)
          : joint;
      paired[mirror] =
        joint === "offset" ? [-v[0], v[1], v[2]] : [v[0], -v[1], -v[2]];
    }
    Object.assign(p, paired);
  }
}
export function samples(name: string) {
  const track = twinTracks[name];
  const times = track
    ? track.keys.flatMap((rows) => rows.map((k) => k[0] / track.plan.duration))
    : name.startsWith("strike0")
      ? [...feet, ...cut].map((x) =>
          name === firstStrike.clip
            ? x[0] / firstStrike.duration
            : comboTime(x[0] / firstStrike.duration),
        )
      : name === "dodge"
        ? dodge.map((k) => k[0])
        : ["walk", "run", "sprint"].includes(name)
          ? run.map((k) => k[0])
          : [];
  return [
    ...new Set([...times, ...Array.from({ length: 41 }, (_, i) => i / 40)]),
  ].sort((a, b) => a - b);
}

// Seconds, pelvis yaw, chest yaw, drop, lean, side, spread, head pitch.
// The right and left arm channels are independent so their tips cross the
// centre line at different times. The last three values of each arm are
// elevation, elbow flexion and wrist pitch, relative to a mirrored T-pose.
const crossWeight = [
  [0, 0, 0, 0.005, 0, 0, 0, 0],
  [0.073, -0.12, -0.34, 0.043, -0.05, 0.031, 0.27, 0.018],
  [0.154, -0.285, -0.83, 0.122, -0.035, 0.038, 0.68, 0.048],
  [0.234, 0.215, 0.3, 0.141, 0.208, -0.059, 0.88, -0.1],
  [0.282, 0.334, 0.632, 0.131, 0.181, -0.043, 1, -0.07],
  [0.328, 0.19, 0.419, 0.116, 0.129, -0.026, 0.94, -0.09],
  [0.38, -0.22, -0.296, 0.147, 0.238, 0.041, 1, -0.183],
  [0.449, -0.321, -0.884, 0.169, 0.31, 0.054, 0.91, -0.153],
  [0.535, -0.233, -0.668, 0.118, 0.206, 0.034, 0.63, -0.09],
  [0.692, 0.047, 0.066, 0.03, 0.034, -0.014, 0.15, 0],
  [0.78, 0, 0, 0.005, 0, 0, 0, 0],
];
const crossRight = [
  [0, -0.14, 1.29, 0.18, 0],
  [0.075, -0.37, 0.79, 0.55, -0.19],
  [0.142, -0.47, -0.44, 0.76, -0.28],
  [0.196, 0.27, -0.52, 0.4, -0.1],
  [0.234, 1.043, -0.181, 0.19, 0.02],
  [0.27, 1.54, 0.274, 0.3, 0.08],
  [0.327, 1.86, 0.47, 0.58, 0.02],
  [0.38, 1.72, 0.48, 0.68, -0.21],
  [0.5, 0.64, 0.368, 0.413, -0.092],
  [0.631, -0.49, 0.395, 0.21, 0.06],
  [0.78, -0.14, 1.29, 0.18, 0],
];
const crossLeft = [
  [0, -0.14, 1.29, 0.18, 0],
  [0.096, -0.29, 1.13, 0.26, 0.15],
  [0.178, -0.56, 0.621, 0.39, 0.106],
  [0.249, -0.83, -0.068, 0.68, -0.26],
  [0.307, -0.64, -0.52, 0.66, -0.31],
  [0.342, 0.14, -0.53, 0.37, -0.14],
  [0.38, 1.032, -0.19, 0.21, 0.02],
  [0.418, 1.52, 0.28, 0.31, 0.14],
  [0.473, 1.716, 0.392, 0.51, 0.12],
  [0.554, 1.36, 0.426, 0.613, 0.11],
  [0.679, 0.27, 0.684, 0.38, -0.056],
  [0.78, -0.14, 1.29, 0.18, 0],
];
// World-space right and left footprints, lifts and rear heel angle.
const crossFeet = [
  [0, 0.052, 0, -0.022, 0, 0],
  [0.077, 0.052, 0, -0.022, 0, 0],
  [0.152, 0.367, 0.11, -0.022, 0.01, 0.1],
  [0.222, 0.696, 0, 0.066, 0.044, 0.4],
  [0.256, 0.696, 0, 0.129, 0.08, 0.42],
  [0.318, 0.696, 0, 0.561, 0.19, 0.38],
  [0.37, 0.696, 0, 0.963, 0, 0],
  [0.465, 0.696, 0, 0.963, 0, 0],
  [0.54, 0.698, 0.029, 0.963, 0, 0],
  [0.6, 0.762, 0, 0.963, 0, 0],
  [0.68, 0.762, 0, 0.78, 0.088, 0],
  [0.78, 0.762, 0, 0.688, 0, 0],
];
const eclipseWeight = [
  [0, 0, 0, 0.005, 0, 0, 0, 0],
  [0.115, 0.104, 0.27, 0.046, -0.063, -0.04, 0.27, 0.037],
  [0.243, 0.175, 0.31, 0.09, -0.101, -0.05, 0.59, 0.125],
  [0.455, 0.08, 0.1, 0.067, -0.069, -0.016, 0.69, 0.044],
  [0.56, 0.02, 0.04, 0.033, -0.119, 0, 0.76, -0.035],
  [0.666, -0.19, -0.519, 0.097, -0.147, 0.021, 0.877, 0.03],
  [0.789, -0.42, -1.04, 0.178, -0.12, 0.026, 0.91, 0.059],
  [0.932, 0.13, 0.327, 0.143, 0.244, -0.061, 1, -0.169],
  [1.017, 0.44, 1.218, 0.104, 0.212, -0.07, 0.98, -0.154],
  [1.137, 0.38, 0.96, 0.051, -0.089, -0.05, 0.876, 0.018],
  [1.223, 0.165, 0.52, 0.08, -0.136, -0.026, 1, 0.09],
  [1.303, -0.17, -0.24, 0.19, 0.297, 0.025, 1, -0.2],
  [1.374, -0.289, -0.72, 0.226, 0.414, 0.058, 1, -0.23],
  [1.487, -0.249, -0.54, 0.179, 0.282, 0.053, 0.863, -0.206],
  [1.62, 0.057, 0.103, 0.053, 0.043, -0.01, 0.34, 0.012],
  [1.72, 0, 0, 0.005, 0, 0, 0, 0],
];
const eclipseRight = [
  [0, -0.14, 1.29, 0.18, 0],
  [0.164, 0.47, 0.713, 0.72, 0.16],
  [0.256, 1.31, 0.358, 0.93, 0.18],
  [0.436, 1.395, 0.207, 0.785, 0.144],
  [0.604, 0.82, 0.033, 0.61, -0.095],
  [0.741, -0.387, -0.27, 0.64, -0.29],
  [0.816, -0.56, -0.54, 0.75, -0.32],
  [0.932, 1.029, -0.173, 0.175, 0.02],
  [1.052, 1.594, 0.321, 0.48, 0.195],
  [1.194, 1.722, -0.73, 0.735, 0.13],
  [1.303, 0.17, -0.189, 0.294, -0.13],
  [1.412, -0.55, 0.705, 0.18, -0.24],
  [1.573, -0.725, 0.935, 0.31, -0.11],
  [1.72, -0.14, 1.29, 0.18, 0],
];
const eclipseLeft = [
  [0, -0.14, 1.29, 0.18, 0],
  [0.123, 0.28, 0.789, 0.421, 0.12],
  [0.289, 1.24, 0.692, 1.12, -0.045],
  [0.435, 1.258, 0.508, 1.018, 0.044],
  [0.637, -0.374, 0.123, 0.53, 0.076],
  [0.79, -0.461, 0.465, 0.24, 0.163],
  [0.932, -0.931, 0.548, 0.36, 0.28],
  [1.029, -0.65, 0.14, 0.497, -0.03],
  [1.198, 0.089, -1.09, 0.871, -0.352],
  [1.303, 1.074, -0.252, 0.18, 0.017],
  [1.382, 1.563, 0.437, 0.43, 0.131],
  [1.464, 1.49, 0.703, 0.571, 0.113],
  [1.607, 0.285, 0.942, 0.459, 0.014],
  [1.72, -0.14, 1.29, 0.18, 0],
];
const eclipseFeet = [
  [0, 0.052, 0, -0.022, 0, 0],
  [0.13, 0.052, 0, -0.022, 0, 0],
  [0.201, 0.052, 0, -0.117, 0.049, 0.14],
  [0.295, 0.052, 0, -0.202, 0, 0],
  [0.575, 0.052, 0, -0.202, 0, 0],
  [0.721, 0.143, 0.117, -0.202, 0, 0],
  [0.902, 0.293, 0, -0.202, 0, 0],
  [1.086, 0.293, 0, -0.202, 0.062, 0.44],
  [1.171, 0.293, 0, -0.202, 0.069, 0.3],
  [1.285, 0.293, 0, -0.202, 0, 0],
  [1.471, 0.293, 0, -0.202, 0, 0],
  [1.565, 0.131, 0.069, -0.202, 0, 0],
  [1.623, 0.052, 0, -0.202, 0, 0],
  [1.669, 0.052, 0, -0.08, 0.036, 0],
  [1.72, 0.052, 0, -0.022, 0, 0],
];
const twinTracks = {
  [crossSlash.clip]: {
    plan: crossSlash,
    keys: [crossWeight, crossRight, crossLeft, crossFeet],
  },
  [eclipse.clip]: {
    plan: eclipse,
    keys: [eclipseWeight, eclipseRight, eclipseLeft, eclipseFeet],
  },
};
export function twinCut(p: Pose, name: string, phase: number) {
  const {
    plan,
    keys: [weight, right, left, foot],
  } = twinTracks[name];
  const t = phase * plan.duration;
  const [, yaw, chest, drop, lean, x, w, pitch] = sample(weight, t);
  p.offset = [x, -drop, 0.25 * lean];
  p.hips = [0, yaw, 0];
  p.spine = [0.61 * lean, 0.45 * (chest - yaw), -0.65 * x];
  p.chest = [0.39 * lean, 0.55 * (chest - yaw), -0.78 * x];
  p.neck = [-0.28 * lean, -0.43 * chest, 0.4 * x];
  p.head = [pitch, -0.41 * chest, 0.48 * x];
  for (const s of [-1, 1]) {
    const side = s > 0 ? "left" : "right";
    const [, sweep, lift, bend, roll] = sample(s > 0 ? left : right, t);
    p[side + "Shoulder"] = [0, 0, -s * 0.056];
    p[side + "UpperArm"] = [0, -s * sweep, -s * lift];
    p[side + "LowerArm"] = [0, -s * bend, s * 0.06];
    p[side + "Hand"] = [roll, -s * 0.04, -s * 0.13];
  }
  const [, rz, ry, lz, ly, heel] = sample(foot, t),
    root = displacement(t, plan.root);
  plant(p, -1, (rz - root) / 1.14, ry, 0, 0.073 + w * 0.163);
  plant(p, 1, (lz - root) / 1.14, ly, heel, 0.066 + w * 0.168);
}
