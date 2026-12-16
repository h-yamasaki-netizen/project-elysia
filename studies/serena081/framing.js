import * as T from "three";
const mix = T.MathUtils.lerp;
const rad = T.MathUtils.degToRad;

// Measure the posed vertices once for each silhouette. Bind-pose boxes include
// hidden props and do not describe the relaxed arms or the hanging train.
export function silhouette(model, pose, memo) {
  const key = pose === "idle" ? "stand" : pose;
  if (memo.has(key)) return memo.get(key);
  model.apply({ pose: key === "A" ? "T" : key, sway: false, hair: true });
  articulate(model, key, 0);
  const box = new T.Box3(),
    p = new T.Vector3();
  let radius = 0;
  for (const part of model.parts) {
    if (!part.visible) continue;
    const geo = part.geometry;
    const seen = new Uint8Array(geo.attributes.position.count);
    for (let i = 0; i < (geo.index?.count ?? seen.length); i++) {
      const idx = geo.index ? geo.index.getX(i) : i;
      if (seen[idx]) continue;
      seen[idx] = 1;
      part.getVertexPosition(idx, p).applyMatrix4(part.matrixWorld);
      box.expandByPoint(p);
      radius = Math.max(radius, p.x * p.x + p.z * p.z);
    }
  }
  const result = {
    height: box.max.y - box.min.y,
    center: (box.max.y + box.min.y) * 0.5,
    radius: Math.sqrt(radius),
  };
  memo.set(key, result);
  return result;
}

export function articulate(model, pose, t) {
  const joint = (n) => model.root.getObjectByName(n);
  if (pose === "A") {
    for (const side of [-1, 1]) {
      const name = side > 0 ? "left" : "right";
      joint(name + "UpperArm").rotation.z = -side * 0.83;
      joint(name + "LowerArm").rotation.z = -side * 0.07;
    }
  }
  if (pose === "idle") {
    const beat = (Math.PI * 2 * t) / 6,
      breath = Math.sin(beat * 2),
      sway = Math.sin(beat);
    joint("chest").rotation.set(0.013 * breath, 0.024 * sway, 0.008 * sway);
    joint("neck").rotation.x = -0.012 * breath;
    joint("head").rotation.set(
      0.008 * Math.cos(beat * 2),
      0.054 * Math.sin(beat - 0.6),
      0.012 * Math.sin(beat + 0.4),
    );
    for (const side of [-1, 1]) {
      const name = side > 0 ? "left" : "right";
      joint(name + "UpperArm").rotation.z += side * 0.017 * breath;
      joint(name + "LowerArm").rotation.y += side * 0.024 * Math.cos(beat * 2);
    }
  }
  model.root.updateMatrixWorld(true);
}

export function frame(camera, s, box, w, h) {
  const pitch = rad(T.MathUtils.clamp(s.pitch, -89.999, 89.999));
  const yaw = rad(s.yaw) * (s.motion === "look" ? 0.4 : 1);
  const ratio = w / h;
  // Bound the horizontal orbit by the largest vertex radius. At high
  // elevations blend in the projected depth, without cropping a T pose.
  const hold =
    box.height * Math.cos(pitch) + 2 * box.radius * Math.abs(Math.sin(pitch));
  const full = 1.12 * Math.max(hold, (2 * box.radius) / ratio, box.height);
  const upper = Math.max(0.82, 0.68 / ratio),
    face = 0.43505 / Math.min(1, ratio);
  const a = T.MathUtils.smootherstep(s.zoom, 0.2, 0.43);
  const b = T.MathUtils.smootherstep(s.zoom, 0.43, 1);
  const y = s.center ?? mix(mix(box.center, 1.446, a), 1.6592168, b);
  const span =
    s.span ??
    (s.zoom <= 0.2
      ? (full * 0.2) / s.zoom
      : s.zoom >= 1
        ? face / s.zoom
        : s.zoom < 0.43
          ? mix(full, upper, a)
          : mix(upper, face, b));
  const top = span / 2,
    left = -top * ratio;
  camera.left = left * (1 + 2 * s.panX);
  camera.right = -left * (1 - 2 * s.panX);
  camera.top = top * (1 + 2 * s.panY);
  camera.bottom = -top * (1 - 2 * s.panY);
  camera.position.set(
    4 * Math.sin(yaw) * Math.cos(pitch),
    y + 4 * Math.sin(pitch),
    4 * Math.cos(yaw) * Math.cos(pitch),
  );
  camera.lookAt(0, y, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return { texel: span / h, y, span };
}
