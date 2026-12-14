import * as faceMod from "./faceB.js";
import { suit } from "./costume.js";
import * as T from "three";

// All masks use bind-pose coordinates or atlas UV. No per-frame texture uploads.
const declarations = `
varying vec3 vRest;
varying vec2 vSilk;
uniform vec3 keyDirection;
uniform vec3 headLight;
uniform int outputLayer;
uniform float inkWeight;
uniform bool coutureB;
uniform float hairPresent;
float band(float threshold, float width, float x) {
  return smoothstep(threshold - width, threshold + width, x);
}
float oval(vec2 p,vec2 r) {
  vec2 t=p/r;
  return 1.-smoothstep(.2,1.,dot(t,t));
}
`;
const atlas = `
  vec2 grid = vec2(vMapUv.x, 1.-vMapUv.y)*vec2(8.,4.);
  float tile = floor(grid.x)+8.*floor(grid.y);
  vec2 uv = clamp((fract(grid)-.021)/.958,0.,1.);
  float u=uv.x, v=uv.y;
  float lit = band(.09,.065,nl);
  float accent = band(.68,.08,nl);
  shade=.32+.51*lit+.17*accent;
  float edge = (1.-smoothstep(.05,.23,facing))*inkWeight;
  if(tile < 4.){
    // Sheet 03: separate long planar lights from occluded lavender folds.
    float seed=vSilk.y, cover=vSilk.x;
    float depth=band(.57,.25,cover);
    float y=vRest.y;
    float crown=smoothstep(1.62,1.775,y);
    float fall=smoothstep(.64,.97,v);
    float part=abs(u-.50);
    float sweep=sin(8.8*v+seed*6.+tile*.8)*.05;
    float wing=band(.355,.042,part+sweep);
    float bias=(tile==1.?-.18:tile==3.?-.062:tile==2.?.053:0.);
    float light=.145+.205*nl+.09*fall+.15*crown-.245*depth
                 -.109*wing+.042*sin(12.*v+seed*5.)+bias;
    float plane=band(.10,.034,light);
    float crest=band(.318,.044,light);
    shade=clamp(.34+.46*plane+.2*crest-.30*depth,.04,1.);
    vec3 lavender=vec3(.789,.725,.9);
    vec3 low=vec3(.605,.513,.75);
    vec3 base=tile==1.?low:tile==2.?vec3(.875,.84,.972):tile==3.?vec3(.726,.653,.855):lavender;
    vec3 stroked=clamp(pigment-base,vec3(-.32),vec3(.25));
    vec3 litHair=mix(low,lavender,plane)+stroked*.81;
    litHair+=vec3(.044,.047,.049)*crest;
    litHair+=vec3(.021,.018,.022)*bias*5.;
    litHair-=vec3(.120,.118,.113)*depth;
    litHair+=vec3(.023,.022,.021)*fall;
    // Broad pearl dabs, in the space of the model instead of a screen reflection.
    float x=u+.023*sin(v*3.+tile)+seed*1.33;
    float hand=.5+.5*cos(16.*x+1.12*sin(24.*x));
    float micro=sin(42.*x+seed*13.)+.43*sin(76.*x+tile);
    float arc=1.781-.008*sin(31.*vRest.x+1.45)+.018*abs(vRest.x*5.)+.010*(seed-.45);
    float wave=y-arc+.003*sin(x*13.+seed*7.)+.0026*micro;
    float width=.0037+.005*hand+.0012*micro;
    float bandlight=1.-band(width,.0019,abs(wave));
    float paper=smoothstep(.07,.31,light)*smoothstep(.02,.34,facing);
    float lobe=band(.38,.32,hand+.28*micro);
    float shine=bandlight*(.19+.44*lobe);
    shine+=.18*(1.-smoothstep(.0,.029,abs(wave)));
    shine+=.27*(1.-band(.0018,.0013,abs(wave+.013)))*lobe;
    float brushed=clamp(paper*shine,0.,.95);
    litHair=mix(litHair,vec3(.994,.975,1.),brushed);
    float outline=(1.-smoothstep(.26,.58,pigment.r))*inkWeight;
    // Scale packed-edge ink in texture space to keep a fine outline
    // on narrow bends. Exclude barely sampled sub-pixel strands.
    float du=clamp(fwidth(u),.0007,.32);
    float widthUV=.008+min(.04,du*.61);
    float border=1.-smoothstep(widthUV*.3,widthUV+.54*du,min(u,1.-u));
    float weight=inkWeight*(1.-.75*smoothstep(.065,.295,du));
    float line=max(.59*edge,max(.60*outline,.87*border*weight));
    ink=mix(litHair,vec3(.236,.164,.343),line);
 }`;
const face = `
  // Signed distance to an art-directed cheek boundary in head space.
  // Lighting is transformed into head space separately from the camera.
  vec3 p=vRest*1000.;
  float cheek=abs(p.x);
  float front=smoothstep(25.,64.,p.z);
  float d=sign(headLight.x)*p.x+77.-50.*abs(headLight.x)
          +27.*headLight.z-abs(p.y+32.)*.26;
  float sideShadow=(1.-band(0.,2.6,d))*front;
  float fringeY=min(14.,cheek*.48)-8.-17.*(1.-smoothstep(0.,17.,abs(p.x-13.)));
  float fringe=band(fringeY,2.,p.y)*front;
  float lid=oval(vec2(cheek-32.,p.y+8.),vec2(24.,9.))*front;
  float jaw=1.-band(-107.,2.,p.y);
  float shadow=max(max(hairPresent*fringe*.71,sideShadow*.9),max(lid*.44,jaw*.26));
  shade=1.-shadow;
  // Keep the fine painted marks, reduce baked pink modelling around the nose.
  vec3 skin=mix(pigment,vec3(1.,.918,.867),.73*front);
  float cheekTint=oval(vec2(cheek-43.,p.y+34.),vec2(25.,13.))*front;
  skin=mix(skin,vec3(1.,.699,.663),cheekTint*.128);
  skin*=mix(vec3(1.),vec3(.984,.788,.774),shadow);
  float nose=oval(p.xy-vec2(.8,-51.),vec2(1.,3.35))*front;
  float lip=oval(p.xy-vec2(0.,-82.),vec2(6.,1.4))*front;
  ink=mix(skin,vec3(.724,.393,.344),.49*nose+.16*lip);
`;
const iris = `
  float bright=smoothstep(.005,.023,-vRest.y);
  shade=.25+.75*bright;
  float catchlight=smoothstep(.65,.95,pigment.r);
  vec3 lagoon=pigment*mix(vec3(.43,.53,.74),vec3(.78,1.048,1.104),bright);
  ink=mix(lagoon,pigment,catchlight);
`;
const detail = `
  shade=.89+.11*band(0.,.06,nl);
  ink=pigment*mix(vec3(.84,.82,.91),vec3(1.),smoothstep(.2,.82,pigment.g));
`;

function paint(old, skinned, uniforms, variant) {
  const body = skinned
    ? "atlas"
    : old.name === "Porcelain"
      ? "face"
      : old.name === "Lagoon"
        ? "iris"
        : "detail";
  const snippet = {
    atlas: atlas + suit,
    face,
    iris,
    detail,
    ...(variant === "B" ? faceMod : {}),
  }[body];
  const m = new T.MeshLambertMaterial({
    map: old.map,
    color: old.color,
    vertexColors: old.vertexColors,
    side: T.DoubleSide,
  });
  m.defaultAttributeValues = { _silk: [0.45, 0.51, 0, 1] };
  m.name = old.name;
  if (skinned && m.map) m.map.anisotropy = 4;
  m.customProgramCacheKey = () => "serena073-" + variant + body;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader =
      "attribute vec4 _silk; varying vec2 vSilk; varying vec3 vRest;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvRest=position; vSilk=_silk.xy;",
      );
    s.fragmentShader =
      declarations +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 pigment=sRGBTransferOETF(vec4(diffuseColor.rgb,1.)).rgb;
      float nl=dot(normal,keyDirection);
      float facing=abs(dot(normal,isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition)));
      float shade=1.;
      vec3 ink=pigment;
      ${snippet}
      if(outputLayer==1) outgoingLight=diffuseColor.rgb;
      else if(outputLayer==2) outgoingLight=vec3(shade);
      else outgoingLight=sRGBTransferEOTF(vec4(clamp(ink,0.,1.),1.)).rgb;
      #include <opaque_fragment>`,
      );
  };
  return m;
}

function faceEdge(part, width) {
  const material = new T.MeshBasicMaterial({
    color: 0x874f4b,
    side: T.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms.width = width;
    s.vertexShader =
      "uniform float width;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `
      float eye=(1.-smoothstep(.018,.045,abs(position.x)))*(1.-smoothstep(.022,.047,abs(position.y+.012)))*smoothstep(.022,.054,position.z);
      eye*=smoothstep(.002,.014,abs(position.x));
      // Keep the silhouette in profile, but suppress the inside of the nose
      // and the fold down to the mouth in a three-quarter view.
      float profile=smoothstep(.76,.95,abs(modelViewMatrix[0].z));
      float midFace=(1.-smoothstep(.016,.033,abs(position.x)))
                   *smoothstep(-.098,-.083,position.y)*smoothstep(.061,.084,position.z);
      float widthScale=mix(1.,.10,eye)*mix(1.,.005,midFace*(1.-profile));
      transformed+=normalize(normal)*width*widthScale;
      #include <project_vertex>`,
      );
  };
  const edge = new T.Mesh(part.geometry, material);
  edge.morphTargetInfluences = part.morphTargetInfluences;
  edge.morphTargetDictionary = part.morphTargetDictionary;
  edge.name = "v073-Jaw";
  edge.frustumCulled = false;
  part.add(edge);
  return edge;
}

export function style(model, variant) {
  const uniforms = {
    hairPresent: { value: 1 },
    coutureB: { value: variant === "B" },
    keyDirection: { value: new T.Vector3() },
    headLight: { value: new T.Vector3() },
    outputLayer: { value: 0 },
    inkWeight: { value: 1 },
  };
  const width = { value: 0.00078 };
  const replacement = new Map();
  const head = model.parts.find(
    (part) =>
      part.userData.color.name === "Porcelain" &&
      part.morphTargetDictionary?.Smile !== undefined,
  );
  const edge = faceEdge(head, width);
  const axis = new T.Vector3(0, 1, 0);
  const orientation = new T.Quaternion();
  for (const part of model.parts) {
    const old = part.userData.color;
    if (!replacement.has(old))
      replacement.set(old, paint(old, part.isSkinnedMesh, uniforms, variant));
  }
  return (state, camera, texel) => {
    const { mode = "color", lines = true, light = 0 } = state;
    model.apply({ ...state, mode: "color" });
    uniforms.hairPresent.value = state.hair === false ? 0 : 1;
    edge.visible = false;

    for (const part of model.parts) {
      const old = part.userData.color;
      part.material = replacement.get(old);
      if (part.userData.edge) part.userData.edge.visible = false;
    }
    uniforms.outputLayer.value =
      mode === "base" ? 1 : mode === "shadow" ? 2 : 0;
    const drawLines = lines && mode === "color";
    uniforms.inkWeight.value = drawLines
      ? 1 - 0.47 * T.MathUtils.smoothstep(texel, 0.001, 0.004)
      : 0;
    // Skip the extra face pass when the chin is sub-pixel.
    edge.visible = drawLines && texel < 0.00205;
    width.value =
      Math.min(0.00112, 0.00053 + texel * 0.43) *
      (1 - T.MathUtils.smoothstep(texel, 0.00152, 0.00205));
    const key = uniforms.keyDirection.value.set(-0.47, 0.8, 0.54).normalize();
    key.applyAxisAngle(axis, (light * Math.PI) / 180);
    head.getWorldQuaternion(orientation);
    uniforms.headLight.value
      .copy(key)
      .transformDirection(camera.matrixWorld)
      .applyQuaternion(orientation.invert());
  };
}
