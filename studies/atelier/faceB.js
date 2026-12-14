// B materials. Values here are in the artist's display-space palette.
// The underlying skin and iris textures are also carried in the GLB.
export const face = `
  vec3 p=vRest*1000.;
  float cheek=abs(p.x);
  float front=smoothstep(26.,61.,p.z);
  vec3 skin=mix(vec3(1.,.898,.851),pigment,front);
  float side=sign(headLight.x)*p.x+67.+28.*headLight.z-29.*abs(headLight.x)
            -abs(p.y+26.)*.24+.002*(p.y+25.)*(p.y+25.);
  float sideShade=(1.-band(0.,2.55,side))*front;
  float fringe=(1.-diffuseColor.a)*1.35*hairPresent*front;
  float lid=oval(vec2(cheek-36.,p.y+7.),vec2(26.,11.))*front;
  float jaw=1.-band(-104.,3.,p.y+.30*cheek);
  float shadow=max(max(fringe*.67,sideShade*.65),max(lid*.24,jaw*.24));
  shade=1.-shadow;
  skin*=mix(vec3(1.),vec3(.977,.785,.756),shadow);
  // Broken pen tip at the nose. It shortens as the profile edge takes over.
  float onAxis=smoothstep(.12,.64,facing)*front;
  float bridge=oval(p.xy-vec2(.15,-40.4),vec2(.60,6.9));
  float tip=oval(p.xy-vec2(.12,-53.5),vec2(.605,3.65));
  float spec=oval(p.xy-vec2(-.35,-48.),vec2(.76,1.15));
  skin=mix(skin,vec3(.578,.386,.372),onAxis*(.405*bridge+.61*tip));
  skin=mix(skin,vec3(1.),spec*.39*front);
  ink=skin;
`;
export const iris = `
  float sky=1.-smoothstep(-.016,-.004,vRest.y);
  shade=.38+.62*sky;
  float catchlight=smoothstep(.58,.90,pigment.r);
  vec3 lagoon=pigment*mix(vec3(.94,.90,.94),vec3(1.,1.035,1.018),sky);
  ink=mix(lagoon,pigment,catchlight);
`;
export const detail = `
  shade=.88+.12*band(.03,.08,nl);
  // Keep a chestnut edge to lower lashes and a cool plum upper lash line.
  vec3 paint=pigment;
  float dark=1.-smoothstep(.24,.47,pigment.r);
  vec2 xy=vec2(abs(vRest.x), vRest.y)*1000.;
  float lashLine=band(-.021,.005,vRest.y)*dark;
  float arc=xy.y+.009*(xy.x-49.)*(xy.x-49.)+6.3;
  float silk=exp(-arc*arc*.8)*smoothstep(26.,42.,xy.x)*(1.-smoothstep(55.,68.,xy.x));
  paint=mix(paint,vec3(.185,.088,.20),dark*.56);
  paint=mix(paint,vec3(.523,.307,.411),lashLine*silk*.56);
  float lips=(1.-smoothstep(-.080,-.070,vRest.y))*(1.-smoothstep(.56,.61,pigment.r));
  paint=mix(paint,vec3(.692,.359,.309),.44*lips*(1.-smoothstep(4.,12.,xy.x)));
  float brow=smoothstep(.29,.40,pigment.b-pigment.g+.26)*smoothstep(.40,.61,pigment.r)*(1.-smoothstep(.77,.91,pigment.g));
  paint=mix(paint,vec3(.59,.478,.683),brow*.57);
  ink=paint*mix(vec3(.925,.91,.94),vec3(1.),smoothstep(.24,.72,pigment.g));
`;
