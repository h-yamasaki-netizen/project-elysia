import * as T from "three";
import { time } from "../../src/actorContext";
type Knot = [number, number, number, number];
const { sin, cos, PI } = Math;
// Artist-authored lofts in millimetres about the normalized head pivot.
// Each rail specifies centre xyz and half width. Curvature, strand tone,
// ink, highlight coordinate and tip compliance are baked into one draw.
export function locks(head: T.Object3D) {
  const position: number[] = [],
    indices: number[] = [],
    detail: number[] = [],
    coords: number[] = [];
  let id = 0;
  function strand(path: Knot[], turn = 0, depth = 8, tone = 1, flex = 0) {
    const centre = new T.CatmullRomCurve3(
      path.map(([x, y, z]) => new T.Vector3(x, y, z)),
      false,
      "catmullrom",
    );
    const widths = new T.CatmullRomCurve3(
      path.map(([, , , r], i) => new T.Vector3(i, r, 0)),
      false,
      "catmullrom",
    );
    const forward = new T.Vector3(sin(turn), 0, cos(turn));
    const w = 10,
      n = 24;
    for (let row = 0; row <= n; row++) {
      const t = row / n,
        c = centre.getPoint(t),
        v = centre.getTangent(t),
        r = Math.max(0.09, widths.getPoint(t).y);
      const right = forward.clone().cross(v).normalize();
      for (let i = 0; i <= w; i++) {
        const u = (i / w) * 2 - 1;
        const p = c
          .clone()
          .addScaledVector(right, r * u)
          .addScaledVector(forward, (1 - u * u) * Math.min(depth, r * 0.58));
        const k = position.length / 3;
        position.push(p.x / 1000, p.y / 1000, p.z / 1000);
        coords.push(u, t);
        detail.push(tone, flex * t * t, id * 0.73, depth / 12);
        if (i && row)
          indices.push(k - w - 2, k - 1, k, k - w - 2, k, k - w - 1);
      }
    }
    id++;
  }
  // Broken fringe, including two off-centre tips over the bridge of the nose.
  strand(
    [
      [-26, 212, 8, 3],
      [-18, 194, 62, 20],
      [-16, 150, 92, 27],
      [-9, 93, 99, 19],
      [9, 45, 92, 9],
      [26, 26, 89, 0],
    ],
    0.02,
    10,
    0.98,
    0.27,
  );
  strand(
    [
      [-8, 217, 8, 2],
      [-2, 191, 70, 12],
      [8, 130, 96, 16],
      [4, 76, 103, 9],
      [-1, 49, 102, 0],
    ],
    0,
    6,
    1.07,
    0.25,
  );
  strand(
    [
      [-29, 179, 81, 5],
      [-31, 112, 99, 10],
      [-16, 65, 103, 8],
      [5, 37, 98, 0],
    ],
    0,
    5,
    1.04,
    0.21,
  );
  for (const s of [-1, 1]) {
    const lock = (
      path: Knot[],
      turn: number,
      d: number,
      tone: number,
      flex: number,
    ) =>
      strand(
        path.map(([x, y, z, w]) => [x * s, y, z, w]),
        turn * s,
        d,
        tone,
        flex,
      );
    lock(
      [
        [10, 218, 0, 1],
        [23, 191, 69, 23],
        [34, 139, 92, 24],
        [51, 94, 87, 20],
        [83, 68, 66, 10],
        [117, 62, 43, 0],
      ],
      0.43,
      9,
      s === 1 ? 1 : 0.96,
      0.25,
    );
    lock(
      [
        [5, 207, 52, 4],
        [18, 157, 94, 16],
        [22, 107, 101, 14],
        [42, 79, 98, 8],
        [75, 64, 85, 0],
      ],
      0.12,
      6,
      1.05,
      0.25,
    );
    lock(
      [
        [36, 210, 15, 1],
        [55, 183, 62, 16],
        [67, 129, 76, 21],
        [76, 78, 66, 15],
        [104, 37, 54, 12],
        [145, 15, 34, 0],
      ],
      0.58,
      11,
      0.92,
      0.47,
    );
    lock(
      [
        [68, 152, 67, 8],
        [79, 77, 63, 11],
        [71, 28, 61, 10],
        [53, 3, 75, 0],
      ],
      0.6,
      7,
      0.9,
      0.38,
    );
    lock(
      [
        [65, 148, 66, 3],
        [71, 94, 76, 4],
        [93, 50, 70, 4],
        [126, 34, 62, 0],
      ],
      0.54,
      4,
      1.1,
      0.45,
    );
    lock(
      [
        [85, 146, 39, 7],
        [98, 82, 40, 19],
        [91, 14, 41, 19],
        [101, -54, 65, 13],
        [146, -104, 73, 0],
      ],
      0.69,
      10,
      0.85,
      0.72,
    );
    lock(
      [
        [99, 94, 31, 5],
        [112, 30, 43, 12],
        [126, -18, 38, 11],
        [170, -43, 10, 0],
      ],
      0.88,
      7,
      0.98,
      1,
    );
    lock(
      [
        [96, 58, 40, 2],
        [96, -14, 59, 11],
        [111, -92, 108, 14],
        [139, -180, 139, 13],
        [129, -269, 163, 0],
      ],
      0.45,
      10,
      0.82,
      1.16,
    );
    lock(
      [
        [104, 17, 37, 3],
        [105, -71, 79, 5],
        [124, -136, 129, 6],
        [154, -178, 143, 0],
      ],
      0.5,
      7,
      0.98,
      1.24,
    );
    // Narrow flyaways accent the larger, darker clumps.
    lock(
      [
        [14, 206, 44, 1],
        [38, 174, 86, 4],
        [43, 122, 98, 3],
        [69, 89, 93, 2],
        [112, 74, 67, 0],
      ],
      0.4,
      3,
      1.18,
      0.46,
    );
    lock(
      [
        [72, 106, 78, 2],
        [85, 48, 67, 6],
        [78, 12, 70, 4],
        [59, -6, 79, 0],
      ],
      0.55,
      5,
      1.06,
      0.5,
    );
    lock(
      [
        [97, 53, 55, 3],
        [108, -22, 62, 5],
        [125, -65, 80, 3],
        [178, -97, 63, 0],
      ],
      0.69,
      4,
      1.07,
      0.98,
    );
    lock(
      [
        [10, 216, -9, 1],
        [81, 189, 31, 2],
        [116, 152, 21, 2],
        [128, 117, 20, 0],
      ],
      0.41,
      3,
      1.14,
      0.45,
    );
    // Rear layered waterfall. Irregular intervals break the straight original hem.
    lock(
      [
        [66, 183, -49, 8],
        [119, 91, -34, 22],
        [125, -27, -49, 29],
        [154, -91, -83, 24],
        [193, -130, -95, 0],
      ],
      1.9,
      14,
      0.95,
      1.4,
    );
    lock(
      [
        [84, 135, -71, 9],
        [123, 27, -78, 21],
        [142, -78, -91, 31],
        [172, -185, -147, 22],
        [162, -247, -178, 0],
      ],
      2.2,
      15,
      0.92,
      1.9,
    );
    lock(
      [
        [17, 207, -40, 6],
        [63, 155, -135, 30],
        [85, 62, -153, 35],
        [66, -40, -159, 27],
        [93, -137, -188, 22],
        [147, -207, -194, 0],
      ],
      2.7,
      14,
      1,
      1.7,
    );
    lock(
      [
        [15, 177, -108, 5],
        [59, 75, -158, 27],
        [61, -48, -167, 28],
        [87, -155, -194, 27],
        [125, -250, -213, 17],
        [121, -327, -221, 0],
      ],
      2.93,
      15,
      0.88,
      1.95,
    );
    lock(
      [
        [106, 52, -106, 4],
        [112, -50, -137, 12],
        [148, -141, -155, 13],
        [189, -177, -162, 0],
      ],
      2.4,
      10,
      1,
      1.82,
    );
    lock(
      [
        [0, 216, 3, 3],
        [18, 158, -142, 24],
        [36, 68, -165, 31],
        [20, -40, -178, 22],
        [3, -118, -189, 0],
      ],
      3.08,
      14,
      0.99,
      1,
    );
  }
  strand(
    [
      [-8, 172, 91, 2],
      [-15, 99, 111, 5],
      [-7, 61, 111, 4],
      [14, 37, 104, 2],
      [39, 27, 91, 0],
    ],
    0,
    4,
    1.09,
    0.43,
  );
  strand(
    [
      [-7, 90, -151, 8],
      [1, -14, -169, 44],
      [8, -130, -195, 43],
      [-2, -226, -216, 29],
      [20, -334, -243, 0],
    ],
    PI,
    17,
    0.94,
    2.1,
  );
  strand(
    [
      [22, 96, -144, 6],
      [-16, 31, -179, 27],
      [-28, -44, -192, 22],
      [4, -110, -211, 18],
      [57, -158, -219, 0],
    ],
    PI,
    12,
    1.03,
    1.1,
  );
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geo.setAttribute("detail", new T.Float32BufferAttribute(detail, 4));
  geo.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const pulse = { value: 0 };
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time, pulse },
    vertexShader: `
 attribute vec4 detail;uniform float time,pulse;
 varying vec2 param; varying vec3 n,eye,at; varying vec4 attr;
 void main(){
 vec3 p=position;
 float wave=sin(time*2.38+detail.z*.51-uv.y*1.48);
 p.x+=detail.y*(.0034*wave+.003*pulse*sin(detail.z+time*6.));
 p.z-=detail.y*(.0019*wave+.028*pulse);
 param=uv;attr=detail;at=p;
 vec4 view=modelViewMatrix*vec4(p,1.);eye=-view.xyz;n=normalMatrix*normal;
 gl_Position=projectionMatrix*view;
 }`,
    fragmentShader: `
 varying vec2 param;varying vec3 n,eye,at;varying vec4 attr;
 void main(){
 vec3 norm=normalize(n);
 if(dot(norm,eye)<0.)norm=-norm;
 vec3 light=mat3(viewMatrix)*normalize(vec3(-.53,.77,.39));
 float u=param.x,t=param.y;
 float c=dot(norm,light)+.42*at.y-.27*abs(u);
 float a=smoothstep(-.59,-.54,c)*.42+.41*smoothstep(-.18,-.11,c)+.17*smoothstep(.52,.57,c);
 vec3 color=mix(vec3(.17,.165,.335),vec3(.71,.68,.94),a)*attr.x;
 color=mix(vec3(.09,.12,.40),color,smoothstep(-.32,-.022,at.y));
 float spec=at.y-.143+.117*abs(at.x)+.005*sin(13.*u+attr.z)+.0013*sin(u*41.);
 color+=vec3(.21,.204,.18)*(1.-smoothstep(.003,.014,abs(spec)))*smoothstep(-.2,.6,c)*smoothstep(-.74,.07,u);
 float glint=smoothstep(.77,.84,u)-smoothstep(.84,.94,u);
 color+=.12*glint+.17*pow(1.-max(0.,dot(norm,normalize(eye))),4.);
 float edge=abs(u)+.014*sin(11.*t+attr.z);
 float width=clamp(fwidth(u)*.89,.046,.33);
 color=mix(color,vec3(.071,.059,.151),.8*smoothstep(1.-width,1.,edge));
 color*=1.-.22*(1.-smoothstep(.007,.028,abs(u+.62-.24*t)));
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.name = "Serena • Feathered locks";
  mesh.castShadow = true;
  head.add(mesh);
  return (drive: number) => {
    pulse.value = drive;
  };
}
