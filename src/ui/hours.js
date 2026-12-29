// 光阴 • all measurements are relative to the un-cropped illustration.
// Light and gusts evolve in 36 s. The same world clock drives preview, wall & video.
petFocus.push([.73,.61],[.743,.726],[.697,.547],[.615,.50],[.76,.686]);
const hoursShader=`
uniform sampler2D backdrop;
vec3 behind(vec2 uv){return textureLod(backdrop,uv,imageLevel()).rgb;}
vec2 tuck(vec2 p,vec2 motion){
  return p-motion*smoothstep(vec2(0.),vec2(.015),min(p,1.-p));
}
float slant(vec2 p,vec2 axis,float offset,float spread){
  float r=(dot(p,axis)-offset)/spread;
  return exp(-r*r);
}
// Inverse projection of a falling pleated strip. Length stays fixed at the
// rail, and the projected hem rises when wind pushes a fold into the room.
// The second panel has more mass and is sheltered by the right jamb.
vec3 clothPoint(vec2 p,float t,bool left){
  float x=p.x,y=p.y;
  float h=clamp(y/(left?.71:.632),0.,1.13);
  float u=left?rise(.097,.388,x):1.-rise(.835,.936,x);
  float s=t-(left?.0:.144)-h*.277;
  float g=frontAt(left?.08:.47,s);
  float force=air(left?.079:.472,s)-.35;
  float flutter=.47*sin(11.*s+9.*x)+.26*sin(16.*s-7.*h+21.*x)+.17*sin(23.*s+17.*x);
  float phi=(left?.143:.064)*force+.04*flutter*(.23+g);
  float bow=h*h*(1.62-.62*h);
  float blend=left?rise(.104,.18,x):1.-rise(.868,.914,x);
  float lengthScale=left?.72:.633;
  float twist=sin(37.*x+4.*s+3.1*h)+.38*sin(73.*x-6.*s+6.*h);
  float q=phi*(.31+.69*u)+.014*g*twist*u;
  float restAngle=left?.60*u:.117*u;
  float angle=restAngle+q;
  float depth=sin(angle)-sin(restAngle);
  float dx=.525*depth*lengthScale*bow;
  float dy=(cos(angle)-cos(restAngle))*lengthScale*bow*.86;
  float lift=lengthScale*bow*.026*depth;
  vec2 uv=p-blend*vec2(dx+lift*(x-.5),dy+lift*(y-.5));
  // Avoid dragging the sea/sky discontinuity along with the transmission matte.
  float horizon=band(y,.544,.565,.089);
  uv.y=mix(uv.y,p.y,horizon*(1.-.56*rise(.339,.435,x)*(1.-rise(.541,.741,x))));
  return vec3(uv,blend*bow*q*twist);
}
vec3 gauze(vec3 sea,vec2 p,float t,bool left){
  vec3 m=clothPoint(p,t,left);
  vec2 uv=m.xy;
  vec3 original=plate(uv);
  vec3 back=behind(uv);
  // Recover the optical contribution from the paper and its matching
  // clean plate, so the moving fibres never pull the headland with them.
  float dv=original.r-back.r;
  float outline=left?band(uv.x,.079,.464,.007)*band(uv.y,-.05,.751,.009):
                     band(uv.x,.84,.954,.007)*band(uv.y,-.05,.637,.01);
  float fibres=outline*rise(.019,.091,dv+.32*(original.g-back.g));
  float tauCloth=clamp(dv/max(.11,.92-back.r),.0,1.);
  vec3 fabric=original-(1.-tauCloth)*back;
  vec3 through=sea*(1.-tauCloth)+fabric;
  // A neutral transmission estimate close to the horizon suppresses the
  // faint second skyline that a luminance-only key would otherwise reveal.
  float stripe=band(uv.y,.535,.574,.06)*rise(.29,.39,uv.x)*(1.-rise(.47,.5,uv.x));
  float trans=clamp(1.-(original.b-original.r)/max(.12,back.b-back.r),.0,1.);
  trans=mix(trans,tauCloth,.29);
  vec3 neutral=mix(sea,vec3(.903,.902,.88),trans);
  through=mix(through,neutral,stripe);
  float edge=left?1.-rise(.105,.135,uv.x):rise(.886,.916,uv.x);
  if(!left)edge=max(edge,boxAt(uv,.861,.902,.046,.238,.031));
  return mix(mix(sea,through+.105*m.z,fibres),original,edge);
}
vec3 seaAir(vec2 p,float t){
  float x=p.x,y=p.y;
  float scallop=1.-rise(.629,.666,x);
  float ocean=band(y,.563,.751,.01)*band(x,.132,.913,.01);
  ocean*=1.-rise(.608,.659,y)*(1.-scallop);
  ocean*=1.-boxAt(p,.628,.734,.693,.795,.017);
  float wave=silverWater(p,2.*t);
  vec2 d=ocean*vec2(.00062*sin(19.*x+2.*t),.0017*wave);
  float openSky=fieldAt(p,.55,.24,.41,.241);
  d.x+=openSky*(.016*sin(t-.55)+.004*sin(2.*t-.4));
  float sleep=inhale(t,10.,1.3);
  d.y-=.0035*sleep*fieldAt(p,.796,.689,.085,.098);
  d.x-=.0015*sleep*fieldAt(p,.743,.73,.039,.074);
  float ear=-.066*stir(t,1.37,.039)+.019*stir(t,1.461,.029)-.028*stir(t,4.54,.047);
  d+=hinge(p,vec2(.684,.713),ear)*fieldAt(p,.679,.678,.022,.05);
  vec2 q=tuck(p,d);
  float gap=band(x,.103,.918,.006)*(1.-rise(.63,.66,y));
  gap=max(gap,boxAt(p,.12,.515,.62,.76,.018));
  vec3 c=mix(plate(q),behind(q),gap);
  // Reinsert the original tiny sailboats independently of the drifting sea.
  if(y>.498&&y<.591&&x>.54&&x<.805){
    vec2 trail=vec2(.021*sin(t-.95),.0014*sin(t*9.+.6));
    vec2 a=p-trail,b=p+trail*vec2(.685,-.625);
    vec3 shp=plate(a)-behind(a),shb=plate(b)-behind(b);
    c+=shp*rise(.053,.18,shp.r)*fieldAt(a,.624,.55,.017,.026);
    c+=shb*rise(.043,.136,shb.r)*fieldAt(b,.735,.55,.011,.024);
  }
  c=litPaint(c,vec3(.68,.89,1.)*ocean*(.027*wave+.102*rise(.73,.99,wave)));
  if(x<.56&&y<.791)c=gauze(c,p,t,true);
  if(x>.778&&y<.667)c=gauze(c,p,t,false);
  float energy=air(.076,t-.23)-.24;
  float sill=band(y,.799,.841,.006)*band(x,.12,.483,.04);
  float shadow=penumbra(p,vec2(.038*energy,.0013*energy),2.74)*sill;
  float brightness=.037*sunAt(p,t)+.044*stir(t,1.1,.32);
  vec3 light=vec3(1.,.91,.735)*(.83*shadow+brightness*rise(.549,.811,y));
  light+=vec3(.89,.93,1.)*.024*energy*fieldAt(p,.777,.721,.161,.121);
  return litPaint(c,light);
}
// Water displacements are compressed toward the horizon. The mounds separating
// the paddies and the solid window frame are excluded before sampling.
vec3 eveningRice(vec2 p,float t){
  float x=p.x,y=p.y;
  vec3 src=plate(p);
  float outside=band(x,.101,.858,.004)*(1.-rise(.785,.795,y+.086*(x-.094)));
  float skyline=.339-.07*rise(.507,.823,x);
  float sky=(1.-rise(skyline-.073,skyline-.02,y))*outside*band(x,.182,.796,.066);
  float cat=max(boxAt(p,.699,.744,.396,.535,.019),
    max(boxAt(p,.713,.812,.53,.748,.019),boxAt(p,.664,.774,.727,.79,.013)));
  float u=y+.125*x;
  float ridge=band(u,.636,.654,.008);
  float fields=outside*rise(.51,.552,y)*(1.-cat)*(1.-ridge);
  fields*=1.-band(y+.019*x,.541,.545,.004);
  fields*=rise(.032,.11,src.b-src.g)+.15;
  float blue=.5-.5*cos(t+.23);
  float dusk=rise(.14,.872,blue);
  vec2 d=vec2(.012*sky*sin(t-.73),0.);
  float wave=silverWater(p,2.*t);
  d.y+=.0018*fields*wave;
  d.x-=.00155*inhale(t,11.,.62)*fieldAt(p,.719,.605,.038,.097);
  d+=hinge(p,vec2(.704,.437),.081*stir(t,1.725,.039)-.029*stir(t,1.83,.052))*fieldAt(p,.701,.417,.022,.044);
  d.y-=.00241*stir(t,4.77,.103)*fieldAt(p,.682,.747,.032,.046);
  vec3 c=plate(tuck(p,d));
  float alight=rise(.16,.228,blue);
  float distant=rise(.337,.43,blue);
  float cottage=boxAt(p,.317,.333,.466,.479,.004);
  float other=boxAt(p,.41,.418,.47,.48,.004);
  float litWater=boxAt(p,.316,.334,.526,.536,.005);
  float gold=rise(.027,.26,c.r-c.b);
  c=mix(c,vec3(.198,.209,.266),gold*clamp((cottage+.87*litWater)*(1.-alight)+other*(1.-distant),0.,1.));
  float beam=fieldAt(p,.326,.474,.031,.032)*alight+fieldAt(p,.415,.474,.018,.02)*distant;
  float glint=fieldAt(p,.326,.532,.019,.009)*alight*(.67+.35*wave);
  float amber=fieldAt(p,.384,.315,.53,.17)+fieldAt(p,.28,.61,.292,.145)*fields;
  float cooling=(.43*sky+.46*fields+.29*outside)*(1.-.74*cat);
  vec3 tone=vec3(.066,.024,-.016)*amber*(1.-2.*blue)
          -vec3(.137,.101,.055)*cooling*dusk;
  tone+=vec3(1.,.53,.19)*(.19*glint+.079*beam+.029*wave*fields);
  tone+=vec3(.037,.015,-.009)*dusk*rise(.889,.939,x)*rise(.19,.47,src.r);
  return litPaint(c,tone);
}

// A clean, shaded copy records the folds. Subtracting the two exposures
// gives a lighting pass. Move that pass but keep the textile itself still.
vec3 exposure(vec2 p,float level){
  vec3 sun=textureLod(photo,p,level).rgb;
  vec3 shade=textureLod(backdrop,p,level).rgb;
  return max(sun-shade,vec3(0.));
}
vec3 longAfternoon(vec2 p,float t){
  float x=p.x,y=p.y;
  float pane=band(x,-.01,.12,.004)*band(y,-.01,.544,.01)*
     (1.-band(x,.039,.055,.005))*(1.-band(y-.32*x,.19,.21,.008));
  vec2 leaves=quietBough(p,vec2(.108,.152),vec2(-.21,.217),t,.012,2.)*pane;
  leaves+=quietBough(p,vec2(.124,.005),vec2(-.13,.10),t,.009,1.)*pane*(1.-rise(.105,.188,y));
  float dog=fieldAt(p,.712,.513,.107,.091);
  float breath=inhale(t,8.,1.54);
  vec2 d=leaves-vec2(.0009,.0036)*breath*dog;
  d.x+=.00087*breath*fieldAt(p,.739,.575,.057,.071);
  d+=hinge(p,vec2(.851,.61),-.038*stir(t,3.84,.042))*fieldAt(p,.879,.611,.043,.049);
  vec2 q=tuck(p,d);
  vec3 base=behind(q);
  float sun=1.-.47*stir(t,2.86+1.09*x+.08*y,.407)-.12*stir(t,4.82+.35*x,.143);
  float progress=sin(t-.72);
  float sheet=mix(rise(.58,.662,y),rise(.709,.774,y),rise(.479,.58,x));
  float wall=band(x,.218,.536,.019)*(1.-rise(.513,.581,y));
  vec2 travel=vec2(.028,-.008)*progress*sheet*rise(.02,.287,x);
  float g=air(.103,t-.15)-.18;
  vec2 trace=vec2(.018,-.007)*g+vec2(.008,.006)*air(x-.27+y*.17,t-.08);
  travel+=wall*(vec2(.025,-.014)*progress+trace);
  vec2 sc=clamp(q-travel,.0,1.);
  vec3 strength=exposure(sc,max(imageLevel(),1.13+.44*wall));
  float broad=clamp(wall+sheet,0.,1.);
  vec3 direct=mix(max(plate(q)-base,vec3(0.)),strength,broad);
  vec3 color=base+direct*sun;
  color=mix(color,plate(q),(1.-rise(.13,.201,x))*(1.-rise(.551,.626,y)));
  // The edge of the cloud cools the indirect illumination too, after the
  // bright rectangle begins to fade.
  vec3 spill=vec3(.062,.038,.016)*(sun-.83)*rise(.083,.261,x);
  float lip=fieldAt(p,.588,.596,.071,.149);
  spill+=lip*vec3(.049,.031,.006)*sun*air(.13,t-.194);
  return litPaint(color,spill);
}
// Two independent rib cages and one shared contact. The chin has to rise
// with the supporting flank, with much less travel near the back of the head.
vec3 together(vec2 p,float t){
  float x=p.x,y=p.y;
  float lower=inhale(t,9.,.32),upper=inhale(t,8.,2.38);
  float contact=zoneMask(p,vec2(.473,.399),vec2(.123,.122));
  float supporting=fieldAt(p,.544,.491,.133,.171);
  float body=fieldAt(p,.698,.203,.139,.164);
  vec2 d=vec2(.00026,-.00384)*upper*body;
  d.y-=lower*(.00261*contact+.0025*supporting);
  d.x+=.00113*lower*fieldAt(p,.578,.621,.091,.083);
  d+=hinge(p,vec2(.532,.309),-.018*lower)*contact;
  d+=hinge(p,vec2(.454,.683),.019*stir(t,4.11,.037)-.014*stir(t,4.21,.042))*fieldAt(p,.501,.739,.037,.046);
  vec3 c=plate(tuck(p,d));
  // Two parts of one sunbeam fall on differently oriented upholstery.
  float phase=sin(t-.61);
  float upholstered=fieldAt(p,.154,.24,.288,.367);
  float lounger=fieldAt(p,.288,.668,.409,.394);
  float shade=stir(t,2.794+.68*x,.52);
  float window=slant(p,vec2(-.88,1.),.035+.11*phase,.119);
  float warmCushion=slant(p,vec2(-.627,1.),.365+.094*phase,.135);
  float light=window*upholstered+.68*warmCushion*lounger;
  float shift=penumbra(p,vec2(.025,-.010)*phase,4.4);
  float lamp=light*(1.-.9*shade);
  vec3 delta=vec3(1.,.717,.433)*(.124*lamp-.039*shade+.44*shift*upholstered);
  delta+=vec3(.055,.029,.011)*(sunAt(p,t)-.37)*fieldAt(p,.476,.674,.402,.157);
  return litPaint(c,delta);
}
// Radial capillary wave train projected onto the horizontal water plane.
// One time and point of impact drive both the ballistic drop and the ring.
vec3 ringTrain(vec2 p,vec2 hit,float age,float k){
  if(age<0.||age>4.5)return vec3(0.);
  vec2 r=(p-hit)*vec2(1.,6.1);
  float rad=length(r);
  float dx=rad-.053*k*age;
  float width=.006+.00119*age;
  float v=dx/width;
  float echo=(dx+.017+.002*age)/(1.4*width);
  float a=(1.-rise(.48,4.5,age))*rise(.0,.09,age)/(1.+1.42*age);
  float crest=exp(-v*v)-.64*exp(-(v-1.27)*(v-1.27));
  float ripple=crest+.55*(exp(-echo*echo)-.58*exp(-(echo-1.)*(echo-1.)));
  return vec3(.004*r/max(rad,.001),.346)*a*ripple;
}
vec2 maple(vec2 p,float t){
  vec2 a=quietBough(p,vec2(.04,.038),vec2(.322,.27),t,.013,1.);
  a*=fieldAt(p,.172,.184,.177,.214);
  a+=quietBough(p,vec2(.192,.025),vec2(.282,.167),t,.013,2.)*fieldAt(p,.305,.105,.144,.171);
  return a;
}
vec3 dropOnLeaf(vec2 p,vec2 tip,float t,float hitTime,float waterY,float size){
  float s=mod(turn*36.-hitTime+18.,36.)-18.;
  if(s< -5.||s>4.5)return vec3(0.);
  float fall=.36;
  float release=tau*(hitTime-fall)/36.;
  vec2 a=tip+maple(tip,min(t,release));
  vec2 hit=vec2((tip+maple(tip,release)).x+.002,waterY);
  if(s>=0.)return ringTrain(p,hit,s,size);
  float r=clamp((s+fall)/fall,0.,1.);
  float volume=rise(-5.,-fall,s);
  vec2 q=mix(a,hit,vec2(r,r*r));
  q.y+=.005*(1.-r)*volume;
  vec2 w=(p-q)*vec2(1.77778,1.);
  w.y/=(1.32+.86*r);
  // A short shutter smear grows in proportion to vertical velocity.
  w.y=max(0.,abs(w.y)-.0043*r);
  float len=length(w);
  float radius=(.0014+.00265*volume)*size;
  float body=(1.-rise(radius-.00058,radius+.00064,len))*volume*(1.-.28*r);
  float glint=1.-rise(.00045,.00188,length(w-vec2(-.0007,.00087)));
  return vec3(.002*w/max(len,.0002),.144+.49*glint-.27*rise(0.,radius,-w.y))*body;
}
vec3 afterRain(vec2 p,float t){
  float x=p.x,y=p.y;
  float bank=.429+.079*x*x;
  float pond=band(y,bank+.018,.799-.033*x,.012)*(1.-rise(.92,.94,x));
  float pets=max(boxAt(p,.594,.791,.678,.822,.029),boxAt(p,.689,.94,.503,.708,.023));
  pets=max(pets,boxAt(p,.636,.793,.596,.733,.03));
  pond*=1.-pets;
  float sec=36.*turn;
  vec3 drops=dropOnLeaf(p,vec2(.227,.351),t,4.34,.654,1.);
  drops+=dropOnLeaf(p,vec2(.373,.214),t,9.5,.571,.82);
  drops+=dropOnLeaf(p,vec2(.227,.351),t,22.3,.654,1.);
  drops+=dropOnLeaf(p,vec2(.173,.321),t,26.4,.635,.87);
  vec3 rings=ringTrain(p,vec2(.528,.7),mod(sec+1.15,36.),.81)
            +ringTrain(p,vec2(.074,.617),mod(sec-15.53,36.),.88)
            +ringTrain(p,vec2(.397,.728),mod(sec-29.33,36.),.73);
  vec3 wet=rings*pond+drops*max(pond,1.-rise(.462,.523,y));
  // Do not clip the descent as the bead crosses the far bank silhouette.
  if(y<.594&&x<.4&&drops.z>.0)wet=drops+pond*rings;
  vec2 d=maple(p,t)+wet.xy;
  d+=pond*vec2(.0012*cos(77.*y+3.*t),.0028*silverWater(p,t));
  d+=quietBough(p,vec2(.835,.106),vec2(-.381,.136),t,.006,5.)*fieldAt(p,.612,.153,.19,.147);
  d.y-=.0032*inhale(t,8.,.74)*fieldAt(p,.858,.584,.092,.116);
  d.x+=.00127*inhale(t,11.,2.4)*fieldAt(p,.777,.681,.05,.111);
  d+=hinge(p,vec2(.722,.536),.048*(stir(t,.828,.029)+.74*stir(t,3.994,.037)))*fieldAt(p,.722,.505,.024,.04);
  vec3 c=behind(tuck(p,d));
  float fog=fieldAt(p,.212,.233,.467,.386)*(.48+.52*cos(t-.38));
  vec3 light=vec3(.77,.937,.99)*wet.z+vec3(.04,.043,.044)*fog;
  light+=vec3(.016,.023,.021)*sunAt(p,t)*(pond+.6*rise(.793,.909,y));
  // The deck is still wet. Cool reflections follow the painted grain,
  // outside the shelter and well away from the animals.
  float deck=rise(.801,.838,y+.027*x)*(1.-rise(.479,.668,x));
  float shine=rise(.285,.518,c.b)*deck;
  float glade=fieldAt(p,.22,.38,.643,.255)*(.71+.29*sin(t+.63));
  c=mix(c,vec3(.598,.71,.732),glade*.133);
  c*=1.-deck*vec3(.139,.093,.061);
  light+=vec3(.062,.11,.145)*shine*(.735+.265*air(x+.14,t));
  return litPaint(c,light);
}
vec3 passage(vec2 p,float t,int id){
  if(id==0)return longAfternoon(p,t);
  if(id==1)return seaAir(p,t);
  if(id==2)return eveningRice(p,t);
  if(id==3)return together(p,t);
  return afterRain(p,t);
}
`;

