// Painting-specific mechanisms. Coordinates are in source space, including on ultrawide displays.
const sceneryShader=`
uniform sampler2D backdrop;
const vec2 px=vec2(1672.,941.);
float softDisc(vec2 v,float r){return 1.-rise(r-.92,r+.92,length(v));}
float span(float n,float a,float b){return band(n,a,b,.94);}
float taper(vec2 p,vec2 a,vec2 b){
 vec2 e=b-a;return length(p-a-e*clamp(dot(p-a,e)/dot(e,e),0.,1.));
}
vec3 clean(vec2 p){return textureLod(backdrop,p,imageLevel()).rgb;}
float grit(vec2 p){return hash(floor(p));}
vec3 sunlit(vec3 c,float amount){return c+amount*vec3(1.,.89,.67);}
vec2 limb(vec2 p,vec2 center,vec2 radius,vec2 root,float t,float amp){
 vec2 dir=(center-root)*vec2(1.778,1.);
 return zoneMask(p,center,radius)*branch(p,root,dir,t,amp,center.x*4.);
}
float flicker(vec2 p,float t){
 return .67+.18*sin(t*3.+p.y*78.)+.12*sin(t*7.+p.x*41.)+.03*sin(t*13.);
}
float glimmer(vec2 p,float t){
 float w=windWater(p,t);
 return .052*w+.105*rise(.55,.9,w);
}
vec2 swash(vec2 p,float t){
 float w=windWater(p,t);
 return vec2(.00135*w,.00268*sin(236.*p.y+4.*t+p.x*21.+1.26*w)+.00175*w);
}
vec2 passing(vec2 p,float t,float a){
 return vec2(a*(sin(t-.44*p.x)+.18*sin(2.*t-p.y*3.)),a*.17*sin(2.*t-7.*p.x));
}
float leafShadows(vec2 p,float t,vec2 uv,float level){
 vec2 sun=uv+vec2(.012*windAt(p.x+.058,t),.014*windAt(p.x,t));
 sun.x+=.005*sin(7.*t+18.*p.y+32.*p.x);
 float l=dot(textureLod(photo,sun,level).rgb,vec3(.29,.59,.12));
 return 1.-smoothstep(.32,.65,l);
}
// Project a physical four-sail cross into a tilted plane. A second projection
// of the same shaft supplies the changing shadow on the plaster wall.
vec3 blades(vec3 c,vec2 q,float a,float blur,bool shadow){
 vec2 v=mat2(cos(a),-sin(a),sin(a),cos(a))*q;
 vec2 m=abs(v.x)>abs(v.y)?vec2(abs(v.x),v.y*sign(v.x)):vec2(abs(v.y),-v.x*sign(v.y));
 float width=16.+.079*m.x,edge=abs(m.y);
 float span1=band(m.x,35.,171.,blur),box=span1*(1.-rise(width-blur,width+blur,edge));
 float brass=band(m.x,0.,176.,blur)*(1.-rise(2.,4.+blur,edge));
 if(shadow)return mix(c,c*vec3(.72,.76,.85),max(brass*.65,box*.68));
 float rung=abs(mod(m.x-35.,16.8)-8.4);
 float wood=max(max(1.-rise(1.,2.4,rung),1.-rise(1.3,3.1,abs(edge-width))),1.-rise(1.,3.,abs(m.x-170.)));
 float rail=span1*(1.-rise(width+1.,width+4.,edge))*wood;
 float cloth=span(m.x,38.,163.)*(1.-rise(width-6.,width-4.,edge));
 vec3 timber=mix(vec3(.375,.261,.208),vec3(.736,.515,.316),.35+.51*rise(-3.,1.,m.y));
 c=mix(c,timber,max(brass,rail));
 vec3 canvas=vec3(.938,.871,.743)+.037*(grit(floor(m*.6))-.5)-vec3(.11,.14,.135)*(.26+.14*cos(.094*m.x+.16*m.y)+.4*pow(edge/width,2.)+.26*wood);
 c=mix(c,canvas,cloth);
 c=mix(c,vec3(.45,.26,.155),box*.44*(1.-rise(.7,1.82,abs(abs(m.y)-.23*abs(m.x-104.)))));
 c=mix(c,vec3(.28,.18,.12),softDisc(q,11.));
 c=mix(c,vec3(.88,.6,.275),softDisc(q+vec2(2.),6.));
 return mix(c,vec3(.25,.14,.09),softDisc(q+vec2(2.),3.8));
}
vec3 mill(vec3 c,vec2 p,float t,bool hill){
 vec2 center=hill?vec2(1342.,148.):vec2(472.,211.);
 vec2 dp=p*px-center;
 float magn=hill?.692:.888;
 if(length(dp)>235.)return c;
 float a=hill?-.94-.5*t+.066*sin(2.*t):.89+.5*t+.054*sin(2.*t+.91);
 vec2 proj=vec2(hill?.726:.78,1.)*magn;
 float tower=hill?band(p.x,.811,.88,.007)*band(p.y,.15,.322,.006):band(p.x,.192,.288,.006)*band(p.y,.236,.422,.004);
 vec2 cpos=hill?vec2(34.,13.):vec2(-41.,20.);
 vec2 shadow=(dp-cpos)/proj;
 c=mix(c,blades(c,shadow,a,6.,true),tower);
 float shaft=taper(dp,vec2(0.),cpos*vec2(.81,.39));
 c=mix(c,vec3(.283,.17,.111),1.-rise(6.,8.,shaft));
 vec2 r=dp/proj;
 r.y-=r.x*(hill?.105:-.11);
 return blades(c,r,a,clamp(1920./outputSize.x,1.45,3.2),false);
}
// Train travels behind stationary overhead wire supports. Carriage coordinates
// follow the slight incline of the original viaduct, at constant axle speed.
vec3 metro(vec3 c,vec2 uv,float t){
 vec2 q=uv*px;
 float rail=584.7+.0042*q.x;
 float y=q.y-rail,xx=q.x;
 if(y>2.||y< -91.)return c;
 float nose=1774.-turn*3656.;
 float d=xx-nose;
 float railcar=343.;
 float bodyLength=2.*railcar+3.*270.;
 if(d<0.||d>bodyLength)return c;
 float v=min(d,bodyLength-d);
 float u=v<railcar?839.+v:1242.+mod(d-railcar,270.);
 float roof=-72.0;
 if(v<22.)roof+=16.*(1.-sqrt(max(0.,1.-pow((22.-v)/22.,2.))));
 if(v<3.)roof+=13.;
 float local=u-839.;
 float adjusted=y+589.+local*.0152;
 float vent=max(max(span(u,960.,1047.),span(u,1113.,1186.)),span(u,1307.,1388.));
 float a=band(y,roof-8.*vent,.2,1.3);
 vec3 car=textureLod(photo,vec2(u,adjusted)/px,imageLevel()).rgb;
 float gap=min(abs(v-railcar),abs(v-railcar-270.));
 car=mix(vec3(.269,.333,.296),car,rise(2.1,4.15,gap));
 car+=vec3(1.,.87,.42)*exp(-length(vec2(v-12.,y+12.))*.16)*.56;
 float post=max(span(xx,580.,594.),span(xx,1207.,1220.));
 float leaves=(1.-rise(.111,.169,uv.x))*rise(.049,.091,c.g-c.r);
 if(uv.x<.106||uv.x<.153&&c.r>c.g+.05)leaves=1.;
 return mix(c,car,a*(1.-max(leaves,post)));
}
vec3 riverBoat(vec2 p,float t){
 float water=rise(.687,.709,p.y);
 vec2 wave=swash(p,t)*water;
 vec2 a=p-wave;
 // Sample undisturbed water to the right of the painted launch.
 float old=(1.-rise(.235,.26,a.x))*band(a.y,.696,.841,.012);
 float oldMast=band(a.x,.187,.195,.004)*band(a.y,.675,.70,.006);
 vec3 c=mix(plate(a),plate(vec2(.521-.94*a.x,a.y)),old);
 c=mix(c,plate(vec2(a.x-.025,a.y)),oldMast*(1.-old));
 float center=-.079+turn*1.41;
 float dx=p.x-center;
 float bob=sin(5.*t)*.002+.0011*sin(9.*t);
 vec2 local=vec2(dx+.17165,p.y-bob+dx*.018*sin(4.*t));
 float wake=band(local.x,-.133,.226,.031)*exp(-abs(local.y-.781-.003*sin(121.*dx+6.*t))*(176.+sin(41.*dx)*81.));
 wake*=rise(.43,1.,1.+dx*2.)*(.72+.22*windWater(p,t)+.12*sin(114.*p.x-8.*t+5.*sin(95.*p.y)));
 c+=water*vec3(1.,.94,.76)*(.239*wake+.51*glimmer(p,t));
 if(abs(dx)<.068&&p.y>.663&&p.y<.852){
   vec2 q=local*px;
   vec3 ferry=plate(local);
   float hull=band(q.y,722.-rise(294.,388.,q.x)*10.,736.-rise(279.,389.,q.x)*5.5,1.3)*span(q.x,187.+.46*max(0.,q.y-722.),386.-.39*max(0.,q.y-712.));
   float deck=max(span(q.x,193.,368.)*span(q.y,693.-(q.x-196.)*.023,696.-(q.x-196.)*.023),span(q.x,197.,363.)*span(q.y,695.-(q.x-196.)*.022,724.));
   float top=max(span(q.x,243.,300.)*span(q.y,681.,694.),span(q.x,306.,342.)*span(q.y,673.,693.));
   float mast=span(q.x,315.,319.)*span(q.y,639.,682.);
   float ship=max(max(hull,deck),max(top,mast));
   c=mix(c,ferry,ship);
   if(q.y>738.)c=mix(c,plate(local-wave*1.8),.73*band(q.x,199.,375.,10.)*(1.-rise(741.,790.,q.y)));
 }
 return c;
}
// The projected wing has a shoulder, wrist and tapered primary feathers.
// The far wing lags and projects less strongly. The torso carries the neck.
float lobe(vec2 v,vec2 a,vec2 b,float w0,float w1,float antialias){
 vec2 d=b-a;
 float k=clamp(dot(v-a,d)/max(.001,dot(d,d)),0.,1.);
 float r=mix(w0,w1,k);
 return 1.-smoothstep(r-antialias,r+antialias,length(v-a-d*k));
}
float featherFan(vec2 q,float stroke,float distal,float side,float aa){
 float lift=(side>0.?1.:.73);
 vec2 a=vec2(0.,0.);
 vec2 b=vec2(4.75*side-2.1,(-2.6+stroke*9.5)*lift);
 vec2 c=b+vec2(-7.+side*2.8,(distal*10.8+.8)*lift);
 vec2 d=c+vec2(-6.1+side*1.6,distal*5.9+1.1);
 float arm=lobe(q,a,b,2.5,3.95,aa);
 arm=max(arm,lobe(q,b,c,4.0,2.95,aa));
 arm=max(arm,lobe(q,c,d,2.84,.36,aa));
 arm=max(arm,lobe(q,c+vec2(-1.65,0.),d+vec2(-1.8,-distal*2.6),1.7,.12,aa));
 return arm;
}
vec3 migration(vec3 c,vec2 p,float t,bool white){
 vec2 v=p*px;
 if(white){
   if(p.y<.193||p.y>.481)return c;
 }else{
   if(v.y>281.)return c;
   // Replace the painted silhouettes with their neighbouring sky.
   if(v.x<456.)c=mix(c,plate(p+vec2(.296,0.)),band(v.x,96.,445.,7.)*band(v.y,120.,203.,9.));
 }
 for(int i=0;i<5;i++){
   if(white&&i>=3)break;
   float n=float(i),k=n+.18*sin(n*5.);
   float rank=i==0?0.:ceil(n*.5);
   float x=white?1873.-2136.*turn+k*86.:-336.+2076.*turn-rank*104.+32.*mod(n,2.);
   if(abs(v.x-x)>46.)continue;
   float y=white?308.+k*26.+36.*turn+11.*sin(t+.59*n):
     162.+rank*32.*(1.-2.*mod(n,2.))+16.*sin(t+n*.36)+15.*(1.-turn);
   float rate=(white?17.:22.)+mod(n,3.);
   float cycle=rate*t+1.83*k+.54*sin(3.*t+k);
   float effort=.06+.94*rise(-.38,.38,sin(3.*t+.75*k)+.37*sin(t*2.-k));
   float s=mix(-.05+.16*sin(3.*t+n),sin(cycle),effort);
   float wing=mix(.32+.12*cos(4.*t),sin(cycle-.79),effort);
   float z=white?1.12-.146*n:.91+.081*sin(n*43.);
   vec2 q=(v-vec2(x,y+1.36*s))/z;
   if(abs(q.y)>35.||abs(q.x)>36.)continue;
   if(white)q.x=-q.x;
   q.y+=.067*q.x;
   float aa=clamp(890./outputSize.x,.56,2.9)/z;
   float body=lobe(q,vec2(-8.,.9),vec2(4.,-.15),2.2,3.3,aa);
   body=max(body,lobe(q,vec2(-5.,.9),vec2(-13.,2.),2.4,.85,aa));
   vec2 head=white?vec2(14.,-4.1):vec2(16.,-3.2);
   vec2 joint=white?vec2(8.,.48):vec2(8.,-1.4);
   body=max(body,lobe(q,vec2(3.,-.1),joint,2.6,1.36,aa));
   body=max(body,lobe(q,joint,head,1.28,1.45,aa));
   body=max(body,lobe(q,head,head+vec2(white?8.:5.,.43),1.15,.21,aa));
   if(white)body=max(body,lobe(q,vec2(-6.,1.),vec2(-20.,3.5),1.,.37,aa));
   float nearWing=featherFan(q,s,wing,1.,aa);
   float farWing=featherFan(q,s*.95,wing+.085,-1.,aa);
   vec3 pigment=white?vec3(1.,.976,.882):vec3(.244,.267,.271);
   float density=white?.84-.108*n:.90-.05*n;
   c=mix(c,pigment,farWing*density*.67);
   c=mix(c,pigment,body*density);
   c=mix(c,pigment*(white?.938+.05*s:1.07),nearWing*density);
 }
 return c;
}
vec2 stalk(vec2 p,float t){
 float x=p.x,y=p.y;
 float depth=rise(.443,.96,y);
 float row=sin(14.*x+29.*y-3.*t+.65*sin(t-23.*y));
 vec2 d=vec2(.00154,.00043)*depth*(windAt(x,t)+.44*row);
 d+=limb(p,vec2(.151,.603),vec2(.185,.317),vec2(.067,1.),t,.0094);
 d+=limb(p,vec2(.86,.759),vec2(.18,.278),vec2(.959,1.),t,.0074);
 return d;
}
vec3 pollinate(vec3 c,vec2 p,float t){
 if(p.x<.16||p.x>.34||p.y<.331||p.y>.651)return c;
 // One bee visits two actual tips. The landing points inherit the branch's sway.
 float outward=rise(.17,.36,turn),back=rise(.61,.847,turn);
 float f=outward-back;
 float air=sin(f*3.14159);
 vec2 tip=mix(vec2(391.,554.),vec2(484.,537.),f)/px;
 vec2 pos=tip+stalk(tip,t);
 float facing=1.-2.*(rise(.616,.66,turn)-rise(.812,.855,turn));
 pos+=vec2(-.0038*facing,-.0058)+air*vec2(.007*sin(t*9.),-.081-.022*sin(2.*t)+.006*sin(t*15.));
 vec2 q=(p-pos)*px;
 if(length(q)>28.)return c;
 q.x*=facing<0.?-1.:1.;
 q.x/=max(.49,abs(facing));
 float angle=-.44+.22*air+.12*sin(5.*t)+.25*sin(2.*t);
 q=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*q;
 float aa=clamp(952./outputSize.x,.67,2.);
 vec3 ink=vec3(.265,.17,.194);
 float belly=lobe(q,vec2(-10.,1.),vec2(-2.,0.),1.6,4.3,aa);
 float fur=lobe(q,vec2(0.),vec2(2.,0.),4.55,4.08,aa);
 vec3 ochre=vec3(.889,.619,.236);
 c=mix(c,mix(ink,ochre,.85*rise(-.63,.22,cos(q.x*1.52-.08*q.y*q.y))),belly);
 c=mix(c,mix(ochre,ink,rise(-3.,3.,q.y)),fur);
 c=mix(c,ink,lobe(q,vec2(5.,0.),vec2(6.,.4),2.83,2.2,aa));
 c=mix(c,ink,lobe(q,vec2(.2,2.),vec2(3.+2.*air,6.8),.65,.34,aa));
 float beat=.5+.5*sin(121.*t);
 vec2 dir=mix(vec2(-10.,-5.),vec2(-4.-9.*beat,-11.+5.*beat),.16+.84*air);
 float wing=lobe(q,vec2(1.,-2.),dir,.45,2.51,aa+air*2.3);
 wing+=.56*lobe(q,vec2(2.,-2.),dir+vec2(5.,-3.),.58,2.4,aa+air*2.5);
 return mix(c,vec3(1.,.944,.824),min(.87,wing*(.8-.3*air)));
}
// The transport jet is ahead of the wake. Expansion and shear depend on
// elapsed time since each point was passed, with a silent gap at loop end.
vec3 departure(vec2 p,float t){
 vec2 v=p*px;
 if(v.y>486.||v.x<200.)return vec3(0.);
 float f=(turn-.058)/.738;
 vec2 pos=vec2(382.,342.)+f*vec2(1430.,-234.);
 vec2 r=v-pos;
 float age=-r.x/1430.;
 float behind=rise(.008,.026,age)*(1.-rise(.128,.337,age))*rise(399.,585.,v.x);
 float thickness=1.2+9.*max(0.,age);
 float shear=age*(13.*sin(v.x*.027+2.*t)+18.*cos(v.x*.013+t));
 float dist=abs(r.y+.16363636*r.x+shear);
 float vapour=exp(-dist*dist/(thickness*thickness))*behind*(.5+.5*grit(v))*.41;
 vec2 a=vec2(r.x,r.y+.16363636*r.x);
 float jet=lobe(a,vec2(-8.,0.),vec2(7.,0.),.86,1.51,.88);
 jet=max(jet,lobe(a,vec2(-3.,-5.2),vec2(1.,.0),.55,1.22,.7));
 jet=max(jet,lobe(a,vec2(-2.,5.2),vec2(1.,.0),.59,1.25,.7));
 return vec3(1.,.938,.79)*(.31*vapour+.5*jet*rise(0.,.077,f));
}

// Preserve separation between light and shadow and soften competing chroma.
vec3 palette(vec3 rgb,int id){
 float y=dot(rgb,vec3(.26,.62,.12));
 float k=1.;
 if(id==1)k=.787;
 if(id==4||id==9||id==14||id==16)k=.739;
 if(id==5||id==10||id==17||id==20)k=.815;
 if(id==10||id==14)k-=.065*rise(.44,.83,y);
 vec3 c=mix(vec3(y),rgb,k);
 if(id==20)c=mix(c,rgb,.83*rise(.18,.46,rgb.r-rgb.b)*rise(.55,.79,rgb.g));
 return c+(1.-k)*(.10-.19*rise(.47,.88,y))*vec3(.91,.982,1.);
}
// Perspective compresses rings in the far lane. Independent splashes do not
// line up, even at the end of a loop. x = depression, y = broken highlight.
vec2 asphalt(vec2 p,float seed,float speed){
 vec2 q=vec2(p.x*9.,(p.y-.83)*34.);
 q+=vec2(seed,seed*7.51);
 vec2 cell=floor(q);
 float drift=hash(cell+seed);
 float age=fract(speed*turn+drift);
 vec2 off=vec2(.5)+.34*(vec2(hash(cell+1.),hash(cell+2.))-.5);
 vec2 r=fract(q)-off;
 float k=hash(cell+7.);
 float impact=rise(.05,.23,k)*(1.-rise(.19,1.,age));
 float edge=length(r)-(.21+.106*k)*sqrt(age);
 float crescent=exp(-abs(edge)*37.)-.76*exp(-abs(edge+.043)*32.);
 return vec2(crescent*r.y*.014,crescent*(.081+.13*k))*impact;
}
vec3 streetRain(vec3 c,vec2 p,float t){
 float x=p.x,y=p.y;
 float swell=.5+.33*sin(t-5.*x)+.16*sin(2.*t-14.*x);
 float veil=zoneMask(p,vec2(.58,.419),vec2(.622,.363));
 float river=band(y,.738,.88,.033)*rise(.128,.267,x);
 float mist=veil*(.22+.12*swell)+river*.145;
 float depth=rise(.023,.157,c.g-c.r);
 c=mix(c,vec3(.702,.778,.785),mist*(1.-.8*depth));
 if(y>.83){
   float road=rise(.827,.851,y-.146*x)*rise(.162,.211,x+.8*(y-.847));
   float reflection=rise(.53,.748,c.g)*road;
   vec2 hit=asphalt(p,6.35,13.)+.65*asphalt(p,2.57,18.);
   float broken=.0024*sin(438.*y+6.*t+sin(83.*x-t))+.0031*sin(702.*y+2.*t+2.*sin(116.*x+t));
   vec2 ray=vec2(x+hit.x,1.5415-y+broken+hit.x*3.);
   vec3 reflected=metro(c,ray,t);
   c*=1.-vec3(.178,.133,.096)*road;
   c=mix(c,reflected,reflection*.46);
   c+=vec3(.79,.883,.98)*((.135+.043*swell+4.*broken)*reflection+hit.y*road);
 }else c=metro(c,p,t);
 vec2 q=p*vec2(1.777,1.);
 q.x-=(.266+.014*sin(t))*y;
 float far=streak(q,58.,114.,1.);
 float mid=streak(q-vec2(.043*y,0.),81.,68.,11.);
 float near=streak(q+vec2(.026*y,0.),122.,39.,5.);
 vec3 tint=vec3(.75,.886,.96);
 c=mix(c,c*vec3(.865,.93,.97)+.058*tint,.82);
 return c+tint*(.14*far+.194*mid+.192*near)*(.65+.53*swell);
}
// The bank in 苇岸归雁 follows the tips of five overlapping plumes. Keep
// displacement AND highlights outside their full wind excursion. Coordinates
// are in the uncropped painting, so the guard is identical on every monitor.
float marshWater(vec2 v){
 float edge=269.+.93*(v.y-448.);
 edge=max(edge,440.-max(0.,abs(v.y-540.)-55.)*2.7);
 edge=max(edge,666.-max(0.,abs(v.y-651.)-54.)*3.1);
 edge=max(edge,738.-max(0.,abs(v.y-749.)-60.)*2.8);
 edge=max(edge,876.-max(0.,abs(v.y-825.)-62.)*2.7);
 edge=max(edge,977.-max(0.,abs(v.y-890.)-42.)*2.8);
 edge=max(edge,1082.-max(0.,897.-v.y)*2.35);
 return rise(446.,506.,v.y)*rise(edge,edge+104.,v.x);
}
// Fine, foreshortened ripples. The far reflection stays level, with no
// clamped wave phase at the horizon.
vec3 marsh(vec2 p,vec2 bend,float t){
 vec2 v=p*px;
 float water=marshWater(v);
 float depth=rise(440.,933.,v.y);
 float row=log(1.+(max(0.,v.y-434.)*.003))*266.;
 float w1=sin(row+2.*t+16.*p.x+1.55*sin(41.*p.x+t));
 float w2=sin(1.46*row-3.*t-22.*p.x+.9*sin(38.*p.x-2.*t));
 float w3=sin(.61*row+4.*t-12.*p.x+.66*sin(17.*p.x+t));
 float ripple=.51*w1+.30*w2+.19*w3;
 vec2 delta=vec2(.43*w2,1.45*ripple)*(.54+.46*depth)/px;
 vec3 c=plate(p-water*delta);
 // Only the warm seed heads, dark stalks and the pixels they uncover
 // move with the wind. Do not drag the reflected hills along with a plume.
 if(v.x<1082.&&v.y>286.&&marshWater(v)==0.){
   vec3 bent=plate(p-bend);
   float pigment=max(c.r-c.b,bent.r-bent.b);
   float stem=1.-rise(.59,.69,min(c.g,bent.g));
   float mask=max(stem,rise(.076,.114,pigment));
   c=mix(c,bent,mask);
 }
 float sheen=.019*ripple+.027*rise(.52,.93,ripple);
 return c+vec3(.96,.972,.982)*water*sheen;
}
vec3 originalScene(vec2 uv,float t,int id){
 vec2 p=sourceUV(uv),pix=p*px;
 float x=p.x,y=p.y;
 float breeze=windAt(x,t);
 vec3 before=plate(p);
 vec2 d=vec2(0.);
 float light=0.,shade=0.,water=0.;
 float glow=0.;
 vec3 extra=vec3(0.);
 if(id==0){
   float grass=rise(.696,.81,y);
   float gust=sin(3.*t-12.*x-20.*y+.83*sin(t-12.*y+3.*x));
   float lawn=grass*(1.-rise(.061,.155,before.r-before.g));
   float pathLine=1.-rise(.16,.251,before.r-before.b)*rise(.65,.73,before.r);
   d+=lawn*pathLine*vec2(.0074,.002)*(breeze+.43*gust+.12*sin(7.*t-41.*x-76.*y));
   d+=limb(p,vec2(.778,.552),vec2(.136,.132),vec2(.753,.738),t,.012);
   d+=passing(p,t,.018)*zoneMask(p,vec2(.322,.371),vec2(.401,.345));
   light+=lawn*(.043*gust+.018*breeze);
   shade+=zoneMask(p,vec2(.71,.73),vec2(.13,.028))*(.06+.043*windAt(.757,t));
 }else if(id==1){
   // Airborne sand follows the ascending lee edge, grains are advected along it.
   float ridge=.838-.30*x-.45*x*x;
   float crest=exp(-abs(y-ridge)*22.)*band(x,.29,.74,.11);
   float plume=.57+.28*sin(23.*x+44.*y-3.*t)+.15*sin(y*73.+x*18.-4.*t);
   float fleck=grit(vec2(fract(x-turn)*1420.,fract(y+turn)*774.));
   light+=crest*plume*(.05+.22*fleck);
   float heat=sin(175.*y-6.*t+sin(103.*x+4.*t))+.4*sin(303.*y-3.*t);
   d.y+=heat*.00156*band(y,.294,.405,.054);
   d+=passing(p,t,.013)*band(y,.003,.215,.074)*(1.-zoneMask(p,vec2(.274,.226),vec2(.11,.157)));
   light+=.008*rise(.65,.88,y)*sin(122.*y+25.*x+4.*t);
 }else if(id==2){
   float distanceBreeze=rise(.44,.94,y);
   float row=sin(14.*x+29.*y-3.*t+.65*sin(t-23.*y));
   d+=stalk(p,t);
   d+=limb(p,vec2(.78,.19),vec2(.039,.202),vec2(.78,.391),t,.008);
   light+=distanceBreeze*.019*row;
   d+=passing(p,t,.011)*(1.-rise(.127,.23,y))*(1.-band(x,.721,.838,.025));
   light+=.024*zoneMask(p,vec2(.38,.377),vec2(.39,.081))*sin(15.*x-t);
 }else if(id==3){
   vec2 wind=p*vec2(1.78,1.)+vec2(.094*sin(t)+.33*y,0.);
   float snow=.71*flecks(wind,10.,1.,.034,6.,true)+.43*flecks(wind,19.,1.,.049,9.,true);
   extra+=snow*(vec3(.98,.991,1.)-before);
   light+=zoneMask(p,vec2(.394,.754),vec2(.56,.189))*(.032*sin(2.*t+14.*x+13.*y));
   light+=.024*rise(.038,.136,before.r-before.b)*sin(t);
   float spindrift=exp(-abs(y-(.43+abs(x-.809)*.91))*27.)*band(x,.67,.839,.10);
   light+=spindrift*(.058+.043*sin(44.*x-3.*t+sin(80.*y+t)));
 }else if(id==4){
   float yellow=rise(.137,.315,before.r-before.b);
   d+=limb(p,vec2(.111,.694),vec2(.255,.267),vec2(.053,.985),t,.029);
   d+=limb(p,vec2(.905,.562),vec2(.159,.171),vec2(.937,.807),t,.019);
   d+=limb(p,vec2(.695,.099),vec2(.257,.182),vec2(.964,.134),t,.022);
   d+=vec2(.005,.001)*breeze*yellow*band(y,.508,.697,.075)*band(x,.21,.55,.051);
   d+=passing(p,t,.012)*zoneMask(p,vec2(.271,.173),vec2(.309,.275));
   float road=rise(.65,.818,y)*band(x+.32*y,.796,.924,.036);
   shade+=road*.155*leafShadows(p,t,vec2(.54+.37*x,.009+.44*(y-.64)),3.6);
 }else if(id==5){
   // Do not bend the gate above its waterline, or the near rocks.
   water=rise(.607,.651,y)*rise(.105,.207,x)*(1.-rise(.826,.94,y)*rise(.365,.43,.82-x))*(1.-rise(.92,.98,x)*rise(.923,.976,y));
   water*=1.-zoneMask(p,vec2(.708,.611),vec2(.14,.074));
   water*=1.-zoneMask(p,vec2(.287,.881),vec2(.089,.084));
   d+=limb(p,vec2(.318,.12),vec2(.228,.191),vec2(.073,.032),t,.014);
   d+=limb(p,vec2(.836,.141),vec2(.202,.144),vec2(.99,.026),t,.014);
   d+=limb(p,vec2(.066,.64),vec2(.099,.186),vec2(.0,.82),t,.017);
   float fog=zoneMask(p,vec2(.348,.521),vec2(.301,.118));
   extra+=fog*vec3(.062,.054,.056)*(.42+.5*sin(t*2.-19.*x+sin(60.*y+t)));
   light+=.093*water*exp(-abs(x-.185)*23.)*sin(334.*y+4.*t+21.*x);
 }else if(id==6){
   d+=limb(p,vec2(.363,.057),vec2(.27,.184),vec2(.036,.133),t,.017);
   d+=limb(p,vec2(.142,.79),vec2(.199,.195),vec2(.081,1.),t,.015);
   d+=limb(p,vec2(.076,.304),vec2(.162,.146),vec2(.0,.366),t,.012);
   float paddy=rise(.502,.688,y)*rise(.132,.24,x)*rise(.49,.748,before.b)*(1.-rise(.773,.89,x));
   light+=paddy*glimmer(p,t)*1.33;
   float haze=rise(.4,.761,before.b)*band(y,.266,.40,.121);
   extra+=haze*vec3(.066,.074,.058)*sin(t*2.-11.*x+sin(45.*y+t));
 }else if(id==7){
   d+=limb(p,vec2(.147,.572),vec2(.194,.257),vec2(.059,.938),t,.023);
   d+=limb(p,vec2(.307,.713),vec2(.191,.207),vec2(.11,.986),t,.024);
   d+=limb(p,vec2(.463,.886),vec2(.169,.153),vec2(.33,1.03),t,.016);
   // Anchor the distant shoreline where a wind zone crosses it.
   d*=1.-band(pix.y,419.,437.,24.)*rise(127.,164.,pix.x);
   d*=1.-rise(0.,.1,marshWater(pix));
 }else if(id==8){
   d+=limb(p,vec2(.665,.038),vec2(.214,.131),vec2(.814,-.061),t,.014);
   d+=limb(p,vec2(.944,.66),vec2(.109,.203),vec2(.981,.93),t,.009);
   d+=limb(p,vec2(.093,.77),vec2(.164,.236),vec2(.0,.98),t,.011);
   float shafts=zoneMask(p,vec2(.493,.282),vec2(.323,.434))*rise(.167,.471,before.b);
   extra+=vec3(.045,.095,.09)*shafts*(.46+.38*sin(42.*x+7.*y+1.35*sin(t)));
   glow=zoneMask(p,vec2(.326,.645),vec2(.056,.082))+.65*zoneMask(p,vec2(.826,.58),vec2(.049,.069))+.5*zoneMask(p,vec2(.516,.548),vec2(.029,.041));
   vec2 fire=p*vec2(1.78,1.);
   float f=.71*flecks(fire,9.,-1.,.053,3.,false)+.75*flecks(fire,5.,-1.,.051,6.,false);
   extra+=f*rise(.28,.723,y)*vec3(.93,.92,.29);
 }else if(id==9||id==14){
   if(id==9){
     d+=limb(p,vec2(.135,.085),vec2(.173,.167),vec2(.001,.165),t,.017);
     d+=limb(p,vec2(.14,.708),vec2(.229,.291),vec2(.048,1.01),t,.014);
     d+=limb(p,vec2(.347,.804),vec2(.259,.193),vec2(.198,1.03),t,.011);
     d+=limb(p,vec2(.87,.824),vec2(.251,.171),vec2(.767,1.02),t,.016);
     water=rise(.488,.573,y)*rise(.62,.737,x)*rise(.173,.267,before.b-before.r)*(1.-rise(.693,.81,y));
     d+=passing(p,t,.015)*zoneMask(p,vec2(.637,.176),vec2(.319,.223));
   }else{
     d+=limb(p,vec2(.31,.053),vec2(.278,.129),vec2(.046,.048),t,.017);
     d+=limb(p,vec2(.94,.829),vec2(.17,.198),vec2(1.014,1.035),t,.018);
     d+=limb(p,vec2(.528,.904),vec2(.145,.14),vec2(.45,1.),t,.012);
     d+=passing(p,t,.018)*zoneMask(p,vec2(.178,.667),vec2(.171,.215));
     d+=passing(p,t,.014)*zoneMask(p,vec2(.442,.252),vec2(.231,.192));
     shade+=.17*band(x+.308*y,.974,1.072,.047)*rise(.672,.866,y)*leafShadows(p,t,vec2(.075+.3*x,.006+.381*(y-.68)),3.5);
   }


 }else if(id==10||id==16){
   float station=id==16?1.:0.;
   float leaves=1.-rise(.025,.148,abs(before.r-before.g));
   float petalMask=rise(.023,.113,before.r-before.g)*rise(.517,.77,before.b);
   if(id==10){
     d+=limb(p,vec2(.469,.131),vec2(.203,.139),vec2(.178,.104),t,.016)*(.26+.74*petalMask);
     d+=limb(p,vec2(.159,.184),vec2(.161,.228),vec2(.075,.31),t,.012)*(.26+.74*petalMask);
     d+=limb(p,vec2(.067,.74),vec2(.111,.137),vec2(.0,.85),t,.013);
     float curtain=band(x,.844,.894,.007)*band(y,.52,.615,.009)*rise(.513,.614,y);
     d+=curtain*vec2(.004*breeze,.006*sin(4.*t+87.*x));
     float ground=rise(.736,.93,y)*band(x,.333,.691,.157);
     shade+=ground*.154*leafShadows(p,t,vec2(x*.45+y*.072,.004+.55*(y-.716)),3.4);
     glow=zoneMask(p,vec2(.53,.656),vec2(.028,.047))+.44*zoneMask(p,vec2(.241,.429),vec2(.022,.043));
   }else{
     d+=limb(p,vec2(.34,.064),vec2(.305,.147),vec2(.07,-.02),t,.019)*(.31+.69*petalMask);
     d+=limb(p,vec2(.081,.793),vec2(.123,.224),vec2(.02,1.01),t,.012);
     water=band(x,.29,.74,.017)*band(y,.54,.629,.012)*rise(.21,.45,before.b-before.r);
     water*=1.-band(x,.38,.404,.004);
     d+=passing(p,t,.016)*zoneMask(p,vec2(.712,.173),vec2(.223,.184));
     float roof=band(x,.157,.619,.061)*rise(.748,.857,y);
     shade+=.164*roof*leafShadows(p,t,vec2(.052+.395*x,.038+.42*(y-.736)),3.1);
     glow=.56*zoneMask(p,vec2(.882,.441),vec2(.031,.047));
   }
   // Petals shed in the breeze; each plume starts at an overhanging bough.
   for(int j=0;j<8;j++){
     float i=float(j),seed=hash(vec2(i,45.));
     float a=fract(turn*(1.+step(.69,seed))+seed*7.);
     float angle=a*12.+seed*32.;
     vec2 origin=vec2(.07+(.52-.24*station)*seed,.065+.083*hash(vec2(i,21.)));
     vec2 pos=origin+vec2(.39*a+.038*sin(angle)+.065*windAt(origin.x,t),.95*a+.019*sin(2.*angle));
     vec2 e=(p-pos)*px;
     float phase=angle+sin(angle*.75);
     vec2 z=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*e;
     z.y*=1.2+1.57*abs(sin(2.*angle));
     float alpha=(1.-rise(3.4,6.3,length(z)))*band(a,.09,.85,.086);
     extra+=(vec3(1.,.762,.802)-before)*alpha;
   }
 }else if(id==11){
   return riverBoat(p,t);
 }else if(id==12){
   d+=limb(p,vec2(.303,.076),vec2(.198,.183),vec2(.048,.246),t,.021);
   d+=limb(p,vec2(.167,.411),vec2(.112,.113),vec2(.059,.583),t,.012);
   d+=limb(p,vec2(.952,.626),vec2(.041,.134),vec2(.993,.744),t,.008);
   float road=rise(.84,.935,y)*band(x,.044,.656,.127);
   shade+=.223*road*leafShadows(p,t,vec2(.083+x*.437-.178*(1.-y),.044+.74*(y-.856)),3.36);
   // Projecting illumination never moves a curb, tyre or paving joint.
   water=.52*band(x,.246,.46,.022)*band(y,.568,.612,.019);
 }else if(id==13){
   // The signal already painted red is the top lens. Change only the three lenses.
   vec2 v=p*vec2(768.,432.)-vec2(581.,67.8);
   vec3 powered=vec3(step(turn,.433)+step(.952,turn),band(turn,.832,.946,.005),band(turn,.442,.827,.005));
   for(int i=0;i<3;i++){
     vec3 lamp=i==0?vec3(1.,.27,.22):i==1?vec3(1.,.69,.06):vec3(.22,1.,.58);
     vec2 z=v-vec2(0.,18.83*float(i));
     float e=length(z);
     vec3 glass=vec3(.271,.312,.348)+powered[i]*lamp*.812;
     extra+=((glass-before)*(1.-rise(7.04,8.12,e))+lamp*powered[i]*.29*exp(-.139*e));
     extra+=powered[i]*lamp*.067*zoneMask(p,vec2(.762,.852),vec2(.081,.058));
   }
   vec2 f=p*vec2(1.777,1.)-vec2(.142*y+.046*sin(t+y*4.),0.);
   float dust=.70*flecks(f,21.,1.,.043,13.,true)+.78*flecks(f,9.,2.,.035,3.,true)+.67*flecks(f,4.,2.,.025,5.,true);
   extra+=(vec3(.997)-before)*min(1.,dust);
   glow=.36*zoneMask(p,vec2(.22,.681),vec2(.069,.082));
 }else if(id==15){
   d+=limb(p,vec2(.354,.087),vec2(.232,.143),vec2(.072,.109),t,.018);
   d+=limb(p,vec2(.157,.23),vec2(.124,.112),vec2(.095,.147),t,.012);
   d+=limb(p,vec2(.079,.593),vec2(.113,.117),vec2(.046,.479),t,.012);
   // The nearest leaves intercept the light before the open-air shower.
   shade+=.084*zoneMask(p,vec2(.003,.024),vec2(.343,.587))*(.72+.28*cos(t));
 }else if(id==17){
   d+=limb(p,vec2(.05,.763),vec2(.092,.141),vec2(.024,.89),t,.015);
   d+=limb(p,vec2(.245,.532),vec2(.015,.144),vec2(.244,.41),t,.006);
   d+=passing(p,t,.021)*zoneMask(p,vec2(.521,.179),vec2(.273,.241));
   d+=passing(p,t,.014)*zoneMask(p,vec2(.916,.166),vec2(.164,.237));
   float reflected=band(x,.123,.216,.007)*band(y,.491,.579,.02)+zoneMask(p,vec2(.353,.826),vec2(.122,.194));
   light+=.080*reflected*(.52+.46*sin(2.*t+.12+3.*y));
   float beac=pow(max(0.,cos(6.*t)),11.);
   extra+=vec3(.923,.045,.022)*beac*exp(-.173*distance(pix,vec2(1270.,279.)));
   float grid=grit(p*vec2(134.,177.));
   float lightMask=rise(.912,.99,grid)*band(y,.542,.635,.019)*band(x,.316,.737,.029);
   extra+=vec3(.156,.105,.079)*lightMask*rise(.19,.785,sin(2.*t+grid*238.));
 }else if(id==18){
   extra+=departure(p,t);
   float b=pow(max(0.,cos(t*7.)),18.);
   extra+=vec3(1.,.136,.032)*b*(exp(-distance(pix,vec2(1248.,719.))*.27)+.24*exp(-distance(pix,vec2(1248.,720.))*.063));
   extra+=vec3(1.,.205,.041)*pow(max(0.,sin(5.*t)),14.)*exp(-distance(pix,vec2(245.,621.))*.24);
   float haze=zoneMask(p,vec2(.553,.807),vec2(.054,.017));
   d.y+=.00091*haze*sin(400.*x+12.*t+sin(290.*x-7.*t));
    // A baggage tug on the taxi lane, hidden by the near terminal mullion.
    vec2 tug=pix-vec2(1823.*turn-23.,835.);
    if(abs(tug.y)<45.&&abs(tug.x)<131.&&abs(x-.054)>.013){
      float cargo=0.;
      float tire=0.;
      for(int j=0;j<2;j++){
        vec2 trailer=tug+vec2(39.+float(j)*36.,0.);
        cargo=max(cargo,span(trailer.x,-13.,13.)*span(trailer.y,-15.,-5.));
        tire=max(tire,max(softDisc(trailer-vec2(-9.,-3.),3.),softDisc(trailer-vec2(9.,-3.),3.)));
      }
      float cabin=span(tug.x,-14.,8.)*span(tug.y,-25.,-5.);
      float chassis=max(cabin,span(tug.x,-19.,18.)*span(tug.y,-13.,-4.));
      vec3 clr=mix(vec3(.84,.576,.304),vec3(.30,.235,.281),span(tug.y,-23.,-15.)*span(tug.x,-10.,7.));
      extra+=(vec3(.243,.17,.211)-before)*span(tug.x,-83.,-19.)*span(tug.y,-7.,-5.);
      extra=mix(extra,vec3(.286,.203,.252)-before,cargo);
      extra=mix(extra,clr-before,chassis);
      tire=max(tire,softDisc(vec2(abs(tug.x)-12.,tug.y+4.),4.5));
      extra=mix(extra,vec3(.15,.115,.185)-before,tire);
      extra+=vec3(1.,.768,.325)*exp(-.22*distance(tug,vec2(17.,-10.)));
      extra+=vec3(1.,.38,.026)*exp(-.227*distance(tug,vec2(-7.,-26.)))*(.53+.47*cos(t*12.));
    }
 }else if(id==19){
   water=rise(.817,.844,y);
   float road=.866-.311*x-.014*rise(.49,.995,x);
   float deck=band(x,.212,.992,.028)*(1.-band(x,.715,.732,.003));
   for(int j=0;j<2;j++){
     float k=float(j),lane=abs(y-road-.0045*k);
     float u=2.85*sqrt(max(.002,x-.139))+(1.-2.*k)*turn;
     float cars=pow(.5+.5*cos(tau*u),212.)+.49*pow(.5+.5*cos(tau*u+1.78),161.);
     extra+=deck*exp(-lane*381.)*cars*(j==0?vec3(1.,.863,.53):vec3(.99,.168,.059));
   }
   float spec=exp(-abs(x-.72)*46.)+.62*exp(-abs(x-.799)*53.);
   extra+=water*spec*glimmer(p,t)*vec3(1.,.721,.286);
 }else if(id==20){
   // Calm water, near reeds, climbing flowers and unusually deep blue hour clouds.
   d+=passing(p,t,.014)*zoneMask(p,vec2(.414,.199),vec2(.387,.21));
   d+=limb(p,vec2(.923,.823),vec2(.094,.098),vec2(.827,.991),t,.021);
   d+=limb(p,vec2(.798,.92),vec2(.155,.128),vec2(.677,1.03),t,.017);
   d+=limb(p,vec2(.137,.912),vec2(.17,.133),vec2(.04,1.02),t,.019);
   water=rise(.497,.532,y)*(1.-rise(.548,.601,x+.36*(y-.569)))*(1.-rise(.781,.89,y));
   water*=1.-zoneMask(p,vec2(.519,.639),vec2(.107,.046));
   glow=zoneMask(p,vec2(.692,.528),vec2(.031,.061))+.58*zoneMask(p,vec2(.914,.409),vec2(.026,.059));
   light+=.047*band(x,.792,.896,.011)*band(y,.594,.647,.009)*sin(t*2.+6.*x);
 }
 d+=water*swash(p,t);
 d*=smoothstep(vec2(0.),vec2(.029),min(p,1.-p));
 light+=glimmer(p,t)*water*(id==19?.28:.83);
 bool layered=id==9||id==14||id==15;
 vec3 c=id==7?marsh(p,d,t):(layered?clean(p-d):plate(p-d));
 c=sunlit(c,light)+extra+glow*vec3(.28,.164,.038)*flicker(p,t);
 c*=1.-shade*vec3(1.,.9,.68);
 if(id==9||id==14)c=mill(c,p,t,id==14);
 if(id==7||id==6)c=migration(c,p,t,id==6);
 if(id==2)c=pollinate(c,p,t);
 if(id==15)c=streetRain(c,p,t);
 return palette(c,id);
}
`;
