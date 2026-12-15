// Display-space ink on the skin itself, using the original bind-space position.
// Coordinates are traced on a 770-unit copy of 07 and 15, origin (385,348).
import * as T from "three";
import irisMap from "../../assets/characters/v080/parts/lagoon.png?url";
import browMap from "../../assets/characters/v080/parts/brow.png?url";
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
    flush: 0.23 + 0.5 * delight + 0.32 * struggle + 0.04 * joy,
    pupilScale: 1 - stare * 0.14,
  };
}

function eye(c, mask, brow, p) {
  const { joy, delight, stare, hurt, sorrow, anger, tension, closed, lift } = p;
  const ink = "#321828",
    amber = "#652c36";
  const x = (t) => 34 + 74 * t;
  // Both edge functions converge on the same cubic arc at blink=1.
  const shut = (t) => 12 + 5.4 * Math.sin(t * Math.PI) - 6 * t;
  const hi = (t) =>
    mix(
      7 -
        52 * t +
        40 * t * t -
        4 * t ** 3 -
        (joy * 5 + sorrow * 5 + stare * 8) * (1 - t) -
        12 * stare * Math.sin(t * Math.PI) +
        delight * 7 * Math.sin(t * Math.PI) +
        tension * (8 - 12 * t) +
        hurt * 7,
      shut(t),
      closed,
    );
  const lo = (t) =>
    mix(
      7 +
        25 * Math.sqrt(t) -
        16 * t * t -
        25 * t ** 7 -
        (joy * 5 + sorrow * 5 + stare * 8) * (1 - t) ** 4 +
        tension * (8 - 12 * t) * (1 - t) ** 5 +
        hurt * 7 * (1 - t) ** 5 +
        Math.sin(t * Math.PI) *
          (4 * stare - 7 * delight - 6 * hurt - 4 * sorrow),
      shut(t),
      closed,
    );
  function band(a, b, start = 0, end = 1) {
    const path = new Path2D();
    for (let j = 0; j <= 80; j++) {
      const t = mix(start, end, j / 80);
      path.lineTo(x(t), a(t));
    }
    for (let j = 80; j >= 0; j--) {
      const t = mix(start, end, j / 80);
      path.lineTo(x(t), b(t));
    }
    path.closePath();
    return path;
  }
  // A separate aperture, so neither the lagoon nor its glint can escape.
  if (closed < 1) {
    const hole = band(hi, (t) => Math.max(hi(t), lo(t)));
    mask.save();
    mask.clip(hole);
    // Taper the tear duct into skin below the tip of the liner.
    mask.beginPath();
    mask.ellipse(79, -5, 41, 33, 0, 0, Math.PI * 2);
    mask.clip();
    mask.fillStyle = "#fffefe";
    mask.fillRect(30, -44, 85, 78);
    mask.fillStyle = gradient(mask, 0, -14, 0, 15, [
      [0, "#b6a5b5"],
      [0.7, "#ded5d9"],
      [1, "#eee8eb"],
    ]);
    mask.fill(band(hi, (t) => hi(t) + 9.8 - 3.5 * t));
    mask.restore();
  }
  // Soft socket and the fine, tapered double lid.
  const crease = (t) =>
    hi(t) - mix(10 + 5 * Math.sin(t * Math.PI) - 4 * t, 10, closed);
  c.fillStyle = gradient(c, 34, 0, 108, 0, [
    [0, "#b8503200"],
    [0.23, "#b850321b"],
    [0.74, "#b850322b"],
    [1, "#b8503200"],
  ]);
  c.fill(band((t) => crease(t) - 6 * Math.sin(t * Math.PI), hi));
  c.fillStyle = gradient(c, 33, 0, 112, 0, [
    [0, "#9e624144"],
    [0.22, "#77302c"],
    [0.84, "#843b39ab"],
    [1, "#78363800"],
  ]);
  c.fill(
    band(
      (t) => crease(t) - 0.7 * Math.sin(Math.PI * t),
      (t) => crease(t) + 1.1 * Math.sin(Math.PI * t),
    ),
  );
  // Inner liner, upper curl and its three outward-facing, individually tapered lashes.
  const width = (t) =>
    mix(
      10 * sat(t * 3.5) ** 0.95 * (0.68 + 0.32 * t),
      7.2 * (0.02 + 0.96 * Math.sin(Math.PI * t) ** 0.65),
      closed,
    );
  const top = (t) => hi(t) - width(t);
  c.fillStyle = gradient(c, 33, 0, 110, 0, [
    [0, "#6c3240"],
    [0.3, "#351526"],
    [0.68, "#281422"],
    [1, "#451f2d"],
  ]);
  c.fill(
    band(
      (t) => top(t),
      (t) => hi(t) + 0.32,
    ),
  );
  c.save();
  c.globalAlpha = 1 - closed;
  pen(
    c,
    `M36 ${hi(0) - 6} Q45 ${top(0.21) + 1} 65 ${top(0.4) + 1} Q47 ${top(0.18) + 2} 36 ${hi(0) - 6}`,
    "#542432",
  );
  c.restore();
  const wing = hi(1);
  pen(
    c,
    `M97 ${top(0.85)} Q119 ${wing - 4} 130 ${wing - 10} Q118 ${wing - 2} 113 ${wing + 4} Q107 ${wing + 9} 104 ${lo(0.94)} L107 ${hi(0.98)} Z`,
    ink,
  );
  c.fillStyle = gradient(c, 38, 0, 110, 0, [
    [0, "#ef928322"],
    [0.5, "#db838552"],
    [1, "#97485311"],
  ]);
  c.fill(
    band(
      (t) => top(t) + 2,
      (t) => top(t) + 2 + 1.05 * Math.sin(Math.PI * t),
      0.15,
      0.96,
    ),
  );
  for (const [t, reach, len] of [
    [0.63, 5, -6],
    [0.77, 8, -5],
    [0.9, 9, -6],
  ]) {
    const xx = x(t),
      yy = mix(top(t) + 1.4, hi(t) - 1.5, closed),
      d = mix(len, 7, closed);
    pen(
      c,
      `M${xx - 4} ${yy} q${reach * 0.52} ${d * 0.03} ${reach + 5} ${d} q${-reach * 0.48} ${-d * 0.94} ${-reach + 1} ${-d + 0.98}Z`,
      ink,
    );
  }
  c.save();
  c.globalAlpha = 1 - closed;
  c.fillStyle = gradient(c, 58, 0, 109, 0, [
    [0, "#8139394a"],
    [0.38, amber],
    [1, ink],
  ]);
  c.fill(
    band(
      (t) => lo(t) - 0.29 - 1.7 * t ** 14,
      (t) => lo(t) + 1.02 + 10 * t ** 14,
      0.29,
    ),
  );
  for (const [t, dx, dy] of [
    [0.62, 3, 4],
    [0.73, 5, 4],
    [0.83, 6, 3],
    [0.9, 6, 0.4],
  ]) {
    const xx = x(t),
      yy = lo(t);
    pen(
      c,
      `M${xx - 1.4} ${yy + 0.2} q${dx} -.45 ${dx + 1.4} ${dy} q-1.6 ${-dy - 0.9} ${-dx + 0.8} ${-dy - 1.4}Z`,
      amber,
    );
  }
  if (sorrow) {
    pen(c, "M79 18 Q84 12 91 14 Q97 10 101 15 Q98 23 86 20Z", "#effaffa8");
    pen(c, "M92 16q3-5 6-2q0 3-6 2", "#fff");
    stroke(c, "M83 20Q101 25 102 14", "#ab7a7788", 0.85);
  }
  c.restore();
  c.save();
  c.translate(30, -26 - lift + 6 * tension - 12 * sorrow + 1.7 * closed);
  c.rotate(
    -0.015 +
      0.104 * joy +
      0.14 * closed +
      0.075 * stare +
      0.28 * sorrow -
      0.132 * tension,
  );
  c.drawImage(brow, -6, -25, 104, 31);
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
  c.translate(0, 106);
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
      const end = -2 - smile;
      const color = gradient(c, 1, 0, 28, 0, [
        [0, "#b06a6466"],
        [0.53, "#853e3c"],
        [1, "#351219"],
      ]);
      pen(
        c,
        `M1 1 Q7 -1 14 -.7 Q22 ${mix(-0.7, end, 0.3)} 26 ${end - 0.35}
      Q30 ${end - 2} 27 ${end + 1} Q22 ${mix(0.88, end, 0.43)} 14 .67 Q7 .55 1 1`,
        color,
      );
      c.restore();
    }
    c.restore();
  }
  if (struggle) {
    c.save();
    c.scale(1, gap / 13);
    const teeth =
      "M-28 3 Q-26 -8 -18 -6 Q0 -3 18 -6 Q26 -8 28 3 Q28 7 22 6.5 Q1 5 -21 6.5 Q-29 7 -28 3Z";
    pen(c, teeth, "#fffdfb");
    stroke(c, teeth, "#562530", 1.9);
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
    pen(c, "M-24 5Q-19 -2 0 .6Q19 -2 24 5L28 16H-28Z", "#f5aeab");
    pen(c, "M-22 -14H22L20 -4Q0 -1 -20 -4Z", "#fffaf7");
    c.restore();
    stroke(c, line, "#5f292b", 1.4);
    c.restore();
  }
  c.translate(0, gap * 0.56);
  stroke(c, "M-8 5Q-5 6 -3 5M0 5l1 0M4 5l.3 0", "#ffffffb7", 1.1);
  pen(c, "M-8 12Q0 11 8 12Q1 19 -8 12", "#c975683e");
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
    float fade=(1.-smoothstep(.85,1.22,-nearYaw))*(1.-smoothstep(1.71,2.1,a));
    // Local position in painted coordinates. Ease the inner edge toward the
    // bridge on the receding half, and shorten the near wing. No angle bins.
    vec2 q=vec2(abs(mm.x),-mm.y)/.565-vec2(0.,35.);
    float ocular=1.-smoothstep(27.,64.,q.y);
    vec2 eye=q;
    eye.x=70.+(q.x-70.+6.*farHalf)*(1.+.064*nearHalf-.15*farHalf);
    eye.y+=2.5*nearHalf-1.2*farHalf + clamp(pitch,-.42,.42)*(q.x-70.)*.27;
    eye.y+=profile*(4.*smoothstep(70.,105.,eye.x)-1.35);
    // Keep eyebrow tails from wrapping over the far ridge in three-quarter views.
    float brow=1.-smoothstep(-26.,-20.,eye.y);
    eye.x+=brow*farHalf*8.*smoothstep(43.,109.,eye.x);
    vec2 uv=(vec2(side*eye.x,eye.y)+vec2(144.,72.))/vec2(288.,216.);
    vec4 sclera=texture2D(faceWhite080,uv);
    if(sclera.a>0.){
      // Foreshortening of the iris exceeds that of the eyelid in sheets 13/14.
      vec2 radii=vec2(20.*(1.-.42*profile-(.17-.08*profile)*nearHalf+.225*farHalf),22.7)*facePose080.x;
      vec2 pupil=(eye-vec2(69.5-3.8*profile+1.1*farHalf,-2.1))/radii;
      float radius=length(pupil);
      float edge=min(.28,max(.01,fwidth(radius)*.58));
      vec3 lagoon=texture2D(faceIris080,.5+.5*pupil).rgb;
      // Narrow the pupil ellipse more slowly than the iris, retaining the
      // dark centre even where the visible pupil becomes subpixel-thin.
      float rim=smoothstep(.77,.95,radius);
      float pupilShade=1.-smoothstep(.18,.40,length(pupil*vec2(.93,.76)));
      lagoon*=1.-profile*(.32*rim+.46*pupilShade+.08);
      vec2 spec=(pupil-vec2(-.054-.04*sin(nearYaw),-.11-.06*pitch))*radii;
      float r=length(spec*vec2(1.+.52*profile,1.));
      float glint=1.-smoothstep(2.67-.5*fwidth(r),3.26+.5*fwidth(r),r);
      lagoon=mix(lagoon,vec3(1.),glint);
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

export async function projection(material) {
  const loader = new T.ImageLoader();
  const [iris, brow, blush] = await Promise.all(
    [irisMap, browMap, blushMap].map((url) => loader.loadAsync(url)),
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
  material.customProgramCacheKey = () => key + "-parts080";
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
  }) => {
    uniforms.faceOn080.value = enabled;
    uniforms.faceGrey080.value = grayscale;
    if (!enabled) return;
    view.set(yaw, pitch);
    const state = [expression, blink, smile, talk].join(",");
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
      eye(ink.c, white.c, brow, p);
      ink.c.restore();
      white.c.restore();
    }
    mouth(ink.c, p);
  };
}
