import * as T from "three";
// Restrict the index buffer to the selected side for inspection. The sword,
// fingers and wrist still use the original skin, material and sampled motion.
const cuts = new WeakMap();
function isolate(mesh, side) {
  if (!cuts.has(mesh)) cuts.set(mesh, { all: mesh.geometry });
  const cache = cuts.get(mesh);
  if (!side) return cache.all;
  if (Object.hasOwn(cache, side)) return cache[side];
  const { index, attributes } = cache.all;
  const match = new RegExp(
    "^" + side + "(LowerArm|Hand|Index|Middle|Ring|Little|Thumb|Socket)",
  );
  const group = mesh.skeleton.bones.map((b) => match.test(b.name));
  const selected = new Uint8Array(attributes.position.count);
  for (let i = 0; i < selected.length; ++i) {
    for (let c = 0; c < 4; ++c)
      if (
        group[attributes.skinIndex.getComponent(i, c)] &&
        attributes.skinWeight.getComponent(i, c) > 0.025
      ) {
        selected[i] = 1;
        break;
      }
  }
  const indices = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    if (selected[a] || selected[b] || selected[c]) indices.push(a, b, c);
  }
  if (!indices.length) return (cache[side] = null);
  const g = new T.BufferGeometry();
  for (const [k, a] of Object.entries(attributes)) g.setAttribute(k, a);
  g.setIndex(indices);
  return (cache[side] = g);
}
export function handDetail(model, view) {
  const side = ["right", "left"].includes(view) ? view : null;
  for (const item of model.parts) {
    if (!item.isSkinnedMesh) {
      if (side) item.visible = false;
      continue;
    }
    const g = isolate(item, side);
    if (g) item.geometry = g;
    else item.visible = false;
  }
}
