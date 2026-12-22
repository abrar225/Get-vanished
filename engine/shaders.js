// GLSL for the renderer. Every effect shader defines `vec4 shade()` and returns
// premultiplied colour. Positions are in output pixels, origin top-left.
(() => {
  const MCM = (globalThis.__MCM ||= {});

  const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec2 uRes;
uniform float uTime;
#define PI 3.14159265
#define TAU 6.2831853
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return v/.9375; }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
vec3 hsv(float h,float s,float v){ vec3 k=clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.); return v*mix(vec3(1.),k,s); }
`;

  // When each pixel of the person disappears, 0..1. Shared by the dissolve and the
  // particles, so dust is born exactly where the body is eaten away.
  const ORDER = `
float order(vec2 p, int mode, vec4 origin){
  float n = fbm(p/(uRes.y*.035));
  if(mode==1) return clamp((1.-p.y/uRes.y)*.72 + n*.3 - .01, 0., 1.);
  if(mode==2) return clamp((p.y/uRes.y)*.72 + n*.3 - .01, 0., 1.);
  if(mode==3) return clamp(length(p-origin.xy)/(uRes.y*1.25)*.75 + n*.27 - .01, 0., 1.);
  if(mode==4) return clamp(dot(p-origin.xy, origin.zw)/uRes.y*.55 + .35 + n*.25 - .1, 0., 1.);
  if(mode==5) return clamp((1.-length(p-origin.xy)/(uRes.y*1.25))*.75 + n*.27 - .01, 0., 1.);
  // 6: everything below a ragged line at origin.y (use with amount 0.4717)
  if(mode==6) return clamp(.5 + (origin.y - p.y + (n-.5)*uRes.y*.09)/(uRes.y*.55), 0., 1.);
  // 7: all at once
  if(mode==7) return 0.;
  return clamp(n*1.25 - .12, 0., 1.);
}
`;

  const VS_FULL = `#version 300 es
precision highp float;
uniform float uFlip;
out vec2 vUv;
void main(){
  vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  vUv = p;
  gl_Position = vec4(p.x*2.-1., (p.y*2.-1.)*uFlip, 0., 1.);
}`;

  const FRAG = (body) => `${HEAD}
in vec2 vUv;
out vec4 outColor;
uniform float uGain;
${body}
void main(){ outColor = shade()*uGain; }`;

  const BLIT = `
uniform sampler2D uTex;
uniform vec4 uUv;
vec4 shade(){ return texture(uTex, uUv.xy + vUv*uUv.zw); }`;

  const BACKDROP = `
uniform sampler2D uTex;
uniform vec4 uUv;
uniform float uAlpha, uBright;
vec4 shade(){
  vec3 c = texture(uTex, uUv.xy + vUv*uUv.zw).rgb * uBright;
  return vec4(c*uAlpha, uAlpha);
}`;

  const BLUR = `
uniform sampler2D uTex;
uniform vec2 uDir;
vec4 shade(){
  vec4 c = texture(uTex, vUv)*.227027;
  c += (texture(uTex, vUv+uDir*1.3846)+texture(uTex, vUv-uDir*1.3846))*.316216;
  c += (texture(uTex, vUv+uDir*3.2308)+texture(uTex, vUv-uDir*3.2308))*.070270;
  return c;
}`;

  // The cut-out person, with everything that can happen to them.
  const PERSON = `
${ORDER}
uniform sampler2D uSrc, uMask;
uniform vec2 uMaskTexel;
uniform mat3 uInv;
uniform float uAlpha, uDissolve, uEdgeW, uRimW, uSplit, uRefine, uEmitOnly, uOrderScale;
uniform vec4 uTint, uShadow, uRim, uOrigin, uWarpA, uWarpB;
uniform vec3 uEdge;
uniform vec3 uCut[3];
uniform float uCutShift[3];
uniform int uDissolveMode, uWarp, uCuts;

float maskAt(vec2 p){
  vec2 uv = p/uRes;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) return 0.;
  return texture(uMask, uv).r;
}
// Joint bilateral upsample: the mask edge follows edges in the picture.
float refined(vec2 p){
  float centre = maskAt(p);
  if(uRefine<.5 || centre<.02 || centre>.98) return smoothstep(.3,.7,centre);
  vec3 c = texture(uSrc, p/uRes).rgb;
  float sum=0., w=0.;
  vec2 step_ = uMaskTexel*uRes*1.4;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
    vec2 q = p + vec2(i,j)*step_;
    vec3 d = texture(uSrc, q/uRes).rgb - c;
    float k = exp(-dot(d,d)*28.) * ((i==0&&j==0)?1.6:1.);
    sum += maskAt(q)*k; w += k;
  }
  return smoothstep(.32,.68,sum/w);
}

vec4 shade(){
  vec2 out_ = vUv*uRes;
  vec2 p = (uInv*vec3(out_,1.)).xy;
  float gap = 1.;
  if(uWarp==1){ p.x += sin(p.y*uWarpA.y + uTime*uWarpA.z)*uWarpA.x; }
  else if(uWarp==2){
    vec2 d = p - uWarpB.xy; float r = length(d);
    p = uWarpB.xy + rot(uWarpA.x*exp(-r/uWarpA.y))*d;
  } else if(uWarp==4){ float s=max(1.,uWarpA.x); p = (floor(p/s)+.5)*s; }
  else if(uWarp==5){
    // rubber: stretched about a point along x, pinched in the middle
    vec2 d = p - uWarpB.xy;
    float sx = uWarpA.x, sy = uWarpA.y;
    float waist = 1. + uWarpA.z*exp(-pow(d.x/(uRes.y*.22*max(sx,1.)),2.));
    p = uWarpB.xy + vec2(d.x/sx, d.y/sy*waist);
    p.x += sin(p.y/uRes.y*22. + uTime*18.)*uWarpA.w;
  } else if(uWarp==6){
    float row = floor(p.y/uWarpA.y);
    float h = hash12(vec2(row, floor(uTime*14.)));
    p.x += (h>.62 ? (hash12(vec2(row,3.))-.5)*2. : 0.)*uWarpA.x;
  } else if(uWarp==7){
    float col = floor(p.x/uWarpA.y);
    p.y += uWarpA.x*(.35+hash12(vec2(col,9.))*.65)*(.6+.4*sin(uTime*9.+col));
  }
  for(int i=0;i<3;i++){
    if(i>=uCuts) break;
    vec2 n = uCut[i].xy; float side = dot(n,p) - uCut[i].z;
    vec2 tang = vec2(-n.y,n.x);
    p -= (tang + n*.28)*uCutShift[i]*sign(side);
    float w = abs(uCutShift[i])*.16;
    if(w>0.) gap *= smoothstep(w*.5, w*.5+1.5, abs(dot(n,p)-uCut[i].z));
  }

  vec2 uv = p/uRes;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) return vec4(0.);
  float m = refined(p)*gap;

  vec3 col = texture(uSrc, uv).rgb;
  if(uSplit!=0.){
    col.r = texture(uSrc, uv+vec2(uSplit/uRes.x,0.)).r;
    col.b = texture(uSrc, uv-vec2(uSplit/uRes.x,0.)).b;
  }

  // Rim light hugging the outside of the silhouette.
  float rim = 0.;
  if(uRimW>0.){
    float grow = 0., shrink = 1.;
    for(int i=0;i<8;i++){
      float a = float(i)*TAU/8.;
      vec2 o = vec2(cos(a),sin(a))*uRimW;
      grow = max(grow, maskAt(p+o)); shrink = min(shrink, maskAt(p+o*.6));
    }
    rim = clamp(grow - m, 0., 1.)*.9 + clamp(m - shrink, 0., 1.)*.75;
  }

  float alive = 1., burn = 0.;
  if(uDissolve>0.){
    float o = order(p, uDissolveMode, uOrigin);
    float k = o - uDissolve*1.06;
    alive = step(0., k);
    burn = (1.-smoothstep(0., uEdgeW, k))*alive;
  }

  col = mix(col, uTint.rgb*(.35+dot(col,vec3(.299,.587,.114))*1.1), uTint.a);
  col = mix(col, uShadow.rgb, uShadow.a);

  float a = m*alive*uAlpha;
  vec3 pre = col*a;
  // Burning edge of the dissolve.
  float hot = burn*m*uAlpha;
  pre = mix(pre, uEdge*a, burn*a) + uEdge*hot*.55;
  float rimA = rim*uRim.a*alive*uAlpha;
  pre += uRim.rgb*rimA;
  float outA = clamp(a + rimA*(1.-a), 0., 1.);
  if(uEmitOnly>.5) return vec4(uEdge*hot*1.2 + uRim.rgb*rimA, 0.);
  return vec4(pre, outA);
}`;

  // Finishing pass: bloom, distortion, colour and camera moves.
  const POST = `
uniform sampler2D uScene, uBloomA, uBloomB;
uniform float uBloom, uAberr, uShockW, uHeat, uScan, uBars, uGrain;
uniform vec2 uShake;
uniform vec3 uZoom, uTintMul, uGrade, uCrt;
uniform vec4 uShock[4];
uniform vec4 uLens, uFlash, uVignette, uInvert;

vec4 shade(){
  vec2 centre = uZoom.xy/uRes;
  vec2 uv = centre + (vUv - centre)/uZoom.z + uShake/uRes;
  vec2 px = uv*uRes;
  for(int i=0;i<4;i++){
    vec4 s = uShock[i];
    if(s.w==0.) continue;
    vec2 d = px - s.xy; float r = length(d);
    float k = (r - s.z)/uShockW;
    uv -= normalize(d+1e-4)*s.w*exp(-k*k)/uRes;
  }
  if(uLens.w!=0.){
    vec2 d = px - uLens.xy; float r = max(length(d),1.);
    float bend = uLens.w*uLens.z*uLens.z/(r*r + uLens.z*uLens.z*.25);
    uv = (uLens.xy + rot(bend*1.6)*d*(1. + bend*.8))/uRes;
  }
  if(uHeat>0.){
    uv += (vec2(noise(px*.028+vec2(0.,uTime*5.)), noise(px*.028+vec2(9.,uTime*6.)))-.5)*uHeat/uRes;
  }
  float line = 0., inside = 1.;
  if(uCrt.x<.999 || uCrt.y<.999){
    vec2 q = (uv-.5)/max(vec2(uCrt.y, uCrt.x), vec2(1e-3)) + .5;
    inside = step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
    float d = abs(uv.y-.5)*uRes.y;
    line = uCrt.z*exp(-d*d/18.)*smoothstep(uCrt.y*.5+.02, uCrt.y*.5-.02, abs(uv.x-.5));
    uv = q;
  }
  uv = clamp(uv, 0.5/uRes, 1.-0.5/uRes);
  vec2 off = (uv-.5)*uAberr;
  vec3 col = vec3(texture(uScene, uv+off).r, texture(uScene, uv).g, texture(uScene, uv-off).b);
  if(uBloom>0.){
    vec3 b = (texture(uBloomA, uv).rgb + texture(uBloomB, uv).rgb*1.15)*uBloom*.8;
    b = b/(1.+b*.85);          // soft shoulder: glow never clips to a white slab
    col = 1. - (1.-col)*(1.-clamp(b,0.,1.));
  }
  float lum = dot(col, vec3(.299,.587,.114));
  col = mix(vec3(lum), col, uGrade.x);
  col = (col-.5)*uGrade.y + .5;
  col *= uGrade.z*uTintMul;
  if(uInvert.w>0.){
    float d = length(vUv*uRes - uInvert.xy);
    col = mix(col, 1.-col, uInvert.w*smoothstep(uInvert.z+2., uInvert.z-2., d));
  }
  col *= inside;
  col += line;
  if(uVignette.a>0.){
    float d = length((vUv-.5)*vec2(uRes.x/uRes.y, 1.));
    col = mix(col, uVignette.rgb, uVignette.a*smoothstep(.32, .98, d));
  }
  if(uScan>0.) col *= 1. - uScan*.28*step(.5, fract(vUv.y*uRes.y/4.));
  if(uGrain>0.) col += (hash12(vUv*uRes+fract(uTime)*91.)-.5)*uGrain;
  if(uBars>0.) col *= step(uBars, vUv.y)*step(vUv.y, 1.-uBars);
  col = mix(col, uFlash.rgb, clamp(uFlash.a,0.,1.));
  return vec4(clamp(col,0.,1.), 1.);
}`;

  // ---- procedural effects ----

  const EFFECTS = {
    // Flames that lick upward from the real silhouette.
    aura: `
uniform sampler2D uMask;
uniform vec3 uColorA, uColorB;
uniform float uHeight, uPower;
uniform vec2 uShift;
// Below the frame the bottom row is repeated, fading out so a risen aura leaves a soft trail, not a slab.
float m(vec2 p){ vec2 uv=(p-uShift)/uRes; if(uv.x<0.||uv.x>1.||uv.y<0.) return 0.; return texture(uMask, min(uv, vec2(1.,.999))).r * (1.-smoothstep(1.04,1.3,uv.y)); }
vec4 shade(){
  vec2 p = vUv*uRes;
  float t = uTime, s = uRes.y/720.;
  vec2 warp = vec2(fbm(p/(52.*s)+vec2(0.,t*3.1))-.5, fbm(p/(38.*s)+vec2(7.,t*4.3))-.5)*uHeight*.7;
  float acc = 0.;
  for(int i=0;i<12;i++){
    float k = float(i)/11.;
    vec2 q = p + vec2(0., k*uHeight) + warp*(.25+k);
    float side = (1.-k)*uHeight*.2 + 6.*s;
    float v = max(m(q), max(m(q+vec2(side,0.)), m(q-vec2(side,0.)))*.82);
    acc = max(acc, v*(1.-k*.82));
  }
  float flick = fbm(vec2(p.x/(20.*s) , p.y/(58.*s) + t*6.));
  float a = smoothstep(.12, .85, acc*(.42+1.15*flick))*uPower;
  vec3 col = mix(uColorB, uColorA, smoothstep(.28, .8, acc*(.6+flick*.7)));
  col += vec3(1.)*pow(a,5.)*.35;
  return vec4(col*a, a*.82);
}`,

    // A churning ball of energy.
    orb: `
uniform vec2 uCenter;
uniform float uRadius, uPower;
uniform vec3 uColor, uCore;
vec4 shade(){
  vec2 d = vUv*uRes - uCenter;
  float r = length(d)/max(uRadius,1.);
  if(r>4.) return vec4(0.);
  float a = atan(d.y,d.x);
  float swirl = fbm(vec2(a*2.2 + r*3.5 - uTime*5., r*5. - uTime*3.));
  float ball = smoothstep(1.05,.55,r + (swirl-.5)*.35);
  float core = smoothstep(.75,.0,r);
  float halo = exp(-max(r-.8,0.)*2.3)*.75;
  float rays = pow(noise(vec2(a*11. + uTime*2., uTime*7.)),5.)*exp(-max(r-1.,0.)*1.5)*step(.85,r);
  vec3 col = uColor*(ball*(.55+swirl*.8) + halo + rays*1.6) + uCore*core*1.25;
  float al = clamp(ball*.92 + core + halo*.55 + rays, 0., 1.);
  return vec4(min(col,vec3(1.))*uPower, al*uPower);
}`,

    // An energy beam from one point to another.
    beam: `
uniform vec2 uFrom, uTo;
uniform float uWidth, uPower, uGrow, uTaper;
uniform vec3 uColor, uCore;
vec4 shade(){
  vec2 p = vUv*uRes, ab = (uTo-uFrom)*uGrow;
  float len = length(ab);
  if(len<1.) return vec4(0.);
  vec2 dir = ab/len, q = p-uFrom;
  float along = clamp(dot(q,dir)/len, 0., 1.);
  float d = length(q - dir*along*len);
  float w = uWidth*mix(1., along*1.6+.25, uTaper);
  float flow = fbm(vec2(dot(q,dir)/(w*1.6+1.) - uTime*14., (q.x*-dir.y+q.y*dir.x)/(w*.6+1.)));
  w *= .78 + flow*.55;
  float body = smoothstep(w, w*.35, d);
  float core = smoothstep(w*.42, w*.05, d);
  float glow = exp(-d/(w*1.5+1.))*.55;
  vec3 col = uColor*(body*(.75+flow*.6) + glow) + uCore*core;
  float a = clamp(body*.9 + core + glow*.7, 0., 1.);
  return vec4(min(col,vec3(1.))*uPower, a*uPower);
}`,

    // Crackling lightning between two points.
    bolts: `
uniform vec2 uFrom, uTo;
uniform float uPower, uAmp, uSeed, uThick;
uniform vec3 uColor;
vec4 shade(){
  vec2 p = vUv*uRes, ab = uTo-uFrom;
  float len = max(length(ab),1.);
  vec2 dir = ab/len, q = p-uFrom;
  float x = dot(q,dir)/len, y = q.x*-dir.y + q.y*dir.x;
  if(x<-.05||x>1.05) return vec4(0.);
  float v = 0.;
  for(int i=0;i<3;i++){
    float s = float(i)*17.3 + uSeed + floor(uTime*18.)*3.7;
    float off = (fbm(vec2(x*7.+s, s))-.5)*uAmp*2.2 + (noise(vec2(x*34.+s, s*2.))-.5)*uAmp*.45;
    off *= sin(clamp(x,0.,1.)*PI);
    float d = abs(y-off);
    float w = uThick*(i==0?1.:.55);
    v += exp(-d/w) + exp(-d/(w*7.))*.28;
  }
  v *= smoothstep(-.02,.04,x)*smoothstep(1.02,.96,x);
  float a = clamp(v,0.,1.)*uPower;
  return vec4(mix(uColor, vec3(1.), clamp(v-.75,0.,1.))*a, a);
}`,

    // Manga speed lines rushing toward a point.
    speed: `
uniform vec2 uCenter;
uniform float uPower, uInner;
uniform vec3 uColor;
vec4 shade(){
  vec2 d = vUv*uRes - uCenter;
  float r = length(d)/uRes.y, a = atan(d.y,d.x)/TAU;
  float k = floor(uTime*16.);
  float n = noise(vec2(a*190., k*7.3))*noise(vec2(a*67., k*3.1+4.));
  float line = smoothstep(.33,.52,n);
  float start = uInner + noise(vec2(a*120., k))*.3;
  float al = line*smoothstep(start, start+.28, r)*uPower;
  return vec4(uColor*al, al);
}`,

    // A flat ring on the floor or in the air (ellipse).
    ring: `
uniform vec2 uCenter, uRadius;
uniform float uWidth, uPower, uHalf;
uniform vec3 uColor;
vec4 shade(){
  vec2 d = vUv*uRes - uCenter;
  if(uHalf!=0. && d.y*uHalf<0.) return vec4(0.);
  float r = length(d/max(uRadius,vec2(1.)));
  float dist = abs(r-1.)*min(uRadius.x,uRadius.y);
  float v = smoothstep(uWidth, 0., dist) + exp(-dist/(uWidth*3.5+1.))*.4;
  float a = clamp(v,0.,1.)*uPower;
  return vec4(mix(uColor, vec3(1.), clamp(v-.9,0.,1.))*a, a);
}`,

    // A ring of fire with tongues that rise off it. uHalf splits it for depth.
    fire: `
uniform vec2 uCenter, uRadius;
uniform float uSweep, uPower, uHalf, uHeight;
uniform vec3 uColorA, uColorB;
vec4 shade(){
  vec2 p = vUv*uRes, d = p-uCenter;
  float s = uRes.y/720.;
  if(uHalf<0. && d.y>8.*s) return vec4(0.);
  float acc = 0., hot = 0.;
  for(int i=0;i<8;i++){
    float k = float(i)/7.;
    vec2 q = d + vec2((fbm(vec2(p.x/(26.*s), p.y/(30.*s)+uTime*5.+k))-.5)*34.*s*k, k*uHeight);
    if(uHalf>0. && q.y<-6.*s) continue;
    float ang = fract(atan(q.y/uRadius.y, q.x/uRadius.x)/TAU + .25);
    if(ang>uSweep) continue;
    float dist = abs(length(q/max(uRadius,vec2(1.)))-1.)*min(uRadius.x,uRadius.y);
    float w = (10.5*s)*(1.-k*.65);
    acc = max(acc, smoothstep(w, 0., dist)*(1.-k*.8));
    if(i==0) hot = smoothstep(3.2*s, 0., dist);
  }
  float flick = fbm(vec2(p.x/(17.*s), p.y/(34.*s)+uTime*7.));
  float a = clamp(smoothstep(.08,.8,acc*(.5+flick*1.1)) + hot, 0., 1.)*uPower;
  vec3 col = mix(uColorB, uColorA, clamp(acc*flick*1.9, 0., 1.));
  col = mix(col, vec3(.9,1.,.82), hot*.6);
  return vec4(col*a, a);
}`,

    // A doorway into somewhere else.

    // Another universe inside a growing sphere.

    // A pool of living shadow spreading across the floor.
    pool: `
uniform vec2 uCenter, uRadius;
uniform float uPower;
uniform vec3 uColor;
vec4 shade(){
  vec2 p = vUv*uRes, d = (p-uCenter)/max(uRadius,vec2(1.));
  float s = uRes.y/720.;
  float n = fbm(p/(48.*s) + vec2(uTime*.9, -uTime*1.5));
  float r = length(d) + (n-.5)*.55;
  float body = smoothstep(1.02,.86,r);
  float edge = exp(-abs(r-1.)*11.);
  float lick = 0.;
  for(int i=1;i<6;i++){
    float k = float(i)/5.;
    vec2 q = (p + vec2((noise(vec2(p.x/(16.*s), uTime*5.+k*3.))-.5)*30.*s, k*85.*s) - uCenter)/max(uRadius,vec2(1.));
    lick = max(lick, exp(-abs(length(q)-.96)*9.)*(1.-k*.8));
  }
  lick *= smoothstep(.25,.75,fbm(vec2(p.x/(14.*s), p.y/(40.*s)+uTime*5.)));
  float e = clamp(edge*.85 + lick*1.3, 0., 1.);
  vec3 col = mix(vec3(.01,.0,.03)*body, uColor, e) + vec3(.6,.8,1.)*pow(e,4.)*.45;
  float a = clamp(body*.97 + e, 0., 1.)*uPower;
  return vec4(col*a, a);
}`,

    // A column of light; rainbow when uRainbow is 1.
    column: `
uniform float uX, uWidth, uPower, uTop, uBottom, uRainbow;
uniform vec3 uColor;
vec4 shade(){
  vec2 p = vUv*uRes;
  float s = uRes.y/720.;
  float dx = (p.x-uX)/max(uWidth,1.);
  float span = smoothstep(uTop-30.*s, uTop+30.*s, p.y)*smoothstep(uBottom+22.*s, uBottom-22.*s, p.y);
  if(span<=0. || abs(dx)>2.6) return vec4(0.);
  float streak = fbm(vec2(p.x/(9.*s), p.y/(150.*s) + uTime*9.));
  float fine = noise(vec2(p.x/(3.*s), p.y/(45.*s) + uTime*22.));
  float body = smoothstep(1.02,.55,abs(dx));
  float glow = exp(-abs(dx)*2.2)*.5;
  vec3 hue = uRainbow>.5 ? hsv(fract(dx*.42+.5 + (streak-.5)*.22), .88, 1.) : uColor;
  vec3 col = hue*(body*(.5+streak*.95+fine*.35) + glow) + vec3(1.)*smoothstep(.22,.0,abs(dx))*.85;
  float a = clamp(body*(.55+streak*.7) + glow, 0., 1.)*span*uPower;
  return vec4(min(col,vec3(1.))*a, a);
}`,

    // A black hole: horizon, photon ring and tilted accretion disk.
    hole: `
uniform vec2 uCenter;
uniform float uRadius, uPower, uHalf;
vec4 shade(){
  vec2 d = vUv*uRes - uCenter;
  float R = max(uRadius,1.);
  vec2 e = rot(-.22)*d;
  float disk = length(e*vec2(1., 3.6))/R;
  float a = atan(e.y*3.6, e.x);
  float band = smoothstep(1.25,1.55,disk)*smoothstep(3.3,1.9,disk);
  float gas = fbm(vec2(a*3. + disk*4. - uTime*6., disk*9.));
  float di = band*(.35+gas*1.25);
  if(uHalf>0. && e.y<0.) di = 0.;
  if(uHalf<0. && e.y>=0.) di = 0.;
  vec3 hot = mix(vec3(1.,.36,.05), vec3(1.,.93,.72), clamp(gas*1.7-.45 + (2.2-disk)*.4,0.,1.));
  float r = length(d)/R;
  float horizon = uHalf<=0. ? smoothstep(1.02,.97,r) : 0.;
  float photon = uHalf<=0. ? exp(-abs(r-1.08)*22.) + exp(-abs(r-1.3)*5.)*.25 : 0.;
  float al = clamp(di + photon, 0., 1.);
  vec3 col = hot*clamp(di,0.,1.) + vec3(1.,.72,.4)*photon*(1.-clamp(di,0.,1.));
  float out_ = clamp(horizon + al*(1.-horizon), 0., 1.);
  return vec4(min(col,vec3(1.))*uPower, out_*uPower);
}`,

    // Your silhouette, typed out as lines of an editor and deleted row by row.
    lines: `
uniform sampler2D uMask;
uniform float uPower, uShow, uCut, uCurX, uRow;
vec4 shade(){
  vec2 p = vUv*uRes;
  float s = uRes.y/720.;
  if(p.y > uCut || (p.y > uCut-uRow && p.x > uCurX) || p.y > uShow) return vec4(0.);
  float body = smoothstep(.35,.65, texture(uMask, vUv).r);
  if(body <= 0.) return vec4(0.);
  float row = floor(p.y/uRow);
  float x = p.x/(84.*s) + hash12(vec2(row,3.))*9.;
  float block = floor(x);
  float len = .28 + .62*hash12(vec2(block,row));
  float ink = step(fract(x), len) * step(.24, fract(p.y/uRow)) * step(fract(p.y/uRow), .76) * step(.2, fract(p.x/(8.*s)));
  float pick = hash12(vec2(row*7.1, block*3.7));
  vec3 tone = pick<.22 ? vec3(1.,.48,.45) : pick<.44 ? vec3(1.,.74,.3) : pick<.66 ? vec3(.39,.82,1.)
    : pick<.84 ? vec3(.75,.6,1.) : vec3(.55,.93,.77);
  vec3 col = mix(vec3(.075,.085,.15), tone, ink);
  col += vec3(.5,.8,1.)*(1.-smoothstep(0., 3.*s, uShow-p.y))*step(uShow, uRes.y-1.);
  float a = body*uPower;
  return vec4(min(col,vec3(1.))*a, a);
}`,

    // The sector a clock hand has passed: frost creeping in from the edges.
    sweep: `
uniform vec2 uCenter;
uniform float uAngle, uPower, uHand;
vec4 shade(){
  vec2 p = vUv*uRes;
  float s = uRes.y/720.;
  vec2 d = p-uCenter;
  float a = mod(atan(d.x, -d.y), 6.28318);
  float inside = smoothstep(uAngle, uAngle-.012, a);
  float edge = min(min(p.x, uRes.x-p.x), min(p.y, uRes.y-p.y))/uRes.y;
  float crystals = smoothstep(.24, 0., edge) * (.25 + fbm(p/(15.*s))*.85 + pow(noise(p/(3.5*s)), 6.)*.9);
  float frost = inside*(.07 + crystals*.55)*uPower;
  float da = a-uAngle;
  float hand = cos(da)>0. ? exp(-abs(sin(da))*length(d)/(4.*s)) : 0.;
  float trail = inside*smoothstep(uAngle-.7, uAngle, a)*.3;
  float light = (hand + trail)*uHand;
  float al = clamp(frost + light, 0., 1.);
  vec3 col = mix(vec3(.66,.85,1.), vec3(1.), clamp(hand*uHand, 0., 1.));
  return vec4(col*al, al);
}`,

    // Soft drifting mist around the person.
    mist: `
uniform sampler2D uMask;
uniform vec2 uCenter;
uniform float uRadius, uPower;
uniform vec3 uColor;
vec4 shade(){
  vec2 p = vUv*uRes;
  float s = uRes.y/720.;
  vec2 d = p-uCenter;
  d = rot(length(d)/uRadius*2.2 - uTime*.8)*d;
  float n = fbm(d/(90.*s) + vec2(0.,uTime*.5));
  float n2 = fbm(d/(34.*s) - uTime*.7);
  float fall = smoothstep(1., .15, length(p-uCenter)/uRadius);
  float a = smoothstep(.38,.85, n*.7+n2*.42)*fall*uPower;
  return vec4(mix(uColor, vec3(1.), pow(n2,3.)*.7)*a, a);
}`,
  };

  // ---- particles ----

  // One particle per grid cell that falls inside the person.
  const DUST_VS = `${HEAD}
${ORDER}
uniform sampler2D uSrc, uMask;
uniform vec4 uBox, uOrigin, uParam;
uniform vec2 uGrid;
uniform float uProgress, uSize;
uniform int uMode, uDissolveMode;
uniform vec3 uColor;
out vec4 vColor;
out vec2 vQ;
void main(){
  int cols = int(uGrid.x);
  vec2 cell = vec2(float(gl_InstanceID % cols), float(gl_InstanceID / cols));
  float h1 = hash12(cell+.31), h2 = hash12(cell+7.13), h3 = hash12(cell+3.71), h4 = hash12(cell+11.9);
  vec2 size = (uBox.zw-uBox.xy)/uGrid;
  vec2 home = uBox.xy + (cell + vec2(h1,h2))*size;
  float born = uProgress*1.06 - order(home, uDissolveMode, uOrigin);
  float life = .28 + h3*.34;
  float a = born/life;
  float m = texture(uMask, home/uRes).r;
  vQ = vec2(0.); vColor = vec4(0.);
  gl_Position = vec4(3.,3.,0.,1.);
  if(m<.5 || born<=0. || a>=1. || home.x<0. || home.x>uRes.x || home.y<0. || home.y>uRes.y) return;
  float s = uRes.y/720.;
  vec3 col = texture(uSrc, home/uRes).rgb;
  vec2 pos = home, dim = size*.62*uSize;
  float spin = 0., alpha = 1.;
  if(uMode==0){            // ash on the wind
    vec2 curl = vec2(fbm(home/(90.*s)+vec2(a*2.6,0.))-.5, fbm(home/(90.*s)+vec2(5.,a*2.6))-.5);
    pos += vec2(uParam.x*(.35+h1), -uParam.y*(.2+h2))*a*a*s + curl*210.*s*a;
    col = mix(col, vec3(dot(col,vec3(.33)))*vec3(.82,.72,.62), smoothstep(0.,.5,a));
    dim *= 1.-a*.55; spin = a*7.*(h4-.5); alpha = 1.-a*a*a;
  } else if(uMode==1){     // confetti
    vec2 v = normalize(home-uOrigin.xy + (vec2(h1,h2)-.5)*220.*s + .01)*(160.+h3*520.);
    pos += (v*(1.-pow(1.-a,2.4)) + vec2(sin(a*14.+h4*6.)*26., uParam.y*a*a - 190.*a*h2))*s;
    vec3 pick = hsv(floor(h4*7.)/7. + .02, .82, 1.);
    col = mix(col, pick, smoothstep(0.,.12,a));
    spin = a*16.*(h1-.5); dim *= vec2(1.8, .55+.9*abs(sin(a*21.+h2*6.))); alpha = 1.-smoothstep(.75,1.,a);
  } else if(uMode==2){     // spiral into a point
    vec2 d = home-uOrigin.xy;
    float k = a*a;
    float ang = k*(5.+h1*3.);
    pos = uOrigin.xy + rot(ang)*d*(1.-k);
    col = mix(col, uColor, smoothstep(.35,.95,a));
    dim *= vec2(1.+k*3.5, 1.-a*.6); spin = atan(d.y,d.x)+ang+1.57; alpha = 1.-smoothstep(.85,1.,a);
  } else if(uMode==3){     // lifted up into light
    pos += vec2(sin(a*9.+h1*6.)*9.*h2, -a*a*uParam.y*(.45+h3))*s;
    col = mix(col, uColor*(.85+h4*.35), smoothstep(0.,.3,a));
    dim *= vec2(.62-a*.34, 1.+a*4.2); alpha = (1.-a*a)*(.45+.4*h2);
  } else if(uMode==4){     // burst outward
    vec2 dir = normalize(home-uOrigin.xy + (vec2(h1,h2)-.5)*90.*s + .01);
    pos += (dir*uParam.x*(.25+h3)*(1.-pow(1.-a,3.)) + vec2(0., uParam.y*a*a))*s;
    col = mix(col, uColor, smoothstep(0.,.35,a));
    dim *= 1.-a*.7; spin = a*9.*(h4-.5); alpha = 1.-a*a;
  } else {                 // wash downward
    pos += vec2((fbm(home/(60.*s)+a*3.)-.5)*90., a*a*uParam.y*(.35+h3))*s;
    col = mix(col, uColor, smoothstep(0.,.4,a));
    dim *= vec2(.8, 1.+a*5.); alpha = 1.-a*a;
  }
  vec2 q = vec2(float(gl_VertexID&1), float(gl_VertexID>>1))*2.-1.;
  vQ = q;
  pos += rot(spin)*(q*dim);
  vColor = vec4(col, alpha);
  vec2 n = pos/uRes;
  gl_Position = vec4(n*2.-1., 0., 1.);
}`;

  const DUST_FS = `${HEAD}
uniform float uGain, uRound;
in vec4 vColor;
in vec2 vQ;
out vec4 outColor;
void main(){
  float a = vColor.a*mix(1., smoothstep(1.15,.55,length(vQ)), uRound);
  if(a<=.003) discard;
  outColor = vec4(vColor.rgb*a, a)*uGain;
}`;

  // Free-flying sparks, embers and motes, all a pure function of their age.
  const SPARK_VS = `${HEAD}
uniform vec4 uOrigin, uMotion, uColor;
uniform float uAge, uLife, uSize, uSeed, uStretch;
uniform int uMode, uCount;
out vec4 vColor;
out vec2 vQ;
vec2 at(float id, float age, float h1, float h2, float h3){
  float s = uRes.y/720.;
  if(uMode==0){          // burst from a point
    float a = h1*TAU, v = (.25+h2*.75)*uMotion.x;
    return uOrigin.xy + (vec2(cos(a),sin(a))*v*(1.-exp(-age*3.2))/3.2 + vec2(0., uMotion.y*age*age*.5))*s;
  }
  if(uMode==1){          // rise from a box
    return mix(uOrigin.xy, uOrigin.zw, vec2(h1,h2)) + vec2(sin(age*4.+id)*uMotion.x, -age*uMotion.y*(.35+h3))*s;
  }
  if(uMode==2){          // rush into a point
    float a = h1*TAU, r = uMotion.x*(.35+h2*.65)*s;
    float k = fract(age/uLife + h3);
    return uOrigin.xy + rot(k*uMotion.y)*vec2(cos(a),sin(a))*r*(1.-k*k);
  }
  // orbit a point on a tilted ellipse
  float a = h1*TAU + age*uMotion.y*(.6+h3*.8);
  return uOrigin.xy + vec2(cos(a)*uOrigin.z, sin(a)*uOrigin.w) + (vec2(h2,h3)-.5)*uMotion.x*s;
}
void main(){
  float id = float(gl_InstanceID)+uSeed*101.;
  float h1 = hash12(vec2(id,1.7)), h2 = hash12(vec2(id,5.3)), h3 = hash12(vec2(id,9.1)), h4 = hash12(vec2(id,13.9));
  float age = uAge, k;
  if(uMode==2) k = fract(age/uLife + h3);
  else if(uMode==3) k = .3;
  else { if(uMode==1) age = mod(uAge + h4*uLife, uLife); k = age/(uLife*(uMode==1?1.:(.5+h4*.5))); }
  vQ = vec2(0.); vColor = vec4(0.);
  gl_Position = vec4(3.,3.,0.,1.);
  if(k<0.||k>=1.||uAge<0.) return;
  vec2 p = at(id, age, h1,h2,h3);
  vec2 v = (p - at(id, age-.016, h1,h2,h3))/.016;
  if(uMode==2 && length(v)>9000.) v = vec2(0.);
  float speed = length(v);
  vec2 dir = speed>1. ? v/speed : vec2(1.,0.);
  float size = uSize*(.45+h4*.9)*uRes.y/720.;
  float len = size + min(speed*.012*uStretch, size*14.);
  vec2 q = vec2(float(gl_VertexID&1), float(gl_VertexID>>1))*2.-1.;
  vQ = q;
  p += dir*q.x*len + vec2(-dir.y,dir.x)*q.y*size;
  float fade = smoothstep(0.,.08,k)*(1.-k*k);
  vColor = vec4(mix(uColor.rgb, vec3(1.), h2*h2*.6), fade*uColor.a);
  gl_Position = vec4(p/uRes*2.-1., 0., 1.);
}`;

  const SPARK_FS = `${HEAD}
uniform float uGain;
in vec4 vColor;
in vec2 vQ;
out vec4 outColor;
void main(){
  float a = vColor.a*pow(clamp(1.-length(vQ),0.,1.), .8);
  outColor = vec4(vColor.rgb*a, a)*uGain;
}`;

  // Textured triangles: shards of glass, folding paper.
  const MESH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in vec2 aUv;
layout(location=2) in vec2 aShade;
uniform vec2 uRes;
out vec2 vSrc;
out vec2 vShade;
void main(){ vSrc = aUv/uRes; vShade = aShade; gl_Position = vec4(aPos/uRes*2.-1., 0., 1.); }`;

  const MESH_FS = `${HEAD}
uniform sampler2D uSrc, uMask;
uniform float uMasked, uAlpha, uGain;
uniform vec3 uTint;
uniform float uTintAmt;
in vec2 vSrc;
in vec2 vShade;
out vec4 outColor;
void main(){
  vec3 c = texture(uSrc, vSrc).rgb;
  c = mix(c, uTint, uTintAmt)*vShade.x;
  float a = vShade.y*uAlpha;
  if(uMasked>.5) a *= smoothstep(.3,.7,texture(uMask, vSrc).r);
  outColor = vec4(min(c,vec3(1.))*a, a)*uGain;
}`;

  MCM.shaders = { VS_FULL, FRAG, BLIT, BACKDROP, BLUR, PERSON, POST, EFFECTS, DUST_VS, DUST_FS, SPARK_VS, SPARK_FS, MESH_VS, MESH_FS };
})();
