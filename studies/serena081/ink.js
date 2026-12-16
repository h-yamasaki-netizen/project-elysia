import * as T from "three";
import { face as previousFace } from "../atelier/faceB.js";
import { silk } from "./lavender.js";

// Per-region pen pressures. The lashes remain part of the drawing when
// silhouette lines are hidden. Trim them independently in projection.js.
export const pens = {
  face: 1.0,
  jaw: 1.17,
  pinna: 0.9,
  fringe: 1.03,
  rear: 0.93,
  inner: 1,
  lashes: 1.04,
  dress: 0.92,
  ornament: 1.01,
};

function hook(material, id, uniforms, install) {
  const build = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    build.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    install(shader);
  };
  material.customProgramCacheKey = () => "081-" + id;
  material.needsUpdate = true;
}

// Inverted, colour-coded hulls follow the complete skin matrix. Expanding in
// camera XY keeps the visible weight on bends and avoids displacing depth.
function hull(part, color, weight, width) {
  const mat = new T.ShaderMaterial({
    uniforms: {
      lineWidth: width,
      weight: { value: weight },
      dye: { value: new T.Color(color) },
    },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      uniform float lineWidth;
      uniform float weight;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vec3 n=normalize(normalMatrix*objectNormal);
        mvPosition.xy+=n.xy*lineWidth*weight;
        gl_Position=projectionMatrix*mvPosition;
      }`,
    fragmentShader: `
      uniform vec3 dye;
      void main(){
        gl_FragColor=vec4(dye,1.);
        #include <colorspace_fragment>
      }`,
    side: T.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 2,
  });
  const edge = part.isSkinnedMesh
    ? new T.SkinnedMesh(part.geometry, mat)
    : new T.Mesh(part.geometry, mat);
  if (part.isSkinnedMesh) edge.bind(part.skeleton, part.bindMatrix);
  edge.name = "081-Rim-" + part.userData.key;
  edge.frustumCulled = false;
  part.add(edge);
  return edge;
}

// Head-space distance to the cheek terminator. Mix in a broad analytic
// normal instead of deriving noise from nose triangles. The alpha matte
// is baked from the actual fringe onto head UVs by faceB.contactMask.
const cheek = /* glsl */ `
    vec3 p=vRest*1000.;
    float cheek=abs(p.x);
    float front=smoothstep(26.,61.,p.z);
    vec3 calm=normalize(vec3(p.x*.79,(p.y+18.)*.41,max(35.,p.z)));
    vec3 customN=mix(normalize(p+vec3(0.,10.,8.)),calm,front);
    float sideDist=clamp(headLight.x*4.0,-1.,1.)*p.x + 64. + 31.*headLight.z
        -31.*abs(headLight.x)-abs(p.y+24.)*.15+.0046*(p.y+21.)*(p.y+21.);
    float across=1.-band(0.,3.35+min(2.,fwidth(sideDist)),sideDist);
    float cheekSDF=across*front*smoothstep(12.,34.,cheek);
    float surround=1.-band(-.06,.10,dot(customN,headLight));
    float sideShadow=mix(.56*surround,.69*cheekSDF,front);
    float fringe=(1.-diffuseColor.a)*1.43*hairPresent*front;
    float lid=oval(vec2(cheek-37.,p.y+11.),vec2(27.,9.))*front;
    float safeEye=oval(vec2(cheek-41.,p.y+21.),vec2(34.,13.))*front;
    float jawEdge=1.-band(-110.,2.4,p.y+.29*cheek);
    float shadow=clamp(max(max(.88*fringe,sideShadow),max(.28*lid,.34*jawEdge))
                         *(1.-.46*safeEye),0.,1.)*tone081;
    shade=1.-shadow;
    vec3 skin=mix(vec3(1.,.910,.863),pigment,front);
    float wash=oval(vec2(cheek-39.,p.y+41.),vec2(28.,15.))*front;
    skin=mix(skin,vec3(1.,.942,.908),.22*front);
    skin=mix(skin,vec3(1.,.85,.759),.17*wash);
    skin*=mix(vec3(1.),vec3(.96,.764,.755),shadow);
    float threeQ=smoothstep(.12,.48,lateral081);
    float profile=smoothstep(.75,.97,lateral081);
    float orient=front*(1.-profile);
    float tip=oval(p.xy-vec2(.18,-60.5),vec2(.713,4.3));
    float bridge=oval(p.xy-vec2(.2,-43.4),vec2(.536,8.2));
    float spec=oval(p.xy-vec2(-.27,-52.),vec2(1.28,2.55));
    float span=1.-smoothstep(10.1,15.8,abs(p.y+49.7));
    float width=.245+.132*span;
    float aa=clamp(.49*fwidth(p.x),.175,.5);
    float sharp=1.-smoothstep(width-aa,width+aa,abs(p.x));
    float stroke=mix(.41*bridge+.73*tip,span*sharp*.83,threeQ);
    skin=mix(skin,vec3(.446,.212,.225),orient*stroke);
    skin=mix(skin,vec3(1.),(1.-threeQ)*spec*.85*front);
    float contour=1.-smoothstep(.05,.24,facing);
    ink=mix(skin,vec3(.42,.20,.18),contour*.22*smoothstep(14.,26.,cheek)*inkWeight);
`;

export function ink(model, head) {
  const uniforms = { tone081: { value: 1 } };
  const width = { value: 0.00055 };
  const hair = silk(model, pens);
  const edge = head.getObjectByName("v073-Jaw");
  edge.material.color.setHex(0x481c27);
  hook(edge.material, "jaw", { pressure: width }, (s) => {
    s.vertexShader =
      "uniform float pressure;\n" +
      s.vertexShader.replace(
        "transformed+=normalize(normal)*width*widthScale;",
        `
      float chin=1.-smoothstep(-.097,-.056,position.y);
      float innerOrbit=(1.-smoothstep(.055,.069,abs(position.x)))*
        (1.-smoothstep(.017,.023,abs(position.y+.021)))*smoothstep(.038,.052,position.z);
      widthScale*=mix(${pens.face.toFixed(3)},${pens.jaw.toFixed(3)},chin);
      transformed+=normalize(normal)*pressure*widthScale*(1.-innerOrbit);
      `,
      );
  });
  hook(head.material, "cheek", uniforms, (s) => {
    s.vertexShader =
      "varying float lateral081;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        "lateral081=abs(modelViewMatrix[0].z);\n#include <project_vertex>",
      );
    if (!s.fragmentShader.includes(previousFace))
      throw Error("Missing 081 face block");
    s.fragmentShader =
      "varying float lateral081; uniform float tone081;\n" +
      s.fragmentShader.replace(previousFace, cheek);
  });

  const atlas = model.parts.find((p) => p.userData.key === "Anatomy").material;
  hook(
    atlas,
    "dress",
    {
      ...uniforms,
      dressPen: { value: pens.dress },
      gemPen: { value: pens.ornament },
    },
    (s) => {
      s.fragmentShader =
        "uniform float tone081, dressPen, gemPen;\n" +
        s.fragmentShader
          .replace(
            "if(tile < 4.){",
            `
       float pen=(tile==4.||tile==24.||tile==25.||tile==6.||tile==7.)?gemPen:dressPen;
       edge=clamp(edge*pen,0.,1.);
       if(tile < 4.){`,
          )
          .replace(
            "if(outputLayer==1)",
            `
       // Small clipped dabs on the hair ornament, painted violet on the
       // feather tips. A pointed contact shadow connects jaw and collar.
       if(tile==4.||tile==24.||tile==25.){
         float sheen=band(.42,.06,nl)*band(.32,.1,v);
         vec3 feather=mix(vec3(.52,.435,.71),vec3(.93,.84,.91),band(.28,.04,nl));
         ink=mix(ink,pigment*feather,.49);
         ink+=vec3(.089,.065,.112)*sheen;
       }
       if(tile==7.||tile==6.||tile==23.){
         float dab=(1.-band(.08,.04,abs(nl-.61)))*band(.65,.02,facing);
         ink=mix(ink,vec3(1.,.985,.88),.47*dab);
       }
       if(tone081==0.) ink=mix(pigment,pigment*.56,edge*.81);
       if(tile==8.&&vRest.y>1.531){
         // The old rectangular collar pigment crosses the notch of the 071
         // collar. Resolve the neck up to the actual V edge of the garment.
         float x=abs(vRest.x);
         float jaw=1.573+.70*(sqrt(x*x+.000017)-.004)-.003*headLight.x;
         float under=band(jaw,.0015+fwidth(vRest.y),vRest.y);
         float temple=band(.012,.018,vRest.z);
         float fade=band(1.554,.026,vRest.y);
         vec3 neck=mix(vec3(.977,.816,.771),vec3(.889,.689,.661),fade);
         neck=mix(neck,vec3(.807,.525,.54),under*.83*temple);
         neck=mix(neck,vec3(.832,.613,.59),.40*(1.-lit));
         ink=mix(vec3(1.,.921,.873),neck,tone081);
         ink=mix(ink,vec3(.489,.266,.283),edge*.59);
       }
       if(outputLayer==1)`,
          );
    },
  );
  const edges = [];
  const line = (part, color, w, mobile = true) =>
    edges.push({ pen: hull(part, color, w, width), mobile });
  for (const part of model.parts) {
    const key = part.userData.key;
    if (/^Hair_/.test(key)) {
      const bang = key === "Hair_Fringe";
      const pressure = bang
        ? pens.fringe
        : key === "Hair_Wisps"
          ? 0.48
          : pens.rear;
      line(
        part,
        bang ? 0x41305e : 0x4e3d76,
        pressure * (bang ? 0.77 : 0.57),
        bang,
      );
    }
    if (/^Aster/.test(key)) line(part, 0x241834, pens.ornament * 0.9);
    if (!/^Pinna/.test(key)) continue;
    if (part.userData.edge) line(part, 0x713840, pens.pinna);
    else if (
      part.material.name === "Anthelix" &&
      !part.material.userData.rim081
    ) {
      part.material.userData.rim081 = true;
      hook(part.material, "pinna", uniforms, (s) => {
        s.fragmentShader =
          "uniform float tone081;\n" +
          s.fragmentShader.replace(
            "if(outputLayer==1)",
            `
            ink=mix(pigment,ink,tone081);
            ink=mix(ink,vec3(.44,.19,.176),inkWeight*.86*(1.-smoothstep(.12,.44,facing)));
            if(outputLayer==1)`,
          );
      });
    }
  }
  return (s) => {
    hair(s);
    uniforms.tone081.value = Number(s.shade);
    width.value = Math.min(0.00158, 0.00038 + 0.83 * s.texel);
    edge.visible = s.outline;
    for (const { pen, mobile } of edges)
      pen.visible = s.outline && (mobile || s.quality !== "mobile");
  };
}
