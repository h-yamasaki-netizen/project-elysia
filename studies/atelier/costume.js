// UV islands are assigned by tools/v073/costume.mjs. Keep the arithmetic
// in the same display-referred space as the palette and embroidery.
export const suit = `else if(tile==4.||tile==24.||tile==25.){
  float ridge=band(.20,.05,nl+.23*abs(u-.5));
  ink=pigment*mix(vec3(.70,.66,.85),vec3(1.04,1.02,1.07),ridge);
  ink+=vec3(.08,.08,.12)*accent*smoothstep(.15,.8,v);
  ink=mix(ink,vec3(.124,.084,.233),edge*.82);
}else if(tile==6.||tile==15.||tile==23.||tile==27.){
  float glint=1.-band(.043,.052,abs(nl-.43));
  float fade=band(.025,.18,nl);
  ink=pigment*mix(vec3(.84,.78,.75),vec3(1.015,1.006,.99),fade);
  ink=mix(ink,vec3(1.,.94,.788),glint*(tile==15.?.17:.57));
  ink=mix(ink,vec3(.355,.199,.184),edge*.60);
}else if(tile==7.||tile==18.||tile==19.){
  ink=pigment*mix(vec3(.79,.895,1.),vec3(1.03,1.05,1.08),lit);
  ink+=vec3(.09,.08,.067)*accent;
  ink=mix(ink,vec3(.09,.26,.39),edge*.49);
}else if(tile==10.||(tile==8.&&v<.128)){
  float chin=band(1.562+.028*abs(vRest.x)/.039-.24*vRest.x,.0029,vRest.y);
  ink=pigment*mix(vec3(.973,.89,.87),vec3(1.,1.,.999),lit);
  ink=mix(ink,vec3(.85,.563,.527),chin*.62);
  ink=mix(ink,vec3(.489,.266,.283),edge*.55);
}else if(tile==9.||tile==14.||tile==17.||tile==21.){
  // Thin rose contact in the turned folds and cool shade under the shoulder.
  float shadePlane=band(.16,.065,nl);
  ink=pigment*mix(vec3(.793,.773,.861),vec3(.996,.99,1.),shadePlane);
  if(tile==17.){
    float path=.67+.105*cos(12.56637*u+.15);
    float edgeWidth=clamp(fwidth(v)*.62,.001,.084);
    float stitch=1.-band(.006,edgeWidth,abs(v-path));
    vec2 repeated=abs(vec2((fract(u*12.+.5)-.50)/.176,(v-path+.052)/.115));
    float diamond=max(repeated.x,repeated.y)+2.5*min(repeated.x,repeated.y);
    ink=mix(ink,vec3(.899,.718,.504),max(.69*stitch,.82*(1.-band(1.,edgeWidth*7.,diamond))));
  }
  ink=mix(ink,vec3(.35,.31,.448),edge*.73);
}else if(tile==11.){
  float facingLight=band(.14,.089,nl);
  ink=pigment*mix(vec3(.84,.80,.90),vec3(1.04,1.027,1.08),facingLight);
  ink=mix(ink,vec3(.115,.074,.168),edge*.9);
}else{
  float satin=band(.57,.105,nl);
  vec3 tone=mix(vec3(.736,.67,.812),vec3(1.015,1.006,1.054),lit);
  ink=pigment*tone+vec3(.042,.036,.054)*satin;
  // Simulate the soft dark strip below the belt and the white cape return.
  if(tile==8.)ink*=1.-.17*band(1.36,.02,vRest.y);
  if(tile==13.||tile==5.)ink=mix(ink,pigment*.95,.42);

  // Resolve sub-texel threads in UV space when the camera gets close.
  // Feather every edge with a pixel footprint rather than hard thresholds.
  vec2 df=clamp(fwidth(uv),vec2(.00025),vec2(.17));
  vec3 thread=mix(vec3(.631,.406,.279),vec3(.976,.791,.534),.35+.54*lit+.11*satin);
  float weave=0.;
  float d=min(u,1.-u);
  if(tile==31.){
    float r=abs(d-.082)-(.019+.049*v);
    float filterWidth=max(.0016,df.x*.68);
    float line=1.-band(.0017,filterWidth,abs(r));
    float outLine=1.-band(.0014,filterWidth,abs(d-.154-.042*v));
    vec2 knot=abs(vec2((d-.078)/.017,(v-.295)/.093));
    float crossStitch=max(knot.x,knot.y)+2.5*min(knot.x,knot.y);
    weave=max(.81*line+.69*outLine,1.-band(1.,min(.95,filterWidth/.019),crossStitch));
    weave*=band(.084,.014,v)*(1.-band(.84,.04,v));
  }else if(tile==20.){
    float rear=abs(u-.50);
    float line1=abs(rear-.215+.178*smoothstep(.0,.53,v));
    float line2=abs(rear-.035-.125*abs(v-.55));
    vec2 jewel=abs(vec2(rear/.054,(v-.555)/.13));
    float diamond=max(jewel.x,jewel.y)+2.5*min(jewel.x,jewel.y);
    weave=max(1.-band(.0047,.7*df.x,min(line1,line2)),1.-band(1.,min(.94,df.x/.062),diamond));
    weave=max(weave,1.-band(.009,.66*df.y,abs(v-.81-.055*cos(12.56637*u))));
  }else if(tile==16.){
    float seamLine=abs(v-.888-.007*sin(u*3.141593));
    vec2 knot=abs(vec2((u-.5)/.118,(v-.891)/.042));
    float crossStitch=max(knot.x,knot.y)+2.1*min(knot.x,knot.y);
    weave=max(1.-band(.0036,df.y*.61,seamLine),1.-band(1.,min(.95,df.y/.062),crossStitch));
    ink=mix(ink,vec3(.087,.071,.148),.8*(1.-band(.033,df.x*.6,d)));
  }else if(tile==13.){
    vec3 rays=abs(vec3(u-.096-.083*v,u-.437-.515*v,u-.904+.411*v));
    float r=min(rays.x,min(rays.y,rays.z));
    if(u>.6)r=min(r,abs(v-.858+.57*abs(u-.779)));
    float line=1.-band(.0022,df.x*.64,r);
    // Lock the visible proportions to the back plane in the bind pose.
    // The physical gold edging is retained. Only the interior emblem is painted.
    vec2 plate=vec2(abs(vRest.x),vRest.y);
    vec2 center=plate-vec2(.138,.747);
    vec2 star1=abs(center/vec2(.049,.056));
    vec2 star2=abs((plate-vec2(.143,.912))/vec2(.012,.023));
    float glyph=min(max(star1.x,star1.y)+2.8*min(star1.x,star1.y),max(star2.x,star2.y)+2.2*min(star2.x,star2.y));
    float rear=band(.56,.02,u);
    float point=(1.-band(1.,clamp(length(fwidth(plate))/.074,.009,.17),glyph))*rear;
    float filament=abs(plate.x-.139+.029*(plate.y-.786));
    float rearLine=(1.-band(.00080,max(.0005,fwidth(plate.x)),filament))*rear;
    thread=mix(vec3(.81,.573,.347),vec3(1.,.897,.671),step(0.,center.x*center.y*(star1.x-star1.y))*.70+.25);
    weave=max(max(line*(coutureB?.74:.55),rearLine*.66),point)*band(.051,.004,d)*(1.-band(.921,.007,v));
  }
  ink=mix(ink,thread,clamp(weave,0.,1.));
  ink=mix(ink,vec3(.103,.070,.172),edge*.82);
}`;
