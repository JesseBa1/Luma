// Shared lighting and motion for the 24- and 36-second collections. The normalized coordinates
// track the actual full-frame gouache, even when the desktop crops it.
const petFocus=[[.775,.674],[.252,.695],[.684,.693],[.71,.626],[.792,.672],
                [.738,.47],[.632,.654],[.635,.647],[.76,.681],[.22,.79]];
const airShader=`
// Compact elliptical support. Inner anatomy and hard scene boundaries are pinned.
float fieldAt(vec2 p,float x,float y,float w,float h){
  vec2 u=(p-vec2(x,y))/vec2(w,h);
  return 1.-smoothstep(.025,1.,dot(u,u));
}
float boxAt(vec2 p,float a,float b,float c,float d,float softness){
  return band(p.x,a,b,softness)*band(p.y,c,d,softness);
}
// Slow exhalation, phase modulation and a shallow pause between breaths.
// Frequency is an integer number of cycles. These terms have C1 loop boundaries.
float inhale(float t,float cycles,float ph){
  float a=cycles*t+ph+.33*sin(2.*t+ph)+.13*sin(3.*t);
  float s=.5-.5*cos(a+.23*sin(a));
  return (.30+.70*s)*s*(.88+.12*cos(3.*t+ph));
}
float stir(float t,float start,float width){
  float v=sin(.5*(t-start))/width;
  return exp(-v*v);
}
vec2 hinge(vec2 p,vec2 base,float angle){
  vec2 r=(p-base)*vec2(1.77778,1.);
  return vec2(-r.y*.5625,r.x)*angle;
}
// Slow envelope of wind arriving at x, with smaller eddies and lulls.
// The same two fronts touch the painting at different times across x.
// Smooth periodic envelopes leave genuine lulls between gusts.
float frontAt(float x,float t){
  float u=t-1.28*x;
  return .77*stir(u,.57,.23)+.49*stir(u,1.97,.16)+stir(u,4.03,.31);
}
float air(float x,float t){
  float gust=frontAt(x,t);
  float phase=t-1.28*x;
  return .085*sin(t*2.-5.*x)+gust*(.64+.39*sin(3.*phase+.9)+.19*sin(7.*phase-3.*x)+.115*sin(11.*phase));
}
// Bending in the local normal direction. The second mode represents flexible
// leaf tips that lag the woody part of the limb.
vec2 quietBough(vec2 p,vec2 base,vec2 spanUV,float t,float amp,float seed){
  vec2 r=(p-base)*vec2(1.77778,1.);
  float f=clamp(dot(r,spanUV)/dot(spanUV,spanUV),0.,1.07);
  float u=t-.17*f-.012*seed;
  float v=air(p.x,u)-.15;
  float wobble=sin(u*10.-dot(r,vec2(25.,12.))+seed)+.38*sin(17.*u-45.*r.y);
  float bend=f*f*(1.5-.5*f);
  float flex=v*bend+.15*wobble*bend*f*(.12+frontAt(p.x,u));
  return normalize(vec2(-spanUV.y,spanUV.x))*vec2(.5625,1.)*(amp*flex);
}
float sunAt(vec2 p,float t){
  float axis=p.x*.86+p.y*.34+.026*sin(11.*p.x+4.*p.y);
  float shade=stir(t,1.26+1.98*axis,.462);
  return .32+.18*cos(t-axis)-1.38*shade+.23*sin(2.*t-5.*axis);
}
vec3 litPaint(vec3 color,vec3 delta){
  vec3 room=mix(smoothstep(vec3(0.),vec3(.19),color),1.-smoothstep(vec3(.82),vec3(1.),color),step(vec3(0.),delta));
  return color+delta*room;
}
float density(vec2 p,float level){
  return dot(textureLod(photo,p,level).rgb,vec3(.26,.61,.13));
}
// Advect the low-frequency illumination in the painting. The grain of the
// limestone, fur, canvas and timber itself remains in its original position.
float penumbra(vec2 p,vec2 offset,float level){
  return density(p-offset,level)-density(p,level);
}
vec2 grassWind(vec2 p,float t){
  float g=air(p.x+.21*p.y,t-.08)-.15;
  float swish=.27*sin(7.*t-21.*p.x+27.*p.y)+.15*sin(11.*t-51.*p.x+36.*p.y);
  swish*=.15+.85*frontAt(p.x+.21*p.y,t-.09);
  return vec2(.0062*(g+swish),.0015*(g-swish));
}
float silverWater(vec2 p,float t){
  float y=p.y*274.;
  float u=sin(y+4.*t+2.4*sin(17.*p.x+1.4*y*.1-3.*t));
  float v=sin(1.74*y-6.*t+31.*p.x+sin(57.*p.x+t));
  return .56*u+.29*v+.15*sin(y*3.8+90.*p.x+7.*t);
}
`;
const stillShader=`
vec3 stillLife(vec2 p,float t,int id){
  float glass=0.;
  float x=p.x,y=p.y;
  vec3 raw=textureLod(photo,p,1.5).rgb;
  vec2 d=vec2(0.);
  float light=0.,warmth=0.,cool=0.,w=air(x,t);
  float sun=sunAt(p,t);
  float breeze=air(x+.112*(1.-y),t-.097);
  vec2 driftUV=vec2(.008*(breeze-.19)+.002*sin(t),.0046*(air(x+.05,t-.176)-.22)+.0018*sin(t*2.-18.*x));
  float season=sin(t-.76);
  if(id==1){
    // The cat looks out across the bay. Only the flank expands and one ear catches a sound.
    float rib=fieldAt(p,.776,.665,.107,.093);
    d.y-=.00285*inhale(t,7.,.4)*rib;
    float ear=fieldAt(p,.642,.565,.020,.043);
    d+=hinge(p,vec2(.655,.601),-.089*stir(t,2.33,.055)+.027*stir(t,2.49,.079))*ear;
    float vine=1.-rise(.111,.172,x);
    d+=quietBough(p,vec2(.015,.075),vec2(.082,.496),t,.009,2.)*vine*(1.-rise(.597,.652,y));
    d+=quietBough(p,vec2(.093,-.02),vec2(.493,.211),t,.009,1.)*fieldAt(p,.29,.129,.168,.243);
    d+=quietBough(p,vec2(.221,-.01),vec2(.336,.037),t,.008,4.)*fieldAt(p,.401,.041,.106,.135);
    float coastY=.507+.039*(1.-rise(.26,.35,x));
    float ocean=band(y,coastY+.009,.717,.009)*rise(.121,.214,x);
    // Cooler paint separates sea from ears, paws and the parapet. Feather
    // across the real silhouette so the sparkle continues beyond the cat.
    float seaBlue=textureLod(photo,p,3.).b-textureLod(photo,p,3.).r;
    ocean*=rise(.018,.126,seaBlue);
    float swell=silverWater(p,t+.12*w);
    d.y+=ocean*.00143*swell;
    float glitter=rise(.57,.93,swell);
    light+=ocean*(.023*swell+(.058+.125*rise(.39,.93,x))*glitter*glitter);
    float wall=rise(.728,.749,y)*(1.-rise(.28,.393,x-.09*(y-.8)));
    float dapples=fieldAt(p,.776,.685,.143,.084);
    vec2 shadow=vec2(.012,-.004)*(air(.184,t-.147)-.16)+.66*driftUV;
    light+=.83*wall*penumbra(p,shadow,2.55)+.45*dapples*penumbra(p,shadow*.67,2.28);
    warmth+=.065*dapples*sunAt(vec2(x-.43,y),t)*rise(.34,.72,raw.r);
    warmth+=.040*sun*rise(.54,.84,y)+.012*cos(t-.6)*rise(.415,.65,y);
  }else if(id==2){
    float dog=boxAt(p,.333,.422,.53,.75,.042)+boxAt(p,.219,.475,.672,.844,.027);
    float cat=boxAt(p,.033,.18,.685,.819,.03)+boxAt(p,.137,.228,.724,.796,.025);
    float open=1.-min(cat+dog,1.);
    d.y-=.0033*inhale(t,6.,.4)*fieldAt(p,.332,.712,.067,.09);
    d.y-=.0023*inhale(t,8.,1.53)*fieldAt(p,.096,.724,.056,.067);
    // Paw draws back, settles into the fur, then only the tip of the tail responds.
    // The elbow and root of the curl stay planted in the grass.
    float tease=stir(t,.86,.127)+.72*stir(t,4.19,.15);
    float tap=stir(t,1.18,.064)+.50*stir(t,1.45,.042);
    float tail=stir(t,1.29,.071)+.44*stir(t,1.57,.053)+.55*stir(t,4.67,.095);
    float paw=zoneMask(p,vec2(.204,.753),vec2(.030,.042));
    d+=vec2(-.0051,-.009)*tease*paw+vec2(.0028,.0043)*tap*paw;
    d+=hinge(p,vec2(.267,.767),-.103*tail+.035*stir(t,1.76,.079))*fieldAt(p,.253,.715,.049,.073);
    d+=hinge(p,vec2(.371,.593),.071*(stir(t,1.46,.063)+.61*stir(t,4.77,.084)))*fieldAt(p,.371,.562,.019,.047);
    d+=hinge(p,vec2(.14,.732),-.038*tease)*fieldAt(p,.157,.708,.039,.067);
    float canopy=(1.-rise(.33,.418,y))*(1.-rise(.61,.71,x))*rise(.141,.232,x);
    d+=canopy*quietBough(p,vec2(.129,.114),vec2(.78,-.08),t,.009,3.);
    d+=quietBough(p,vec2(.198,.133),vec2(.215,.207),t,.010,2.)*fieldAt(p,.321,.272,.17,.135);
    float sky=rise(.406,.576,x)*(1.-rise(.334,.416,y))*rise(.08,.205,y+.39*(x-.603));
    d.x+=sky*(.008*sin(t-.9)+.0018*sin(2.*t+4.*y));
    float ground=rise(.558+.148*x,.753+.081*x,y)*rise(.063,.17,x+.3*(y-.72));
    d+=grassWind(p,t)*ground*open;
    d+=fieldAt(p,.492,.873,.089,.135)*vec2(.006,.002)*air(.54,t);
    float cloud=stir(t,1.65+2.75*x+1.36*y,.26);
    light-=.068*rise(.505,.77,y)*cloud*open;
    light-=.048*fieldAt(p,.201,.769,.055,.042)*open;
    float shade=ground*band(y-.290*x,.557,.762,.16);
    light+=.94*shade*penumbra(p,driftUV*1.74,3.)*(.08+.92*open);
    light+=.028*ground*open*air(x+.53*y,t);
    warmth+=.052*sun*rise(.411,.59,y)+.018*sun*sky;
  }else if(id==3){
    float rabbit=max(boxAt(p,.708,.938,.624,.841,.026),boxAt(p,.718,.814,.492,.661,.03));
    rabbit=max(rabbit,boxAt(p,.677,.765,.638,.79,.023));
    rabbit=max(rabbit,boxAt(p,.46,.69,.692,.829,.039));
    // Shared contact at the forehead. Both rabbits yield a little under the nuzzle.
    float nuzzle=stir(t,1.13,.169)+.46*stir(t,1.63,.081)+.55*stir(t,4.48,.14);
    d+=vec2(-.00145,.0036)*nuzzle*fieldAt(p,.69,.717,.067,.083);
    d.y-=.0023*inhale(t,10.,.26)*fieldAt(p,.512,.742,.07,.073);
    d.y+=.0016*stir(t,1.71,.114)*fieldAt(p,.579,.695,.058,.033);
    d.y-=.00265*inhale(t,11.,2.)*fieldAt(p,.836,.673,.084,.086);
    d+=hinge(p,vec2(.741,.638),.026*stir(t,1.77,.13)-.017*stir(t,1.98,.085))*fieldAt(p,.765,.543,.052,.112);
    float slope=rise(.572-.31*x,.765-.273*x,y)*(1.-rabbit);
    d+=grassWind(p,t)*slope;
    d+=fieldAt(p,.163,.655,.267,.311)*quietBough(p,vec2(.06,1.),vec2(.238,-.439),t,.017,1.);
    d+=fieldAt(p,.061,.465,.142,.233)*quietBough(p,vec2(.012,.856),vec2(.053,-.46),t,.016,1.);
    float fog=fieldAt(p,.199,.36,.248,.093);
    d.x+=fog*(.021*sin(t-.1)+.004*sin(2.*t-18.*y));
    light+=fog*.048*sin(t-9.*x+4.*y);
    warmth+=.055*stir(t,3.17,.64)*fieldAt(p,.757,.567,.074,.131)*rise(.43,.81,raw.r);
    warmth+=.038*sun*rise(.32,.71,y)+.06*fieldAt(p,.212,.232,.301,.28)*cos(t-.7);
    light+=slope*.022*air(x+.55*y,t);
  }else if(id==4){
    // Weight of the fruit damps the branch. Keep the upright jambs fixed.
    float citrus=boxAt(p,.099,.612,.0,.391,.072);
    d+=quietBough(p,vec2(.276,.0),vec2(.146,.385),t,.0078,2.)*citrus;
    d+=quietBough(p,vec2(.31,.0),vec2(.417,.12),t,.008,3.)*fieldAt(p,.519,.068,.171,.15);
    float whitewall=(1.-rise(.123,.139,x))*band(y,.214,.802,.055);
    float sill=band(y+.117*x,.821,.929,.018)*(1.-rise(.555,.671,x));
    vec2 citrusCast=vec2(.013,-.006)*(air(.32,t-.117)-.24)+.61*driftUV;
    light+=.872*penumbra(p,citrusCast,2.36)*(whitewall+sill);
    warmth+=.042*sunAt(p-vec2(.32,0.),t)*fieldAt(p,.695,.671,.119,.18);
    light+=.024*air(x+.4*y,t)*boxAt(p,.163,.767,.372,.676,.066);
    warmth+=.042*sun*(.56+.44*rise(.57,.744,y));
    d+=hinge(p,vec2(.662,.493),.048*air(.681,t-.086))*fieldAt(p,.687,.448,.044,.06);
    d.x-=.0011*inhale(t,10.,.41)*fieldAt(p,.656,.624,.042,.088);
  }else if(id==5){
    float leaf=rise(.021,.088,raw.g-raw.b)*rise(-.102,-.053,raw.g-raw.r);
    float vine=fieldAt(p,.304,.107,.159,.18)+fieldAt(p,.17,.367,.081,.255);
    d+=quietBough(p,vec2(.164,.0),vec2(.043,.452),t,.012,4.)*leaf*vine;
    d+=quietBough(p,vec2(.31,-.025),vec2(.059,.219),t,.009,1.)*leaf*fieldAt(p,.33,.164,.14,.139);
    float table=rise(.646,.686,y)*(1.-rise(.391,.576,x));
    float curtain=(1.-rise(.06,.108,x))*(1.-rise(.437,.593,y));
    d.x+=.0022*curtain*air(.14*y,t);
    float linen=fieldAt(p,.795,.591,.124,.107);
    float post=band(x-.378*(y-.645),.194,.234,.026);
    float bar=band(y+.029*x,.697,.722,.022);
    float leafShade=(1.-.83*max(post,bar));
    vec2 drift=driftUV+vec2(.016,-.005)*season;
    light+=.81*table*penumbra(p,mix(vec2(.013*season,0.),drift,leafShade),2.58);
    light+=.56*linen*penumbra(p,drift*.74,2.78);
    light+=.73*curtain*penumbra(p,driftUV*1.27,2.7);
    warmth+=.049*sun*(table+.84*linen)+.009*sin(t+.4);
    warmth+=.051*fieldAt(p,.746,.622,.202,.195)*cos(t-.41)*rise(.43,.72,raw.r);
    d.y-=.00265*inhale(t,13.,.42)*fieldAt(p,.817,.565,.096,.092);
    d.x+=.0011*inhale(t,13.,.65)*fieldAt(p,.868,.647,.066,.093);
  }else if(id==6){
    float fish=zoneMask(p,vec2(.755,.478),vec2(.276,.343));
    fish*=1.-rise(.933,.985,x)*rise(.014,.061,raw.g-raw.r);
    float fin=rise(.667,.937,x);
    float current=t+.19*sin(2.*t-.9);
    float body=sin(4.*current+.35*sin(t));
    float phase=9.*current-16.*x+1.1*sin(3.*t-7.*x)+3.*y;
    // Hover in the current. The travelling wave increases towards the translucent tips.
    d+=fish*vec2(.0059*sin(2.*current)+.0017*body,.0072*sin(3.*t-.63)+.0026*sin(t));
    d+=fish*fin*vec2(.009*sin(phase+16.*y)+.004*cos(5.*t-7.*y),.014*sin(phase)+.005*sin(2.*phase-17.*y));
    d+=fieldAt(p,.691,.624,.126,.144)*vec2(.009,.006)*sin(phase-12.*y);
    d+=fieldAt(p,.64,.507,.045,.043)*vec2(.003,.006)*sin(14.*t-31.*x);
    float roof=1.-rise(.041,.189,y);
    d+=roof*vec2(.0051*cos(5.*t+51.*y),.006*sin(5.*t-32.*x)+.003*sin(9.*t+49.*x));
    d+=quietBough(p,vec2(.154,.976),vec2(-.084,-.5),t,.026,2.)*fieldAt(p,.135,.731,.253,.373);
    d+=quietBough(p,vec2(.998,.416),vec2(-.297,-.223),t,.012,1.)*fieldAt(p,.872,.208,.253,.102);
    float ray=x+.41*y+.034*sin(current*3.+4.*y)+.017*sin(5.*t-y*2.);
    float beam=.56+.29*sin(53.*ray+sin(2.*t))+.15*sin(133.*ray+4.*t);
    float glow=exp(-30.*(ray-.82)*(ray-.82))*(1.-rise(.2,.97,y));
    cool+=glow*(.132*beam-.044)+roof*.033*silverWater(p,t);
    float bed=rise(.744,.969,y)*band(x,.3,.891,.17);
    cool+=.924*bed*penumbra(p,driftUV*2.8,2.51);
    warmth+=.028*fish*fin*sin(phase+17.*y);
  }else if(id==7){
    // Rain ends at the wooden glazing bars, not at screen-space rectangles.
    glass=(1.-rise(.667,.676,y+.111*x))*(1.-rise(.762,.775,x));
    glass*=1.-band(x,.17,.202,.007);
    glass*=1.-band(x,.557,.59,.004);
    glass*=1.-band(y-.058*x,.229,.264,.006);
    glass*=1.-band(y-.147*x,-.16,-.058,.006);
    glass*=1.-fieldAt(p,.75,.644,.146,.098);
    float awake=max(boxAt(p,.418,.49,.486,.656,.019),boxAt(p,.412,.588,.608,.769,.025));
    glass*=1.-awake;
    d.y-=.00248*inhale(t,7.,1.63)*fieldAt(p,.532,.652,.08,.084);
    d+=hinge(p,vec2(.434,.53),-.047*stir(t,1.69,.076))*fieldAt(p,.428,.504,.023,.046);
    warmth+=.009*fieldAt(p,.883,.674,.297,.361)*cos(t+.66)+.009*fieldAt(p,.474,.48,.203,.038)*sin(3.*t-15.*x);
    float breath=inhale(t,6.,.47);
    d+=vec2(.0014,.0026)*breath*fieldAt(p,.614,.732,.033,.042);
    d.y-=.00352*breath*fieldAt(p,.737,.621,.104,.105);
    d.x+=.00146*breath*fieldAt(p,.825,.69,.05,.089);
    d+=hinge(p,vec2(.659,.68),.038*stir(t,3.71,.082))*fieldAt(p,.66,.649,.022,.039);
  }else if(id==8){
    float leaf=fieldAt(p,.146,.399,.169,.321);
    d+=leaf*quietBough(p,vec2(.024,.272),vec2(.38,.267),t,.005,2.);
    d+=quietBough(p,vec2(.023,.684),vec2(.326,.022),t,.007,2.)*fieldAt(p,.145,.717,.174,.146);
    d+=quietBough(p,vec2(.952,.78),vec2(-.371,.191),t,.008,3.)*fieldAt(p,.828,.911,.179,.178);
    d+=quietBough(p,vec2(.98,.01),vec2(-.129,.375),t,.008,1.)*fieldAt(p,.958,.335,.087,.141);
    float spine=fieldAt(p,.627,.61,.065,.061);
    d.y-=.00158*inhale(t,5.,1.24)*spine;
    d.y+=.00129*inhale(t,8.,.2)*fieldAt(p,.545,.685,.052,.036);
    float moon=stir(t,2.07+1.3*x,.474);
    cool-=moon*.061*fieldAt(p,.764,.276,.58,.52)*rise(.169,.453,raw.b);
    float silver=rise(.191,.449,max(raw.g,raw.b));
    float lit=fieldAt(p,.58,.666,.613,.216)*silver;
    cool+=.044*(.64+.36*sun)*leaf*silver+.045*lit*sun;
    cool+=.027*fieldAt(p,.64,.606,.193,.039)*rise(.19,.37,raw.g);
    cool+=.024*fieldAt(p,.905,.134,.204,.26)*cos(t-.4);
    cool+=.009*sun*rise(.475,.711,y);
  }else if(id==9){
    float clouds=(1.-rise(.329,.446,y))*(1.-rise(.593,.751,x));
    d.x+=.0084*clouds*sin(t+1.7*y);
    float twig=fieldAt(p,.825,.188,.139,.145);
    d+=quietBough(p,vec2(.98,.21),vec2(-.35,.04),t,.010,2.)*twig;
    d+=quietBough(p,vec2(.992,.10),vec2(-.392,-.084),t,.008,4.)*fieldAt(p,.863,.04,.132,.096);
    float river=rise(.058,.151,raw.r-raw.g)*rise(.584,.78,raw.r)*boxAt(p,.194,.564,.567,.761,.016);
    float glint=silverWater(p,t);
    light+=river*(.028*glint+.068*rise(.52,.99,glint));
    warmth+=.078*cos(t-.51)*fieldAt(p,.254,.449,.588,.316)+.034*river*cos(t-.66);
    cool+=.031*sin(t-1.7)*(1.-rise(.148,.45,y));
    // Different breathing rates. Both pairs of feet stay firmly on the branch.
    d.x-=.00101*inhale(t,11.,1.14)*fieldAt(p,.718,.63,.033,.064);
    d.x+=.00112*inhale(t,10.,.12)*fieldAt(p,.809,.628,.03,.068);
    d+=hinge(p,vec2(.725,.601),.029*stir(t,3.42,.24))*fieldAt(p,.725,.566,.033,.073);
    d+=hinge(p,vec2(.782,.605),-.035*stir(t,3.86,.25))*fieldAt(p,.78,.559,.028,.072);
    d.x+=.00175*air(.77,t)*fieldAt(p,.771,.854,.105,.092);
  }else if(id==10){
    float ridge=.336-.13*rise(.171,.85,x);
    float maple=(1.-rise(ridge-.047,ridge+.023,y))*rise(.108,.17,x)*(1.-rise(.68,.776,x));
    maple*=rise(-.045,.128,raw.r-raw.b);
    d+=maple*quietBough(p,vec2(.178,.058),vec2(.875,.095),t,.008,4.);
    d+=rise(.041,.175,raw.r-raw.b)*fieldAt(p,.307,.267,.176,.169)*quietBough(p,vec2(.23,.045),vec2(.157,.278),t,.009,2.);
    float pond=band(y,.414,.465,.006)*band(x,.419,.837,.046)*rise(.487,.694,raw.b);
    float ripple=silverWater(p,t);
    light+=pond*(.031*ripple+.092*rise(.46,.934,ripple));
    d.y+=.0012*ripple*pond;
    float lawn=rise(.458,.564,y)*rise(.13,.223,x);
    float dog=boxAt(p,.021,.422,.684,.905,.032);
    d+=grassWind(p,t)*lawn*.42*(1.-dog);
    float ground=lawn*band(y-.148*x,.527,.814,.137)*(1.-dog);
    vec2 diagonal=vec2(.026,.010)*season+vec2(.009,.004)*air(.375,t-.19);
    light+=.78*ground*penumbra(p,driftUV*.68+diagonal,3.36);
    warmth+=.07*sunAt(vec2(x+.4,y),t)*fieldAt(p,.221,.717,.225,.11)*rise(.35,.76,raw.r);
    warmth+=.053*sun*lawn+.027*sun*fieldAt(p,.155,.727,.2,.112);
    d.y-=.0031*inhale(t,6.,1.9)*fieldAt(p,.219,.694,.104,.056);
    d.y-=.00233*inhale(t,8.,.48)*fieldAt(p,.183,.787,.063,.052);
    d+=hinge(p,vec2(.253,.801),-.037*stir(t,3.34,.054))*fieldAt(p,.258,.777,.019,.037);
    d.x+=.00088*inhale(t,6.,2.)*fieldAt(p,.289,.76,.037,.071);
  }
  d*=smoothstep(vec2(0.),vec2(.022),min(p,1.-p));
  vec3 c=plate(p-d);
  if(id==7){
    // The painted roof stays readable through the fogged pane.
    vec3 outView=textureLod(photo,p,max(imageLevel(),2.3)).rgb;
    c=wetGlass(p,mix(c,outView,.91*glass),glass,24.,zoneMask(p,vec2(.92,.49),vec2(.39,.47)));
  }
  // Preserve dark values and painted highlights as the light passes.
  vec3 delta=vec3(1.,.906,.748)*light+vec3(1.,.737,.374)*warmth+vec3(.466,.852,1.)*cool;
  return litPaint(c,delta);
}
`;

