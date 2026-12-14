import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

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
    vertexColors: old.vertexColors,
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

import { choreography } from "../../assets/animations/motion";
export const unit = 0.23 / 82;
export const files = {
  Master: "./Serena07-Master.glb",
  Game: "./Serena07-Game.glb",
  Legacy: "./Serena06.glb",
};
function fabric(old, legacy) {
  const m = new T.MeshLambertMaterial({ map: old.map, side: T.DoubleSide });
  m.customProgramCacheKey = () => (legacy ? "silk06" : "silk07");
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 base;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nbase=position;",
      );
    s.fragmentShader =
      "varying vec3 base;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
  vec3 al=diffuseColor.rgb;
  float nl=dot(normal,normalize(vec3(-.47,.8,.54)));
  float tile=floor(vMapUv.x*8.)+8.*(3.-floor(vMapUv.y*4.));
  float rim=1.-abs(dot(normal,normalize(vViewPosition)));
  bool hair=${legacy ? "tile>=2. && tile<5." : "tile<5. || tile==24. || tile==25."};
  bool metal=${legacy ? "tile==12." : "tile==6. || tile==15. || tile==23. || tile==27."};
  bool jewel=${legacy ? "tile==15." : "tile==7.||tile==18.||tile==19.||tile==31."};
  float light=.54+.26*smoothstep(-.22,-.06,nl)+.21*smoothstep(.20,.29,nl)+.08*smoothstep(.31,.8,nl);
  vec3 col=al*light*mix(vec3(.76,.70,.98),vec3(1.,1.,1.),smoothstep(.51,1.,light));
  if(hair){
   float line=1.-smoothstep(.08,.29,1.-rim);
   float stripe=fract(vMapUv.x*8.);
   float y=${legacy ? "base.y-1.522" : "base.y-1.75"};
   float crossLight=abs(y+.013*sin(34.*base.x)+.005*cos(stripe*19.)+.006*sin(stripe*38.));
   float crest=1.-smoothstep(.004,.014,crossLight);
   col=mix(al*vec3(.56,.495,.746),al*1.033,.6*smoothstep(-.24,-.075,nl)+.4*smoothstep(.12,.31,nl));
   col+=vec3(.27,.235,.32)*crest*max(.24,nl);
   col=mix(col,vec3(.068,.045,.125),.82*line);
  }else if (metal) col=al*(.91+.37*smoothstep(-.25,.38,nl))+vec3(.55,.432,.31)*pow(max(0.,1.-abs(nl-.42)),12.);
  else if (jewel) col=al*1.23+vec3(.07,.19,.25)*pow(rim,3.);
  else if(${legacy ? "tile<2." : "tile==10."})col=al*(.81+.2*smoothstep(-.4,.3,nl));
  outgoingLight=col+pow(rim,4.)*vec3(.055,.066,.087);
  #include <opaque_fragment>`,
      );
  };
  return m;
}
const cache = new Map();
export function figure(version) {
  if (!cache.has(version)) cache.set(version, model(version));
  return cache.get(version);
}
async function model(version) {
  const gltf = await new GLTFLoader().loadAsync(files[version]),
    root = gltf.scene;
  const legacy = version === "Legacy";
  const parts = [],
    joints = [];
  root.traverse((o) => {
    if (o.isMesh) parts.push(o);
    if (o.isBone) joints.push(o);
  });
  const bone = (k) => root.getObjectByName(k);
  const play = choreography(root, bone, gltf.animations);
  let sampled = false;
  const rest = joints.map((b) => [b, b.quaternion.clone(), b.position.clone()]);
  const shader = new Map();
  for (const o of parts) {
    const skinned = o.isSkinnedMesh;
    const mat = o.material;
    if (!shader.has(mat))
      shader.set(mat, skinned ? fabric(mat, legacy) : toon(mat, false));
    const color = shader.get(mat);
    const edge =
      mat.name === "Porcelain" && version !== "Game"
        ? bind(o, ink, "Contour")
        : null;
    const key = o.name;
    o.frustumCulled = false;
    o.userData = { key, color, edge };
    if (legacy && key.endsWith("Regalia")) {
      const full = o.geometry;
      const body = full.clone();
      const without = [];
      const { index, attributes } = full;
      const sockets = new Set(
        o.skeleton.bones.map((b, i) => (b.name.endsWith("Socket") ? i : -1)),
      );
      for (let j = 0; j < index.count; j += 3) {
        if (!sockets.has(attributes.skinIndex.getX(index.getX(j))))
          without.push(index.getX(j), index.getX(j + 1), index.getX(j + 2));
      }
      body.setIndex(without);
      o.userData.sheath = { full, body };
    }
  }
  root.scale.setScalar(legacy ? 1.14 : 1);
  function apply({
    mode = "color",
    pose = "T",
    expression = "Neutral",
    phase = 0,
    swords = false,
    hair = true,
    sway = true,
    legacyLow = false,
  }) {
    // Flush the mixer's action cache before hand-posing, so a repeated seek
    // to the very same phase rebinds every joint after T/stand.
    if (pose === "T" || pose === "stand") {
      if (sampled) play(0, 0, 0, 0, 0, false, 0, 0, 0, 0, 0);
      sampled = false;
      for (const [b, q, p] of rest) {
        b.quaternion.copy(q);
        b.position.copy(p);
      }
    }
    const run = pose === "run",
      evade = pose === "dodge",
      strike = pose === "strike",
      combat = pose === "guard";
    if (pose !== "T" && pose !== "stand") {
      sampled = true;
      play(
        1 / 60,
        run ? 4 : 0,
        0,
        evade ? 0.1 : 0,
        0,
        false,
        strike || combat ? 0.01 : 0,
        0,
        1,
        0,
        combat ? 0.025 : phase,
      );
    }
    const cycle = phase * Math.PI * 2;
    for (const s of [-1, 1]) {
      const h = s === 1 ? "left" : "right",
        j = (k) => bone(h + k);
      if (pose === "stand") {
        j("UpperArm").rotation.set(-0.06, 0, -s * 1.29);
        j("LowerArm").rotation.set(0.02, -s * 0.21, -s * 0.185);
        j("Hand").rotation.set(0.01, 0, s * 0.11);
        j("UpperLeg").rotation.set(0.01, -s * 0.083, s * 0.106);
        j("Foot").rotation.set(-0.01, 0, -s * 0.106);
        for (const f of ["Index", "Middle", "Ring", "Little"])
          j(f + "Proximal").rotation.z = -s * 0.22;
        bone("chest").rotation.x = 0.012 * Math.sin(cycle);
      }
      const wave = Math.sin(cycle + s * 0.55),
        f = run
          ? 0.8
          : evade
            ? Math.sin(phase * Math.PI)
            : strike
              ? Math.sin(phase * Math.PI)
              : 0;
      const amp = sway && pose !== "T" ? 1 : 0;
      j("Locks").rotation.set(
        amp * (0.21 * f + 0.046 * wave),
        0,
        s * amp * (0.069 * f + 0.024 * wave),
      );
      j("Ends").rotation.set(
        amp * (0.23 * f + 0.09 * Math.sin(cycle - 0.8)),
        0,
        s * amp * 0.058 * wave,
      );
      j("Ribbon").rotation.set(
        amp * (0.6 * f + 0.06 * wave),
        0.06 * s * f,
        s * amp * (0.017 + 0.021 * wave),
      );
      if (!legacy) {
        j("Train").rotation.set(
          amp * (0.33 * f + 0.13 * Math.sin(cycle - 1.1)),
          0,
          s * amp * 0.045 * wave,
        );
        j("Temple").rotation.set(
          amp * (-0.1 * f + 0.05 * wave),
          0,
          s * amp * 0.09 * wave,
        );
        j("Tassel").rotation.set(amp * 0.16 * wave, 0, s * amp * 0.18 * wave);
        j("Counter").rotation.x = Math.max(0, j("UpperLeg").rotation.x * 0.8);
      }
      j("Pleat").rotation.x = Math.min(0, j("UpperLeg").rotation.x * 0.78);
      if (!sway) {
        for (const key of [
          "Locks",
          "Ends",
          "Tassel",
          "Temple",
          "Train",
          "Ribbon",
        ])
          j(key)?.rotation.set(0, 0, 0);
      }
      if (pose !== "T") {
        const t =
          strike && s < 0
            ? T.MathUtils.smoothstep(phase, 0.04, 0.28) *
              (1 - T.MathUtils.smoothstep(phase, 0.61, 0.98))
            : 0;
        j("Socket").rotation.set(
          -0.53 * (1 - t),
          0,
          -s * (0.64 + 0.9 * t),
          "ZXY",
        );
      }
    }
    for (const o of parts) {
      const { key, color, edge } = o.userData;
      o.visible = legacy
        ? key.startsWith(legacyLow ? "L_" : "H_") &&
          (!key.endsWith("Cascade") || hair)
        : (!/^Hair_|^Aster/.test(key) || hair) &&
          (!/^Twin/.test(key) || swords);
      if (o.userData.sheath)
        o.geometry = swords ? o.userData.sheath.full : o.userData.sheath.body;
      o.material = mode === "wire" ? wire : mode === "clay" ? clay : color;
      if (edge) edge.visible = mode === "color";
      for (const [k, id] of Object.entries(o.morphTargetDictionary || {}))
        o.morphTargetInfluences[id] = k.startsWith(expression) ? 1 : 0;
    }
    root.updateMatrixWorld(true);
  }
  return { root, apply, parts, joints };
}
