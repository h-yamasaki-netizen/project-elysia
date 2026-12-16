// Temple hair is tucked behind the clasp. Coordinates in the head bind
// frame. Blend through 3 cm of roots, preserving inner layers at the scalp.
import { MathUtils } from "three";
import { sampleSection } from "./sections.mjs";
export function tuck(g) {
  const fade = MathUtils.smoothstep;
  for (const m of g.json.meshes) {
    if (!/^Hair_/.test(m.name)) continue;
    for (const p of m.primitives) {
      const v = g.data(p.attributes.POSITION);
      for (let i = 0; i < v.length; i += 3) {
        const x = Math.abs(v[i] * 1000),
          y = v[i + 1] * 1000 - 1755,
          z = v[i + 2] * 1000;
        const side = fade(z, -29, 8) * (1 - fade(z, 34, 63));
        const cuff = fade(y, -43, -12) * (1 - fade(y, 25, 62));
        if (!cuff || !side || x < 70) continue;
        const [, w, d, c, front, rear, left, right] = sampleSection(y + 1755);
        const scalp =
          0.5 *
          w *
          Math.max(
            0,
            1 -
              Math.abs(((z - c) * 2) / Math.max(d, 0.01)) **
                (2 / (z > c ? front : rear)),
          ) **
            ((v[i] > 0 ? left : right) * 0.5);
        const base = Math.max(72 + 6 * (1 - fade(z, 2, 33)), scalp + 2.5);
        v[i] -=
          Math.sign(v[i]) * Math.max(0, x - base) * 0.6 * cuff * side * 0.001;
      }
      g.normals(p);
    }
  }
}
