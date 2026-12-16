// Display-space ink on the skin itself, using the original bind-space position.
// Coordinates are traced on a 770-unit copy of 07 and 15, origin (385,348).
import * as T from "three";
import irisMap from "../../assets/characters/v080/parts/lagoon.png?url";
import { path } from "./paths.js";
import blushMap from "../../assets/characters/v080/parts/blush.png?url";

const mix = (a, b, t) => a + (b - a) * t;
const sat = (t) => Math.max(0, Math.min(t, 1));

function gradient(c, x1, y1, x2, y2, stops) {
  const g = c.createLinearGradient(x1, y1, x2, y2);
  for (const [t, color] of stops) g.addColorStop(t, color);
  return g;
}
function pen(c, path, color) {
  c.fillStyle = color;
  c.fill(new Path2D(path));
}
function stroke(c, path, color, w) {
  c.lineWidth = w;
  c.strokeStyle = color;
  c.lineCap = "round";
  c.stroke(new Path2D(path));
}
// Expressions are blended in drawing coordinates. Neither the camera nor the
// C contour weights enter this function, so that B/C share the exact same pose.
function pose(expression, blink, smile, talk) {
  const i = expression;
  const delight = +(i === 2),
    stare = +(i === 6),
    hurt = +(i === 8),
    sorrow = +(i === 7),
    anger = +(i === 5),
    focus = +(i === 4);
  const joy = Math.max(+(i === 1), delight, smile),
    struggle = Math.max(anger, hurt);
  const closed = Math.max(blink, +(i === 3));
  return {
    i,
    joy,
    delight,
    stare,
    hurt,
    sorrow,
    anger,
    focus,
    struggle,
    closed,
    talk,
    tension: focus * 0.64 + anger + hurt * 0.81,
    lift: joy * 4 + delight * 6 + stare * 9 + sorrow * 4,
    flush: 0.14 + 0.5 * delight + 0.32 * struggle + 0.04 * joy,
    pupilScale: 1 - stare * 0.14,
  };
}

function eye(c, mask, p, hair, pressure) {
  const { joy, delight, stare, hurt, sorrow, anger, tension, closed, lift } = p;
  // The upper and lower endpoints of the aperture deform together. The ink
  // converges on the 12 closed eye line independent of iris masking.
  const active = joy || stare || sorrow || tension || closed;
  const warp = active
    ? (x, y) => {
        const t = sat((x - 33.5) / 73.5),
          arch = Math.sin(t * Math.PI);
        const u = sat((y - 7 + 20 * t) / 14);
        const shift =
          -(joy * 5 + sorrow * 5 + stare * 8) * (1 - t) +
          tension * (8 - 12 * t) +
          hurt * 7 +
          arch *
            mix(
              delight * 7 - 12 * stare,
              4 * stare - 7 * delight - 6 * hurt - 4 * sorrow,
              u,
            );
        return mix(y + shift, 12 + 4.9 * arch - 6 * t, closed);
      }
    : null;
  if (closed < 1) {
    const hole = path("aperture", warp);
    mask.save();
    mask.clip(hole);
    mask.fillStyle = gradient(mask, 0, -10, 0, 18, [
      [0, "#ede9ee"],
      [1, "#fffefe"],
    ]);
    mask.fillRect(28, -44, 88, 82);
    mask.fillStyle = gradient(mask, 0, -15, 0, 14, [
      [0, "#958694"],
      [0.7, "#d9cfd7"],
      [1, "#ebe2e5"],
    ]);
    mask.fill(path("shade", warp));
    mask.restore();
  }
  c.save();
  c.translate(0, 12 * closed - joy * 2 - stare * 8 + tension * 2);
  c.globalAlpha = 1 - 0.6 * closed;
  c.fillStyle = "#bf684f2b";
  c.fill(path("crease-shadow"));
  c.fillStyle = "#ffe7cbab";
  c.fill(path("fold-light"));
  c.fillStyle = "#823937d9";
  c.fill(path("crease"));
  c.restore();
  const ink = "#301325";
  if (closed < 1) {
    c.fillStyle = gradient(c, 33, 2, 115, 0, [
      [0, "#672838"],
      [0.28, "#391424"],
      [0.72, "#271022"],
      [1, "#401b2a"],
    ]);
    const upper = path("upper", warp);
    c.fill(upper);
    if (pressure > 1) {
      c.strokeStyle = "#391626cb";
      c.lineWidth = 10 * (pressure - 1) * (1 - closed);
      c.stroke(upper);
    }
    for (const id of ["tuft-a", "tuft-b", "tuft-c", "lash-tip", "corner"])
      c.fill(path(id, warp));
    c.fillStyle = "#a5666444";
    c.fill(path("lash-rim", warp));
    c.save();
    c.clip(upper);
    c.fillStyle = gradient(c, 42, 0, 100, 0, [
      [0, "#6e2d4534"],
      [0.56, "#af589663"],
      [1, "#70354835"],
    ]);
    c.fill(path("lash-reflex", warp));
    c.fillStyle = "#b275936f";
    c.fill(path("lash-fibre", warp));
    c.restore();
    c.fillStyle = "#bb8a8961";
    c.fill(path("wetline", warp));
    c.fillStyle = gradient(c, 52, 0, 103, 0, [
      [0, "#81393942"],
      [0.5, "#642637"],
      [1, ink],
    ]);
    c.fill(path("lower", warp));
    for (const id of ["lower-a", "lower-b", "lower-c", "lower-d"])
      c.fill(path(id, warp));
    if (sorrow) {
      pen(c, "M79 18 Q84 12 91 14 Q97 10 101 15 Q98 23 86 20Z", "#effaffa8");
      pen(c, "M92 16q3-5 6-2q0 3-6 2", "#fff");
      stroke(c, "M83 20Q101 25 102 14", "#ab7a7788", 0.85);
    }
  }
  if (closed > 0) {
    c.save();
    c.globalAlpha = closed * closed;
    c.translate(0, -(1 - closed) * 15);
    c.fillStyle = ink;
    c.fill(path("closed"));
    c.fill(path("closed-tips"));
    c.restore();
  }
  c.save();
  c.translate(30, -26 - lift + 6 * tension - 12 * sorrow + 1.7 * closed);
  c.rotate(
    0.104 * joy +
      0.14 * closed +
      0.075 * stare +
      0.28 * sorrow -
      0.132 * tension,
  );
  c.translate(-30, 26);
  const brow = path(hair ? "brow" : "brow-base");
  c.fillStyle = gradient(c, 40, -44, 40, -20, [
    [0, "#b49ac9"],
    [0.65, "#a58bb8"],
    [1, "#8f709c"],
  ]);
  c.fill(brow);
  c.lineWidth = 0.82;
  c.strokeStyle = "#644376";
  c.stroke(brow);
  c.clip(brow);
  c.lineWidth = 0.55;
  c.strokeStyle = "#4c34639a";
  c.stroke(path("brow-ribs"));
  c.restore();
  if (anger) stroke(c, "M19 0 Q26 2 27 5", "#9b554466", 1.2);
}
function mouth(c, p) {
  const { delight, joy, stare, sorrow, focus, struggle, hurt, closed, talk } =
    p;
  const smile = joy * 5 - 6 * sorrow - 5 * focus - 1.5 * closed;
  const spread =
    28 + 3 * joy + 3 * delight - 4 * sorrow - 3 * focus - 10 * stare - 4 * talk;
  const gap = 22 * delight + 21 * stare + 13 * struggle + 2 * hurt + 20 * talk;
  c.save();
  c.translate(0, 106.6);
  c.scale(spread / 28, 1);
  c.save();
  c.scale(1, 0.41);
  const rose = c.createRadialGradient(0, 4, 2, 0, 4, 23);
  rose.addColorStop(0, "#d4787240");
  rose.addColorStop(1, "#ebada600");
  c.fillStyle = rose;
  c.fillRect(-24, -20, 48, 48);
  c.restore();
  const part = sat(gap / 4);
  if (part < 1) {
    c.save();
    c.globalAlpha = 1 - part;
    for (const sign of [1, -1]) {
      c.save();
      c.scale(sign, 1);

      c.fillStyle = gradient(c, 1, 0, 28, 0, [
        [0, "#9f554db4"],
        [0.4, "#843838"],
        [1, "#351119"],
      ]);
      c.fill(
        path("lip-half", smile ? (x, y) => y - smile * (x / 28) ** 2 : null),
      );
      c.restore();
    }
    c.restore();
  }
  if (struggle) {
    c.save();
    c.scale(1, gap / 13);

    const teeth = path("teeth");
    c.fillStyle = "#fffdfb";
    c.fill(teeth);
    c.strokeStyle = "#562530";
    c.lineWidth = 1.9;
    c.stroke(teeth);
    stroke(c, "M-26 2Q-20 -.8 -7 1M25 1.8Q19 -.7 12 1", "#ab7a81", 1);
    c.restore();
  } else if (part > 0) {
    c.save();
    c.globalAlpha = part;
    const round = Math.max(stare, talk);
    const edge = mix(-2 - smile, 0, round);
    const hh = gap / 2;
    const line = `M-28 ${edge}C${-13 - 15 * round} ${-hh} ${13 + 15 * round} ${-hh} 28 ${edge} C${14 + 14 * round} ${hh * 1.65} ${-14 - 14 * round} ${hh * 1.65} -28 ${edge}Z`;
    pen(c, line, "#863c47");
    c.save();
    c.clip(new Path2D(line));
    c.scale(1, gap / 22);
    c.fillStyle = "#f5aeab";
    c.fill(path("tongue"));
    c.fillStyle = "#fffaf7";
    c.fill(path("tooth-line"));
    c.restore();
    stroke(c, line, "#5f292b", 1.4);
    c.restore();
  }
  c.translate(0, gap * 0.56);
  c.strokeStyle = "#ffffffb7";
  c.lineWidth = 1.1;
  c.stroke(path("lip-light"));
  c.fillStyle = "#c975683e";
  c.fill(path("lip-shadow"));
  c.restore();
}

// Only redraw on expression changes. Pose and view correction are independent.
// Both ink and white masks use premultiplied alpha, including their mip chains.
function layer(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const texture = new T.CanvasTexture(canvas);
  texture.premultiplyAlpha = true;
  texture.flipY = false;
  texture.anisotropy = 2;
  const c = canvas.getContext("2d");
  return {
    texture,
    c,
    reset() {
      c.setTransform(w / 288, 0, 0, h / 216, w / 2, h / 3);
      c.clearRect(-145, -73, 290, 218);
      texture.needsUpdate = true;
    },
  };
}

const declarations = `
  uniform sampler2D faceWhite080;
  uniform sampler2D faceInk080;
  uniform sampler2D faceIris080;
  uniform sampler2D faceBlush080;
  uniform vec2 faceView080;
  uniform vec2 facePose080;
  uniform bool faceOn080;
  uniform bool faceGrey080;
  vec3 paintParts080(vec3 surface, vec3 rest, float shadow){
    vec3 mm=rest*1000.;
    // Nothing is emitted on the back or temples. The skin depth test and the
    // actual geometry of hair and nose perform the final visibility clipping.
    if(mm.z<23.||mm.y>25.||mm.y< -104.) return surface;
    float yaw=faceView080.x, pitch=faceView080.y;
    float a=abs(yaw);
    float side=sign(mm.x);
    float nearYaw=yaw*side;
    float nearHalf=smoothstep(.02,.86,nearYaw);
    float farHalf=smoothstep(.0,.84,-nearYaw);
    float profile=smoothstep(.53,1.38,nearYaw);
    float front=smoothstep(23.,45.,mm.z);
    float fade=(1.-smoothstep(1.195,1.35,-nearYaw))*(1.-smoothstep(1.71,2.1,a));
    // Local position in painted coordinates. Ease the inner edge toward the
    // bridge on the receding half, and shorten the near wing. No angle bins.
    vec2 q=vec2(abs(mm.x),-mm.y)/.565-vec2(0.,35.);
    float ocular=1.-smoothstep(27.,64.,q.y);
    vec2 eye=q;
    eye.x=70.+(q.x-70.+6.*farHalf)*(1.+.064*nearHalf-.15*farHalf);
    eye.y+=2.5*nearHalf-1.2*farHalf + clamp(pitch,-.42,.42)*(q.x-70.)*.27;
    float quarter=smoothstep(.0,.51,a)*(1.-smoothstep(.53,1.09,a));
    float recede=smoothstep(.67,1.19,-nearYaw);
    eye.x+=smoothstep(0.,18.,eye.x)*(quarter*mix(14.2,-10.25,step(0.,nearYaw))+recede*14.5);
    eye.y+=quarter*mix(1.1,6.9,step(0.,nearYaw))-recede*6.7;
    eye.y+=profile*(4.*smoothstep(70.,105.,eye.x)-1.35);
    // Keep eyebrow tails from wrapping over the far ridge in three-quarter views.
    float brow=1.-smoothstep(-26.,-20.,eye.y);
    eye.x+=brow*farHalf*8.*smoothstep(43.,109.,eye.x);
    vec2 uv=(vec2(side*eye.x,eye.y)+vec2(144.,72.))/vec2(288.,216.);
    vec4 sclera=texture2D(faceWhite080,uv);
    if(sclera.a>0.){
      // Foreshortening of the iris exceeds that of the eyelid in sheets 13/14.
      vec2 radii=vec2(20.*(1.-.49*profile-(.27-.19*profile)*nearHalf+(.005+.22*recede)*farHalf),21.8)*facePose080.x;
      vec2 pupil=(eye-vec2(69.-3.8*profile+1.1*farHalf,-2.35))/radii;
      float radius=length(pupil);
      float edge=min(.28,max(.01,fwidth(radius)*.58));
      vec3 lagoon=texture2D(faceIris080,.5+.5*pupil).rgb;
      // Lagoon 09, with a darker limbal rim and plum centre as in 07.
      // Fade the fine radial engraving before the pitch falls below a pixel.
      float angle=atan(pupil.y,pupil.x);
      float spokes=sin(41.*angle+sin(13.*angle))+.44*sin(73.*angle);
      float fine=(1.-smoothstep(.044,.14,edge))*smoothstep(.32,.58,radius);
      lagoon*=1.-.061*spokes*fine;
      float darkLid=1.-smoothstep(-.36,.009,pupil.y);
      lagoon=mix(lagoon,vec3(.11,.076,.185),.52*darkLid);
      float pupilInk=length((pupil-vec2(0.,.060))*vec2(3.55,2.18));
      vec3 aubergine=mix(vec3(.148,.061,.164),vec3(.404,.156,.244),smoothstep(.0,.53,pupil.y));
      lagoon=mix(lagoon,aubergine,.92*(1.-smoothstep(.86,1.05,pupilInk)));
      float limbus=smoothstep(.89,.997,radius);
      lagoon=mix(lagoon,vec3(.095,.067,.185),.64*limbus);
      lagoon+=vec3(.13,.054,.045)*smoothstep(.42,.91,pupil.y)*(1.-limbus);
      float rim=smoothstep(.77,.95,radius);
      float pupilShade=1.-smoothstep(.18,.40,length(pupil*vec2(.93,.76)));
      lagoon*=1.-profile*(.29*rim+.32*pupilShade+.045);
      // A pair of restrained cool reflections and a single primary catch
      // light. Keep them in the pupil's local frame when turning to profile.
      vec2 pool=(pupil-vec2(-.51,-.17))*vec2(5.2,8.9);
      float sky=1.-smoothstep(.56,1.34,length(pool));
      lagoon=mix(lagoon,vec3(.34,.875,1.),.40*sky);
      vec2 facet=abs((pupil-vec2(.714,.23))*vec2(7.9,6.7));
      float star=max(facet.x,facet.y)+2.5*min(facet.x,facet.y);
      float spark=1.-smoothstep(.71,1.31+edge,star);
      lagoon=mix(lagoon,vec3(.96,.998,1.),spark*.81);
      vec2 spec=(pupil-vec2(-.054-.047*sin(nearYaw),-.108-.063*pitch))*radii;
      float r=length(spec*vec2(1.+.52*profile,1.));
      float glint=1.-smoothstep(2.72-.5*fwidth(r),3.17+.5*fwidth(r),r);
      float satellite=length(spec-vec2(1.86,3.84));
      float bead=1.-smoothstep(.44,.94+edge,satellite);
      lagoon=mix(lagoon,vec3(1.),max(glint,bead*.86));
      sclera.rgb=mix(sclera.rgb,lagoon*sclera.a,1.-smoothstep(1.-edge,1.+edge,radius));
    }
    vec2 blushUV=(q-vec2(87.,42.))/vec2(93.,73.)+.5;
    float rouge=texture2D(faceBlush080,blushUV).a*facePose080.y;
    vec3 tint=mix(surface,vec3(.97,.44,.38),rouge);
    vec3 base=tint*(1.-sclera.a)+sclera.rgb;
    vec4 mark=texture2D(faceInk080,uv);
    float accent=smoothstep(37.,54.,eye.x)*(1.-smoothstep(11.,27.,abs(eye.y)));
    vec3 painted=base*(1.-mark.a)+mark.rgb*(1.-accent*.27*profile);
    float alpha=max(mark.a,sclera.a);
    surface=mix(surface,painted*(1.-.13*shadow*alpha),front*fade*ocular);
    // Lips follow the mandibular surface independently of the eyes.
    vec2 lips=q;
    lips.x=(mm.x/.565)*(1.+.064*smoothstep(.43,.92,a)-.23*smoothstep(.91,1.57,a));
    lips.y-=pitch*2.;
    vec2 lipUV=(lips+vec2(144.,72.))/vec2(288.,216.);
    vec4 lipstick=texture2D(faceInk080,lipUV);
    float lipsAlpha=smoothstep(64.,82.,q.y)*(1.-smoothstep(1.57,1.83,a));
    return mix(surface,surface*(1.-lipstick.a)+lipstick.rgb,lipsAlpha*front);
  }
`;

export async function projection(material, pressure) {
  const loader = new T.ImageLoader();
  const [iris, blush] = await Promise.all(
    [irisMap, blushMap].map((url) => loader.loadAsync(url)),
  );
  const white = layer(768, 576),
    ink = layer(1024, 768);
  function tex(img) {
    const t = new T.Texture(img);
    t.flipY = false;
    t.needsUpdate = true;
    return t;
  }
  const view = new T.Vector2(),
    expressionState = new T.Vector2(1, 0.12);
  const uniforms = {
    faceInk080: { value: ink.texture },
    faceWhite080: { value: white.texture },
    faceIris080: { value: tex(iris) },
    faceBlush080: { value: tex(blush) },
    faceView080: { value: view },
    facePose080: { value: expressionState },
    faceOn080: { value: false },
    faceGrey080: { value: false },
  };
  const prev = material.onBeforeCompile,
    key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    prev.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    const anchor = "if(outputLayer==1)";
    if (!shader.fragmentShader.includes(anchor))
      throw Error("Missing head ink hook");
    shader.fragmentShader =
      declarations +
      shader.fragmentShader.replace(
        anchor,
        `
      if(faceOn080) ink=paintParts080(ink,vRest,1.-shade);
      if(faceGrey080) ink=vec3(dot(ink,vec3(.299,.587,.114)));
      ` + anchor,
      );
  };
  material.customProgramCacheKey = () => key + "-parts081";
  material.needsUpdate = true;
  let last;
  return ({
    yaw = 0,
    pitch = 0,
    expression = 0,
    blink = 0,
    smile = 0,
    talk = 0,
    grayscale = false,
    enabled = true,
    hair = true,
  }) => {
    uniforms.faceOn080.value = enabled;
    uniforms.faceGrey080.value = grayscale;
    if (!enabled) return;
    view.set(yaw, pitch);
    const state = [expression, blink, smile, talk, hair].join(",");
    if (last === state) return;
    last = state;
    const p = pose(expression, blink, smile, talk);
    expressionState.set(p.pupilScale, p.flush);
    white.reset();
    ink.reset();
    for (const side of [-1, 1]) {
      for (const { c } of [ink, white]) {
        c.save();
        c.scale(side, 1);
      }
      eye(ink.c, white.c, p, hair, pressure);
      ink.c.restore();
      white.c.restore();
    }
    mouth(ink.c, p);
  };
}
