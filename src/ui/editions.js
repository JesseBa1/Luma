// Coordinates below refer to the original composition, with y increasing down.
// Still surfaces share the original UVs. Reflections and shadows only add light.
const editionShader=`
float zone(vec2 p,float x,float y,float w,float h){
  vec2 v=(p-vec2(x,y))/vec2(w,h);
  return 1.-smoothstep(.04,1.,dot(v,v));
}
float bandE(float a,float b,float x,float edge){
  return smoothstep(a-edge,a,x)*(1.-smoothstep(b,b+edge,x));
}
float waterlight(vec2 p,float t){
  float q=sin(44.*p.x+8.*p.y+2.*t)+.74*sin(94.*p.x-3.*t+17.*p.y);
  float a=sin(226.*p.y+q+3.*t+3.*sin(9.*p.x+2.*t));
  float b=sin(448.*p.y-1.4*q-5.*t+sin(81.*p.x+2.*t));
  float c=sin(96.*p.y-3.*t+sin(37.*p.x+t)*2.);
  return .13*a+.12*b+.15*c+pow(max(0.,.58*a+.42*b),6.)*.68;
}
float canopy(vec2 p,float t){
  vec2 q=p*vec2(16.,10.)+vec2(.32*sin(t+p.y*4.),.15*cos(2.*t));
  float l=sin(q.x+sin(q.y*1.7-.4*cos(t)))+cos(q.y+.6*sin(q.x+.7*sin(2.*t)));
  float m=cos(q.x*3.5+sin(q.y*2.+.54*sin(t*3.)))+sin(q.y*3.9+q.x*1.4+.52*cos(t+q.x));
  return smoothstep(-.76,.74,l+.48*m)-.51;
}
float cloudlight(vec2 p,float t){
  return .58*sin(p.x*7.7+p.y*6.-t+sin(4.*p.y+t))+.29*cos(13.*p.x-8.*p.y-2.*t)+.13*sin(19.*p.x+11.*p.y-t);
}
float shower(vec2 p,float count,float speed,float tilt,float seed){
  vec2 q=vec2(p.x-tilt*p.y,p.y)*vec2(count,13.)+seed;
  float x=floor(q.x);
  q.y-=turn*speed+hash(vec2(x,seed))*16.;
  vec2 id=floor(q);id.y=mod(id.y,speed);
  vec2 f=fract(q)-vec2(.18+.64*hash(id+4.),.5);
  float h=hash(id+seed),radius=mix(.034,.099,h);
  float drop=1.-smoothstep(.0,radius+count/1700.*.22,abs(f.x));
  return smoothstep(.72,.96,h)*drop*(1.-smoothstep(.0,.18+h*.22,abs(f.y)));
}
float drizzle(vec2 p,float seed){
  return .65*shower(p,148.,145.,-.083,seed)+.9*shower(p,83.,213.,-.113,seed+765.);
}
// Thin highlights and a dim wake behind each gravity-driven droplet.
float glassRain(vec2 p,float t){
  vec2 q=p*vec2(28.,4.);
  float col=floor(q.x);
  float seed=hash(vec2(col,17.));
  float n=floor(2.+4.*seed);
  q.y-=turn*n+.05*sin(t*3.+32.*seed)+seed*42.;
  vec2 f=fract(q)-.5;
  vec2 k=vec2(col,mod(floor(q.y),n));
  float mask=smoothstep(.5,.83,hash(k+22.));
  f.x-=.42*(hash(k+56.)-.5)+.019*sin(p.y*39.+seed*26.);
  vec2 g=f*vec2(1.,3.4);
  float point=exp(-dot(g,g)*190.)*(g.y*14.+.25);
  float trail=exp(-1180.*f.x*f.x)*bandE(-.32,-.025,f.y,.055)*(.36+f.y);
  return mask*(point+trail);
}
float halo(vec2 p,float t,float phase){
  float age=fract(turn*3.+phase);
  float v=length(p*vec2(1.,2.85))-.057*sqrt(age);
  return exp(-v*v*240000.)*cos(850.*v)*smoothstep(0.,.13,age)*(1.-smoothstep(.15,1.,age));
}
float steam(vec2 p,float t){
  float z=-p.y;
  float u=p.x+.019*sin(18.*z-t*2.)*smoothstep(0.,.2,z)+.006*sin(z*40.-3.*t);
  float r=.008+.08*max(z,0.);
  return bandE(.015,.175,z,.055)*(.5+.45*sin(36.*z-3.*t+sin(u*100.+t)))*exp(-u*u/(r*r));
}
float breath(vec2 p,float x,float y,float w,float h,float phase,float rate){
  float f=turn*tau*rate+phase;
  return zone(p,x,y,w,h)*(.81*sin(f+.26*sin(2.*turn*tau+phase))-.19*cos(2.*f));
}
void main(){
  vec2 uv=gl_FragCoord.xy/outputSize;
  uv.y=1.-uv.y;
  vec2 p=sourceUV(uv);
  vec3 c=sampleImage(uv);
  if(mode<0){color=vec4(c,1.);return;}
  int id=mode-100;
  float t=turn*tau,x=p.x,y=p.y;
  float lum=dot(c,vec3(.22,.68,.1));
  float shine=0.,shade=0.,surface=0.;
  vec2 d=vec2(0.);
  vec3 glow=vec3(0.);
  vec3 amber=vec3(1.,.755,.46);
  vec3 sky=vec3(.69,.835,1.);
  // 47–61. Warm highlights never displace a ridge, reed or bank.
  if(id==47){
    shine=.49*flecks(p*vec2(aspect,1.),13.,1.,.041,42.,true)
         +.35*flecks(p*vec2(aspect,1.),7.,2.,.037,4.,true);
  }else if(id==48){
    surface=.105*smoothstep(.589,.63,y);
    shade=.044*zone(p,.52,.37,.54,.18)*cloudlight(p,t);
  }else if(id==49){
    shine=.255*drizzle(p,2.)*bandE(.05,.94,x,.09);
    shine+=.115*halo(p-vec2(.635,.897),t,.59);
    d.y=.0027*zone(p,.76,.19,.14,.23)*sin(3.*t+6.*x);
  }else if(id==50){
    surface=smoothstep(.48,.5,y)*smoothstep(.47,.62,x)*(1.-smoothstep(.76,.868,y))*(.065+.21*exp(-abs(x-.784)*19.));
  }else if(id==51){
    surface=.143*zone(p,.488,.624,.2,.36)+.08*zone(p,.59,.73,.11,.26);
    d.x=.0019*sin(t*3.+5.*x)*zone(p,.644,.181,.214,.142)*(1.-smoothstep(.22,.26,y))*smoothstep(.12,.33,c.r-c.g);
  }else if(id==52){
    shade=.11*cloudlight(p,t)*smoothstep(.4,.8,y);
    shade+=.046*zone(p,.37,.789,.25,.19)*sin(y*47.-4.*t+11.*x);
  }else if(id==53){
    float m=smoothstep(.035,.159,c.g-c.r)*(1.-smoothstep(.53,.665,y));
    glow=vec3(.12,.92,.71)*(.063*sin(t+x*8.+y*6.)+.043*cos(31.*x-2.*t))*m;
    surface=.055*smoothstep(.834,.881,y);
  }else if(id==54){
    float ray=x-.44*y;
    glow=.066*amber*zone(p,.282,.42,.26,.59)*(.65*sin(t+ray*26.)+.35*sin(2.*t+43.*ray));
    shade=.083*canopy(p,t)*zone(p,.68,.872,.41,.27);
  }else if(id==55){
    surface=.064*smoothstep(.56,.65,y);
    glow=.035*vec3(1.,.72,.78)*zone(p,.6,.27,.54,.31)*cloudlight(p,t);
  }else if(id==56){
    surface=.154*bandE(.59,.83,y,.043)*(1.-smoothstep(.48,.64,x));
    shine=.117*drizzle(p,27.);
  }else if(id==57){
    float breeze=sin(2.*t+6.*x+3.*y)+.29*cos(5.*t-6.*x);
    // Bind the breeze to the three poppy heads, above the stems and below the wall.
    float heads=zone(p,.838,.485,.098,.112)+.84*zone(p,.758,.675,.115,.136)
      +.61*zone(p,.491,.763,.071,.078);
    d=vec2(.0029,-.0011)*breeze*heads;
    shade=.044*cloudlight(p,t)*zone(p,.3,.55,.4,.258);
  }else if(id==58){
    shine=.22*smoothstep(.26,.53,lum)*sin(t*3.+x*211.+53.*y)*(1.-smoothstep(.3,.38,y))*(1.-zone(p,.78,.167,.1,.2));
    glow=sky*.025*zone(p,.779,.16,.19,.25)*sin(t);
  }else if(id==59){
    shade=.127*zone(p,.369,.7,.451,.41)*cloudlight(p,t);
    d=vec2(.002,.0013)*sin(t*3.+x*9.)*zone(p,.7,.095,.26,.126);
  }else if(id==60){
    float stream=zone(p,.65,.578,.053,.177)+zone(p,.706,.4,.035,.087);
    shine=.14*stream*smoothstep(.37,.69,lum)*sin(90.*y-17.*t+sin(x*226.));
    surface=.125*zone(p,.579,.838,.25,.115);
    glow+=.048*sky*zone(p,.61,.693,.2,.078)*sin(4.*t+15.*x);
  }else if(id==61){
    surface=.087*zone(p,.591,.76,.24,.341);
    shine=.126*halo(p-vec2(.48,.814),t,.27);
    d.x=.0026*sin(t*2.+x*11.)*zone(p,.217,.139,.166,.19);
  }
  // Urban scenes retain rigid architecture. All reflections are limited to open water.
  else if(id==62){
    shade=.145*canopy(p,t)*zone(p,.303,.81,.35,.25);
    d.y=.0017*sin(2.*t+x*8.)*zone(p,.473,.074,.229,.124);
  }else if(id==63){
    surface=.134*zone(p,.663,.918,.412,.26)+.066*zone(p,.69,.683,.226,.096);
  }else if(id==64){
    shine=.21*drizzle(p,66.);
    shine+=.114*(halo(p-vec2(.351,.857),t,.17)+halo(p-vec2(.56,.946),t,.68));
  }else if(id==65){
    float pool=smoothstep(.704,.723,y)*smoothstep(.028,.103,1.11-.58*x-y);
    surface=.151*pool;
    shine+=.034*pool*sin(57.*x+4.*cos(y*25.+t)+t*2.)*cos(72.*y-3.*t);
  }else if(id==66||id==73){
    shine=.42*flecks(p*vec2(aspect,1.),12.,2.,.046,float(id),true)+.35*flecks(p*vec2(aspect,1.),6.,2.,.033,float(id+39),true);
  }else if(id==67){
    float a=hash(floor(p*vec2(147.,95.)));
    glow=amber*.16*smoothstep(.34,.69,lum)*smoothstep(.46,.58,y)*sin(6.28*a+t*2.);
    glow+=vec3(.14,.032,.021)*zone(p,.873,.391,.014,.028)*sin(4.*t);
  }else if(id==68){
    d.x=.0032*sin(t*2.+x*6.)*zone(p,.358,.064,.24,.117);
    shade=.096*zone(p,.28,.6,.35,.47)*canopy(p,t);
  }else if(id==69){
    shade=.135*canopy(p,t)*zone(p,.49,.67,.57,.47);
    d.y=.0023*zone(p,.213,.06,.189,.122)*sin(t*3.+4.*x);
  }else if(id==70){
    surface=smoothstep(.764,.809,y)*(.09+.17*exp(-abs(x-.25)*18.));
  }else if(id==71){
    shade=.121*canopy(p*.65,t)*zone(p,.878,.53,.24,.355);
    d.x=.0023*zone(p,.26,.19,.105,.18)*sin(2.*t);
  }else if(id==72){
    glow=.056*amber*cloudlight(p,t)*zone(p,.592,.241,.378,.218);
    shade=.043*canopy(p,t)*zone(p,.31,.86,.25,.2);
  }else if(id==74){
    shade=.11*canopy(p,t)*zone(p,.597,.656,.224,.3);
    d.x=.0017*sin(2.*t+8.*y)*zone(p,.467,.092,.156,.155);
  }else if(id==75){
    surface=smoothstep(.55,.603,y)*smoothstep(.34,.414,x)*(.097+.169*smoothstep(.05,.42,c.r-c.b));
  }else if(id==76){
    shade=.125*canopy(p,t)*zone(p,.46,.5,.5,.626);
    d.y=.0024*zone(p,.277,.064,.239,.127)*sin(t*2.+x*15.);
  }
  // Small breathing envelopes are anchored well above the paws and furniture.
  else if(id==77){
    d.y=-.003*breath(p,.724,.626,.122,.078,1.,5.)-.0023*breath(p,.661,.74,.064,.052,0.,7.);
    shade=.081*zone(p,.35,.624,.371,.284)*canopy(p,t);
  }else if(id==78){
    d.y=-.0035*breath(p,.779,.542,.092,.108,2.,6.);
    glow=amber*.045*zone(p,.534,.26,.191,.298)*sin(14.*(x-.66*y)+t);
  }else if(id==79){
    d.y=-.0032*breath(p,.551,.721,.114,.114,1.,6.)-.0027*breath(p,.74,.7,.115,.099,3.,5.);
    shine=.44*zone(p,.552,.341,.396,.34)*flecks(p*vec2(1.7,1.),5.,2.,.028,82.,true);
  }else if(id==80){
    d.y=-.0025*breath(p,.504,.626,.08,.067,1.,9.)-.0025*breath(p,.678,.7,.072,.071,2.,10.);
    d.x=.0021*zone(p,.64,.746,.039,.031)*sin(13.*t)*pow(max(0.,cos(t)),14.);
    shade=.048*canopy(p,t)*zone(p,.16,.475,.21,.47);
  }else if(id==81){
    float pane=bandE(.354,.895,x,.011)*bandE(.047,.617,y,.021)*(1.-zone(p,.367,.603,.195,.16));
    glow=sky*.227*glassRain(p,t)*pane;
    d.y=-.0031*breath(p,.344,.633,.094,.09,1.,6.);
  }else if(id==82){
    d.y=-.0024*breath(p,.396,.51,.095,.139,2.,9.)-.0026*breath(p,.59,.596,.083,.115,.3,10.);
    d.x=.00153*zone(p,.424,.19,.058,.115)*sin(t*4.+y*5.);
    shade=.067*zone(p,.816,.37,.301,.5)*canopy(p*.48,t);
  }else if(id==83){
    d.y=-.0031*breath(p,.633,.56,.127,.088,.7,5.);
    shade=.075*canopy(p,t)*zone(p,.24,.361,.253,.516);
  }else if(id==84){
    d.y=-.0035*breath(p,.292,.531,.123,.099,.3,7.);
    d.x=.003*sin(3.*t+x*12.)*zone(p,.526,.255,.162,.124);
    surface=.076*zone(p,.712,.531,.179,.06);
  }else if(id==85){
    d.y=.006*sin(8.*t+x*30.)*zone(p,.294,.499,.086,.116)
        +.0046*sin(6.*t-x*31.)*zone(p,.788,.228,.063,.068)
        +.004*sin(7.*t+x*34.)*zone(p,.815,.663,.058,.061);
    d.x=.0033*zone(p,.145,.257,.134,.265)*sin(t*3.+7.*y);
    glow=sky*.056*zone(p,.547,.223,.44,.388)*sin(x*29.+3.*t+2.*sin(4.*y+t));
  }else if(id==86){
    d.x=.0019*breath(p,.35,.716,.09,.12,1.,6.)+.00145*breath(p,.509,.721,.065,.098,0.,5.);
    shade=.101*cloudlight(p*2.,t)*zone(p,.748,.605,.188,.164);
  }
  // Interiors: fixed objects, reflected light and warm rising air.
  else if(id==87){
    shade=.125*canopy(p*.9,t)*zone(p,.594,.28,.319,.25);
    d.x=.0023*zone(p,.183,.134,.151,.176)*sin(2.*t+y*5.);
  }else if(id==88){
    shine=.216*bandE(.514,.893,x,.013)*bandE(.118,.632,y,.071)*shower(p,106.,161.,-.039,23.);
    shade=.06*zone(p,.546,.835,.255,.15)*canopy(p,t);
  }else if(id==89){
    float beam=zone(p,.371,.5,.324,.57);
    glow=amber*.061*beam*sin(t+8.*x+3.*y);
    d.x=.0029*zone(p,.451,.562,.048,.22)*sin(t*2.+4.*y);
  }else if(id==90){
    float fire=.57*sin(t*8.)+.27*cos(11.*t)+.16*sin(21.*t);
    glow=vec3(1.,.56,.15)*fire*(.077*zone(p,.803,.647,.23,.304)+.176*zone(p,.827,.636,.075,.095));
    glow+=amber*.045*fire*zone(p,.733,.911,.173,.097);
  }else if(id==91){
    shine=.18*steam(p-vec2(.627,.627),t);
    shade=.08*canopy(p,t)*zone(p,.744,.81,.331,.241);
  }else if(id==92){
    float a=x+.184*y;
    glow=sky*.085*zone(p,.428,.34,.37,.62)*(.56*sin(50.*a+1.2*sin(t-7.*a))+.44*sin(29.*a+2.*t));
    d.x=.0038*zone(p,.195,.377,.12,.34)*sin(2.*t+6.*y);
  }else if(id==93){
    shade=.113*zone(p,.492,.74,.433,.239)*canopy(p,t);
    d.x=.002*zone(p,.481,.094,.098,.103)*sin(2.*t+y*14.);
  }else if(id==94){
    d.y=.0026*zone(p,.558,.147,.109,.227)*sin(3.*t+x*8.);
    shade=.136*zone(p,.757,.417,.317,.446)*canopy(p*.89,t);
  }else if(id==95){
    shine=.23*zone(p,.737,.182,.229,.256)*smoothstep(.26,.68,lum)*sin(4.*t+341.*x+178.*y);
    glow=sky*.022*zone(p,.757,.115,.22,.217)*cloudlight(p,t);
  }else if(id==96){
    d.x=.0034*zone(p,.378,.57,.071,.161)*sin(2.*t+6.*y);
    shade=.084*zone(p,.612,.819,.481,.335)*cloudlight(p,t);
  }
  // 夜绪. One slow cue per frame, additive light only. The camera and all
  // painted coordinates stay fixed. A full turn is twenty-four seconds.
  else if(id==97){
    shine=.163*drizzle(p,17.)*(1.-smoothstep(.59,.748,x))*(1.-smoothstep(.86,.989,y));
  }else if(id==98){
    glow=sky*.27*glassRain(p,t)*(1.-smoothstep(.677,.709,x))*(1.-smoothstep(1.07,1.092,y+x*.65));
  }else if(id==99){
    float coast=.205+.49*x+.068*sin(x*3.);
    float crest=bandE(.012,.107,y-coast,.038);
    shine=.052*crest*smoothstep(.24,.51,lum)*sin(129.*(y-coast)-t*3.+cos(x*16.+t));
  }else if(id==100){
    float pane=zone(p,.735,.532,.123,.151);
    glow=amber*pane*(.029+.041*smoothstep(.06,.35,c.r-c.b))*(.73*sin(t)+.27*sin(t*3.-1.));
  }else if(id==101){
    shine=.146*shower(p,125.,190.,-.038,7.)*bandE(.046,.91,y,.083);
  }else if(id==102){
    glow=vec3(1.,.6,.52)*zone(p,.587,.334,.168,.256)*(.022+.03*smoothstep(.074,.232,c.r-c.g))*sin(t+6.*y);
  }else if(id==103){
    shine=.29*flecks(vec2(p.x*aspect+.4*y,p.y),8.,2.,.03,128.,true);
  }else if(id==104){
    glow=amber*.038*sin(t+x*4.+y*2.)*zone(p,.593,.663,.247,.181);
  }else if(id==105){
    glow=sky*.031*cloudlight(p*1.1,t)*zone(p,.532,.452,.425,.25);
  }else if(id==106){
    surface=.046*zone(p,.164,.829,.196,.222);
  }else if(id==107){
    glow=vec3(.043,.019,.022)*cloudlight(p*.66,t)*zone(p,.407,.37,.42,.258);
  }else if(id==108){
    float area=bandE(.089,.953,x,.016)*bandE(.142,.648,y,.03);
    shine=.161*area*shower(p,82.,132.,-.033,81.);
  }else if(id==109){
    surface=.152*zone(p,.743,.68,.064,.159)*smoothstep(.574,.59,y);
  }else if(id==110){
    float beam=zone(p,.733,.382,.215,.239)*exp(-49.*pow(abs(x+.643*y-.994),2.));
    shine=beam*.21*flecks(p*vec2(aspect,1.),13.,-1.,.046,31.,false);
    glow=amber*.017*beam*sin(2.*t+.7);
  }else if(id==111){
    glow=sky*.034*zone(p,.779,.245,.242,.289)*cloudlight(p,t);
  }else if(id==112){
    glow=amber*.034*zone(p,.339,.66,.173,.192)*(.78*sin(t+1.)+.22*sin(4.*t));
  }else if(id==113){
    shine=.089*halo(p-vec2(.451,.792),t,.23);
  }else if(id==114){
    surface=.135*zone(p,.853,.669,.068,.084)*bandE(.602,.729,y,.009);
  }else if(id==115){
    float beam=zone(p,.495,.314,.244,.272)*exp(-26.*pow(abs(x+.61*y-.641),2.));
    shine=.189*beam*flecks(p*vec2(aspect,1.),12.,-1.,.043,5.,false);
    glow=sky*.018*beam*cos(t+4.*x);
  }else if(id==116){
    glow=sky*.041*zone(p,.391,.525,.386,.191)*cloudlight(p*1.42,t);
  }
  if(id<97&&dot(d,d)>0.){
    d*=smoothstep(vec2(0.),vec2(.025),min(p,1.-p));
    c=textureLod(photo,p-d,imageLevel()).rgb;
  }
  if(surface>0.)shine+=surface*waterlight(p,t);
  vec3 result=c*(1.+shade)+glow+shine*vec3(.964,.981,1.);
  color=vec4(clamp(result,0.,1.)*brightness,1.);
}
`;
