import {weightShift} from "../assets/animations/weightShift";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelURL from "../assets/characters/Serena06.glb?url";
import { V, time, pi } from "./actorContext";
import { choreography } from "../assets/animations/motion";
const gltf = await new GLTFLoader().loadAsync(modelURL);
const flare = { value: 0 };
function toon(map: T.Texture) {
  const m = new T.MeshLambertMaterial({ map, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.flare = flare;
    s.vertexShader =
      "varying vec3 rest;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nrest=position;",
      );
    s.fragmentShader =
      "uniform float flare;varying vec3 rest;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 col=diffuseColor.rgb;
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 float n=dot(wn,normalize(vec3(-.47,.78,.46)));
 float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
 float lit=.55+.31*smoothstep(-.15,-.04,n)+.14*smoothstep(.39,.45,n);
 float tile=floor(vMapUv.x*8.)+8.*(3.-floor(vMapUv.y*4.));
 vec2 p=vec2(abs(rest.x),rest.y);
 if(tile==14. && p.y>1.185 && p.x>.082){
   vec2 motif=(p-vec2(.162,1.248))*vec2(24.,53.);
   float filigree=abs(motif.x)+abs(motif.y);
   float thread=abs(p.y-1.247+.044*pow(abs(p.x-.158)*8.,1.35));
   col=mix(col,vec3(.928,.59,.28),.86*max(1.-smoothstep(.041,.105,abs(filigree-.74)),1.-smoothstep(.0002,.0014,thread)));
 }
 if(tile<1.5){
   lit=.993;rim=0.;
   float fringe=smoothstep(1.445,1.454,p.y-.023*smoothstep(.0,.042,p.x));
   float shadow=max(fringe,.55*smoothstep(.056,.078,p.x));
   col*=mix(vec3(1.),vec3(.822,.682,.84),shadow);col*=vec3(1.,.985,.997);
   vec2 cheek=(p-vec2(.046,1.404))*vec2(50.,87.);
   col=mix(col,vec3(1.,.32,.35),.23*exp(-dot(cheek,cheek)));
   col+=.16*exp(-length((p-vec2(.0,1.398))*vec2(391.,157.)));
   col*=1.-.31*(1.-smoothstep(1.317,1.352,p.y));
 }else if(tile<4.5){
   lit=.745+.26*smoothstep(-.24,-.12,n);
   float h=p.y-1.522+p.x*.23+.004*sin(p.x*303.);
   col+=vec3(.23,.19,.218)*(1.-smoothstep(.003,.012,abs(h)));
   col=mix(col*.83+vec3(.027,.036,.093),col,smoothstep(.987,1.33,p.y));
   float contour=1.-smoothstep(.0,.27,abs(dot(normal,normalize(vViewPosition))));
   col*=1.-.53*contour;rim*=.17;
 }else if(tile==19.){
   lit=1.1;rim=0.;
   float tint=smoothstep(.04,.35,col.b-col.r);
   col=mix(col,vec3(2.,.38,.025)*(.33+col.g*2.6),tint*flare);
 }else if(tile==7.||tile==18.||tile==21.){lit=.96;rim=0.;}
 else if(tile==15.||tile==17.){col*=1.44+flare*3.;lit=1.;}
 else if(tile==12.||tile==13.){lit=.86+.38*smoothstep(.43,.61,n);}
 outgoingLight=col*mix(vec3(.745,.76,1.),vec3(1.,.99,.965),lit)*lit+rim*vec3(.109,.131,.212);
 #include <opaque_fragment>`,
      );
  };
  return m;
}
export function hero(scene: T.Scene) {
  const root = new T.Group(),
    body = gltf.scene;
  scene.add(root);
  root.add(body);
  body.rotation.y = pi;
  body.scale.setScalar(1.14);
  const bone = (name: string) => body.getObjectByName(name)!;
  const mesh: T.SkinnedMesh[] = [];
  const material = toon(
    (bone("H_Regalia") as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>)
      .material.map!,
  );
  body.traverse((o) => {
    if (o instanceof T.SkinnedMesh) {
      mesh.push(o);
      o.frustumCulled = false;
      o.castShadow = true;
      o.material = material;
    }
  });
  let low: boolean | undefined,
    expression = "auto";
  function lod(cheap: boolean) {
    if (cheap === low) return;
    low = cheap;
    mesh.forEach((o) => (o.visible = o.name.startsWith(cheap ? "L_" : "H_")));
  }
  lod(false);
  const play = choreography(body, bone, gltf.animations);
  const grounded = weightShift(body);
  const head = bone("head"),
    chest = bone("chest");
  const arms = ["right", "left"].map((h, i) => ({
    s: i ? 1 : -1,
    blade: bone(h + "Socket"),
    lock: bone(h + "Locks"),
    end: bone(h + "Ends"),
    tail: bone(h + "Ribbon"),
    pleat: bone(h + "Pleat"),
    leg: bone(h + "UpperLeg"),
  }));
  const blades = arms.map((a) => a.blade),
    feet = [bone("rightFoot"), bone("leftFoot")];
  let pull = 0,
    prior = 0,
    turn = 0,
    brake = 0;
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
    const now = time.value;
    const blink = Math.max(0, 1 - Math.abs((now % 3.75) - 3.4) * 14);
    const ult = !!(k === 5 && a);
    for (const o of mesh)
      if (o.morphTargetInfluences) {
        const m = o.morphTargetInfluences;
        m[0] =
          expression === "blink" || dead
            ? 1
            : ult
              ? 1 - T.MathUtils.smoothstep(a, 0.116, 0.225)
              : blink;
        m[1] = expression === "focus" ? 1 : a ? 0.86 : hit * 0.7;
        m[2] = Math.min(1, hit + Math.sin(pi * a) * 0.36);
        m[3] = expression === "smile" ? 1 : ult ? 0.68 : 0;
      }
    flare.value = ult
      ? T.MathUtils.smoothstep(a, 0.145, 0.26) *
        (1 - T.MathUtils.smoothstep(a, 0.74, 0.97))
      : 0;
    const force = Math.min(
      1,
      speed / 6 + (dodge ? 0.77 : 0) + Math.sin(pi * a) * 0.73,
    );
    pull = sample !== undefined ? force : T.MathUtils.damp(pull, force, 11, dt);
    // Body settles on the planted leg, shoulders bank through a turn. No extra root travel.
    const dy = root.rotation.y - prior;
    prior = root.rotation.y;
    turn = T.MathUtils.damp(
      turn,
      !a && !dodge && speed > 1
        ? T.MathUtils.clamp(
            Math.atan2(Math.sin(dy), Math.cos(dy)) * 1.12,
            -0.27,
            0.27,
          )
        : 0,
      21,
      dt,
    );
    brake = T.MathUtils.damp(
      brake,
      speed < 0.2 && !a && !dodge ? pull : 0,
      26,
      dt,
    );

    chest.rotateZ(-turn);
    chest.rotateX(0.14 * brake);
    const twin = k === 1 || k === 5 || (k === 0 && combo > 1);
    for (const [
      i,
      { s, blade, lock, end, tail, pleat, leg },
    ] of arms.entries()) {
      const sw = Math.sin(now * 2.65 + i);
      lock.rotation.set(
        0.29 * pull + 0.045 * sw,
        s * 0.025 * sw,
        s * (0.044 + 0.039 * sw),
      );
      end.rotation.set(
        0.28 * pull + 0.088 * Math.sin(now * 3.1 - 1),
        0,
        s * 0.062 * sw,
      );
      tail.rotation.set(
        0.104 + 0.661 * pull + 0.095 * sw,
        0.09 * s * sw,
        0.056 * s,
      );
      pleat.rotation.x = Math.min(0.068, leg.rotation.x * 0.68);
      const f = Math.sin(pi * a);
      if ((twin || (k === 0 && combo === 1 && i === 0)) && a > 0) {
        const extend =
          T.MathUtils.smoothstep(a, 0.04, twin ? 0.19 : 0.28) *
          (1 - T.MathUtils.smoothstep(a, twin ? 0.724 : 0.61, 0.98));
        blade.rotation.set(
          -0.53 * (1 - extend),
          0,
          -s * (0.64 + 0.9 * extend),
          "ZXY",
        );
      } else
        blade.rotation.set(
          -0.53 + f * 1.21 + flare.value * 0.45,
          0,
          s * (-0.61 + f * 0.5),
          "ZXY",
        );
    }
    // The original mixer owns the other actions, facial channels and hand
    // articulation. Grounded motion is evaluated last (no baked-run override).
    if (sample === undefined) {
      grounded.step(dt, {
        speed, dodge, strike: a,
        enabled: !air && !land && !hit && !dead && (!a || (k===0 && combo===1)),
      });
    } else grounded.reset(); // retained studio's isolated historical frames
    root.updateMatrixWorld(true);
  }
  animate(0.016, 0, 0, 0, 0, false, 0, 0, 0, 0);
  return {
    root,
    animate,
    blades,
    poseSource: grounded.source,
    lod,
    material,
    express: (mode: string) => (expression = mode),
    settle: () => {
      grounded.reset();
      pull = turn = brake = 0;
      prior = root.rotation.y;
    },
    ankle: (left: boolean) => feet[Number(left)].getWorldPosition(new V()),
    gaze: () => head.getWorldQuaternion(new T.Quaternion()),
    face: () => head.localToWorld(new V(0, 0.082, 0.058)),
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
