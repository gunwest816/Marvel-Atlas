import * as T from 'three'
import type { Appearance, Style } from './contracts'
import type { Library } from './resources'
export const color3 = (hex: string) => {
  const c = new T.Color(hex).convertLinearToSRGB()
  return new T.Vector3(c.r, c.g, c.b)
}
const ids: Style[] = [
  'earth',
  'ash',
  'plasma',
  'future',
  'frost',
  'desert',
  'magic',
  'noir',
  'venom',
  'shards',
  'retrofuture',
  'gilded',
  'poison',
  'ink',
  'iron',
]
const vertexShader = `
varying vec2 vUv;
varying vec3 vN,vE,vT;
#ifdef FRACTURED
 attribute float heat;
 varying float vHeat;
#endif
void main(){
 #ifdef FRACTURED
  vHeat=heat;
 #endif
 vUv=vec2(uv.x,1.-uv.y);
 vec4 mv=modelViewMatrix*vec4(position,1.);
 vec3 center=modelViewMatrix[3].xyz;
 vE=-vec3(mv.xy-center.xy,mv.z);
 mv.xy+=(mv.z-center.z)*center.xy/min(center.z,-.2);
 vN=normalMatrix*normal;
 vT=normalMatrix*vec3(normal.z,0.,-normal.x);
 gl_Position=projectionMatrix*mv;
}
`
const head = `
varying vec2 vUv;
varying vec3 vN,vE,vT;
uniform sampler2D dayMap,geoMap,cloudMap,pattern,rock;
uniform vec3 sun,rim;
uniform float clock,drift,shine,seed,detail,opacity,scan,incursion;
uniform int kind;
float sat(float t){return clamp(t,0.,1.);}
float lum(vec3 c){return dot(c,vec3(.26,.58,.16));}
vec3 grade(vec3 c) {
 c=max(c,vec3(.0));
 c=mix(vec3(lum(c)),c,1.09);
 return min(c,1.);
}
float fres(vec3 N,vec3 E){return 1.-clamp(dot(N,E),0.,1.);}
float randomCell(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
 a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);
}
// High latitude emission. The ripples are in local spherical coordinates, so
// they follow the poles even when a user spins the globe upside down.
vec3 polarLight(vec2 uv,float nl,float horizon){
 float x=uv.x*6.283185;
 float theta=clock*.072;
 float poleDistance=min(uv.y,1.-uv.y);
 float band=.141+.021*cos(x*3.+theta)+.009*sin(9.*x+theta)+.005*cos(x*22.-theta*3.);
 float filament=.76+.16*sin(x*101.+poleDistance*17.+theta*4.)+.10*sin(x*192.-theta*6.);
 float a=poleDistance-band;
 float v=exp(-abs(a)*68.)+.39*exp(-abs(a+.019)*49.);
 vec3 tint=mix(vec3(.16,.98,.78),vec3(.43,.27,1.),smoothstep(0.,.05,-a));
 return tint*filament*v*(.16+.54*horizon)*(1.-smoothstep(-.49,.13,nl))*smoothstep(.035,.112,poleDistance);
}
`
const surface =
  head +
  `
#ifdef FRACTURED
 varying float vHeat;
#endif
void main(){
 vec2 uv=vUv;
 vec3 N=normalize(vN), E=normalize(vE), T=normalize(vT), B=normalize(cross(N,T));
 float facing=fres(N,E),nl=dot(N,sun);
 vec3 albedo=texture2D(dayMap,uv).rgb;
 // R/G are tangent-space normals, B is ocean reflectivity, A is inverted city radiance.
 vec4 geo=texture2D(geoMap,uv);
 float water=smoothstep(.18,.83,geo.b);
 float speckle=0.;
 vec3 ripple=vec3(0.);
 if(detail>0.){
   vec2 streak=texture2D(rock,uv*vec2(14.,7.)+vec2(clock*.0009,.0)).rg;
   float fine=texture2D(rock,uv*vec2(35.,19.)-vec2(clock*.00065,.0)).r;
   speckle=sat(streak.r*.8+fine*.63);
   ripple=(T*(streak.r-.5)+B*(fine-.5))*(.13*water+.045)*detail;
 }
 float lights=1.-geo.a;
 vec3 matN=normalize(N+(T*(geo.r-.502)+B*(geo.g-.502))*1.52*(1.-water)+ripple);
 float diffuse=dot(matN,sun);
 vec2 skyUV=uv+vec2(drift,0.);
 float cloudShadow=texture2D(cloudMap,skyUV+vec2(dot(sun,T),-dot(sun,B))*.0038).r;
 vec3 color=albedo*vec3(1.04,1.06,1.00);
 // Coastal shallows, deeper blue water and a low haze near the horizon.
 float seaLight=clamp(albedo.g*.9+albedo.b*.26,.18,.83);
 vec3 sea=vec3(.014,.098,.213)+vec3(.078,.29,.506)*seaLight;
 color=mix(color,sea,water*.94);
 vec3 scatter=vec3(.085,.22,.38)*(.27+facing);
 vec3 city=vec3(1.,.655,.273);
 vec3 glow=vec3(0.);
 float cityGain=2.24,specGain=.82,cloudStrength=.64;
 if(kind!=0){
  vec2 pUV=vec2(uv.x+.123*seed,uv.y);
  vec3 p=texture2D(pattern,pUV).rgb;
  float h=lum(color), land=1.-water;
  if(kind==1 || kind==9){
   float stone=texture2D(rock,pUV).r;
   float torn=kind==9?1.:.0;
   float crack=p.r*(.65+.8*p.g);
   #ifdef FRACTURED
    if(vHeat>0.){
     float hot=.42+vHeat*.72+.14*p.g+.06*sin(clock+uv.x*90.);
     vec3 edge=mix(vec3(.15,.046,.022),vec3(1.32,.29,.029),smoothstep(.40,1.09,hot));
     edge+=vec3(1.,.57,.25)*pow(vHeat,3.);
     gl_FragColor=vec4(edge*(.41+.83*stone)*shine,opacity);return;
    }
   #endif
   color=mix(vec3(.168,.039,.018)+vec3(.52,.33,.24)*h,vec3(.29,.25,.245)*stone,.32+torn*.48);
   color*=.51+stone*1.1;
   glow=(vec3(1.,.207,.021)*(.28+1.46*crack)+vec3(.56,.94,.35)*pow(crack,3.))*crack;
   glow+=vec3(.64,.078,.006)*max(p.g-.48,.0)*(.82+stone);
   scatter=vec3(.44,.083,.012)*(.68+facing);
   float pulsing=.68+.24*sin(clock*.76+p.g*31.+seed)+.08*cos(clock*2.4+p.b*53.);
   glow+=vec3(1.,.29,.05)*detail*(.4+1.1*stone)*pulsing*crack*smoothstep(.28,.89,p.g);
   cityGain=.28;specGain=.03;cloudStrength=.14;
  }else if(kind==3 || kind==10 || kind==14){
   float a=kind==10?.73:.42;
   color=mix(vec3(h*.33,h*.61,h*.82),mix(vec3(.06,.21,.31),vec3(.30,.58,.59),land),a);
   color*=.50+h;
   vec2 grid=uv*vec2(375.,176.);
   vec2 line=abs(fract(grid)-.5);
   float tech=1.-smoothstep(.02,.125,min(line.x,line.y));
   glow=rim*(.75*p.r+.21*tech+.10*p.b)*(.3+2.*lights)*land;
   if(kind==10)color=mix(color,vec3(.65,.52,.34)*h,land*.69);
   if(kind==14)color=vec3(.51,.51,.6)*h;
   if(detail>0.){
    float phase=fract((grid.x+grid.y*.8)*.057-.21*clock);
    glow+=rim*(.62+5.*lights)*land*tech*detail*pow(phase,16.);
    if(abs(seed-34.)<.1){
     vec2 cell=uv*vec2(132.,66.);
     vec2 delta=fract(cell)-.5;
     float tile=max(abs(delta.x),abs(delta.y));
     float stud=length(delta);
     float brick=randomCell(floor(cell));
     vec3 enamel=mix(vec3(.97,.20,.095),vec3(.99,.69,.06),step(.5,brick));
     enamel=mix(vec3(.06,.33,.82),enamel,land);
     color=mix(color,enamel,detail*(.26+.54*brick));
     color*=1.-.64*smoothstep(.39,.50,tile)*detail;
     color+=detail*vec3(.29,.32,.32)*exp(-abs(stud-.21)*40.)*sign(delta.y-delta.x);
    }
   }
   city=kind==10?vec3(1.,.68,.34):rim;cityGain=3.3;cloudStrength=.27;
   scatter=rim*.26*(.6+facing);
  }else if(kind==2 || kind==6 || kind==13){
   vec3 accent=kind==13?vec3(.12,.66,.82):rim;
   color=mix(color,mix(vec3(.014,.039,.147)+accent*h*.32,rim*vec3(.75,.55,.85)*(.34+h),land),kind==2?.62:.84);
   glow=rim*(p.b*.095+lights*.51+max(0.,p.g-.41)*.29);
   if(kind==6)glow+=vec3(1.,.125,.16)*(.13+.74*p.b)*(.5+p.g);
   if(kind==13 && detail>0.) {
    vec2 paper=mat2(.88,.475,-.475,.88)*(uv*vec2(580.,290.));
    float dots=length(fract(paper)-.5);
    float screen=1.-smoothstep(.12,.38,dots);
    float ink=step(.42,p.g);
    color+=mix(accent,rim,ink)*(.23-screen*.52)*detail*(1.-smoothstep(.32,.8,fwidth(paper.x)));
   }
   scatter=rim*(.10+.20*facing);city=rim*1.12;cityGain=2.2;cloudStrength=.48;
  }else if(kind==4 || kind==7){
   color=mix(rim*h,rim*(.63+.5*h),kind==4?p.g:.0);
   scatter=rim*(.08+.11*facing);city=rim;cityGain=kind==7?.88:1.35;
  }else if(kind==5){
   color=mix(vec3(.13,.059,.022),vec3(.875,.60,.30),.35*land+.32*h+.48*p.g);
   color*=.58+.89*texture2D(rock,pUV).r;
   scatter=vec3(.365,.163,.038)*(.66+facing);specGain=.04;cityGain=seed>28.?.0:.12;
  }else if(kind==8){
   color=color*.24+vec3(.11,.125,.18)*p.b;
   glow=rim*(.27*p.b+.155*p.r)*smoothstep(.35,.62,p.g);
   specGain=1.8;water=max(water,p.b);cityGain=.52;city=rim;
  }else if(kind==11){
   cityGain=2.85;
   color=mix(color,vec3(.47,.285,.135)+h*.81,land*.39);
   scatter=mix(scatter,vec3(.55,.27,.075),.18+facing*.5);
   glow=vec3(.8,.32,.065)*p.r*.31*land;
  }else if(kind==12){
   color=mix(vec3(.023,.18,.145),vec3(.28,.3,.085)+h*.42,land);
   glow=rim*max(.0,p.g-.32)*.65;scatter=rim*.22;cityGain=.55;city=rim;
  }
 }
 float night=1.-smoothstep(-.21,.22,nl);
 float terminator=smoothstep(-.24,.31,nl);
 float day=pow(max(diffuse,.0),.62);
 vec3 rgb=color*(.104+.885*day+.13*terminator);
 rgb*=1.-cloudStrength*cloudShadow*terminator;
 rgb+=scatter*(.17+.76*terminator)*(.5+facing*.55);
 float reflected=sat(dot(matN,normalize(sun+E)));
 rgb+=vec3(.76,.89,1.)*water*specGain*(pow(reflected,76.)*.32+pow(reflected,430.)*.38)*terminator*(1.-cloudShadow);
 if(detail>0.){
  if(kind==0 || kind==2 || kind==11 || kind==4){
    rgb+=polarLight(uv,nl,facing)*detail*(kind==0?.70:.45);
    float dusk=exp(-abs(nl+.033)*15.)*(.3+.7*facing);
    rgb+=vec3(.89,.34,.1)*dusk*detail*.21;
    rgb+=vec3(.87,.91,1.)*water*specGain*pow(reflected,1220.)*detail*(.55+.48*speckle)*(1.-cloudShadow);
  }
  float block=randomCell(floor(uv*vec2(2000.,1000.)));
  float pulse=.88+.115*sin(block*10.+clock*.9);
  lights*=mix(1.,pulse*(.79+block*.72),detail);
  city=mix(city,vec3(.72,.87,1.),step(.84,block)*.49*detail);
 }
 rgb+=city*(.025+night)*cityGain*pow(max(lights,.0),.79);
 rgb+=glow*(1.-.24*day);
 float f=pow(facing,3.);
 float f2=pow(facing,11.);
 rgb+=rim*(f*.55+f2*.49)*(.25+.93*smoothstep(-.48,.37,nl));
 rgb+=vec3(.48,.62,.76)*pow(facing,6.)*smoothstep(-.1,.71,nl)*.77;
 if(incursion>0.){
   float edgeLight=incursion*pow(facing,2.2)*smoothstep(-.23,.86,nl);
   float urban=smoothstep(.43,.99,texture2D(pattern,uv+vec2(.23,0.)).g);
   rgb+=rim*(.145*incursion*day+.46*edgeLight+.41*urban*max(.0,incursion-1.));
   rgb+=vec3(1.,.6,.28)*pow(max(0.,incursion-.92),2.)*(.14+.94*urban);
 }
 float sweep=abs(N.y-scan);
 rgb+=vec3(.33,.78,1.)*(.47*exp(-sweep*164.)+.09*exp(-sweep*25.));
 gl_FragColor=vec4(grade(rgb)*shine,opacity);
}
`
const clouds =
  head +
  `
void main(){
 vec3 N=normalize(vN),E=normalize(vE);
 vec2 uv=vUv+vec2(drift,0.);
 float c=texture2D(cloudMap,uv).r;
 float amount=.94;
 float facing=fres(N,E);
 float a=dot(N,sun);
 float light=smoothstep(-.27,.32,a);
 float l=pow(sat(a),.59);
 vec3 col=vec3(.054,.079,.133)+vec3(.275,.305,.342)*light+vec3(.721,.708,.70)*l;
 col+=rim*pow(facing,2.)*.213;
 if(kind==1 || kind==9){col=mix(col,rim*(.44+.57*l),.74);amount=.38;}
 if(kind==3 || kind==10 || kind==14)amount=.54;
 if(kind==5 || kind==8)amount=.30;
 if(kind==2 || kind==6 || kind==13 || kind==12)col=mix(col,rim*(.25+light*.67),.47);
 if(detail>0.) {
   vec3 T=normalize(vT), B=normalize(cross(N,T));
   vec2 offset=vec2(dot(sun,T),-dot(sun,B))*vec2(.00075,.00148);
   float diff=texture2D(cloudMap,uv-offset).r-texture2D(cloudMap,uv+offset).r;
   float parallel=texture2D(cloudMap,uv+offset*2.6).r;
   float vapour=texture2D(rock,uv*vec2(21.,13.)+vec2(clock*.001,0.)).r;
   float ice=texture2D(cloudMap,vUv+vec2(drift*.63+.39,.0)).r;
   float ridge=max(0.,c-parallel);
   c=clamp(c*(1.+(vapour-.47)*.31*detail)+ice*.115*detail,0.,1.);
   col+=vec3(.98,.95,.91)*detail*light*(diff*.35+.27*ridge);
   col+=vec3(.86,.23,.036)*detail*exp(-abs(a)*14.)*.37;
   if(kind==0 || kind==2 || kind==3 || kind==12) {
    vec2 cell=vec2(uv.x*44.,uv.y*22.);
    float chance=randomCell(floor(cell)+seed);
    float front=pow(max(0.,sin(clock*1.67+chance*350.)),35.);
    float flash=smoothstep(.945,1.,chance)*front;
    flash*=1.-smoothstep(.1,.51,length(fract(cell)-.5));
    col+=mix(vec3(.47,.61,1.),rim,.25)*detail*flash*(1.-light)*(.33+.52*ice);
   }
 }
 float alpha=smoothstep(.022,.96,pow(c,.877))*amount;
 alpha+=facing*light*c*.24;
 gl_FragColor=vec4(grade(col)*shine,min(alpha,.965)*opacity);
}
`
const magma =
  head +
  `
void main(){
 vec3 N=normalize(vN);
 vec2 uv=vUv+vec2(clock*.001,0.);
 float p=texture2D(pattern,uv*vec2(2.,1.)).g;
 float h=texture2D(rock,uv*vec2(5.,2.)).x;
 float tide=.43+.36*p+.4*h+.07*sin(clock*1.6+N.y*9.+p*7.);
 vec3 col=mix(vec3(1.,.081,.012),vec3(1.15,.84,.24),smoothstep(.48,.998,tide));
 gl_FragColor=vec4(col*shine,1.);
}
`
const atmosphere =
  head +
  `
void main(){
 vec3 N=normalize(vN),E=normalize(vE);
 float d=dot(N,E);
 float outside=max(.0,1.117*sqrt(max(.0,1.-d*d))-1.);
 float nl=dot(normalize(N-E*d),sun);
 float scale=.147+1.085*smoothstep(-.63,.77,nl);
 float glow=.77*exp(-outside*102.)+.247*exp(-outside*29.);
 if(kind==9)glow=.135*exp(-outside*21.);
 vec3 color=mix(rim,vec3(1.),.31*exp(-outside*180.));
 color+=vec3(.29,.085,.012)*exp(-abs(nl+.045)*11.)*detail;
 gl_FragColor=vec4(color*shine*scale*glow*(1.-smoothstep(.06,.115,outside)),opacity);
}
`
const cheap =
  head +
  `
void main(){
 vec3 N=normalize(vN),E=normalize(vE);
 float a=dot(N,sun),l=sqrt(sat(a)),f=fres(N,E);
 vec3 d=texture2D(dayMap,vUv).rgb;
 float c=texture2D(cloudMap,vUv+vec2(drift,0.)).r;
 vec3 col=mix(d*.72,rim*(.07+.71*lum(d)),kind==0?.12:.69);
 col=(col+vec3(c*.78))*(.155+l*.975);
 col+=rim*(.087+.65*pow(f,2.9)+.045*c);
 if(kind==9||kind==1 || kind==6)col+=rim*texture2D(pattern,vUv).r*.97;
 gl_FragColor=vec4(col*shine,opacity);
}
`
export function materialSet(look: Appearance, lib: Library) {
  const { earth, relief, clouds: sky, pattern, rock } = lib.maps
  const uniforms = {
    dayMap: { value: earth },
    geoMap: { value: relief },
    cloudMap: { value: sky },
    pattern: { value: pattern },
    rock: { value: rock },
    sun: { value: new T.Vector3() },
    rim: { value: color3(look.tint) },
    clock: { value: 0 },
    drift: { value: 0 },
    shine: { value: 1 },
    detail: { value: 1 },
    kind: { value: Math.max(0, ids.indexOf(look.style)) },
    seed: { value: look.seed },
    opacity: { value: 1 },
    scan: { value: 2 },
    incursion: { value: 0 },
  }
  const make = (fragmentShader: string, options: T.ShaderMaterialParameters = {}) =>
    new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...options })
  const broken = look.style === 'shards'
  return {
    uniforms,
    magma: broken ? make(magma) : null,
    surface: make(surface, broken ? { defines: { FRACTURED: 1 }, side: T.DoubleSide } : {}),
    cheap: make(cheap),
    clouds: make(clouds, { transparent: true, depthWrite: false }),
    atmosphere: make(atmosphere, {
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
      blending: T.AdditiveBlending,
    }),
  }
}
