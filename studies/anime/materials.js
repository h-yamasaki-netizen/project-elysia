import * as T from "three";

// All masks use bind-pose coordinates or atlas UV. No per-frame texture uploads.
const declarations = `
varying vec3 vRest;
uniform vec3 keyDirection;
uniform vec3 headLight;
uniform int outputLayer;
uniform float inkWeight;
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
    // Group locks into large light and shade masses. Avoid a cylinder highlight
    // on every strand. Keep the baked linework and soften near-white streaks.
    float y=vRest.y;
    float crown=smoothstep(1.62,1.76,y);
    float tips=smoothstep(.59,.96,v);
    float buried=smoothstep(-.255,-.155,vRest.z)*(1.-smoothstep(-.16,-.025,vRest.z));
    float under=(tile==1.? .32 : tile==3.? .15 : .0)+.22*buried*(1.-crown);
    float flow=u+.028*sin(5.*v+tile);
    float across=abs(flow-.49);
    float fall=smoothstep(.19,.43,across+.07*sin(5.*v+tile));
    float grouping=.25*nl+.25*crown+.065+.1*tips-under-.19*fall
                 +.079*sin(7.*v+tile*2.)+.05*cos(vRest.y*32.+vRest.x*19.);
    float plane=band(.13,.035,grouping);
    float bright=band(.45,.064,grouping);
    shade=.16+.60*plane+.24*bright;
    vec3 lilac=mix(vec3(.576,.485,.731),vec3(.755,.702,.876),plane);
    lilac+=vec3(.046,.042,.051)*bright;
    lilac+=vec3(.049,.046,.041)*tips;
    vec3 wash=clamp(pigment-vec3(.72,.65,.84),vec3(-.25),vec3(.16));
    lilac+=wash*.39;
    // Split the crown reflection into tapering, unequal dabs per lock.
    float taper=1.-smoothstep(.68,1.,v);
    float stroke=sin(34.*flow+tile)+.44*sin(65.*flow+1.1);
    float high=y-1.786+.010*sin(30.*vRest.x+1.1)+.008*abs(vRest.x*4.)
               +.003*sin(12.*flow+tile)+.002*stroke;
    float broken=smoothstep(-.79,.43,stroke+sin(12.*flow+tile));
    float gleam=(1.-band(.003+.004*broken,.0025,abs(high)))
               *smoothstep(.04,.34,grouping)*smoothstep(.08,.30,facing);
    float secondary=(1.-band(.0013,.001,abs(high-.011)))*bright*broken;
    float glint=clamp(gleam*(.18+broken*.65)+secondary*.45,0.,1.)*taper;
    lilac=mix(lilac,vec3(.997,.967,1.),glint);
    float interior=(1.-smoothstep(.34,.51,pigment.r))*inkWeight;
    float line=max(.84*edge,.89*interior);
    // Light tips where locks turn outward. Preserve dark separation at the edge.
    lilac+=vec3(.10,.093,.09)*tips*smoothstep(.05,.28,grouping);
    ink=mix(lilac,vec3(.27,.185,.414),line);
  }else if(tile==4.||tile==24.||tile==25.){
    ink=mix(pigment*vec3(.64,.58,.79),pigment*1.02,lit);
    ink=mix(ink,vec3(.166,.118,.30),edge*.67);
  }else if(tile==6.||tile==15.||tile==23.||tile==27.){
    float flash=1.-band(.061,.034,abs(nl-.55));
    ink=pigment*mix(vec3(.76,.635,.57),vec3(.986,.938,.93),lit);
    ink=mix(ink,vec3(1.,.935,.755),flash*.7);
    ink=mix(ink,vec3(.39,.221,.192),edge*.66);
  }else if(tile==7.||tile==18.||tile==19.||tile==31.){
    ink=pigment*vec3(.88,1.075,1.11)+vec3(.026,.05,.06)*accent;
    ink=mix(ink,vec3(.08,.27,.402),edge*.48);
  }else if(tile==10.){
    float neck=band(1.53,.027,vRest.y);
    ink=pigment*mix(vec3(.974,.786,.771),vec3(1.,.985,.975),lit);
    ink=mix(ink,vec3(.91,.68,.65),neck*.26);
    ink=mix(ink,vec3(.5,.30,.29),edge*.34);
  }else if(tile==9.||tile==14.||tile==17.||tile==21.){
    ink=pigment*mix(vec3(.752,.738,.858),vec3(.985,.971,.982),lit);
    ink=mix(ink,vec3(.35,.32,.448),edge*.72);
  }else{
    vec3 lightness=mix(vec3(.705,.652,.81),vec3(1.025,1.014,1.07),lit);
    ink=pigment*lightness+vec3(.036,.031,.056)*accent;
    if(tile==13.) ink=mix(ink,vec3(.455,.44,.747),.49*(1.-smoothstep(.17,.94,vRest.y)));
    ink=mix(ink,vec3(.115,.077,.18),edge*.74);
  }
`;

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
  float shadow=max(max(fringe*.71,sideShadow*.9),max(lid*.44,jaw*.26));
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

function paint(old, skinned, uniforms) {
  const body = skinned
    ? "atlas"
    : old.name === "Porcelain"
      ? "face"
      : old.name === "Lagoon"
        ? "iris"
        : "detail";
  const snippet = { atlas, face, iris, detail }[body];
  const m = new T.MeshLambertMaterial({
    map: old.map,
    color: old.color,
    vertexColors: old.vertexColors,
    side: T.DoubleSide,
  });
  m.name = old.name;
  m.customProgramCacheKey = () => "serena072-" + body;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader =
      "varying vec3 vRest;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvRest=position;",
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
                   *smoothstep(-.090,-.072,position.y)*smoothstep(.061,.084,position.z);
      float widthScale=mix(1.,.10,eye)*mix(1.,.005,midFace*(1.-profile));
      transformed+=normalize(normal)*width*widthScale;
      #include <project_vertex>`,
      );
  };
  const edge = new T.Mesh(part.geometry, material);
  edge.morphTargetInfluences = part.morphTargetInfluences;
  edge.morphTargetDictionary = part.morphTargetDictionary;
  edge.name = "v072-Jaw";
  edge.frustumCulled = false;
  part.add(edge);
  return edge;
}

export function style(model) {
  const uniforms = {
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
      replacement.set(old, paint(old, part.isSkinnedMesh, uniforms));
  }
  return (state, camera, texel) => {
    const { mode = "color", lines = true, light = 0 } = state;
    model.apply({ ...state, mode: "color" });
    edge.visible = false;
    if (mode === "old") return;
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
