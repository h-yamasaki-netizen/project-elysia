import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const asset = (name) => fileURLToPath(new URL(name, import.meta.url));
// 15 on the neutral v080 head. The reference radii include the offsets
// between the illustrated edge and the mesh (the ink has its own width).
const neutral = [
  116.409, 145.425, 152.98, 146.204, 133.063, 112.493, 105.317, 94.475, 84.558,
  75.213, 58.672, 39.377, 21.844,
];
const profile = JSON.parse(
  execFileSync(
    process.env.PYTHON || "python",
    [
      asset("./outline-profile.py"),
      process.env.SERENA_FACE ||
        asset("../../../assets/characters/v080/svg/face.svg"),
    ],
    { encoding: "utf8" },
  ),
);
if (profile.length !== neutral.length) throw Error("Missing contour samples");
const nodes = [
  [108, 0],
  ...profile.map(([y, r], i) => [
    y,
    Math.round((r - neutral[i]) * 1000) / 1000,
  ]),
  [516, 0],
];
// Signed residual to the 15 contour at fixed y levels in the 770 square.
// Fall off before the orbital surfaces and at the neck. The broadening below
// the cheek is independent of the yaw-driven shape used only by C.
function weight(x, a, b) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export function outline(x, y, z) {
  const h = 313 - y / 0.565,
    a = Math.abs(x);
  const hi = nodes.findIndex((p) => p[0] >= h);
  let delta = 0;
  if (hi > 0) {
    const [from, u] = nodes[hi - 1],
      [to, v] = nodes[hi];
    delta = u + (v - u) * weight(h, from, to);
  }
  const center = weight(h, 428, 510);
  const side = weight(a, 27 - 26 * center, 65 - 50 * center);
  const mask = weight(z, -28, 2) * (1 - weight(a, 82, 91));
  const tip = weight(h, 488, 516) * (1 - weight(a, 1, 16)) * weight(z, 39, 69);
  return [x + Math.sign(x) * delta * 0.565 * side * mask, y + 0.86 * tip, z];
}
