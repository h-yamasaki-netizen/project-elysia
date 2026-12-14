import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export const span = (0.23 * 404) / 334;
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
function toon(old, original) {
  const skin = /Porcelain|Anthelix/.test(old.name);
  const eyes = /Lagoon|Prism|Catchlight|Sclera/.test(old.name);
  const m = new T.MeshLambertMaterial({
    map: old.map,
    color: old.color,
    side: T.DoubleSide,
  });
  m.name = old.name;
  m.customProgramCacheKey = () =>
    String(original) + (skin ? "skin" : eyes ? "eye" : "detail");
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

     ${original ? "" : "shadow = mix(shadow, vec3(1.0), 0.34);"}
     vec3 rgb=albedo*shadow + vec3(.064,.066,.078)*pow(sideLight,3.);
     outgoingLight=rgb;`
       : eyes
         ? original
           ? "outgoingLight=albedo*1.045;"
           : "outgoingLight=albedo*.983;"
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
 // Ease the inverted hull over the orbital ridge to avoid a second
 // contour through the far brow. Uses object coordinates in every view.
 float orbital=(1.-smoothstep(.018,.045,abs(position.x)))*(1.-smoothstep(.022,.047,abs(position.y+.012)))*smoothstep(.022,.054,position.z);
 orbital*=smoothstep(.002,.014,abs(position.x));
 transformed+=normalize(normal)*.000858*mix(1.,.10,orbital);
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

async function buildNew(path) {
  const gltf = await new GLTFLoader().loadAsync(path);
  const group = gltf.scene;
  const nodes = [];
  group.traverse((o) => {
    if (o.isMesh) nodes.push(o);
  });
  for (const o of nodes) {
    const color = toon(o.material, false);
    const before = toon(o.material, true);
    const edge = color.name === "Porcelain" ? bind(o, ink, "Contour") : null;
    const lines = bind(o, wire, "Edges");
    // A depth-tested, unlit material pass on the real meshes. White lid
    // reflections belong to the iris. The eyelid crease is not an eyelash.
    const kind = /Lagoon|Prism|Catchlight/.test(color.name)
      ? "iris"
      : color.name === "Sclera"
        ? "white"
        : color.name === "Aubergine"
          ? "lash"
          : /Brows/.test(o.parent.name + " " + o.name)
            ? "brow"
            : "other";
    const parts = new T.MeshBasicMaterial({
      color: {
        iris: 0x00ffff,
        white: 0xffffff,
        lash: 0xff0066,
        brow: 0xffcc00,
        other: 0x000000,
      }[kind],
      side: T.DoubleSide,
      toneMapped: false,
    });
    o.userData = { color, edge, lines, before, parts, kind };
  }
  return {
    group,
    display(mode) {
      for (const o of nodes) {
        const { color, edge, lines, before, parts, kind } = o.userData;
        o.visible = mode !== "disc" || kind === "iris";
        o.material =
          mode === "parts" || mode === "disc"
            ? parts
            : mode === "clay"
              ? clay
              : mode === "wire"
                ? matte
                : mode === "before"
                  ? before
                  : color;
        if (edge) edge.visible = mode === "color" || mode === "before";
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
export const files = {
  "061": "./SerenaHead.glb",
  A: "./Serena-A.glb",
  B: "./Serena-B.glb",
  C: "./Serena-C.glb",
};
const cache = new Map();
export function load(version) {
  if (!cache.has(version))
    cache.set(
      version,
      buildNew(files[version]).catch((error) => {
        cache.delete(version);
        throw error;
      }),
    );
  return cache.get(version);
}
