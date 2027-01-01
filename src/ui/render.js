// Single-pass GPU renderer. Time is in turns. All animated terms repeat after one turn.
const fixedSource = `#version 300 es
precision highp float;
uniform sampler2D photo, matte, regions;
uniform int masked, coast, fjord;
uniform vec2 outputSize,center;
uniform float aspect, turn, strength, brightness;
uniform int mode, fit;
out vec4 color;
const float tau=6.283185307;
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(float x){
  float a=floor(x);
  return mix(hash(vec2(a,4.)),hash(vec2(a+1.,4.)),smoothstep(0.,1.,fract(x)));
}
vec2 sourceUV(vec2 uv){
  float r=outputSize.x/outputSize.y/aspect;
  return (uv-.5)*min(vec2(r,1./r),1.)+center;
}
float imageLevel(){
  vec2 scale=vec2(textureSize(photo,0))/outputSize;
  return max(0.,log2(min(scale.x,scale.y))-.34);
}
vec3 sampleImage(vec2 uv){
  return textureLod(photo,sourceUV(uv),imageLevel()).rgb;
}

`;
const commonShader=fixedSource+`
float flecks(vec2 p,float n,float loops,float size,float seed,bool snow){
  float a=turn*tau;
  p=p*n+seed;
  p.x+=sin(p.y*.18+a)*.33;
  p.y-=turn*n*loops;
  vec2 id=floor(p);
  id.y=mod(id.y,n*abs(loops));
  float h=hash(id+seed);
  vec2 f=fract(p)-.5;
  f-=vec2(.28*sin(h*71.+a*2.),.29*cos(h*39.+a));
  float d=length(f)/(size*(.52+.61*h));
  if(snow) return (1.-smoothstep(.23,1.,d))*(.25+.63*h)*smoothstep(.06,.55,hash(id+23.));
  float pulse=(.5+.5*sin(2.*a+h*41.))*smoothstep(.26,.83,hash(id+vec2(74.,23.)));
  return (exp(-d*d*4.)*1.6+exp(-d*d*.22)*.38)*pulse;
}
float streak(vec2 p, float cycles, float n, float seed){
  p.x+=.21*p.y;
  p*=vec2(n,6.);
  p.y-=turn*cycles+hash(vec2(floor(p.x),seed))*17.;
  vec2 id=floor(p);
  float h=hash(vec2(id.x,mod(id.y,cycles))+seed);
  vec2 f=fract(p)-vec2(.2+.6*h,.5);
  return (1.-smoothstep(.0,.104,abs(f.x)))*(1.-smoothstep(.0,.35,abs(f.y)))*h*h;
}
vec3 curtain(vec2 p, float k){
  float t=tau*turn;
  float x=p.x+.36*p.y+.17*sin(t+k+p.x*3.)+.08*sin(t*2.+p.x*5.-k);
  float edge=.28+.11*sin(x*4.2+t+k)+.055*sin(x*10.-t)+.08*noise(x*9.+sin(t))+k*.035;
  float d=edge-p.y;
  float rays=.34+.37*noise(x*45.+sin(t))+.29*noise(x*149.);
  float band=(exp(-abs(d)*8.)*.56+exp(-abs(d)*35.)*.42)*smoothstep(-.05,.035,d)*rays;
  return band*mix(vec3(.09,1.,.68),vec3(.53,.2,1.),smoothstep(.01,.22,d+.055*sin(x*7.+k+t)));
}
vec3 ripple(vec2 p,vec2 center,float phase){
  float age=fract(phase);
  vec2 delta=p-center;
  float r=length(delta);
  float d=r-.40*age;
  float env=exp(-d*d*230.)*smoothstep(.0,.22,age)*(1.-smoothstep(.44,1.,age))*smoothstep(0.,.05,r);
  return vec3(delta/max(r,.001)*sin(122.*d),cos(122.*d))*env;
}
float subject(vec2 uv){
  float r=outputSize.x/outputSize.y/aspect;
  vec2 q=sourceUV(uv);
  if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))return 0.;
  if(masked==0)return 1.-smoothstep(.18,.56,length((q-.5)*vec2(1.,.7)));
  return smoothstep(.08,.79,textureLod(matte,q,1.).r);
}
vec3 petals(vec2 p,float n,float k,int kind){
  float t=turn*tau;
  p.x+=.075*sin(t+p.y*4.+k)+.13*sin(t+k);
  p=p*n+vec2(k,-turn*n);
  vec2 id=floor(p);id.y=mod(id.y,n);
  float h=hash(id+k);
  vec2 q=fract(p)-.5-vec2(.25*cos(h*48.+t),.25*sin(h*73.+t));
  float a=h*47.+t;
  q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
  q/=mix(.047,.105,h);
  q.x*=1.4+.68*sin(t*2.+h*19.);
  float d=length(q);
  if(hash(id+vec2(7.,53.))<.48)return vec3(0.);
  if(kind==2){
    float rim=exp(-abs(d-1.)*19.);
    return (.5+.45*cos(vec3(.0,2.,4.)+q.x*2.+t))*(rim*.8+.08*(1.-smoothstep(.8,1.,d)))+vec3(.78)*exp(-length(q-vec2(-.4,-.71))*9.);
  }
  if(kind==3){
    return vec3(1.,.94,.73)*(.7*exp(-d*d*3.)+.6*exp(-abs(q.x)*16.)*(1.-smoothstep(.1,1.4,abs(q.y)))+.36*exp(-abs(d-.6)*8.)*(.5+.5*cos(atan(q.y,q.x)*12.)));
  }
  if(kind==1) d+=.17*cos(atan(q.y,q.x)*7.)+.14*sin(atan(q.y,q.x)*4.);
  else d+=.33*exp(-abs(q.x)*7.)*max(0.,q.y);
  float m=(1.-smoothstep(.68,1.,d))*smoothstep(.04,.28,h);
  return m*mix(kind==1?vec3(1.,.27,.045):vec3(1.,.43,.69),kind==1?vec3(1.,.68,.1):vec3(1.,.96,.94),clamp(.58+.45*q.x,0.,1.));
}
float bokeh(vec2 p,float n,float k){
  float t=turn*tau;
  vec2 q=p*n+k+vec2(.38*sin(t+k),.53*cos(t+k));
  float h=hash(floor(q));
  float r=length(fract(q)-.5-.14*vec2(sin(70.*h),cos(38.*h)));
  float d=(r-.1-.21*h);
  return (.55+.45*cos(h*55.+2.*t))*(.19*(1.-smoothstep(-.07,.1,d))+.068*exp(-abs(d)*31.));
}
float meteor(vec2 uv,float k){
  float age=fract(turn*2.+k);
  vec2 v=uv-vec2(.17+hash(vec2(k,1.))*.79,.06+hash(vec2(k,2.))*.34);
  v*=mat2(.87,.49,-.49,.87);
  v.x+=age*.56-.2;
  return exp(-abs(v.y)*435.)*exp(-abs(v.x)*(v.x<0.?190.:12.))*sin(age*3.14159);
}
float glowStar(vec2 p){
  vec2 g=p*6.;
  float h=hash(floor(g));
  vec2 a=abs(fract(g)-.5-vec2(.21*sin(71.*h),.2*cos(61.*h)));
  float pulse=pow(.5+.5*sin(tau*turn*3.+h*87.),8.);
  return pulse*(exp(-length(a)*34.)+exp(-min(a.x,a.y)*98.-max(a.x,a.y)*14.));
}
vec3 style(vec2 uv,vec2 p,float t,vec3 src){
  float back=masked==0 && fit==0 ? .9 : 1.-subject(uv);
  float protect=.10+.90*back;
  vec3 warm=vec3(1.,.72,.39);
  float axis=uv.x+.32*uv.y;
  float light=.5+.5*sin(t);
  vec3 fx=vec3(0.);
  if(mode>=34&&mode<=38){
    // Diffuse window light. The background carries the movement, not facial features.
    float q=uv.x-.38*uv.y+.077*sin(t)+.031*cos(2.*t);
    float beam=exp(-pow(abs(q-.235)*3.73,2.));
    float side=1.-smoothstep(.1,.89,uv.x);
    if(mode==34)fx=(beam*(.93-.66*exp(-pow(abs(q-.196)*45.,2.)))-.19)*(.18*warm+.098*src);
    if(mode==35)fx=(.46*sin(3.*t+4.*uv.x)+.52*cos(t+2.*uv.y))*vec3(.071,.057,.039)+.023*warm*side;
    if(mode==36)fx=vec3(.83,.89,1.)*(.092*side*(.5+.5*sin(t-uv.y))*cos(13.*uv.y+5.*q+t)+.027);
    if(mode==37)fx=warm*(.035*beam+.109*flecks(p,8.,-1.,.038,4.,false)*side+.12*flecks(p,13.,-1.,.041,3.,false)*beam);
    if(mode==38)fx=(smoothstep(-.08,.29,sin(q*16.+2.*uv.y+.07*sin(3.*t)))-.5)*beam*vec3(.135,.12,.096);
    fx*=.26+.74*back;
  }else if(mode==5){
    fx=warm*(bokeh(p,3.,7.)+bokeh(p,5.,2.))*back+.07*warm*light*(1.-uv.x);
  }else if(mode==6){
    float x=uv.x-.12*sin(t)-.06*sin(uv.y*5.+t);
    fx=(vec3(1.,.26,.07)*exp(-abs(x)*5.)+vec3(.52,.22,.83)*exp(-abs(x-1.)*7.))*(.37+.17*sin(t*2.))*protect;
  }else if(mode==7||mode==10||mode==18||mode==15||mode==17){
    int kind=mode==18?1:mode==15?3:mode==17?2:0;
    vec3 bits=petals(p,4.,3.,kind)+petals(p,7.,21.,kind)*.56;
    if(mode==7)bits*=vec3(.83,.84,.73);
    fx=bits*back*(mode==10?.86:.74)-src*max(bits.r,max(bits.g,bits.b))*.59*back;
    if(mode==18)fx+=vec3(.12,.033,-.057)*protect;
    if(mode==15)fx+=.08*warm*bokeh(p,4.,4.);
  }else if(mode==8||mode==23){
    float x=mode==8?axis*.96:.85*uv.y-.23*uv.x;
    float a=sin(x*(mode==8?12.:45.)+1.48*sin(t)+.59*cos(t*2.));
    fx=(smoothstep(-.47,.35,a)-.44)*(.17*warm+.19*src)*protect;
  }else if(mode==9||mode==14){
    fx=(mode==9?vec3(1.,.89,.78):vec3(.49,.83,1.))*glowStar(p)*back*1.6;
    fx+=mode==9?warm*.12*bokeh(p,4.,2.):vec3(.18,.06,.37)*exp(-uv.y*3.)*light*protect;
  }else if(mode==11){
    fx=vec3(.63,.87,1.)*(meteor(uv,0.)+meteor(uv,.31)+meteor(uv,.73)+.65*glowStar(p))*back;
    fx+=vec3(.0,.014,.07)*back;
  }else if(mode==12){
    float y=uv.y-.51-.24*sin(uv.x*6.+t)-.06*sin(uv.x*11.-2.*t);
    fx=(vec3(.51,.11,1.)*exp(-abs(y)*13.)+vec3(.23,.8,1.)*exp(-abs(y+.09*sin(t+uv.x*15.))*68.))*back;
  }else if(mode==13){
    fx=vec3(1.,.34,.09)*(flecks(p,13.,-2.,.081,4.,false)+flecks(p,6.,-1.,.09,1.,false))*back;
    fx+=vec3(.19,.035,0.)*uv.y*uv.y*protect;
  }else if(mode==16){
    float a=sin(p.x*19.+t+sin(p.y*8.-t))+cos(p.y*16.+1.4*sin(p.x*17.+t))+sin(p.x*8.+p.y*7.+t);
    fx=(smoothstep(-.5,1.4,a)-.42)*(.18*warm+.16*src)*protect;
  }else if(mode==19){
    fx=(vec3(1.)-src)*(flecks(p,12.,1.,.083,3.,true)+flecks(p,6.,2.,.06,2.,true))*back+vec3(.04,.06,.08)*protect;
  }else if(mode==20){
    float h=dot(src,vec3(.30,.59,.11));
    float sweep=axis-.64-.91*cos(t);
    fx=vec3(1.,.92,.81)*exp(-abs(sweep)*11.)*(.14+.39*h);
  }else if(mode==21){
    float x=axis+.12*sin(t);
    fx=warm*((.13+.06*sin(x*28.))*(1.-uv.y)*(.76+.24*sin(x*48.+t))+.35*flecks(p,11.,-1.,.048,5.,false))*protect;
  }else if(mode==22){
    vec2 v=p*16.;
    float d=sin(v.x+sin(v.y+t))+cos(v.y+.68*cos(v.x-t))+sin((v.x+v.y)*.65+t);
    fx=vec3(.46,.85,1.)*exp(-abs(d)*5.)*(.1+.22*back);
  }else{
    vec3 d=axis-.7-.54*sin(t)+vec3(-.081,0.,.081);
    fx=.25*exp(-abs(d)*14.)*protect+vec3(.08,.02,.13)*back*light;
  }
  return src+clamp(strength*fx*.48,vec3(-.075),vec3(.10));
}
`;

// All six programs share the same source lookup. The artwork is immutable:
// no moving UV, second photograph, cloned subject or time-dependent mip level.
// Only incident light or weather can change, strictly inside the scene mask.
const cueNames=['sun','moon','haze','leaves','lamp','fire','stars','depth',
  'aurora','water','ring','cascade','rain','pane','snow'];
const symbols=cueNames.map((k,i)=>'#define '+k.toUpperCase()+' '+i).join('\n');
const illumination=fixedSource+symbols+`
float ellipse(vec2 p,vec4 box){
  vec2 q=(p-box.xy)/box.zw;
  // Large masks can fill portrait crops. Keep the light local to the
  // painted detail, tightening the falloff rather than dimming every pixel.
  vec2 span=sourceUV(vec2(1.))-sourceUV(vec2(0.));
  float limit=clamp(box.z*box.w/(2650.*span.x*span.y),1.,2.6);
  vec2 margin=(span*.5-abs(center-box.xy/vec2(360.,203.)))*vec2(360.,203.)/box.zw;
  limit=mix(1.,limit,smoothstep(.0,.4,min(margin.x,margin.y)));
  return 1.-smoothstep(.045,1.,dot(q,q)*limit);
}
float shower(vec2 p,float cycles,float density,float seed,float slope){
  // Stagger adjacent columns. A drop fades out on both ends of its own cell.
  vec2 q=vec2((p.x+slope*p.y)*density,p.y*7.-turn*cycles);
  q.y+=hash(vec2(floor(q.x),seed))*17.;
  vec2 id=floor(q);
  float h=hash(vec2(id.x,mod(id.y,cycles))+seed);
  vec2 local=fract(q)-vec2(.16+.68*h,.5);
  float tail=smoothstep(-.37,.12,local.y)*(1.-smoothstep(.12,.18,local.y));
  return (1.-smoothstep(.012,.157,abs(local.x)))*tail*h*h;
}
float flurry(vec2 p,float n,float seed,float t){
  vec2 q=p*n;
  q.y-=turn*n;
  vec2 id=floor(q);
  float h=hash(vec2(id.x,mod(id.y,n))+seed);
  vec2 f=fract(q)-vec2(.28+.44*h+.15*sin(t*2.+h*76.),.5);
  f.y-=.21*cos(h*35.);
  return (1.-smoothstep(.009,.055,length(f)))*smoothstep(.41,.98,h);
}
vec3 illuminationAt(int kind, vec2 p, vec2 local, vec3 c, float t){
  float l=dot(c,vec3(.2126,.7152,.0722));
  vec2 q=p*vec2(aspect,1.);
  vec3 cool=vec3(.76,.91,1.);
  vec3 warm=vec3(1.,.86,.63);
  // Account for the 12, 16, 24 and 36 second paintings. Integer harmonics
  // preserve the full loop. Never change the source sampling coordinates.
  float phase=.71*sin(float(mode)*2.317);
  float cycles=mode>=90&&mode<=94?6.:
    (mode>=197||(mode>=177&&mode<=186)||(mode>=50&&mode<=59))?4.:mode>=147?3.:2.;
  float beat=t*cycles;
  float lit=smoothstep(.11,.69,l);
  float daylight=.53*sin(beat+phase)+.28*sin(beat+t-phase)+.19*sin(beat*2.+phase);
  if(kind==WATER){
    // Two intersecting wave trains break into tapering specular highlights.
    // Dark troughs and highlights are both confined to the open water.
    float wind=q.x*46.+q.y*25.+t;
    float slope=q.y*405.+1.42*sin(wind)+.91*cos(q.x*101.+q.y*55.+beat)
               +.83*sin(q.x*73.-beat);
    float crest=sin(slope-2.*beat)+.53*sin(q.y*684.+q.x*23.+beat*3.+sin(wind))
               +.39*cos(q.y*281.-q.x*47.-beat);
    float sparkle=smoothstep(.38,1.78,crest);
    float trough=smoothstep(.0,1.4,-crest);
    return mix(cool,c,.24)*(.66+.34*lit)*(sparkle-.37*trough-.10);
  }
  if(kind==RING){
    float age=turn*(cycles+2.);
    float seed=floor(age);
    vec2 centre=vec2(.26*sin(seed*5.1),.15*cos(seed*2.7));
    float life=fract(age);
    float d=length(local-centre)-life*.94;
    float wave=exp(-d*d*128.)*cos(d*51.);
    return cool*wave*smoothstep(0.,.095,life)*(1.-smoothstep(.50,.98,life));
  }
  if(kind==CASCADE){
    float stream=q.y*191.-t*8.+3.4*sin(q.x*334.+q.y*34.)+sin(412.*q.x);
    return cool*lit*(.65*sin(stream)+.35*cos(1.5*stream+q.x*72.));
  }
  if(kind==RAIN||kind==PANE){
    float slope=kind==PANE?.016:.115;
    float falls=kind==PANE?cycles*19.:cycles*47.;
    float drops=.76*shower(q,falls,99.,7.,slope)+.44*shower(q,floor(falls*.75),153.,13.,slope*.91);
    return cool*drops*(1.-.29*l);
  }
  if(kind==SNOW){
    return cool*(flurry(q,12.,9.,t)+.58*flurry(q,19.,17.,t))*(1.-.42*l);
  }
  if(kind==STARS){
    // Light already painted into the night sky, never a new layer of dots.
    if(mode==158&&p.x>.73)return cool*(.5+.5*lit)*daylight;
    return cool*smoothstep(.135,.276,l)*sin(t*3.+31.*hash(floor(q*280.)));
  }
  if(kind==AURORA){
    float veil=smoothstep(.018,.16,c.g-c.r)*smoothstep(.13,.41,c.g);
    return vec3(.21,1.,.65)*veil*(.68*sin(beat+q.x*5.+q.y*4.)+.32*cos(beat+t-q.x*7.));
  }
  if(kind==DEPTH){
    float ray=(q.x+q.y*.44)*51.+sin(q.x*23.);
    return cool*(.41+.59*lit)*(.52*sin(ray+beat)+.31*cos(ray*1.7-2.*beat)+.17*daylight);
  }
  if(kind==LEAVES){
    // Neighbouring patches of painted sunlight respond at slightly different
    // times. Shadows move through the light, with no duplicate leaf outlines.
    float edge=q.x*48.+q.y*19.+1.33*sin(q.y*55.+.58*cos(beat));
    float canopy=sin(edge+beat+phase)+.78*cos(q.y*76.-q.x*27.+beat-t)
                +.47*sin(q.x*104.+q.y*38.+beat*2.);
    float shade=smoothstep(-1.34,1.24,canopy)*2.-1.;
    return warm*(.25+.75*lit)*(.80*shade+.20*daylight);
  }
  if(kind==LAMP||kind==FIRE){
    float flicker=.5*sin(beat*3.+phase)+.31*sin(beat*4.+t)+.19*sin(beat*6.+q.x*53.);
    float glow=kind==FIRE?flicker:.7*sin(beat+phase)+.18*daylight+.12*flicker;
    if(mode==92&&p.y>.572)return warm*(.61*sin(q.y*410.+q.x*19.+beat*2.)+.24*glow);
    return warm*glow*smoothstep(.08,.58,c.r)*smoothstep(-.045,.14,c.r-c.b);
  }
  // Location within this light patch, not the whole monitor. Keep the
  // brightest part travelling across the existing relief instead of pulsing
  // the entire area in phase, especially on low contrast paintings.
  float drift=local.x*2.6+local.y*.85+.48*sin(local.y*4.+phase);
  float veil=.57*sin(beat+drift+phase)+.28*sin(beat+t+drift*.68-phase)
            +.15*sin(2.*beat-drift*1.1+phase);
  if(kind==MOON)return cool*(.54+.42*lit)*veil;
  if(kind==HAZE)return vec3(.91,.95,1.)*veil*(.38+.59*lit);
  return warm*veil*(.47+.51*lit);
}
`;

// Compare the uncropped cue's centre with the *actual* visible rectangle.
// Switch once, at a fixed edge distance. Playback time never affects framing.
function cueBox(points){
  if(points.length===4)return points;
  const x=points.filter((_,i)=>i%2===0),y=points.filter((_,i)=>i%2===1);
  const w=Math.max(...x)-Math.min(...x),h=Math.max(...y)-Math.min(...y);
  return [Math.min(...x)+w/2,Math.min(...y)+h/2,w*.52,h*.52];
}
function lightEnvelope(points){
  return 'ellipse(pos,vec4('+cueBox(points).join(',')+'))';
}
function sourceForCue(effect,level,shapes,channel){
  if(!cueNames.includes(effect))throw Error('Unknown effect '+effect);
  const box=cueBox(shapes[0]);
  const local='(pos-vec2('+box.slice(0,2)+'))/vec2('+box.slice(2)+')';
  // Reserve one code value for framebuffer rounding.
  return 'kind='+effect.toUpperCase()+'; coverage='+channel+'; gain='+(level-1)+'.*min(1.,'+
    shapes.map(lightEnvelope).join('+')+'); local='+local+';';
}
function sceneProgram(first,last){
  let selection='';
  for(let i=first;i<=last;i++){
    const {effect,level,shapes,alternates=[]}=sceneCues.get(i);
    selection+='  if(mode=='+i+'){\n';
    const box=cueBox(shapes[0]);
    for(const a of alternates){
      const conditions=[...a.axis].map(axis=>{
        const k=axis==='x'?0:1;
        const dist=Math.min(20,Math.max(6,box[k+2]*.42));
        const near=((box[k]-dist)/(k?203:360)).toFixed(6);
        const far=((box[k]+dist)/(k?203:360)).toFixed(6);
        return '(lo.'+axis+'>'+near+'||hi.'+axis+'<'+far+')';
      });
      selection+='    if('+conditions.join('||')+'){'+sourceForCue(a.effect,a.level,[a.shape],'mask.r')+'}else ';
    }
    selection+='{'+sourceForCue(effect,level,shapes,'max(mask.g,mask.b)')+'}\n  }\n';
  }
  return illumination+`
void main(){
  vec2 uv=gl_FragCoord.xy/outputSize;
  uv.y=1.-uv.y;
  vec3 base=sampleImage(uv);
  color=vec4(base*brightness,1.);
  if(mode<0)return;
  vec2 p=sourceUV(uv);
  vec3 mask=textureLod(regions,p,0.).rgb;
  if(max(mask.r,max(mask.g,mask.b))<=0.)return;
  vec2 lo=sourceUV(vec2(0.)),hi=sourceUV(vec2(1.));
  float coverage=0.;
  vec2 pos=p*vec2(360.,203.);
  int kind=-1;
  float gain=0.;
  vec2 local=vec2(0.);
`+selection+`
  if(coverage<=0.||gain<=0.)return;
  vec3 light=clamp(illuminationAt(kind,p,local,base,turn*tau),-1.,1.);
  color=vec4((base+light*(gain/255.)*coverage)*brightness,1.);
}`;
}
const gardenFragment=sceneProgram(40,49);
const animalFragment=sceneProgram(50,59);
const landscapeFragment=sceneProgram(60,80);
const hoursFragment=sceneProgram(90,94);
const editionFragment=sceneProgram(147,216);

const fragment=commonShader+`
void main(){
  vec2 uv=gl_FragCoord.xy/outputSize;
  uv.y=1.-uv.y;
  float ar=outputSize.x/outputSize.y;
  vec2 p=uv*vec2(ar,1.);
  float t=turn*tau;
  float s=strength*.54;
  vec3 c;
  if(mode==0){
    float m=flecks(p,12.,-1.,.055,2.,false)*.72+flecks(p,7.,-1.,.064,11.,false)+flecks(p,4.,-1.,.064,6.,false)*.68;
    c=sampleImage(uv);
    c*=1.+s*vec3(.045,.004,-.045);
    if(coast==1){
      // The bay below the horizon ends at the dark foreground and the headland.
      float water=smoothstep(.497,.52,uv.y)*(1.-smoothstep(.72,.82,uv.y))*
          (1.-smoothstep(.59,.64,uv.x+.48*(uv.y-.52)));
      float wave=sin(p.y*228.+sin(p.x*38.+t)+t*3.)+.55*sin(p.y*430.-t*4.+p.x*11.);
      c+=water*.048*wave*max(.0,c.r+.12);
      float lamp=exp(-length(p-vec2(.69*ar,.53))*32.);
      c+=vec3(1.,.52,.14)*lamp*(.12+.075*sin(t*2.));
      m*=smoothstep(.56,.90,uv.y);
    }
    c+=vec3(1.,.72,.21)*m*s*(.26+.67*uv.y);
  }else if(mode==1){
    vec2 pane=sourceUV(uv);
    vec3 original=sampleImage(uv);
    float mask=masked==1?subject(uv):0.;
    float power=min(1.,s*1.72)*(1.-.93*mask);
    vec3 damp=mix(original,vec3(.043,.072,.105)+original*vec3(.776,.834,.88),power*.76);
    c=damp+power*vec3(.08,.094,.11)*streak(pane*vec2(aspect,1.),68.,110.,11.);
  }else if(mode==2){
    float f=flecks(p,20.,1.,.067,5.,true)*.64+flecks(p,11.,2.,.061,13.,true)+flecks(p,6.,3.,.066,1.,true)*.67;
    c=sampleImage(uv);
    c=mix(c,vec3(.88,.95,1.),min(1.,s*(.12+f)));
  }else if(mode==3){
    c=sampleImage(uv);
    c*=1.-s*vec3(.36,.25,.12);
    vec3 sky=curtain(p,.0)+curtain(p,3.7)*.70;
    float visibility=1.-smoothstep(.25,.54,uv.y);
    if(fjord==1){
      // Keep the bands behind the cabin, mountains and the foreground pine.
      float top=.298+.075*smoothstep(.27,.49,uv.x)-.145*smoothstep(.65,.90,uv.x);
      visibility=smoothstep(.19,.32,uv.x)*(1.-smoothstep(.84,.96,uv.x))*(1.-smoothstep(top-.07,top+.006,uv.y));
    }else if(masked==1)visibility*=1.-subject(uv);
    c+=sky*s*visibility;
    vec2 grid=p*25.;
    float h=hash(floor(grid));
    float sparkle=(1.-smoothstep(.0,.049,length(fract(grid)-.5)))*step(.72,h)*(.5+.5*cos(t*4.+h*287.));
    c+=s*sparkle*visibility;
  }else if(mode==4){
    vec3 w=vec3(0.);
    for(int i=0;i<9;i++){
      float j=float(i);
      vec2 origin=vec2(hash(vec2(j,17.))*ar,hash(vec2(37.,j)));
      w+=ripple(p,origin,turn*3.+j/9.);
    }
    // Imports have no traced shoreline. Reflections can change brightness
    // but must not displace the landscape, its edges or the subject.
    vec3 base=sampleImage(uv);
    vec3 fine=fwidth(base);
    float calm=1.-smoothstep(.09,.32,length(fine));
    float openArea=masked==1?1.-subject(uv):1.;
    float sheen=smoothstep(.44,.62,uv.y)*calm*openArea;
    c=base+vec3(.54,.87,1.)*s*sheen*(w.z*.135+.018);
  }else if(mode>=5){
    c=style(uv,p,t,sampleImage(uv));
  }else c=sampleImage(uv);
  color=vec4(c*brightness,1.);
}`;

class Renderer{
  constructor(canvas){
    this.canvas=canvas;
    const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false});
    if(!gl) throw Error('无法初始化 WebGL 2，请检查显卡驱动。');
    this.programs=new Map();
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    this.regionTex=gl.createTexture();
    this.regionMode=null;
    this.bindRegions(-1);
    this.maskTex=gl.createTexture();
    this.setMask(null);
    
    canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
    canvas.addEventListener('webglcontextrestored',()=>location.reload());
  }
  
  // Compile the pet collection independently. Each view only pays
  // for the shaders it needs. Keep compiled programs cached across tab switches.
  bind(source){
    if(this.program&&source===this.activeSource)return;
    const gl=this.gl;
    const cache=this.programs.get(source);
    if(cache){
      gl.useProgram(cache.program);
      this.program=cache.program;this.u=cache.u;
    }else{
      const program=gl.createProgram();
      function compile(type,src){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,src);
        gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
          const log=gl.getShaderInfoLog(shader);
          gl.deleteShader(shader);gl.deleteProgram(program);throw Error(log);
        }
        gl.attachShader(program,shader);
        gl.deleteShader(shader);
      }
      compile(gl.VERTEX_SHADER,`#version 300 es
      void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`);
      compile(gl.FRAGMENT_SHADER,source);
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
        const log=gl.getProgramInfoLog(program);
        gl.deleteProgram(program);throw Error(log);
      }
      gl.useProgram(program);
      this.u=Object.fromEntries(['outputSize','aspect','turn','strength','brightness','mode','fit','masked','matte','coast','fjord','center'].map(k=>[k,gl.getUniformLocation(program,k)]));
      gl.uniform1i(this.u.matte,1);
      gl.uniform1i(gl.getUniformLocation(program,'regions'),3);
      this.program=program;
      this.programs.set(source,{program,u:this.u});
    }
    this.activeSource=source;
  }
  bindRegions(mode){
    const shape=hotSwap.regions()[mode];
    const key=shape?mode:0;
    if(this.regionMode===key)return;
    const gl=this.gl;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,this.regionTex);
    if(shape){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,regionMap(shape));
    }else{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    }
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
    this.regionMode=key;
  }
  setMask(mask){
    const gl=this.gl,n=mask?320:1;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,this.maskTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,n,n,0,gl.RED,gl.UNSIGNED_BYTE,mask||new Uint8Array(1));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.masked=mask?1:0;
    gl.activeTexture(gl.TEXTURE0);
  }
  load(img){
    const gl=this.gl;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.generateMipmap(gl.TEXTURE_2D);
    if(gl.getError()!==gl.NO_ERROR) throw Error('图片加载失败，请试试尺寸较小的图片。');
    this.aspect=img.width/img.height;
  }
  draw(w,h,c,time,bufferWidth=w,bufferHeight=h){
    const source=hotSwap.source(c.mode);
    if(c.mode>=0)this.bindRegions(c.mode);
    this.bind(c.mode<0&&this.activeSource?this.activeSource:source);
    const {canvas,gl,u}=this;
    gl.uniform1i(u.masked,this.masked);gl.uniform1f(u.aspect,this.aspect);
    if(canvas.width!==bufferWidth)canvas.width=bufferWidth;
    if(canvas.height!==bufferHeight)canvas.height=bufferHeight;
    gl.viewport(0,0,w,h);
    gl.uniform2f(u.outputSize,w,h);gl.uniform2fv(u.center,c.center||[.5,.5]);
    gl.uniform1i(u.fjord,c.fjord?1:0);gl.uniform1i(u.coast,c.coast?1:0); gl.uniform1i(u.mode,c.mode); gl.uniform1i(u.fit,c.fit);
    gl.uniform1f(u.strength,c.strength/60); gl.uniform1f(u.brightness,c.brightness/100);
    gl.uniform1f(u.turn,time%1);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
}


