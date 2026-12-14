import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export const span = (0.23 * 330) / 279;
const clay = new T.MeshStandardMaterial({
  color: 0xe4dbe0,
  roughness: 0.89,
  side: T.DoubleSide,
});
const wire = new T.MeshBasicMaterial({
  wireframe: true,
  color: 0x363148,
  side: T.DoubleSide,
});
const matte = new T.MeshBasicMaterial({
  color: 0xf3ede4,
  polygonOffset: true,
  polygonOffsetFactor: 2,
  polygonOffsetUnits: 2,
  side: T.DoubleSide,
});
function toon(old) {
  const skin = /Porcelain|Anthelix/.test(old.name);
  const eyes = /Lagoon|Prism|Catchlight|Sclera/.test(old.name);
  const m = new T.MeshLambertMaterial({
    map: old.map,
    color: old.color,
    side: T.DoubleSide,
  });
  m.name = old.name;
  m.customProgramCacheKey = () => (skin ? "skin" : eyes ? "eye" : "detail");
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
   vec3 albedo=diffuseColor.rgb;
   float light=dot(normal,normalize(vec3(-.47,.8,.54)));
   float sideLight=1.-abs(dot(normal,normalize(vViewPosition)));
   ${
     skin
       ? `
     float t=.47*smoothstep(-.37,-.056,light)+.23*smoothstep(-.14,.37,light)+.30*smoothstep(-.28,.84,light);
     vec3 shadow=mix(vec3(.822,.64,.637),vec3(1.015,1.004,.991),t);

     vec3 rgb=albedo*shadow + vec3(.064,.066,.078)*pow(sideLight,3.);
     outgoingLight=rgb;`
       : eyes
         ? "outgoingLight=albedo*1.045;"
         : "outgoingLight=albedo*(.93+.08*smoothstep(-.5,.52,light));"
   }
   #include <opaque_fragment>`,
    );
  };
  return m;
}
function outline() {
  const m = new T.MeshBasicMaterial({ color: 0x815652, side: T.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      "#include <project_vertex>",
      `
 transformed+=normalize(normal)*.000858;
 #include <project_vertex>`,
    );
  };
  m.polygonOffset = true;
  m.polygonOffsetFactor = 1;
  m.polygonOffsetUnits = 1;
  return m;
}
const ink = outline();
function bind(o, material, name) {
  const mesh = new T.Mesh(o.geometry, material);
  mesh.morphTargetInfluences = o.morphTargetInfluences;
  mesh.morphTargetDictionary = o.morphTargetDictionary;
  mesh.name = name;
  mesh.renderOrder = 1;
  o.add(mesh);
  return mesh;
}

async function buildNew() {
  const gltf = await new GLTFLoader().loadAsync("./SerenaHead.glb");
  const group = gltf.scene;
  const nodes = [];
  group.traverse((o) => {
    if (o.isMesh) nodes.push(o);
  });
  for (const o of nodes) {
    const color = toon(o.material);
    const edge = color.name === "Porcelain" ? bind(o, ink, "Contour") : null;
    const lines = bind(o, wire, "Edges");
    o.userData = { color, edge, lines };
  }
  return {
    group,
    display(mode) {
      for (const o of nodes) {
        const { color, edge, lines } = o.userData;
        o.material = mode === "clay" ? clay : mode === "wire" ? matte : color;
        if (edge) edge.visible = mode === "color";
        lines.visible = mode === "wire";
      }
    },
    animate(pose, w, gaze) {
      for (const m of nodes) {
        for (const [key, id] of Object.entries(m.morphTargetDictionary || {})) {
          m.morphTargetInfluences[id] = key.startsWith(pose)
            ? w
            : key === "GazeLeft"
              ? Math.max(0, -gaze)
              : key === "GazeRight"
                ? Math.max(0, gaze)
                : 0;
        }
      }
    },
  };
}
async function baseline(version) {
  const vrm = version === "052";
  const { hero } = await (vrm
    ? import("@previous/src/hero.ts")
    : import("@current/src/hero.ts"));
  const scene = new T.Scene(),
    actor = hero(scene);
  actor.animate(0, 0, 0, 0, 0, false, 0, 0, 0, 0, 0);
  scene.updateMatrixWorld(true);
  const grouped = new T.Group(),
    align = new T.Group();
  grouped.add(align);
  align.add(actor.root);
  // Remove the idle neck rotation and align the visible head's vertical extent.
  align.quaternion.copy(actor.gaze()).invert();
  grouped.updateMatrixWorld(true);
  const pieces = [],
    bounds = new T.Box3(),
    point = new T.Vector3();
  actor.root.traverse((o) => {
    if (!o.isMesh) return;
    const orig = o.material;
    const names = (Array.isArray(orig) ? orig : [orig]).map((m) => m.name);
    o.visible =
      !!o.isSkinnedMesh &&
      (vrm ? names.some((n) => /Face|Eye/.test(n)) : o.name === "H_Visage");
    if (!o.visible) return;
    pieces.push({ o, orig });
    for (let i = 0; i < o.geometry.attributes.position.count; i++) {
      o.getVertexPosition(i, point);
      point.applyMatrix4(o.matrixWorld);
      bounds.expandByPoint(point);
    }
  });
  if (!pieces.length) throw Error("旧版の顔を特定できませんでした");
  const scale = 0.23 / (bounds.max.y - bounds.min.y);
  align.position.copy(bounds.getCenter(point)).multiplyScalar(-1);
  grouped.scale.setScalar(scale);
  return {
    group: grouped,
    animate() {},
    display(mode) {
      for (const { o, orig } of pieces) {
        o.material = mode === "clay" ? clay : mode === "wire" ? wire : orig;
      }
    },
  };
}
const cache = {};
export function load(v) {
  return (cache[v] ??= (v === "061" ? buildNew() : baseline(v)).catch((e) => {
    delete cache[v];
    throw e;
  }));
}
