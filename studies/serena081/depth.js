// _SILK.w is a UNORM8 measure from the posterior support in the bind pose.
// Blender 4.3 cannot reliably import mixed-size custom attributes together.
export const depthScale = 0.128; // metres per normalized unit
export const bakedFraction = 0.2;
const poses = new WeakMap();

// Absolute from the GLB, never from the last slider position. The outline
// and the skinned surface share one geometry. No animation or bone resets.
export function setDepth(model, fraction = bakedFraction) {
  let entry = poses.get(model);
  if (!entry) {
    const hair = new Map();
    for (const part of model.parts) {
      const { geometry } = part;
      if (!/^Hair_/.test(part.userData.key) || !geometry.attributes._silk)
        continue;
      hair.set(geometry, null);
    }
    entry = { fraction: bakedFraction, hair };
    poses.set(model, entry);
  }
  if (entry.fraction === fraction) return;
  for (const [geometry, rest] of entry.hair) {
    const { position, _silk } = geometry.attributes;
    const base = rest || position.array.filter((_, i) => i % 3 === 2);
    if (!rest) entry.hair.set(geometry, base);
    let changed = false;
    for (let i = 0; i < position.count; i++) {
      const width = _silk.getW(i) * depthScale;
      if (width === 0) continue;
      position.setZ(i, base[i] + (fraction - bakedFraction) * width);
      changed = true;
    }
    if (changed) {
      position.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    }
  }
  entry.fraction = fraction;
}
