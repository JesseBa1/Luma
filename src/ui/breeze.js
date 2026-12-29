// Texture coordinates are in the original artwork (not view pixels).
// A gust arrives at increasing x. Three flexural modes with phase delay from
// branch to petiole. All harmonics are integral over the twelve-second loop.
const gardenShader=`
float rise(float a,float b,float v){return smoothstep(a,b,v);}
float band(float v,float a,float b,float feather){return rise(a-feather,a,v)*(1.-rise(b,b+feather,v));}
float zoneMask(vec2 p,vec2 center,vec2 radius){
 vec2 d=(p-center)/radius;return 1.-smoothstep(.33,1.,dot(d,d));
}
float windAt(float x,float t){
 float gust=.55+.45*cos(t-3.8*x-.8);
 return (.25+.75*gust)*(.83*sin(3.*t-7.*x)+.34*sin(5.*t-13.*x+.5))+.18*sin(2.*t-3.*x);
}
// Root is stationary; the branch bends as a cantilever under a distributed load.
// d is the direction the stem grows, in units of image height.
vec2 branch(vec2 p,vec2 root,vec2 d,float t,float stiffness,float seed){
 vec2 arm=(p-root)*vec2(1.77778,1.);
 float r=clamp(dot(arm,d)/dot(d,d),0.,1.15);
 float flex=r*r*(1.5-.5*r);
 float travel=p.x+.067*r+.026*seed;
 float angle=windAt(travel,t);
 float flick=.16*sin(t*8.+dot(arm,vec2(-21.,19.))+seed)+.085*sin(t*13.-arm.x*43.+seed*2.+arm.y*27.);
 angle+=(.65+.35*sin(2.*t-9.*p.x))*flick;
 vec2 normal=normalize(vec2(-d.y,d.x));
 return stiffness*flex*angle*normal*vec2(.5625,1.);
}
vec3 plate(vec2 p){return textureLod(photo,p,imageLevel()).rgb;}
vec3 limitsAt(vec2 p){return textureLod(regions,p,0.).rgb;}
// Wind changes the angle at which fine blades catch the sun. Leave the
// underlying pigment at p so that even high contrast grass stays planted.
float meadowLight(vec2 p,float t){
 float lane=12.*p.x+21.*p.y+1.18*sin(15.*p.y-3.*p.x+t);
 float wave=sin(lane-3.*t+.57*sin(2.*t-16.*p.x));
 float blades=textureLod(photo,p,max(imageLevel(),.6)).g-textureLod(photo,p,3.5).g;
 return (.017+.031*clamp(.32+4.7*blades,0.,1.))*wave*(.67+.33*windAt(p.x,t));
}
// Project the canopy of this actual painting onto the ground, with optical blur.
float castLeaves(vec2 q,float t,float size,float seed){
 q+=vec2(.019*windAt(q.x+.02,t),.014*windAt(q.x+.115,t));
 q.y+=.007*sin(t*6.+q.x*32.+seed+q.y*20.);
 vec3 leaf=textureLod(photo,clamp(q,.002,.998),size).rgb;
 return 1.-rise(.46,.75,dot(leaf,vec3(.28,.61,.11)));
}
// Slipping on glass. Coordinates are measured in heights of the source image.
// Drop shape, local refraction and the clearing of condensation share one track.
vec4 runnel(vec2 p,float n,float cycles,float salt){
 float lane=floor(p.x*n);
 float h=hash(vec2(lane,salt)),a=hash(vec2(salt,lane+16.));
 float clock=turn*cycles+8.*h;
 float age=fract(clock);
 float fall=age-.105*sin(tau*age)-.023*sin(3.*tau*age);
 float phase=p.y*63.+h*29.;
 float bend=.038*sin(phase*.39)+.012*sin(phase)+.004*sin(phase*2.7);
 float dx=fract(p.x*n)-(.247+.512*a+bend);
 float dy=(p.y+.19-fall*1.52)*n;
 float b=.052+.071*h;
 float neck=1.-.42*rise(.0,2.2,-dy/b);
 vec2 v=vec2(dx/(b*neck),dy/(b*(1.18+.58*h)));
 float m=(1.-rise(.58,1.14,length(v)))*rise(.04,.37,h);
 float trail=(1.-rise(.0,.91,abs(dx)/b))*(1.-rise(.02,.24,-dy/n))*rise(-.035,.018,-dy/n);
 float bits=.49+.35*sin(phase*1.7)+.14*sin(phase*5.);
 // The thin stream separates into a string of beads as the surface dries.
 float ridge=(1.-rise(.02,.49,abs(dx/b)))*rise(.08,.77,bits);
 return vec4(m*v,m,trail*(.48+.19*bits+.57*ridge)*(.52+.46*h));
}
// Fresh beads settle on cold areas of the pane. Cleared paths fill in gradually.
vec3 condensate(vec2 p,float n,float seed,float clear){
 vec2 cell=floor(p*n);
 float k=hash(cell+seed),s=hash(cell+seed+18.);
 float a=fract(turn+2.23*s);
 float bloom=rise(.0,.09,a)*(1.-rise(.64,1.,a));
 float radius=(.038+.115*k*k)*(.53+.47*bloom);
 vec2 q=fract(p*n)-vec2(.22+.56*s,.22+.45*hash(cell+12.)+.06*bloom);
 vec2 v=q*vec2(1.,.8)/radius;
 float m=(1.-rise(.4,1.16,length(v)))*rise(.29,.75,k)*bloom*(1.-clear);
 return vec3(v*m,m);
}
// Steady fall in the distance, warmer reflections on the inside of the pane.
vec3 wetGlass(vec2 p,vec3 base,float glass,float seconds,float lamp){
 if(glass<=.001)return base;
 vec2 q=p*vec2(aspect,1.);
 float t=turn*tau;
 float drift=.5+.27*cos(t-6.*q.x)+.21*sin(2.*t+8.*q.x+5.*q.y);
 vec4 run=runnel(q,15.,seconds*.25,5.)+.81*runnel(q,26.,seconds/6.,19.);
 float path=clamp(run.w*1.65,0.,1.);
 vec3 mist=condensate(q,42.,2.,path)+.6*condensate(q,81.,8.,path);
 vec3 shape=run.xyz+.84*mist*(1.-min(run.z,1.));
 float m=min(1.,shape.z);
 vec2 norm=shape.xy;
 vec3 haze=textureLod(photo,p,max(2.68,imageLevel()+1.1)).rgb;
 vec3 refr=textureLod(photo,p-vec2(.015/aspect,.027)*norm+vec2(0.,.008*m),max(1.,imageLevel())).rgb;
 float glow=rise(.04,.35,haze.r-haze.b);
 vec3 lit=vec3(.98,.592,.26);
 vec3 cool=vec3(.628,.773,.914);
 vec3 c=mix(base,haze,(.35+.32*drift)*(1.-path));
 c=mix(c,cool,(.037+.076*drift)*(1.-path));
 c+=lit*(.135*glow+.046*lamp)*(1.-.51*path);
 vec2 r=q-vec2(.247*p.y,0.);
 float fine=streak(r,seconds*5.,96.,11.)+.71*streak(r,seconds*7.,61.,4.);
 c+=cool*(.082+.057*drift)*fine;
 c=mix(c,refr*vec3(.72,.84,.92),m*.82);
 float glint=rise(.16,.56,norm.y-.25*norm.x);
 float rim=rise(.235,.59,-norm.y+.15*norm.x);
 c+=mix(cool,lit,lamp*.5)*(.349*glint+.082*path+.052*mist.z);
 c-=vec3(.088,.094,.117)*rim;
 return mix(base,c,clamp(glass,0.,1.));
}
vec3 garden(vec2 p,float t,int id){
 float x=p.x,y=p.y;
 vec2 d=vec2(0.);
 float shade=0.,light=0.,glass=0.;
 float breeze=windAt(x,t);
 if(id==1){
    float vine=1.-rise(.085,.18,x);
    d+=branch(p,vec2(.0,.0),vec2(.25,.06),t,.023,0.)*vine*(1.-rise(.15,.27,y));
    d+=branch(p,vec2(.0,.46),vec2(.175,.201),t,.023,2.)*vine*band(y,.49,.712,.045);
    d+=branch(p,vec2(.011,.44),vec2(.059,-.27),t,.016,5.)*vine*band(y,.093,.445,.05);
    d*=.34*limitsAt(p).r;
    float stone=rise(.726,.743,y)*(1.-rise(.125,.34,x));
    float ocean=limitsAt(p).g;
    float w=windWater(p,t);
    d+=vec2(w*.0014,sin(280.*y-5.*t+x*20.+w)*.0022)*ocean;
    light+=ocean*(.026*w+.116*rise(.57,.97,w));
    shade+=.12*stone*castLeaves(vec2(.05+(x-.1)*.4,(y-.74)*1.93),t,3.2,0.);
 }else if(id==2||id==10){
    float tree=1.-rise(.226,.422,y);
    if(id==10){
      // Keep ridges and the heavy dark main limbs still.
      tree*=1.-rise(.31,.42,y);
      tree*=.18+.82*rise(.18,.46,textureLod(photo,p,2.).r);
    }
    d+=tree*(1.-rise(id==2?.36:.54,id==2?.42:.62,x))*branch(p,vec2(.04,.23),vec2(.49,-.10),t,.021,.4);
    d+=tree*zoneMask(p,vec2(.175,.25),vec2(.20,.245))*branch(p,vec2(.068,.24),vec2(.24,.119),t,.011,4.);
    if(id==10)d+=branch(p,vec2(1.,0.),vec2(-.31,.15),t,.022,1.)*zoneMask(p,vec2(.919,.1),vec2(.265,.35));
    d*=.39*limitsAt(p).r;
    float turf=rise(.688,.91,y);
    light+=turf*meadowLight(p,t);
    if(id==2){
      float contact=zoneMask(p,vec2(.173,.82),vec2(.245,.165));
      shade+=.135*contact*castLeaves(vec2(.047+.83*x,.0+(y-.69)*1.46),t,3.4,3.);
    }else{
      float edgeShadow=rise(.637,.718,y)*(1.-rise(.27,.84,x-.53*(y-.64)));
      shade+=.21*edgeShadow*castLeaves(vec2(.04+.74*x-.26*(y-.69),.04+.97*(y-.7)),t,3.6,2.);
    }
 }else if(id==3){
    // Short angular sway about roots. Keep the flower heads almost rigid.
    float upper=1.-rise(.49,.735,y);
    float sway=windAt(.93,t-.16*y);
    vec2 crowntip=vec2(.0042,-.0025)*sway*upper;
    vec2 bells=vec2(.0023,-.00045)*windAt(x+.12*y,t)*band(y,.669,.79,.152);
    d+=limitsAt(p).r*(crowntip+bells);
    light+=rise(.55,.86,y)*meadowLight(p,t);
 }else if(id==4){
    d+=branch(p,vec2(.03,.0),vec2(.71,.19),t,.031,1.)*zoneMask(p,vec2(.27,.096),vec2(.333,.364));
    d+=branch(p,vec2(.0,.15),vec2(.15,.491),t,.023,2.)*zoneMask(p,vec2(.06,.51),vec2(.20,.405));
    d*=.26*limitsAt(p).r;
    float wall=band(x,.912,.943,.012);
    shade+=.23*wall*castLeaves(vec2((x-.90)*2.+.08,y*.79),t,3.5,4.);
    light+=.04*(1.-wall)*rise(.32,.93,y)*windAt(x+.17*y,t);
 }else if(id==5){
    float ivy=zoneMask(p,vec2(.403,.20),vec2(.08,.39));
    vec3 a=textureLod(photo,p,3.3).rgb;
    float green=rise(-.009,.063,a.g-a.r+.027)*rise(.063,.174,a.g-a.b);
    d+=branch(p,vec2(.382,.01),vec2(.053,.41),t,.018,.2)*ivy*(.38+.62*green)*(1.-.86*band(y,.43,.457,.014)*(1.-green));
    d+=branch(p,vec2(.19,.0),vec2(.031,.32),t,.011,.2)*zoneMask(p,vec2(.205,.182),vec2(.041,.235));
    float table=rise(.60,.633,y)*(1.-rise(.26,.712,x))*rise(.02,.13,x);
    float wall=band(x,.80,.878,.018)*band(y,.16,.51,.055);
    float shadeZone=wall+table;
    // Only the canopy's brightness is transferred onto the static wood and plaster.
    shade+=.067*wall*castLeaves(vec2(.21+.18*(x-.81),.07+.65*(y-.14)),t,4.8,4.);
    float bounce=castLeaves(vec2(.277+x*.41-(y-.65)*.20,.15+(y-.63)*.97),t,4.7,4.);
        float cross=castLeaves(vec2(.16+.63*x,.12+(y-.632)*1.52),t-.54,4.1,3.);
    shade+=table*(.116*bounce+.063*cross);
    light+=shadeZone*(.061+.053*windAt(x+.45*y,t));
 }else if(id==6){
    d+=branch(p,vec2(.0,.737),vec2(.32,-.37),t,.024,2.)*zoneMask(p,vec2(.12,.417),vec2(.274,.42));
    d+=branch(p,vec2(.95,1.),vec2(-.063,-.69),t,.028,4.)*rise(.7,.962,x);
    d+=branch(p,vec2(.25,.873),vec2(.16,-.205),t,.027,1.)*zoneMask(p,vec2(.316,.701),vec2(.127,.192));
    float phase=19.*x-5.*y+.86*sin(2.*t+4.*y);
    float rays=(.5+.5*sin(phase))*(.69+.31*sin(2.8*phase+3.*t));
    light+=.095*rays*zoneMask(p,vec2(.24,.231),vec2(.501,.78));
    float surface=1.-rise(.008,.136,y);
    d+=vec2(.011*sin(110.*y+3.*t),.005*cos(45.*x+4.*t))*surface;
 }else if(id==7){
    glass=band(x,.181,.884,.004)*(1.-rise(.625,.633,y-.021*x))*rise(.263,.272,x+.429*y);
    glass*=(1.-band(x,.324,.349,.003))*(1.-band(x,.581,.61,.004))*(1.-band(y+.13*x,.143,.172,.006));
    glass*=1.-zoneMask(p,vec2(.943,.266),vec2(.103,.133));
    glass*=1.-zoneMask(p,vec2(.174,.295),vec2(.051,.136));
    light+=zoneMask(p,vec2(.673,.803),vec2(.42,.231))*.013*sin(t+.72);
 }else if(id==8){
    d+=branch(p,vec2(.0,.021),vec2(.29,.198),t,.017,.0)*zoneMask(p,vec2(.078,.161),vec2(.191,.316));
    d+=branch(p,vec2(.29,.01),vec2(.015,.36),t,.033,2.)*zoneMask(p,vec2(.294,.231),vec2(.067,.25));
    d+=branch(p,vec2(.36,.0),vec2(.018,.264),t,.024,3.)*zoneMask(p,vec2(.363,.125),vec2(.063,.206));
    d+=branch(p,vec2(.981,1.),vec2(-.122,-.196),t,.013,.0)*rise(.855,.95,y)*rise(.72,.97,x);
    vec2 beam=vec2(x,y+.091*x);
    float bark=band(beam.y,.767,.836,.041)*(1.-rise(.264,.603,x));
    light+=.028*bark*windAt(x+.25*y,t);
    light+=bark*.054*windAt(x+.05,t);
 }else if(id==9){
    d+=branch(p,vec2(.93,-.05),vec2(-.655,.132),t,.026,0.)*zoneMask(p,vec2(.691,.015),vec2(.293,.155));
    d+=branch(p,vec2(.975,-.02),vec2(-.372,.227),t,.021,4.)*zoneMask(p,vec2(.858,.171),vec2(.207,.14));
    d+=branch(p,vec2(1.,.22),vec2(-.137,.095),t,.023,1.)*zoneMask(p,vec2(.954,.29),vec2(.124,.213));
    d*=.43*limitsAt(p).r;
    light+=.022*windWater(p,t)*limitsAt(p).g;
 }
 d*=smoothstep(vec2(0.),vec2(.029),min(p,1.-p));
 vec3 c=plate(p-d);
 if(id==3&&dot(d,d)>0.){
    // Pink petals and green stems occlude the mauve hill. Only exchange
    // samples if either the current or the incoming pixel is a flower.
    vec3 fixedPaint=plate(p);
    float pink=max(c.r-c.g,fixedPaint.r-fixedPaint.g);
    float stem=max(c.g-c.b,fixedPaint.g-fixedPaint.b);
    float bell=max(c.b-c.g,fixedPaint.b-fixedPaint.g);
    float pigment=max(rise(.075,.116,pink),rise(.018,.086,stem));
    if(y>.62)pigment=rise(.023,.084,bell);
    c=mix(fixedPaint,c,pigment);
 }
 if(id==7)c=wetGlass(p,c,glass,12.,zoneMask(p,vec2(.939,.301),vec2(.32,.46)));
 if(id==1||id==6||id==7||id==8||id==10)c=mix(vec3(dot(c,vec3(.29,.58,.13))),c,id==1?.805:.866);
 return c*(1.-shade*vec3(1.,.872,.64))+light*(id==6?vec3(.42,.93,.97):vec3(1.,.984,.825));
}
`;

