import * as T from "three";
import { vesper } from "./vesper";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { V, pi, scene, time, quality, camera } from "../../src/render";
const star = (
  (await new GLTFLoader().loadAsync("/star.gltf")).scene.children[0] as T.Mesh
).geometry;
star.computeVertexNormals();
const gradient = new T.DataTexture(
  new Uint8Array([64, 132, 195, 220]),
  4,
  1,
  T.RedFormat,
);
gradient.needsUpdate = true;
gradient.magFilter = gradient.minFilter = T.NearestFilter;
const toon = new T.MeshToonMaterial({
  vertexColors: true,
  gradientMap: gradient,
  side: T.DoubleSide,
});
const ink = new T.ShaderMaterial({
  side: T.BackSide,
  vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.004,1.);}`,
  fragmentShader: "void main(){gl_FragColor=vec4(.09,.075,.19,1.);}",
});
const navy = 0x171331,
  gold = 0xf1af51,
  white = 0xfff1ce;
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
// Bake rigid decorations together per joint
const parts = new Map<T.Group, T.BufferGeometry[]>();
function part(
  g: T.Group,
  geo: T.BufferGeometry,
  c: number,
  x: number,
  y: number,
  z: number,
  w = 1,
  h = w,
  d = w,
  rz = 0,
  rx = 0,
  ry = 0,
) {
  let b = geo.index ? geo.toNonIndexed() : geo.clone();
  b.deleteAttribute("uv");
  b.scale(w, h, d);
  b.rotateX(rx);
  b.rotateZ(rz);
  b.rotateY(ry);
  b.translate(x, y, z);
  const count = b.attributes.position.count,
    col = new T.Color(c),
    arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) col.toArray(arr, i * 3);
  b.setAttribute("color", new T.BufferAttribute(arr, 3));
  if (!parts.has(g)) parts.set(g, []);
  parts.get(g)!.push(b);
}
function bake() {
  for (const [g, list] of parts) {
    const geo = mergeGeometries(list),
      m = new T.Mesh(geo, toon);
    m.castShadow = true;
    g.add(m, new T.Mesh(geo, ink));
  }
  parts.clear();
}
// Profiled shell, swept horns and individual articulated feather fans.
function shell(fn: (a: number, t: number) => number[], cols = 20, rows = 12) {
  const geo = new T.BufferGeometry(),
    pos: number[] = [],
    idx: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      pos.push(...fn((i / cols) * pi * 2, j / rows));
      const k = j * (cols + 1) + i;
      if (i && j)
        idx.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1);
    }
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
const { cos, sin } = Math;
const helm = shell((a, t) => {
  const r = sin(pi * t) ** 0.65 * (0.31 + 0.21 * t);
  return [
    r * cos(a),
    0.46 + 0.91 * t + 0.06 * sin(a * 5) * r,
    r * sin(a) * (0.86 + 0.19 * t),
  ];
});
const lens = shell(
  (a, t) => [cos(a) * sin(pi * t), t * 2 - 1, sin(a) * sin(pi * t) * 0.68],
  12,
  6,
);
const barb = shell(
  (a, t) => [
    cos(a) * (0.12 * (1 - t) ** 0.74) + 0.18 * t * t,
    t * 0.59,
    sin(a) * 0.14 * (1 - t) + 0.19 * t * t,
  ],
  9,
  9,
);
const feather = shell(
  (a, t) => [
    t,
    0.149 * cos(a) * sin(t * pi) ** 0.61 + 0.32 * t * t,
    0.059 * sin(a) * sin(t * pi) - 0.08 * sin(t * 4),
  ],
  8,
  12,
);
export function enemyModel(type: number) {
  const root = group(scene),
    chest = group(root),
    boss = type === 2;
  const color = [0x993254, 0x344ea1, 0x4b2977][type],
    glow = [0xff824a, 0x47eaff, 0xffb83b][type];
  root.scale.setScalar([0.88, 0.94, 1.92][type]);
  const warn = new T.Mesh(
    new T.RingGeometry(0.9, 1, 64, 3),
    new T.MeshBasicMaterial({
      color: 0xff4332,
      transparent: true,
      opacity: 0.85,
      side: T.DoubleSide,
    }),
  );
  warn.rotation.x = -pi / 2;
  scene.add(warn);
  warn.visible = false;
  if (type === 0) {
    const update = vesper(root);
    return {
      root,
      warn,
      pose: (_phase: number, hit: boolean, down: boolean, _recoil = 0) =>
        update(down ? "down" : hit ? "hurt" : "idle", 0, 1, 0),
      update,
    };
  }
  part(chest, helm, navy, 0, 0, 0);
  part(chest, helm, color, 0, 0.31, 0.032, 1.21, 0.87, 1.19);
  part(chest, star, gold, 0, 1.217, -0.461, 0.162);
  part(chest, star, glow, 0, 1.217, -0.501, 0.093);
  part(chest, star, glow, 0, 0.616, -0.359, 0.164);
  const wings = [-1, 1].map((s) => {
    part(
      chest,
      lens,
      glow,
      s * 0.149,
      0.92,
      -0.353,
      0.13,
      0.04,
      0.05,
      s * 0.4,
      0,
      -s * 0.24,
    );
    part(chest, lens, white, s * 0.142, 0.927, -0.382, 0.025, 0.044, 0.023);
    part(
      chest,
      barb,
      boss ? gold : white,
      s * 0.32,
      1.19,
      0.03,
      s,
      1,
      1,
      -s * 0.4,
    );
    part(
      chest,
      barb,
      color,
      s * 0.331,
      1.191,
      0.023,
      s * 0.98,
      0.52,
      1,
      -s * 0.45,
    );
    for (let i = 0; i < 3; i++)
      part(
        chest,
        feather,
        i === 0 ? gold : color,
        s * 0.19,
        1.036 - i * 0.105,
        -0.26,
        0.46 * s,
        0.52,
        0.98,
        -s * (0.18 + 0.31 * i),
      );
    const wing = group(chest, s * 0.39, 0.9, 0);
    const count = boss ? 8 : type === 1 ? 5 : 4;
    for (let j = 0; j < count; j++) {
      const a =
        s * (0.84 - j * (boss ? 0.264 : 0.34) - (type === 0 ? 0.94 : 0));
      const l = (1 - 0.054 * j) * (type === 0 ? 0.71 : 1.21);
      part(wing, feather, j % 2 ? color : navy, 0, 0, 0.04 * j, s * l, 1, 1, a);
      part(
        wing,
        feather,
        j % 2 ? gold : glow,
        0,
        0,
        0.04 * j - 0.048,
        s * l * 0.89,
        0.77,
        0.6,
        a + 0.055 * s,
      );
    }
    part(wing, star, gold, s * 0.135, 0, -0.161, 0.143);
    if (boss)
      for (let j = 0; j < 3; j++)
        part(
          wing,
          barb,
          gold,
          s * 0.09,
          0.14,
          0.1,
          s * 0.61,
          1.25,
          0.91,
          -s * (j * 0.32 + 0.33),
        );
    return wing;
  });
  bake();
  const flash = new T.MeshBasicMaterial({
    color: 0xffbf85,
    side: T.DoubleSide,
    vertexColors: true,
  });
  flash.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "outgoingLight+=vec3(.53,.17,.052);\n#include <opaque_fragment>",
    );
  };
  return {
    root,
    warn,
    pose: (phase: number, hit: boolean, down: boolean, recoil = 0) => {
      chest.traverse((o) => {
        if (o instanceof T.Mesh && o.material === ink)
          o.visible =
            quality > 0 ||
            root.position.distanceToSquared(camera.position) < 144;
        if (o instanceof T.Mesh && o.material !== ink)
          o.material = hit && recoil > 0.68 ? flash : toon;
      });
      chest.position.y =
        0.27 + 0.091 * Math.sin(time.value * 3 + type) - Number(down) * 0.43;
      chest.rotation.x = hit ? -0.38 * recoil : phase * 0.49;
      chest.rotation.z = down ? 1.25 : -0.18 * recoil;
      wings.forEach(
        (w, i) =>
          (w.rotation.z =
            (i ? 1 : -1) * (0.22 * Math.sin(time.value * 5) + phase)),
      );
    },
  };
}
