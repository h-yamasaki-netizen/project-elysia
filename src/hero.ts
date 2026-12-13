import modelURL from "../assets/characters/Serena.vrm?url";
import * as T from "three";
import {
  VRMLoaderPlugin,
  VRM,
  VRMHumanBoneName,
  VRMUtils,
} from "@pixiv/three-vrm";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { V, scene, time, pi } from "./render";
import { costume } from "../assets/weapons/regalia";
import { choreography } from "../assets/animations/motion";
const loader = new GLTFLoader().register(
  (parser) => new VRMLoaderPlugin(parser),
);
const avatar: VRM = (await loader.loadAsync(modelURL)).userData.vrm;
VRMUtils.removeUnnecessaryVertices(avatar.scene);
const flare = { value: 0 };
const silk = `
vec3 midnight=vec3(.016,.027,.091),indigo=vec3(.038,.113,.42),sunGold=vec3(1.,.62,.185);
float x=abs(rest.x),y=rest.y,z=rest.z;
float edge=y-1.135-x*.73;
float f=abs(x-.083-(y-1.)*.20);
col=mix(midnight,indigo,smoothstep(.0,.16,x));
if(edge>.0) col=mix(vec3(.76,.855,1.),vec3(.93,.965,1.),smoothstep(.0,.04,edge));
if(y<1.04)col=midnight;
if(abs(edge)<.007||abs(edge+.022)<.002||abs(y-1.017)<.006||abs(y-1.044)<.003|| (f<.004 && edge<0.&&y>1.04))col=sunGold;
if(x>.22){col=indigo;if(x>.286)col=midnight;if(abs(x-.284)<.006||abs(x-.311)<.003)col=sunGold;}
if(x<.024-abs(y-1.16)*.57)col=sunGold;if(x<.016-abs(y-1.16)*.57)col=vec3(.02,.65,.9);if(abs(x-.022-abs(y-1.10)*.34)<.003)col=sunGold;
`;
function shade(m: T.Material) {
  const base = m as T.MeshStandardMaterial & { isOutline?: boolean };
  if (base.isOutline) return m;
  const name = m.name;
  const hair = name.includes("HAIR"),
    face = name.includes("Face_"),
    skin = name.includes("SKIN"),
    iris = name.includes("Iris");
  const material = new T.MeshLambertMaterial({
    map: base.map,
    side: m.side,
    transparent: m.transparent,
    alphaTest: m.alphaTest,
    depthWrite: m.depthWrite,
  });
  material.name = name;
  material.customProgramCacheKey = () => name;
  material.onBeforeCompile = (s) => {
    s.uniforms.flare = flare;
    s.vertexShader =
      "varying vec3 rest;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nrest=position;",
      );
    s.fragmentShader =
      "varying vec3 rest;uniform float flare;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 col=diffuseColor.rgb;
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 float N=dot(wn,normalize(vec3(-.53,.77,.39)));
 float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
 float shade=.55+.33*smoothstep(-.15,-.1,N)+.15*smoothstep(.5,.55,N);
 ${
   hair
     ? `
 float l=sqrt(col.r);
 col=mix(vec3(.17,.24,.53),vec3(.79,.84,.99),smoothstep(.11,.49,l));
 col=mix(vec3(.14,.35,.79),col,smoothstep(1.,1.33,rest.y));
 float halo=rest.y-1.51-0.26*abs(rest.x)+.004*sin(rest.x*370.);
 col+=vec3(.19,.17,.14)*(1.-smoothstep(.005,.019,abs(halo)))*smoothstep(.05,.45,l);
 `
     : ""
 }
 ${
   iris
     ? `
 float value=dot(col,vec3(.78,.16,.06));
 col=mix(vec3(.006,.012,.058),vec3(.015,.38,1.),smoothstep(.012,.23,value));
 col+=vec3(.09,.66,.54)*smoothstep(.17,.54,value);col=mix(col,vec3(.095,.028,.004)+vec3(2.9,1.1,.1)*smoothstep(.015,.33,value),smoothstep(.05,.69,flare));
 vec2 pupil=vec2(abs(rest.x)-.039,rest.y-1.442);
 float star=abs(pupil.x)*1.5+abs(pupil.y);
 col+=vec3(1.,.86,.51)*flare*3.7*(1.-smoothstep(.004,.005,star));
 col+=vec3(.91,.93,.99)*(1.-smoothstep(.0012,.00185,length(vec2(rest.x-sign(rest.x)*.039-.005,rest.y-1.448))));
 shade=1.;rim=0.;
 `
     : ""
 }
 ${
   face
     ? `
 col*=vec3(.98,.90,.91);shade=.98-.11*smoothstep(1.46,1.55,rest.y)-.09*smoothstep(.075,.104,abs(rest.x));
 col=mix(col,vec3(1.,.36,.32),.27*exp(-dot(pow(abs(vec2((abs(rest.x)-.052)*42.,(rest.y-1.417)*90.)),vec2(2.)),vec2(1.))));
 rim*=.15;
 `
     : skin
       ? `
 shade=.76+.24*smoothstep(-.4,-.29,N);
 float h=rest.y;
 if(h<.647||abs(rest.x)>.319){col=vec3(.026,.032,.089)+.045*max(0.,N);if(abs(h-.635)<.007||abs(h-.478)<.006||abs(abs(rest.x)-.49)<.008)col=vec3(1.,.59,.18);}
 `
       : ""
 }
 ${name.includes("Tops") ? silk : name.includes("CLOTH") ? "col=vec3(.017,.027,.095)+col*.035; if(abs(rest.y-.077)<.006)col=vec3(1.,.65,.24);" : ""}
 ${/Highlight|Eyeline|Brow|White|Mouth/.test(name) ? "shade=1.;rim=0.;" : ""}
 outgoingLight=col*mix(vec3(.72,.76,1.),vec3(1.,.988,.965),shade)*shade+rim*vec3(.23,.33,.46);
 #include <opaque_fragment>`,
      );
  };
  return material;
}
export function hero() {
  const root = new T.Group();
  scene.add(root);
  root.add(avatar.scene);
  avatar.scene.rotation.y = pi;
  avatar.scene.scale.setScalar(1.14);
  avatar.scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.frustumCulled = false;
    o.castShadow = true;
    o.material = Array.isArray(o.material)
      ? o.material.map(shade)
      : shade(o.material);
  });
  const bone = (name: string) =>
    avatar.humanoid.getNormalizedBoneNode(name as VRMHumanBoneName)!;
  root.updateMatrixWorld(true);
  avatar.springBoneManager?.setInitState();
  avatar.springBoneManager?.reset();
  const outfit = costume(bone);
  const play = choreography(avatar.scene, bone);
  function animate(
    dt: number,
    speed: number,
    air: number,
    dodge: number,
    hit: number,
    dead: boolean,
    a: number,
    k: number,
    combo: number,
    land: number,
  ) {
    play(dt, speed, air, dodge, hit, dead, a, k, combo, land);
    const blink = Math.max(0, 1 - Math.abs((time.value % 3.75) - 3.4) * 14);
    const exp = avatar.expressionManager!;
    exp.setValue("blink", dead ? 1 : k === 5 && a && a < 0.41 ? 0.23 : blink);
    exp.setValue("angry", k === 5 && a ? 0.26 : a > 0 ? 0.66 : hit * 0.4);
    exp.setValue(
      "aa",
      k === 5 && a < 0.41 ? 0 : Math.min(1, hit + Math.sin(a * pi) * 0.26),
    );
    exp.setValue(
      "relaxed",
      k === 5 && a && a < 0.41 ? 0.34 : a || hit ? 0 : 0.12,
    );
    flare.value = k === 5 && a ? Math.sin(Math.min(1, a * 1.8) * pi) : 0;
    outfit.update(speed, a, flare.value);
    root.updateMatrixWorld(true);
    if (dt > 0) avatar.update(Math.min(0.034, dt));
    root.updateMatrixWorld(true);
  }
  animate(0.016, 0, 0, 0, 0, false, 0, 0, 0, 0);
  return {
    root,
    animate,
    blades: outfit.blades,
    gaze: () => bone("head").getWorldQuaternion(new T.Quaternion()),
    face: () => bone("head").localToWorld(new V(0, 0.044, 0.052)),
  };
}
export function portrait(body: T.Group, renderer: T.WebGLRenderer) {
  const stage = new T.Scene(),
    cam = new T.PerspectiveCamera(23, 1, 0.03, 6);
  cam.position.set(-0.21, 1.68, -0.98);
  cam.lookAt(0, 1.65, 0);
  stage.background = new T.Color(0x557eab);
  stage.add(body, new T.HemisphereLight(0xffffff, 0xffffff, 2));
  renderer.setSize(156, 156, false);
  renderer.render(stage, cam);
  scene.add(body);
  return renderer.domElement.toDataURL();
}
