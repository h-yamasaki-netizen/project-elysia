// Keep original weighted vertices and all morph targets on the face. For
// the body restrict contractions to within UV islands and copy each
// surviving vertex's complete skinning tuple. No resampling the face atlas.
import { MeshoptSimplifier as simplify } from "meshoptimizer";
export async function optimize(g) {
  await simplify.ready;
  const report = {};
  const budgets = {
    Anatomy: 0.42,
    Capelet: 0.55,
    Corset: 0.72,
    Filigree: 0.56,
    Taffeta: 0.6,
    Twin_Stars: 0.65,
    Aster_Wings: 0.7,
  };
  for (const m of g.json.meshes) {
    const fraction = budgets[m.name];
    if (!fraction) continue;
    for (const p of m.primitives) {
      if (p.targets) continue;
      const pos = g.data(p.attributes.POSITION),
        nor = g.data(p.attributes.NORMAL),
        src = g.data(p.indices);
      const [tri, error] = simplify.simplifyWithAttributes(
        Uint32Array.from(src),
        pos,
        3,
        nor,
        3,
        [0.009, 0.009, 0.009],
        null,
        Math.floor((src.length / 3) * fraction) * 3,
        0.003,
        ["LockBorder"],
      );
      const [remap, n] = simplify.compactMesh(tri);
      if (tri.length === src.length) continue;
      report[m.name] = {
        source: src.length / 3,
        triangles: tri.length / 3,
        error,
      };
      for (const [k, id] of Object.entries(p.attributes)) {
        const att = g.json.accessors[id],
          old = g.data(id),
          dims = old.length / att.count;
        const a = new old.constructor(dims * n);
        for (let i = 0; i < att.count; i++)
          if (remap[i] < n)
            a.set(old.subarray(i * dims, (i + 1) * dims), remap[i] * dims);
        p.attributes[k] = g.add(a, att.type, att.normalized);
      }
      p.indices = g.add(n < 65536 ? Uint16Array.from(tri) : tri, "SCALAR");
    }
  }
  return report;
}
