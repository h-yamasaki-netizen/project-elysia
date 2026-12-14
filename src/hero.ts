import { sculpt } from "../assets/characters/sculpt";
import { locks } from "../assets/characters/locks";
import modelURL from "../assets/characters/Serena.vrm?url";
import * as T from "three";
import {
  VRMLoaderPlugin,
  VRM,
  VRMHumanBoneName,
  VRMUtils,
} from "@pixiv/three-vrm";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { V, time, pi } from "./actorContext";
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
float edge=y-1.246-x*.29;
float f=abs(x-.083-(y-1.)*.20);
col=mix(midnight,indigo,smoothstep(.0,.16,x));
if(edge>.0) col=mix(vec3(.76,.855,1.),vec3(.93,.965,1.),smoothstep(.0,.04,edge));
if(y<1.04)col=midnight;
if(abs(edge)<.007||abs(edge+.022)<.002||abs(y-1.017)<.006||abs(y-1.044)<.003|| (f<.004 && edge<0.&&y>1.04))col=sunGold;
if(x>.18){col=indigo;if(x>.286)col=midnight;if(abs(x-.284)<.006||abs(x-.311)<.003)col=sunGold;}
float fold=abs(x-.019-(y-1.037)*.415);
 if(y<1.23&&x<.16&&fold<.012)col=indigo;
 if(y<1.23&&x<.16&&(fold<.002||abs(fold-.014)<.0017))col=sunGold;
 if(x<.014-abs(y-1.15)*.45)col=vec3(.85,.93,1.);
 if(y>1.246&&x<.122)col=midnight;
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
      "attribute vec3 design;varying vec3 rest;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nrest=design;",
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
 col=mix(vec3(.174,.155,.349),vec3(.679,.666,.931),smoothstep(.06,.52,l));
 col=mix(vec3(.106,.151,.41),col,smoothstep(.98,1.34,rest.y));
 float halo=rest.y-1.535+.13*abs(rest.x)+.005*sin(rest.x*411.);
 col+=vec3(.19,.17,.14)*(1.-smoothstep(.005,.016,abs(halo)))*smoothstep(.05,.45,l);
 shade=.68+.32*smoothstep(-.34,-.27,N);
 rim*=.46;
 `
     : ""
 }
 ${
   iris
     ? `
 vec2 uv=vec2((rest.x-sign(rest.x)*.03925)/.014,(rest.y-1.443)/.0136);
 float r=length(uv),a=atan(uv.x,uv.y);
 float sparks=pow(max(0.,sin(27.*a+1.6*sin(6.*a))),5.)*(.12+.37*pow(abs(cos(a*9.)),4.));
 float filaments=.72+.62*col.b+sparks;
 float light=(1.-smoothstep(-.67,.87,uv.y))*(1.-smoothstep(.745,.97,r))*filaments;
 float ring=1.-smoothstep(.054,.101,abs(r-.56));
 col=mix(vec3(.009,.007,.057),vec3(.011,.22,.79),light*.88);
 col+=vec3(.07,.62,.56)*(1.-smoothstep(-.63,-.15,uv.y))*light;
 col+=ring*vec3(.18,.59,.62)*light;
 col=mix(col,vec3(.006,.006,.042),1.-smoothstep(.292,.36,length(uv*vec2(1.13,.84))));
 col+=vec3(.82,.62,.26)*pow(max(0.,1.-length((uv-vec2(.07,-.58))*vec2(2.,3.))),2.);
 float star=abs(uv.x)*1.36+abs(uv.y);
 col+=vec3(.43,.65,.96)*(1.-smoothstep(.11,.19,star));
 col=mix(col,vec3(.17,.045,.006)+vec3(2.9,1.1,.1)*light,smoothstep(.05,.69,flare));
 col+=vec3(1.,.86,.51)*flare*3.7*(1.-smoothstep(.23,.32,star));
 col+=vec3(1.,1.,1.)*((1.-smoothstep(.115,.156,length(uv-vec2(.36,.36))))+(1.-smoothstep(.035,.071,length(uv-vec2(-.42,-.39)))));
 shade=1.;rim=0.;
 `
     : ""
 }
 ${
   face
     ? `
 float x=abs(rest.x),y=rest.y;
 float fringe=1.465+.024*smoothstep(.002,.031,x)-.032*smoothstep(.032,.075,x);
 float shadowBand=smoothstep(fringe-.003,fringe+.0005,y);
 float side=smoothstep(.058,.095,x+.009*sign(rest.x)*N);
 col*=vec3(.992,.839,.84);
 col=mix(col,vec3(1.,.342,.333),.31*exp(-dot(pow(abs(vec2((x-.053)*47.,(y-1.42)*90.)),vec2(2.)),vec2(1.))));
 col*=mix(vec3(1.),vec3(.794,.694,.794),max(side*.78,shadowBand*.78));
 float nose=(1.-smoothstep(.001,.0035,abs(rest.x-.0015)))*(1.-smoothstep(.002,.009,abs(y-1.412)));
 col+=.138*nose;
 float under=abs(y-1.429+(.043-x)*.21);
 float corner=smoothstep(.039,.058,x)*(1.-smoothstep(.061,.069,x));
 col=mix(col,vec3(.28,.112,.152),corner*(1.-smoothstep(.0001,.00115,under))*.59);
 col*=1.-vec3(.14,.29,.24)*(1.-smoothstep(.0013,.0034,abs(y-1.402+.45*rest.x)))*(1.-smoothstep(.0,.006,x));
 col*=1.-vec3(.032,.143,.128)*(1.-smoothstep(.003,.006,abs(y-1.387)))*(1.-smoothstep(.005,.021,x));
 float lip=abs(y-1.3845-5.4*x*x);
 col=mix(col,vec3(.206,.069,.085),.47*(1.-smoothstep(.00029,.00094,lip))*(1.-smoothstep(.011,.0175,x)));
 col+=.035*(1.-smoothstep(.00055,.0017,abs(y-1.383)))*(1.-smoothstep(.003,.007,x));
 shade=.984;rim*=.076;
 `
     : skin
       ? `
 shade=.76+.24*smoothstep(-.4,-.29,N);
 float h=rest.y;
 if(h<1.092||abs(rest.x)>.319){
 float angle=atan(rest.x-sign(rest.x)*.078,rest.z-.009);
 float arc=abs(.205-abs(.8-h))-.047*abs(sin(angle));
 col=vec3(.024,.027,.069)+.043*max(0.,N);
 if(h<.49)col*=.55;
 if(abs(h-.641)<.004||abs(h-.478)<.003||abs(abs(rest.x)-.49)<.006||abs(arc)<.004||abs(h-.135-.02*cos(2.*angle))<.004)col=vec3(1.,.63,.21);
 }
 `
       : ""
 }
 ${name.includes("Eyeline") ? "col*=vec3(.25,.32,.72);" : ""}
 ${name.includes("Brow") ? "col=mix(col,vec3(.09,.044,.11),.87);" : ""}
 ${name.includes("White") ? "col*=mix(vec3(1.,.945,.938),vec3(.44,.384,.6),smoothstep(1.441,1.45,rest.y));" : ""}
 ${name.includes("Tops") ? silk : name.includes("CLOTH") ? "col=vec3(.017,.027,.095)+col*.035; if(abs(rest.y-.077)<.006)col=vec3(1.,.65,.24);" : ""}
 ${/Highlight|Eyeline|Brow|White|Mouth/.test(name) ? "shade=1.;rim=0.;" : ""}
 outgoingLight=col*mix(vec3(.72,.76,1.),vec3(1.,.988,.965),shade)*shade+rim*vec3(.23,.33,.46);
 #include <opaque_fragment>`,
      );
  };
  return material;
}
export function hero(scene: T.Scene, mtoon = false) {
  const root = new T.Group();
  scene.add(root);
  root.add(avatar.scene);
  avatar.scene.rotation.y = pi;
  avatar.scene.scale.setScalar(1.14);
  avatar.scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    sculpt(o, (Array.isArray(o.material) ? o.material[0] : o.material).name);
    o.frustumCulled = false;
    o.castShadow = true;
    if (!mtoon)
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
  const hair = locks(bone("head"));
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
    sample?: number,
  ) {
    play(dt, speed, air, dodge, hit, dead, a, k, combo, land, sample);
    const blink = Math.max(0, 1 - Math.abs((time.value % 3.75) - 3.4) * 14);
    const exp = avatar.expressionManager!;
    exp.setValue(
      "blink",
      dead
        ? 1
        : k === 5 && a
          ? 0.12 + 0.82 * (1 - T.MathUtils.smoothstep(a, 0.116, 0.225))
          : 0.09 + 0.91 * blink,
    );
    exp.setValue(
      "angry",
      k === 5 && a ? 0.26 : a > 0 ? 0.61 : 0.17 + hit * 0.4,
    );
    exp.setValue(
      "aa",
      k === 5 && a < 0.41 ? 0 : Math.min(1, hit + Math.sin(a * pi) * 0.26),
    );
    exp.setValue(
      "relaxed",
      k === 5 && a && a < 0.41 ? 0.34 : a || hit ? 0 : 0.05,
    );
    flare.value =
      k === 5 && a
        ? T.MathUtils.smoothstep(a, 0.145, 0.26) *
          (1 - T.MathUtils.smoothstep(a, 0.74, 0.97))
        : 0;
    hair(
      Math.min(
        1,
        speed / 6 + (dodge > 0 ? 0.63 : 0) + Math.sin(Math.PI * a) * 0.65,
      ),
    );
    outfit.update(
      speed,
      a,
      flare.value,
      k === 0 && combo === 1,
      k === 1 || k === 5 || (k === 0 && combo > 1),
    );
    root.updateMatrixWorld(true);
    if (dt > 0) avatar.update(Math.min(0.034, dt));
    else if (sample !== undefined) {
      avatar.humanoid.update();
      avatar.expressionManager?.update();
      avatar.nodeConstraintManager?.update();
    }
    root.updateMatrixWorld(true);
  }
  animate(0.016, 0, 0, 0, 0, false, 0, 0, 0, 0);
  return {
    root,
    animate,
    blades: outfit.blades,
    settle: () => avatar.springBoneManager?.reset(),
    ankle: (left: boolean) =>
      bone(left ? "leftFoot" : "rightFoot").getWorldPosition(new V()),
    gaze: () => bone("head").getWorldQuaternion(new T.Quaternion()),
    face: () => bone("head").localToWorld(new V(0, 0.044, 0.052)),
  };
}
export function portrait(
  body: T.Group,
  renderer: T.WebGLRenderer,
  scene: T.Scene,
) {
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
