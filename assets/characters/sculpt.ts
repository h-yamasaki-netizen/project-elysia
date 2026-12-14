import * as T from "three";
const { abs, exp, sign } = Math;
// Work in the bind space of the licensed VRM. The original UVs, skinning,
// outlines, constraints, and relative expression deltas stay on the same mesh.
function reshape(name: string, x: number, y: number, z: number) {
  const ax = abs(x),
    side = sign(x);
  if (/FACE|EYE|Face_/.test(name)) {
    const eye =
      T.MathUtils.smoothstep(z, 0.022, 0.041) *
      (1 - T.MathUtils.smoothstep(ax, 0.07, 0.092)) *
      T.MathUtils.smoothstep(ax, 0.006, 0.022) *
      (1 - T.MathUtils.smoothstep(abs(y - 1.444), 0.021, 0.044));
    x += side * eye * (ax - 0.038) * 0.115;
    y += eye * ((1.444 - y) * 0.24 + (ax - 0.039) * 0.158);
    const jaw = 1 - T.MathUtils.smoothstep(y, 1.36, 1.441);
    x *= 1 - 0.083 * jaw;
    y -= jaw * 0.005;
    if (name.includes("Brow")) y += (0.005 * (ax - 0.04)) / 0.027 - 0.006;
    if (name.includes("Eyeline")) z += 0.00065;
    if (name.includes("Iris") || name.includes("Highlight")) {
      x = side * (0.039 + (abs(x) - 0.039) * 0.848);
      y += (y - 1.443) * 0.132;
      z += 0.00027;
    }
    if (name.includes("Face_"))
      z -= 0.004 * exp(-(((y - 1.411) / 0.012) ** 2 + (x / 0.009) ** 2));
  }
  if (name.includes("Tops") && ax < 0.185) {
    const taper =
      (1 - T.MathUtils.smoothstep(y, 1.01, 1.17)) *
      (1 - T.MathUtils.smoothstep(ax, 0.126, 0.185));
    x *= 1 - 0.228 * taper;
    z *= 1 - 0.26 * taper;
  }
  if (name.includes("Tops") && ax > 0.166 && y > 1.14) {
    const sleeve = T.MathUtils.smoothstep(ax, 0.166, 0.269);
    x = side * (ax - sleeve * 0.071);
    y += (1.293 - y) * 0.18 * sleeve;
  }
  if (name.includes("HAIR") && y < 1.39) {
    const tip = 1 - T.MathUtils.smoothstep(y, 1.02, 1.39);
    x *= 1 + 0.12 * tip;
    if (z < 0) z -= tip * 0.026;
    else x += side * 0.021 * tip;
  }
  return [x, y, z] as const;
}
export function sculpt(mesh: T.Mesh, name: string) {
  const g = mesh.geometry,
    p = g.getAttribute("position");
  if (g.hasAttribute("design")) return;
  g.setAttribute("design", p.clone());
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const [a, b, c] = reshape(name, x, y, z);
    p.setXYZ(i, a, b, c);
    if (
      name.includes("Tops") &&
      mesh instanceof T.SkinnedMesh &&
      abs(x) > 0.16 &&
      y > 1.14
    ) {
      const side = x > 0 ? "L" : "R",
        sk = g.getAttribute("skinIndex");
      const index = mesh.skeleton.bones.findIndex(
        (bone) => bone.name === "J_Bip_" + side + "_UpperArm",
      );
      for (let j = 0; j < 4; j++) {
        const label = mesh.skeleton.bones[sk.getComponent(i, j)]?.name;
        if (index >= 0 && label?.includes("TopsUpperArm"))
          sk.setComponent(i, j, index);
      }
    }
    if (g.morphTargetsRelative)
      for (const d of g.morphAttributes.position || []) {
        const dx = d.getX(i),
          dy = d.getY(i),
          dz = d.getZ(i);
        if (dx === 0 && dy === 0 && dz === 0) continue;
        const q = reshape(name, x + dx, y + dy, z + dz);
        d.setXYZ(i, q[0] - a, q[1] - b, q[2] - c);
      }
  }
  p.needsUpdate = true;
  g.computeBoundingSphere();
}
