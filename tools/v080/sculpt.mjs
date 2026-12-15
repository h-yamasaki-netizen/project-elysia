// In millimetres, in the head bind frame. Each point and its expression
// endpoints use this same map; there is no view parameter in the GLB.
import { Matrix3, Vector3 } from "three";
const bell = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
const smooth = (v, a, b) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function sculpt(x, y, z) {
  const a = Math.abs(x),
    s = Math.sign(x);
  const front = smooth(z, 16, 49),
    face = smooth(z, -17, 35);
  const eye =
    front *
    smooth(a, 2, 19) *
    (1 - smooth(a, 61, 91)) *
    smooth(y, -55, -24) *
    (1 - smooth(y, 14, 56));
  const taper = bell(a, 40, 29);
  const mouth = bell(y, -76, 15) * bell(a, 0, 22) * front;
  // Set the canthi, orbital ridge and apex of the iris as a group.
  const X =
    x -
    s *
      (eye * (1.42 + 1.15 * taper) +
        face *
          smooth(a, 13, 43) *
          (0.9 * bell(y, -59, 17) -
            1.22 * bell(y, -90, 14) -
            0.92 * bell(y, -107, 7)));
  const Y =
    y -
    eye * (5.1 + 0.104 * (y + 17) + 0.063 * (a - 39)) +
    front *
      (-1.65 * bell(y, -47, 10) * bell(a, 0, 12) - 0.34 * bell(y, -115, 4)) -
    3.15 * mouth -
    1.53 * bell(a, 16, 7) * bell(y, -76, 7) * front;
  const Z =
    z +
    eye * (1.42 + 2.78 * bell(a, 27, 23)) +
    front *
      (1.64 * bell(a, 53, 14) * bell(y, -41, 17) -
        1.24 * bell(y, -50, 7) * bell(a, 0, 5) -
        1.82 * mouth +
        1.5 * bell(a, 0, 12) * bell(y, -111, 11));
  return [X, Y, Z];
}
function change(pt, n, refine) {
  const warp = (v) => (refine ? refine(...sculpt(...v)) : sculpt(...v));
  const h = 0.025,
    q = warp(pt);
  if (!n) return [q];
  const jac = [];
  for (let i = 0; i < 3; i++) {
    const x = [...pt];
    x[i] += h;
    jac.push(...warp(x).map((v, j) => (v - q[j]) / h));
  }
  const m = new Matrix3().fromArray(jac);
  if (m.determinant() < 0.14) throw Error("Degenerate warp at " + pt);
  return [
    q,
    new Vector3(...n)
      .applyMatrix3(m.invert().transpose())
      .normalize()
      .toArray(),
  ];
}
export function register(g, refine) {
  for (const m of g.json.meshes)
    for (const p of m.primitives) {
      if (p.attributes.JOINTS_0 != null) continue;
      const pos = g.data(p.attributes.POSITION),
        norm = g.data(p.attributes.NORMAL);
      const shapes = (p.targets || []).map((t) => [
        g.data(t.POSITION),
        t.NORMAL == null ? null : g.data(t.NORMAL),
      ]);
      if (m.name.startsWith("Ocular.")) {
        // The legacy polar fan and its first annulus have opposite winding.
        const idx = g.data(p.indices);
        for (let k = 0; k < 216; k += 3)
          [idx[k], idx[k + 1]] = [idx[k + 1], idx[k]];
      }
      for (let k = 0; k < pos.length; k += 3) {
        const read = (v, s = 1) => [v[k] * s, v[k + 1] * s, v[k + 2] * s];
        const a = read(pos, 1000),
          n = read(norm),
          [q, b] = change(a, n, refine);
        for (const [dp, dn] of shapes) {
          if (!read(dp).some(Boolean) && (!dn || !read(dn).some(Boolean)))
            continue;
          const [target, normal] = change(
            a.map((v, i) => v + dp[k + i] * 1000),
            dn && n.map((v, i) => v + dn[k + i]),
            refine,
          );
          for (let i = 0; i < 3; i++) {
            dp[k + i] = (target[i] - q[i]) / 1000;
            if (dn) dn[k + i] = normal[i] - b[i];
          }
        }
        pos.set(
          q.map((v) => v / 1000),
          k,
        );
        norm.set(b, k);
      }
      if (
        m.name.startsWith("Lower lid.") &&
        g.json.materials[p.material].name === "Mulberry"
      ) {
        // The needle ends of the lash share the same tip in every shape.
        // Remove collapsed faces, retaining one endpoint across all channels.
        const ids = g.data(p.indices),
          kept = [];
        for (let i = 0; i < ids.length; i += 3) {
          const tri = Array.from(ids.slice(i, i + 3), (v) =>
            v === 23 || v === 46 ? 0 : v,
          );
          if (new Set(tri).size === 3) kept.push(...tri);
        }
        p.indices = g.add(
          Uint16Array.from(kept, (v) => v - (v > 23) - (v > 46)),
          "SCALAR",
        );
        for (const a of [p.attributes, ...p.targets])
          for (const k of Object.keys(a)) {
            const vector = g.data(a[k]),
              width = vector.length / 69;
            a[k] = g.add(
              vector.filter(
                (_, i) => ![23, 46].includes(Math.floor(i / width)),
              ),
              "VEC" + width,
            );
          }
      }
    }
}
