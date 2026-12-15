// The bridge is drawn on a narrow strip of the actual nose surface.
// In profile the expanded back faces take over. The vector is local, not
// screen space, so the line cannot slide onto the far cheek.
export function ink(model, head) {
  const edge = head.getObjectByName("v073-Jaw").material;
  const setup = edge.onBeforeCompile;
  edge.color.setHex(0x55242e);
  edge.onBeforeCompile = (s, r) => {
    setup(s, r);
    s.vertexShader = s.vertexShader.replace(
      "transformed+=normalize(normal)*width*widthScale;",
      `
    widthScale*=1.38;
    float innerOrbit=(1.-smoothstep(.055,.069,abs(position.x)))*
      (1.-smoothstep(.017,.023,abs(position.y+.021)))*smoothstep(.038,.052,position.z);
    transformed+=normalize(normal)*width*widthScale*(1.-innerOrbit);
   `,
    );
  };
  const material = head.material;
  const base = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    s.vertexShader =
      "varying float lateral080;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        "lateral080=abs(modelViewMatrix[0].z);\n#include <project_vertex>",
      );
    s.fragmentShader = "varying float lateral080;\n" + s.fragmentShader;
    base(s, r);
    const start = s.fragmentShader.indexOf("// Broken pen tip");
    if (start < 0) throw Error("Face shader interface changed");
    const end = s.fragmentShader.indexOf("ink=skin;", start);
    s.fragmentShader =
      s.fragmentShader.slice(0, start) +
      `
    float threeQ=smoothstep(.12,.48,lateral080);
    float profile=smoothstep(.75,.97,lateral080);
    float orient=front*(1.-profile);
    float tip=oval(p.xy-vec2(.18,-60.5),vec2(.77,4.38));
    float bridge=oval(p.xy-vec2(.2,-43.4),vec2(.60,8.2));
    float spec=oval(p.xy-vec2(-.27,-52.),vec2(1.28,2.55));
    float span=1.-smoothstep(10.1,15.8,abs(p.y+49.7));
    float width=.28+.17*span;
    float sharp=1.-smoothstep(width-.2,width+.31,abs(p.x));
    float stroke=mix(.41*bridge+.73*tip,span*sharp*.86,threeQ);
    skin=mix(skin,vec3(.384,.145,.154),orient*stroke);
    skin=mix(skin,vec3(1.),(1.-threeQ)*spec*.85*front);
    float contour=1.-smoothstep(.05,.24,facing);
    skin=mix(skin,vec3(.42,.20,.18),contour*.22*smoothstep(14.,26.,cheek));
   ` +
      s.fragmentShader.slice(end);
  };
  for (const part of model.parts) {
    if (!/Pinna/.test(part.userData.key)) continue;
    if (part.userData.edge) {
      const hull = part.userData.edge.clone();
      hull.name = "Pinna rim";
      hull.visible = true;
      hull.material = part.userData.edge.material.clone();
      hull.material.onBeforeCompile =
        part.userData.edge.material.onBeforeCompile;
      hull.material.color.setHex(0x723d42);
      part.add(hull);
    } else if (part.material.name === "Anthelix") {
      const m = part.material,
        original = m.onBeforeCompile;
      if (m.userData.ink080) continue;
      m.userData.ink080 = true;
      m.onBeforeCompile = (s, r) => {
        original(s, r);
        s.fragmentShader = s.fragmentShader.replace(
          "if(outputLayer==1)",
          `
        ink=mix(ink,vec3(.44,.19,.176),.83*(1.-smoothstep(.12,.44,facing)));
        if(outputLayer==1)`,
        );
      };
      m.customProgramCacheKey = () => "080-pinna";
    }
  }
}

// Use a narrow violet key line where the silk turns away, including across
// the central part. Keep the previous palette, baked overlap and highlight.
export function silkEdges(model) {
  const atlas = model.parts.find((p) =>
    p.userData.key.startsWith("Hair_"),
  ).material;
  const next = atlas.onBeforeCompile;
  atlas.onBeforeCompile = (shader, r) => {
    next(shader, r);
    shader.fragmentShader = shader.fragmentShader.replace(
      "ink=mix(litHair,vec3(.236,.164,.343),line);",
      `
     float strand=1.-smoothstep(.08,.245,facing);
     float tipLight=smoothstep(.40,.74,hand);
     float rimInk=inkWeight*strand*(.76-.23*tipLight);
     litHair=mix(litHair,vec3(.235,.135,.31),depth*.062);
     ink=mix(litHair,vec3(.203,.135,.302),max(rimInk,line));
   `,
    );
  };
  atlas.customProgramCacheKey = () => "080-silk";
}
