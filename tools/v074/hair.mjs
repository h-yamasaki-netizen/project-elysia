// Serena 074. Cross-section and UV convention carried forward from 073 B. Control cage lengths in mm relative to the face pivot.
// +X is the illustration's right, +Y goes down the sheet, +Z is forward.
// The fourth control coordinate is the half-width of a tapered lock.
import { Vector3 } from "three";
const { sin, cos, PI, min, max } = Math;
const V = (...a) => new Vector3(...a);
const unit = (x) => max(0, min(1, x));
const fade = (a, b, x) => {
  const t = unit((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const toPoint = ([x, y, z]) => V(x, 1700 - y, z);

function mesh() {
  return { pos: [], uv: [], j: [], w: [], idx: [] };
}
function paste(to, from) {
  const off = to.pos.length / 3;
  for (const key of ["pos", "uv", "j", "w"])
    for (const p of from[key]) to[key].push(p);
  for (const i of from.idx) to.idx.push(i + off);
}
function curve(points, t) {
  const k = (points.length - 1) * unit(t);
  const i = min(Math.floor(k), points.length - 2),
    u = k - i;
  return points[i].map((b, j) => {
    const c = points[i + 1][j],
      a = points[max(0, i - 1)][j],
      d = points[min(points.length - 1, i + 2)][j];
    return (
      b +
      0.5 *
        u *
        (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * b - 3 * c + d - a)))
    );
  });
}
function gather(g, p) {
  const out = mesh(),
    u = g.data(p.attributes.TEXCOORD_0);
  const map = new Map(),
    idx = g.data(p.indices);
  const attrs = [
    ["pos", "POSITION", 3],
    ["uv", "TEXCOORD_0", 2],
    ["j", "JOINTS_0", 4],
    ["w", "WEIGHTS_0", 4],
  ].map(([a, b, c]) => [a, g.data(p.attributes[b]), c]);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    if (Math.floor(u[a * 2] * 8) + 8 * Math.floor((1 - u[a * 2 + 1]) * 4) < 4)
      continue;
    for (let k = i; k < i + 3; k++) {
      const j = idx[k];
      if (!map.has(j)) {
        map.set(j, map.size);
        for (const [dest, v, n] of attrs)
          out[dest].push(...v.subarray(j * n, j * n + n));
      }
      out.idx.push(map.get(j));
    }
  }
  return out;
}
export function recutHair(g, lod) {
  const game = lod === "Game";
  const joints = g.json.skins[0].joints.map((i) => g.json.nodes[i].name);
  const bone = (name) => {
    let i = joints.indexOf(name);
    if (i < 0) throw Error(name);
    return i;
  };
  const head = bone("head");
  const groups = Object.fromEntries(
    ["Crown", "Fringe", "Temples", "Mantle", "Wisps"].map((k) => [k, mesh()]),
  );
  const { Crown, Fringe, Temples, Mantle, Wisps } = groups;
  function vertex(m, p, tile, u, v, mode, x, y) {
    m.pos.push(p.x * 0.001, p.y * 0.001, p.z * 0.001);
    m.uv.push(
      (tile + 0.021 + 0.958 * unit(u)) / 8,
      1 - (0.021 + 0.958 * unit(v)) / 4,
    );
    if (mode === "static") {
      m.j.push(head, 0, 0, 0);
      m.w.push(1, 0, 0, 0);
      return;
    }
    const side = x < 0 ? "right" : "left";
    if (mode === "temple") {
      const w = fade(55, 186, y);
      m.j.push(head, bone(side + "Temple"), 0, 0);
      m.w.push(1 - w, w, 0, 0);
    } else {
      const w = fade(20, 195, y),
        w2 = fade(236, 427, y),
        l = fade(-54, 54, x);
      if (w2 === 0) {
        m.j.push(head, bone("leftLocks"), bone("rightLocks"), 0);
        m.w.push(1 - w, w * l, w * (1 - l), 0);
      } else {
        m.j.push(
          bone("leftLocks"),
          bone("rightLocks"),
          bone("leftEnds"),
          bone("rightEnds"),
        );
        m.w.push((1 - w2) * l, (1 - w2) * (1 - l), w2 * l, w2 * (1 - l));
      }
    }
  }
  // Lenticular hair ribbon with a low ridge and gently bevelled edges.
  function lock(
    m,
    points,
    tile = 0,
    front = [0, 0, 1],
    mode = "static",
    thickness = 0.32,
    roll = 0,
    detail = 1,
  ) {
    const rows = Math.ceil((points.length - 1) * (game ? 3.55 : 6.2) * detail),
      n = detail < 0.89 ? (game ? 6 : 8) : game ? 8 : 14;
    const offset = m.pos.length / 3;
    let prev;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows,
        a = curve(points, t),
        cen = toPoint(a);
      const tang = toPoint(curve(points, t + 0.002))
        .sub(toPoint(curve(points, t - 0.002)))
        .normalize();
      const guide = V(...front);
      if (m === Fringe) guide.y += 1.1 * fade(-32, -118, a[1]);
      let across = guide.cross(tang).normalize();
      if (prev && across.dot(prev) < 0) across.negate();
      prev = across.clone();
      across.applyAxisAngle(
        tang,
        roll * (0.5 - cos(t * PI)) + 0.065 * sin(6 * t + tile),
      );
      const normal = tang.clone().cross(across).normalize();
      const r = max(0.12, a[3]);
      for (let j = 0; j < n; j++) {
        const angle = (j * 2 * PI) / n;
        const w = -cos(angle),
          dep = sin(angle);
        const p = cen
          .clone()
          .addScaledVector(across, r * w)
          .addScaledVector(
            normal,
            r * thickness * (dep * (1 - 0.37 * w * w) + 0.12 * w * w + 0.052 * sin(PI * w)),
          );
        vertex(m, p, tile, 0.5 + 0.499 * w, t, mode, a[0], a[1]);
        if (i > 0) {
          const k = offset + i * n + j,
            l = offset + i * n + ((j + 1) % n);
          m.idx.push(k - n, k, l, l, l - n, k - n);
        }
      }
    }
  }
  // Scalloped under-cap, laid from the vertex over the nape.
  const N = game ? 48 : 80,
    M = game ? 16 : 25;
  for (let i = 0; i <= M; i++) {
    let t = i / M;
    for (let j = 0; j <= N; j++) {
      const a = (2 * PI * j) / N,
        c = cos(a),
        s = sin(a),
        b =
          0.007 +
          t *
            (2.36 -
              1.12 * fade(-0.41, 0.74, c) -
              0.67 * Math.exp(-(((c + 0.04) / 0.405) ** 2)));
      const r = sin(b) * (1 + 0.014 * sin(a * 12 + 2 * b));
      vertex(
        Crown,
        V(98 * r * s, 1707 + 132 * cos(b), -14 + 120 * r * c),
        3,
        0.5 + 0.469 * cos(8 * a),
        t,
        "static",
      );
      if (i && j) {
        let k = i * (N + 1) + j;
        Crown.idx.push(k - N - 2, k - 1, k, k, k - N - 1, k - N - 2);
      }
    }
  }
  const B = (a, ...rest) => lock(Fringe, a, ...rest);
  const F = [0, 0, 1],
    R = [0, 0, -1];
  // Sheet 01, scaled about the pupil line. One blade crosses the bridge.
  // The return line is shorter and tapers on the opposite side of the nose.
  B([[-12,-134,37,3],[-13,-118,78,12],[-14,-92,98,20],[-11,-60,106,24],
    [-6,-32,109,22],[0,-6,107,16],[7,11,103,10],[15,23,98,4],[23,31,93,.14]],0,F,"static",.245,-.14);
  B([[-20,-110,75,2],[-28,-72,98,8],[-24,-39,105,8],[-15,-13,106,7],
    [-3,8,104,4],[6,20,100,1.3],[9,26,97,.12]],3,F,"static",.21,.22);
  B([[-9,-108,86,.2],[0,-82,102,7],[9,-57,105,11],[14,-28,104,11],
    [13,-9,105,7],[10,9,101,3],[14,22,98,.1]],0,F,"static",.28,.11);
  B([[-20,-90,101,.2],[-21,-67,109,1.35],[-17,-39,113,2.1],
    [-10,-13,112,1.3],[3,11,105,.1]],2,F,"static",.35,0,.8);
  B([[-18,-109,75,.4],[-12,-130,66,6],[0,-142,47,7],[14,-139,28,6],
    [35,-129,11,.18]],0,[0,.71,1],"static",.39,.21);
  B([[-13,-129,33,1],[-17,-125,62,7],[-13,-118,84,8],[-9,-105,94,6],[-8,-83,102,.15]],0,[-.1,.28,1],"static",.27,.22);
  B([[-14,-117,75,.2],[-12,-96,97,2],[-6,-73,113,3],[6,-52,116,2.7],
    [22,-37,113,1.8],[40,-29,105,.13]],2,F,"static",.34,.09);
  for (const s of [-1,1]) {
    const strand = (m,pts,tile=0,depth=.31,twist=.18,n=[.36,0,1],mode="static",detail=1) =>
      lock(m,pts.map(([x,y,z,r])=>[x*s,y,z,r]),tile,[n[0]*s,n[1],n[2]],mode,depth,s*twist,detail);
    const fore = (...args)=>strand(Fringe,...args);
    const root = -13*s;
    strand(Crown,[[root,-133,31,6],[26,-126,31,19],[60,-106,30,26],[84,-74,20,27],
      [94,-37,11,22],[94,-7,-21,9],[110,11,-56,.1]],0,.33,.26,[.5,.6,.8]);
    strand(Crown,[[root,-133,10,8],[40,-121,2,21],[69,-104,-13,25],[93,-68,-25,23],
      [101,-22,-45,22],[103,6,-63,11],[120,49,-84,.16]],3,.36,.28,[.62,.5,-.61]);
    // Unequal parting and swept wings, descending to the outer lash line.
    fore([[root,-125,50,2],[29,-111,70,21],[56,-85,74,27],[72,-51,60,31],
      [81,-16,43,19],[94,5,20,.15]],3,.31,.15,[.52,.1,1]);
    fore([[root,-124,65,1],[20,-111,85,16],[32,-85,99,20],[42,-57,100,22],
      [54,-32+2*s,97,20],[69,-13+2*s,85,15],[90,-1+2*s,64,10],[109,0+2*s,49,5],[121,-5+2*s,31,.13]],
      0,.30,.16,[.34,.18,1]);
    fore([[11,-107,82,1],[23,-71,101,13],[33,-42,102,16],[48,-20,99,13],
      [64,-10+2*s,87,9],[82,1+2*s,69,6],[108,13+3*s,37,.13]],s<0?0:3,.24,.1);
    fore([[11,-106,84,.1],[15,-73,99,6],[22,-50,104,8],[32,-29,101,6],
      [47,-13,92,3],[64,-4,80,.12]],3,.21,.15);
    fore([[32,-93,102,.13],[38,-65,108,1.8],[51,-36,105,2.6],[70,-19,93,2.1],
      [85,-7,78,1.3],[103,-2,62,.14]],2,.34,.14,F,"static",.79);
    // Fine upper point, bent inward; a lower curved blade passes behind it.
    fore([[80,-55,48,3],[84,-18,46,12],[82,7,48,11],[76,29,53,9],
      [67,41,58,5],[52,51+2*s,64,.12]],3,.33,.31,[.6,0,.91]);
    fore([[90,-34,22,1],[91,-2,30,11],[86,23,39,12],[78,46,50,7],
      [66,57,56,4],[52,64-s,59,.12]],0,.37,.21,[.66,0,.8]);
    fore([[85,-19,47,.2],[86,3,53,2.3],[79,25,59,2],[66,42,64,.12]],2,.29,.25,F,"static",.8);
    // Fill the temple triangle exposed in the first profile turn.
    fore([[53,-102,65,4],[61,-81,84,17],[67,-59,82,18],[74,-31,69,17],
       [77,-11,54,11],[87,5,28,2],[98,8,9,.18]],3,.37,.12,[.68,0,.76]);
    // Close the strip of exposed scalp above the ear, keeping the ear open.
    fore([[71,-84,38,1],[86,-61,36,15],[94,-32,24,20],[92,-11,12,16],
      [100,5,-11,8],[119,14,-41,.16]],0,.31,.2,[.95,0,.3]);
    // A turned-back petal, behind the ear rather than a third cheek spike.
    fore([[83,-26,18,1],[93,0,4,9],[105,20,-27,11],[128,38,-59,7],[154,44,-86,.12]],3,.39,.21,[.81,0,.68]);
    fore([[90,-59,28,.3],[105,-22,32,4],[122,7,28,3.4],[151,32,17,3.1],
      [164,52,7,2.6],[161,69,-4,2],[148,75,-11,1],[142,70,-22,.13]],0,.47,.08,[.45,0,1]);
    fore([[89,-53,33,.16],[109,-13,30,1.3],[144,18,23,1.6],[159,42,13,1.3],
      [155,64,-12,.12]],2,.47,.14,F,"static",.75);
    strand(Temples,[[78,-32,-14,1],[89,21,-23,14],[86,71,-25,17],[91,112,-35,9],
      [99,164,-49,.11]],3,.51,.21);
    strand(Temples,[[89,-8,-38,1],[94,40,-53,19],[103,92,-54,13],[119,146,-66,9],
      [143,176,-99,.18]],0,.5,.28);
    // Face lock drops vertically past the ear, skims the shoulder, curls out.
    strand(Temples,[[84,-17,23,1],[81,24,29,12],[77,71,33,14],[71,108,42,13],
      [71,139,63,10],[79,174,102,10],[93,204,129,12],[104,223,144,11],[109,247,145,10],
      [103,268,142,8],[88,284,137,6],[80,301,130,4],[83,322,112,1.8],[99,334,96,.13]],
      0,.31,.45,[.27,0,1],"temple");
    strand(Temples,[[86,17,27,.13],[84,66,32,4],[80,117,50,6],[86,160,91,5],[110,204,132,6],
      [117,237,145,4],[111,267,143,2],[91,285,138,.1]],2,.35,.32,[.18,0,1],"temple",.81);
    strand(Wisps,[[73,74,43,.14],[65,112,54,1.8],[62,149,84,1.9],[76,189,121,1.6],
      [96,211,143,1.3],[106,243,156,.15]],2,.3,.26,F,"temple",.83);
    // A thin nape curtain stops high, rather than running the entire way
    // to the belt. The outer and inner curls have independent turning points.
    const layer = (points, tile, depth, roll, orient=-1, fine=false) => {
      const strandPhase = points[1][0]*.073+tile*.6;
      strand(fine?Wisps:Mantle,points.map(([x,y,z,r])=>{
        const amount = fade(55,460,y);
        const wave = sin(y*.014+strandPhase);
        // Pull the outer waves behind the cape at its white seam.
        // Relax again at the waist. Keep the inner mass and centre braid.
        const seam=fade(77,173,y)*(1-fade(237,368,y));
        const spread=fade(328,477,y)*(1-fade(548,635,y));
        const outer=fade(80,223,x);
        const taper=fade(46,147,x);
        return [x + s*amount*(7+10*wave) - seam*taper*(x-61)*.46 + spread*outer*23,
          y + s*amount*16*cos(strandPhase+.013*y) + spread*outer*13,
          z + amount*(8*s*wave) + seam*outer*15 - spread*outer*14,
          r*(1-.13*seam*taper-.09*spread*outer)];
      }), tile,depth,roll,[.24,0,orient],"locks",fine?.82:1);
    };
    layer([[35,-83,-82,5],[56,-27,-99,42],[68,39,-91,42],[74,131,-115,53],
      [85,212,-144,57],[111,283,-147,44],[113,329,-145,31],[91,363,-148,16],[72,378,-159,.15]],1,.46,.3,1);
    layer([[23,-95,-90,7],[29,-22,-120,41],[22,72,-119,49],[28,147,-131,55],
      [38,241,-154,48],[42,327,-157,52],[31,390,-149,39],[14,437,-140,19],[5,471,-130,.14]],3,.44,.37);
    layer([[85,-22,-42,3],[93,37,-64,20],[109,112,-86,23],[138,191,-115,24],[175,264,-123,25],
      [193,328,-103,22],[179,398,-86,20],[144,470,-65,16],[151,521,-59,11],
      [182,566,-64,7],[204,570,-82,.15]],0,.37,.47,1);
    layer([[73,12,-61,.2],[86,92,-88,18],[93,154,-125,21],[113,214,-139,21],
      [139,283,-132,22],[138,343,-114,21],[111,401,-89,16],[86,445,-72,12],
      [83,485,-62,7],[107,514,-70,.12]],3,.42,.52,1);
    // The loose hooks end above the bright cape rather than covering it.
    strand(Wisps,[[95,12,-69,.12],[104,55,-85,7],[117,88,-93,9],[144,114,-97,6],
      [160,136,-94,4],[156,151,-83,2],[144,157,-75,.12]],0,.35,.47,[.28,0,-1],"locks",.83);
    strand(Wisps,[[97,44,-82,.14],[111,78,-101,2],[136,98,-106,3],[147,109,-104,2],
      [150,123,-95,.14]],2,.33,.46,[.3,0,-1],"locks",.77);
    // Thin return arc with a window onto the shoulder.
    layer([[87,58,-67,.2],[110,131,-83,7],[148,188,-95,12],[211,254,-119,14],
      [246,308,-133,12],[252,359,-135,10],[235,396,-128,7],[204,421,-108,3],
      [186,419,-96,.12]],2,.38,.38,1,true);
    layer([[87,49,-61,.12],[107,111,-79,4],[149,161,-81,6],[175,191,-98,6],
      [183,220,-103,4],[163,251,-112,.14]],2,.33,.37,1,true);
    layer([[44,-116,-47,2],[76,-78,-91,23],[83,-10,-104,27],[88,66,-113,26],
      [108,145,-151,25],[150,216,-183,25],[180,273,-201,25],[168,338,-201,23],
      [121,402,-180,21],[119,452,-148,19],[147,506,-125,12],[153,551,-101,7],
      [132,568,-89,.13]],3,.4,.55);
    layer([[80,-57,-85,2],[75,19,-132,13],[86,98,-143,19],[113,172,-182,22],
      [158,238,-215,21],[168,294,-227,18],[142,342,-247,16],[91,394,-253,15],
      [69,447,-242,15],[82,489,-213,8],[115,501,-184,3],[136,491,-175,.1]],0,.34,.61);
    layer([[53,-67,-107,2],[65,-6,-120,10],[65,54,-128,15],[56,123,-145,19],
      [65,207,-173,21],[92,292,-199,20],[95,351,-196,18],[66,408,-178,16],
      [39,476,-152,13],[38,517,-149,8],[61,540,-163,.11]],1,.41,.41,1);
    // Long wave beyond the shoulders. Far edge comes in twice, not one bell.
    layer([[81,5,-105,1],[93,80,-120,12],[121,158,-131,15],[172,227,-156,20],
      [208,281,-176,20],[207,334,-182,19],[177,384,-153,17],
      [171,422,-138,14],[195,472,-116,11],[222,499,-115,6],[246,496,-112,.12]],0,.4,.43);
    layer([[95,93,-103,.1],[130,160,-154,5],[175,203,-178,12],[233,249,-190,11],
      [266,298,-191,9],[275,347,-183,8],[257,396,-188,7],[229,419,-193,4],[206,417,-183,.13]],0,.41,.64,-1,true);
    layer([[130,189,-118,.14],[178,248,-124,7],[225,318,-152,16],[236,379,-140,17],
      [232,443,-121,16],[221,495,-114,13],[195,548,-105,9],[174,560,-111,4],
      [164,555,-128,.14]],3,.41,.45);
    layer([[164,212,-120,.14],[224,273,-147,4],[262,336,-151,5],[275,393,-131,5],
      [260,441,-109,4],[224,466,-100,2],[206,457,-97,.14]],2,.41,.48,-1,true);
    layer([[101,42,-81,.15],[124,97,-99,3],[166,144,-130,4],[196,183,-124,3],
      [204,214,-101,2],[186,244,-97,.11]],0,.37,.31,-1,true);
    layer([[43,-90,-104,.12],[52,-1,-130,6],[49,97,-168,8],[73,187,-197,9],
      [102,274,-243,11],[95,339,-256,9],[62,397,-253,6],[46,454,-229,.17]],2,.32,.38,-1,true);
    layer([[92,23,-111,.14],[97,91,-141,5],[138,167,-177,6],[187,224,-207,6],
      [208,273,-221,5],[194,326,-217,3],[155,365,-231,.11]],2,.36,.32,-1,true);
    layer([[62,318,-157,.22],[58,371,-155,8],[38,446,-149,12],[19,501,-154,11],
      [32,548,-160,9],[66,574,-153,4],[94,562,-159,.1]],3,.37,.57,1,true);
    layer([[93,311,-183,.15],[100,362,-208,8],[67,412,-239,10],[57,480,-237,11],
      [72,528,-220,10],[101,575,-183,7],[113,601,-159,3],[105,618,-147,.1]],0,.36,.63,-1,true);
  }
  // An inner return locks the centre of the parting against the cap.
  lock(Mantle,[[0,-45,-102,4],[5,59,-133,27],[-8,142,-165,31],[4,241,-174,35],
    [-18,312,-171,31],[0,371,-156,22],[34,429,-135,8],[51,447,-123,.12]],3,R,"locks",.37,.38);
  // Three distinct, staggered overlapping ribbons at the back. The crossing
  // sits below the braid. Offsets and bending radii differ on the two sides.
  const middle=(points,tile=0,depth=.38,roll=.3)=>lock(Mantle,points,tile,R,"locks",depth,roll);
  middle([[-3,-133,-9,4],[28,-111,-75,27],[49,-60,-123,32],[57,17,-139,27],[54,94,-160,29],
    [28,176,-188,30],[-17,249,-221,28],[-73,326,-231,25],[-86,389,-241,23],
    [-54,460,-241,21],[-12,522,-224,17],[-10,578,-212,11],[-36,622,-190,5],[-66,630,-156,.12]],0,.36,.59);
  middle([[-14,-131,-12,4],[-42,-105,-85,25],[-60,-48,-125,26],[-64,14,-137,24],
    [-65,87,-157,26],[-90,152,-185,25],[-127,223,-201,23],[-131,286,-226,21],
    [-101,338,-252,20],[-54,376,-250,17],[-40,423,-228,16],[-59,489,-208,14],
    [-106,533,-169,10],[-112,568,-153,4],[-97,585,-142,.1]],3,.36,.43);
  middle([[0,-136,-8,1],[-14,-106,-90,24],[-25,-43,-138,32],[-19,35,-158,34],[3,107,-180,29],
    [38,179,-216,31],[53,251,-247,30],[22,322,-264,28],[-18,385,-263,25],
    [-33,445,-258,22],[-7,507,-249,18],[35,562,-226,16],[48,598,-205,10],[39,627,-182,5],[20,637,-158,.14]],0,.38,.43);
  middle([[24,20,-146,.12],[14,101,-171,14],[-16,167,-198,20],[-62,221,-232,22],
    [-77,281,-241,21],[-42,333,-248,19],[27,387,-257,18],[72,443,-248,17],
    [85,503,-225,12],[69,562,-208,9],[39,596,-176,3],[3,589,-146,.13]],0,.34,-.34);
  middle([[64,196,-213,.12],[89,258,-246,15],[90,324,-245,19],[61,401,-262,17],
    [13,464,-264,14],[-2,506,-256,11],[9,548,-232,9],[29,570,-216,.12]],3,.38,.32);
  middle([[-26,-98,-120,.12],[-35,3,-158,3],[-19,73,-175,5],[1,139,-207,6],
    [30,208,-235,5],[38,265,-263,3],[18,306,-278,.12]],2,.36,.46);
  // Pulled-back twist woven in three passes below each wing on sheet 03.
  for (const side of [-1, 1]) {
    for (let layer = 0; layer < 3; layer++) {
      const strand = [];
      for (let k = 0; k <= 13; k++) {
        const t = k / 13,
          h = 2.094 * layer + 4.1 * t * PI,
          b = 1.29 * t + 0.23;
        const r = sin(PI * t);
        strand.push([
          side * ((108 + 3 * cos(h)) * cos(b) + 8),
          -6 + 41 * t + 9 * r * sin(h),
          -(143 + 3 * r * cos(h)) * sin(b) - 20,
          2 + 4.2 * r,
        ]);
      }
      lock(
        Crown,
        strand,
        layer === 0 ? 3 : 0,
        [side * 0.6, 0.36, -1],
        "static",
        0.71,
        0.12,
        0.75,
      );
    }
  }
  for (const m of g.json.meshes) {
    if (!m.name.startsWith("Hair_")) continue;
    const p = m.primitives[0],
      meshData = game ? gather(g, p) : groups[m.name.slice(5)];
    if (game) for (const part of Object.values(groups)) paste(meshData, part);
    const { pos, uv, j, w, idx } = meshData;
    if (pos.length / 3 >= 65535) throw Error("Hair 074 exceeds 16-bit budget");
    p.attributes.POSITION = g.add(new Float32Array(pos));
    p.attributes.TEXCOORD_0 = g.add(new Float32Array(uv), "VEC2");
    p.attributes.JOINTS_0 = g.add(new Uint16Array(j), "VEC4");
    p.attributes.WEIGHTS_0 = g.add(new Float32Array(w), "VEC4");

    p.indices = g.add(new Uint16Array(idx), "SCALAR");
    g.normals(p);
  }
}
