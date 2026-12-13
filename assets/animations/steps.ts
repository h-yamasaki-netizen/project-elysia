import { MathUtils } from "three";
import { abilities } from "../../src/combat";
const { sin, cos, acos, atan2, hypot, PI } = Math;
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
export function stride(p: Pose, gait: number, t: number) {
  const run = gait > 0;
  const cycle = PI * 2 * t,
    stance = [0.421, 0.219, 0.185][gait],
    step = strides[gait] / 1.14;
  const swing = cos(cycle - stance * PI),
    peak = sin(cycle - stance * PI);
  const s = (t % 0.5) - stance * 0.5;
  const supportOffset = s * step;
  const supportDrop =
    Math.sqrt(height * height - supportOffset * supportOffset) - height;
  // Rise through toe-off. The flight segment clears both feet at speed.
  const flight = Math.max(0, ((t % 0.5) - stance) / (0.5 - stance));
  const drop = Math.sqrt(height * height - (step * stance * 0.5) ** 2) - height;
  const bodyHeight =
    t % 0.5 <= stance
      ? supportDrop -
        0.009 -
        (run ? 0.069 : 0.009) * Math.cos((PI * s) / stance) ** 2
      : drop - 0.009 + (run ? 0.113 : 0.023) * sin(PI * flight) ** 2;
  const lean = [0.045, 0.203, 0.32][gait];
  p.hips = [0, 0.068 * peak, 0];
  p.spine = [lean, -0.179 * peak, 0.026 * swing];
  p.chest = [0.018 * cos(2 * cycle), -0.142 * peak, -0.043 * swing];
  p.neck = [-lean * 0.65, 0.14 * peak, 0];
  p.head = [-lean * 0.28, 0.089 * peak, 0.021 * swing];
  p.offset = [(run ? 0.014 : 0.028) * swing, bodyHeight, 0];
  for (const side of [-1, 1]) {
    const name = side === 1 ? "left" : "right";
    const f = (t + (side === 1 ? 0 : 0.5)) % 1,
      travel = Math.max(0, (f - stance) / (1 - stance));
    const arc = sin(PI * travel);
    // Hermite trajectory has the same horizontal velocity at plant and lift-off.
    const z = step * (stance * 0.5 - f + smooth(travel));
    const up =
      arc ** 2 * (run ? 0.206 : 0.051) * (1 + 0.53 * cos(travel * PI)) +
      (run ? 0.063 : 0.024) * arc;
    const roll =
      arc * (run ? 0.54 : 0.159) + sin(travel * 2 * PI) * (run ? 0.39 : 0.15);
    plant(p, side, z, up, roll, 0.024);
    const drive = side * peak;
    p[name + "UpperArm"] = [
      -0.068 + drive * (run ? 0.64 : 0.36),
      side * (0.13 + 0.28 * drive),
      -side * (run ? 1.13 : 1.29),
    ];
    p[name + "LowerArm"] = [
      0,
      -side * ((run ? 0.58 : 0.23) + drive * 0.18),
      0.06 * side,
    ];
    p[name + "Hand"] = [0, -side * 0.11, -side * 0.13];
  }
}
const impact = abilities[0].beats[0];
// Normalized time, torso yaw, right shoulder sweep, abduct, elbow,
// root drop, forward load, reach. Wrist follows the shoulder at contact.
const keys = [
  [0, 0, -0.14, -1.29, 0.18, 0.004, 0, 0],
  [0.19, -0.78, -0.58, -0.64, 0.69, 0.058, -0.025, 0.09],
  [0.32, -0.68, -0.29, -0.23, 0.51, 0.101, 0.008, 0.174],
  [impact, 0.27, 1.04, -0.04, 0.19, 0.142, 0.087, 0.303],
  [0.58, 1.05, 1.43, -0.28, 0.29, 0.138, 0.113, 0.32],
  [0.74, 0.82, 1.28, -0.55, 0.61, 0.093, 0.076, 0.23],
  [0.9, 0.1, 0.17, -1.11, 0.51, 0.031, 0.02, 0.075],
  [1, 0, -0.14, -1.29, 0.18, 0.004, 0, 0],
];
function frame(t: number) {
  const i = Math.max(
    1,
    keys.findIndex((k) => k[0] >= t),
  );
  const a = keys[i - 1],
    b = keys[i],
    x = (t - a[0]) / (b[0] - a[0]);
  return a.map((v, k) =>
    MathUtils.lerp(
      v,
      b[k],
      i === 3 || i === 4 ? x * 0.78 + 0.22 * smooth(x) : smooth(x),
    ),
  );
}
export function firstCut(p: Pose, t: number) {
  const [, yaw, sweep, abduct, bend, drop, load, step] = frame(t);
  const drive = Math.min(1, step / 0.285);
  p.offset = [-0.046 * drive, -drop, load];
  p.hips = [0, 0.32 * yaw, 0];
  p.spine = [0.158 * drive, 0.38 * yaw, 0.11 * drive];
  p.chest = [0.077 * drive, 0.3 * yaw, -0.043 * drive];
  p.neck = [-0.088 * drive, -0.47 * yaw, 0];
  p.head = [-0.041, -0.4 * yaw, 0.056 * drive];
  p.rightShoulder = [0, 0, 0.056];
  p.rightUpperArm = [0, sweep, -abduct];
  p.rightLowerArm = [0, bend, -0.06];
  p.rightHand = [0, 0.04, 0.13];
  p.leftShoulder = [0, 0, -0.056];
  p.leftUpperArm = [0.32 * drive, 0.19 + 0.57 * drive, -1.29 + 0.64 * drive];
  p.leftLowerArm = [0, -0.19 - 0.17 * drive, 0.07];
  p.leftHand = [0, -0.1, -0.15];
  plant(
    p,
    -1,
    0.029 + step,
    0.081 * Math.sin(PI * Math.min(1, t / impact)),
    0,
    0.092 + 0.1 * drive,
  );
  plant(
    p,
    1,
    -0.026 - 0.67 * step,
    0.026 * drive,
    0.24 * drive,
    0.063 + 0.12 * drive,
  );
}
export function evade(p: Pose, t: number) {
  const v = Math.sin(t * PI),
    punch = Math.sin(PI * Math.min(1, t / 0.79));
  p.offset = [0.034 * v, -0.151 * v, 0.079 * v];
  p.hips = [0, -0.25 * punch, 0];
  p.spine = [0.55 * punch, 0.05 * punch, 0.138 * v];
  p.chest = [0.265 * punch, 0.3 * v, -0.09 * v];
  p.neck = [-0.31 * punch, 0, 0];
  p.head = [-0.18 * punch, -0.11 * v, 0];
  for (const side of [-1, 1]) {
    plant(
      p,
      side,
      -side * 0.28 * v,
      side > 0 ? 0.25 * v : 0.065 * v,
      side > 0 ? 0.57 * v : 0.04 * v,
      0.065 + 0.086 * v,
    );
    const h = side > 0 ? "left" : "right";
    p[h + "UpperArm"] = [
      -0.15 * v,
      side * (0.14 + 0.67 * v),
      side * (-1.29 + 0.32 * v),
    ];
    p[h + "LowerArm"] = [0, -side * (0.18 + 0.18 * v), 0.06 * side];
  }
}
