// Ribbon coordinates stay on the strand through head motion and secondary bones.
// The packed byte is constant on each lock: 4 bits highlight stop, 4 bits part.
import * as T from "three";

const vertexShader = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute vec4 _silk;
varying vec4 ribbon;
varying vec2 atlas;
varying vec3 shape;
varying vec3 point;
varying vec3 bent;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  bent=normalize(normalMatrix*objectNormal);
  point=mvPosition.xyz;
  shape=position;
  atlas=uv;
  float data=floor(_silk.z*255.+.5);
  ribbon=vec4(_silk.xy,mod(data,16.),floor(data/16.)/15.);
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D dye;
uniform vec3 key;
uniform float lineWeight;
uniform float frontPen;
uniform float backPen;
uniform float interiorPen;
uniform float paint;
uniform float fine;
varying vec4 ribbon;
varying vec2 atlas;
varying vec3 shape;
varying vec3 point;
varying vec3 bent;

float band(float v,float halfWidth,float aa){
  return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(v));
}
void main(){
  vec2 grid=vec2(atlas.x,1.-atlas.y)*vec2(8.,4.);
  float tile=floor(grid.x);
  vec2 uv=clamp((fract(grid)-.021)/.958,0.,1.);
  float u=uv.x, v=uv.y;
  float cover=ribbon.x, seed=ribbon.y;
  float kind=ribbon.z;
  float stop=ribbon.w-.53333;
  float fringe=step(1.5,kind)*(1.-step(6.5,kind));
  float wisp=1.-step(.4,abs(kind-12.));
  float wide=mix(backPen,frontPen,fringe);
  float head=smoothstep(1.65,1.781,shape.y);
  float tip=smoothstep(.78,.99,v);
  float edge=min(u,1.-u);
  float du=clamp(fwidth(u),.0004,.45);
  float detail=1.-smoothstep(.05,.155,du);
  vec3 N=normalize(bent)*(gl_FrontFacing?1.:-1.);
  float facing=abs(N.z);

  // The differential of the ribbon UV is the flow map. Tangent highlights
  // only modulate the key painted bands: never a hard moving metal glint.
  vec3 tangent=dFdy(point)*dFdx(u)-dFdx(point)*dFdy(u);
  tangent*=inversesqrt(max(dot(tangent,tangent),1.e-21));
  vec3 halfVec=normalize(key+vec3(0.,0.,1.));
  float grazing=abs(dot(tangent,halfVec));
  float pearl=1.-smoothstep(.12,.56,grazing);
  float nl=dot(N,key);
  float planeLight=.52*nl+.16*N.y+.32*facing;

  // 07 palette, sRGB values measured on the centre lock, pale crest and
  // deep layer either side of the throat. Keep the actual painted texture.
  vec3 source=sRGBTransferOETF(texture2D(dye,atlas)).rgb;
  vec3 base=tile==1.?vec3(.616,.525,.757):tile==2.?vec3(.875,.84,.972):
              tile==3.?vec3(.726,.653,.855):vec3(.792,.737,.906);
  vec3 stroke=clamp(source-base,vec3(-.164),vec3(.225));
  vec3 lavender=vec3(.792,.725,.875);
  float value=tile==1.?-.118:tile==2.?.073:tile==3.?-.052:0.;
  vec3 ground=lavender+value*vec3(1.,1.05,.79)+stroke*(.59+.18*fringe);
  float folded=abs(u-.52+.052*cos(v*5.1+seed*4.2));
  float occlusion=smoothstep(.40,.79,cover);
  float bias=.045*head+.052*tip+.034*sin(6.2*v+7.7*seed);
  float field=.254+.28*planeLight+.76*value-.36*occlusion+bias
              -.124*smoothstep(.304,.43,folded);
  float mid=smoothstep(.128,.266,field);
  float crest=smoothstep(.425,.535,field);
  float deep=1.-smoothstep(-.083,.121,field);
  float shade=.15*(1.-mid)+.132*occlusion+.102*deep;
  vec3 painted=ground-shade*vec3(1.,1.01,.731)+.049*crest+
               (.034*tip+.016*head+.022*pearl-.032);
  // Leave narrow blue reflected light on deep folds and warm up the tips.
  painted+=vec3(-.006,.005,.032)*deep+vec3(.017,.007,.005)*tip;

  // Broad broken light in 07 sweeps up towards both temples. Individual
  // highlight stops can offset the parting without moving the skull.
  float x=u+.034*sin(v*4.+seed*5.);
  float lift=1.757+.023*smoothstep(.010,.104,abs(shape.x))+.004*seed;
  float arc=shape.y-lift+.038*stop+.0019*cos(10.*x+seed*4.);
  float dY=clamp(fwidth(shape.y),.00035,.005);
  // A small fan of tapered, concave interruptions, not a continuous strip.
  float left=.112+.176*seed;
  float right=.814-.172*seed;
  float nick=min(abs(x-left),abs(x-right));
  float tooth=max(0.,1.-sqrt(4.2*nick));
  float raised=.5+.5*sin(x*13.+seed*7.2);
  float pressure=.5+.5*cos(x*7.3+seed*16.);
  float width=.0023+.011*tooth*tooth+.0017*raised+.0018*pressure;
  float fray=band(x-.576-.083*raised,.022,.027+du);
  width+=.0047*fray;
  arc+=.0018*(raised-pressure)-.0028*fray;
  float gleam=band(arc,width,.00058+.86*dY+.025*du);
  float ends=smoothstep(.078,.164,edge);
  float broken=smoothstep(.014,.046,abs(x-(.437+.13*seed)));
  float paper=smoothstep(.106,.40,field)*smoothstep(.06,.37,facing);
  float shine=gleam*(.39+.17*pearl+.14*raised+.19*pressure)*ends*(.35+.65*broken)
       +.08*band(arc,.014,.016)+.47*band(arc,.014,.006)*band(x-left+.087,.014,.012+du);
  float bandTip=band(x-right-.115,.035,.042+du)*band(arc,.011,.005);
  shine+=bandTip*raised*.41;
  float spire=u-.355+.13*sin(v*5.+seed*6.);
  float taper=band(v-.37+stop*.20,.24,.15);
  float brush=band(spire,.046,.026+du*.58)*taper;
  float hairline=band(spire+.062,.006,.004+du*.7)*taper;
  float secondary=band(v-.58-stop*.13+.035*tooth,.037,.019)
                *band(x-.40,.21,.065)*(1.-head);
  shine+=.18*brush+.29*hairline*detail*fine+.42*secondary*pearl;
  float rim=band(facing-.285,.092,.085)*smoothstep(.19,.71,nl);
  vec3 lit=mix(ground,painted,paint);
  lit=mix(lit,vec3(1.,.974,.996),paint*clamp(paper*shine+.52*rim,0.,.98));

  // Distinct brush weights for silhouettes and the internal hatching. The
  // footprint limits the finest marks before subpixel taper can sparkle.
  float widthUV=.0065+du*.58;
  float edgeInk=band(edge,widthUV*wide,.005+du*.6);
  float ridge=1.-smoothstep(.10,.29,facing);
  float tail=band(v-.657,.154,.124);
  float keyline=band(spire-.31,.006*interiorPen,.005+du*.62)*tail;
  float seam=max(.88*ridge,edgeInk)*(.55+.45*detail);
  float pen=max(seam*(.54+.19*fringe),.42*keyline*detail*fine);
  vec3 dark=mix(vec3(.186,.132,.296),vec3(.275,.213,.39),facing*.76+.10*wisp);
  vec3 ink=mix(lit,dark,clamp(pen*lineWeight,0.,1.));
  gl_FragColor=sRGBTransferEOTF(vec4(clamp(ink,0.,1.),1.));
  #include <colorspace_fragment>
}`;

export function silk(model, pens) {
  const locks = model.parts.filter((p) => p.userData.key.startsWith("Hair_"));
  const key = new T.Vector3();
  const uniforms = {
    dye: { value: locks[0].material.map },
    key: { value: key },
    lineWeight: { value: 1 },
    paint: { value: 1 },
    fine: { value: 1 },
    frontPen: { value: pens.fringe },
    backPen: { value: pens.rear },
    interiorPen: { value: pens.inner },
  };
  const material = new T.ShaderMaterial({
    name: "081 · Lavender",
    vertexShader,
    fragmentShader,
    uniforms,
    side: T.DoubleSide,
  });
  const up = new T.Vector3(0, 1, 0);
  return ({ light, quality, outline, shade, texel }) => {
    const azimuth = { front: 41, side: -49, back: -139, diagonal: 0 }[light];
    key
      .set(-0.47, 0.8, 0.54)
      .normalize()
      .applyAxisAngle(up, T.MathUtils.degToRad(azimuth));
    uniforms.lineWeight.value = outline
      ? 1 - 0.34 * T.MathUtils.smoothstep(texel, 0.001, 0.003)
      : 0;
    uniforms.paint.value = Number(shade);
    uniforms.fine.value = quality === "mobile" ? 0.64 : 1;
    for (const p of locks) p.material = material;
  };
}
