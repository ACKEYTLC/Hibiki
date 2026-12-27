import {texture2d,random} from './stage'

// Working coordinates are those of the individual panoramic plates, so a
// pan, a different window shape or a change of scale can't detach the vehicles.
function coach(c,w,h){
  const rnd=random(824)
  c.scale(w/200,h/48)
  c.fillStyle='#111e32';c.fillRect(1,15,199,26)
  for(let b of [21,149]){
    c.fillStyle='#131926';c.fillRect(b,34,31,12)
    c.fillStyle='#334152';c.fillRect(b+5,44,18,2)
  }
  c.fillStyle='#263149'
  for(let x=34;x<186;x+=59)c.fillRect(x,0,36,6)
  c.fillStyle='#611f24';c.beginPath();c.roundRect(3,3,194,38,5);c.fill()
  c.fillStyle='#a93629';c.fillRect(4,8,192,29)
  c.fillStyle='#27304b';c.fillRect(4,4,192,4)
  c.fillStyle='#e7763c';c.fillRect(4,9,192,1.5)
  c.fillStyle='#f5bc69';c.fillRect(4,29,192,1.8)
  for(let i=0;i<13;i++){
    let x=7+i*14.4,door=i%5===1
    if(door){c.fillStyle='#672631';c.fillRect(x-1,11,15,27)}
    c.fillStyle='#512933';c.fillRect(x,12,14,14)
    c.fillStyle=['#ffe6a4','#ffae58','#ffd979','#ffcb6b'][Math.floor(rnd()*4)]
    c.beginPath();c.roundRect(x+1,13,11,11,1.65);c.fill()
    if(door){c.fillStyle='#6b2429';c.fillRect(x+6,13,1.5,23)}
    if(rnd()<.37){c.fillStyle='#8e4431';c.beginPath();c.arc(x+7,24,3.5,0,6.29);c.fill()}
  }
}
function taxi(c,w,h){
  c.scale(w/360,h/144)
  const shape=(fill,list)=>{
    c.beginPath();list.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
    c.closePath();c.fillStyle=fill;c.fill()
  }
  const block=(color,x,y,sx,sy)=>{c.fillStyle=color;c.fillRect(x,y,sx,sy)}
  shape('#142e31',[[8,117],[9,69],[54,64],[99,24],[218,21],[272,63],[333,70],[349,88],[349,119]])
  shape('#71807b',[[10,71],[55,66],[103,25],[211,23],[268,66],[332,72],[285,81],[89,77]])
  shape('#0c2529',[[65,65],[105,29],[209,27],[258,65]])
  shape('#67634b',[[79,60],[106,34],[138,34],[138,59]])
  shape('#a98f5e',[[151,60],[151,33],[202,33],[244,61]])
  shape('#2e423a',[[177,62],[181,44],[193,42],[199,58],[216,61]])
  block('#456261',10,74,331,28);block('#2b4748',10,100,337,11)
  block('#d28c3a',11,78,330,5);block('#adba9a',20,83,302,2)
  block('#db6243',6,78,16,12);block('#fff7cd',325,79,22,11)
  block('#c98a43',127,11,32,12);block('#ffda8e',130,12,26,7)
  for(const x of [71,282]){
    for(const [col,r] of [['#132628',27],['#527376',15],['#112c32',9]]){
      c.fillStyle=col;c.beginPath();c.arc(x,111,r,0,Math.PI*2);c.fill()
    }
  }
}
export function vehicle(w,road=false){
  return w.own(road?texture2d(720,288,taxi):texture2d(800,192,coach))
}
export const traffic=`
uniform sampler2D transit;
float barMask(float x,float width,float aa){return 1.-smoothstep(width-aa,width+aa,abs(x));}
vec3 express(vec2 uv,vec3 base,float wave,float night){
  vec2 q=vec2(uv.x*3344.,(1.-uv.y)*1882.);
  float aa=max(.7,3344./(ratio*resolution.y));
  if(q.x>1998.||q.y<932.||q.y>1530.)return base;
  // A train clears the far abutment before the next one enters.
  float k=mod(t+13.8+4.2*step(.9,night),23.7);
  float head=mix(-110.,2750.,k/12.35);
  float way=mod(floor((t+13.8+4.2*step(.9,night))/23.7),2.)*2.-1.;
  float dx=way<0.?head-q.x:head+q.x-1910.;
  float end=ramp(1972.,1828.,q.x);
  float coverage=ramp(-2.,2.,dx)*ramp(603.,598.,dx)*end;
  float cabin=mod(dx,200.);
  vec3 lamp=vec3(1.,.648,.237);
  if(q.y<1025.){
    float beam=0.;
    // Recover the steel work in front of the windows, including the diagonals.
    float h=(q.y-916.)/108.;
    const float top[7]=float[7](117.,318.,527.,709.,875.,1047.,1225.);
    const float low[8]=float[8](26.,222.,435.,611.,783.,959.,1137.,1305.);
    for(int j=0;j<7;j++){
      float distance=min(abs(q.x-mix(top[j],low[j],h)),abs(q.x-mix(top[j],low[j+1],h)));
      beam=max(beam,barMask(distance,3.93,.51*aa));
      beam=max(beam,barMask(q.x-top[j],2.1,.52*aa));
      beam=max(beam,barMask(q.x-low[j],1.85,.52*aa));
    }
    float strip=ramp(756.,798.,q.x)*ramp(1280.,1256.,q.x)*ramp(944.,973.,q.y)*ramp(1022.,1015.,q.y);
    float windows=step(.963,hash(floor(q/vec2(9.,6.))))*.46;
    float block=hash(vec2(floor(q.x*.025),5.76));
    float street=ramp(1003.-42.*block,1006.-42.*block,q.y);
    vec3 distant=mix(vec3(.452,.401,.492),vec3(.224,.206,.368),night);
    distant=mix(distant,mix(vec3(.307,.31,.465),vec3(.14,.162,.31),night),street*.63);
    windows*=street;
    distant+=.042*(fb(q*.018)-.52)+.02*(grain()-.5);
    base=mix(base,distant+windows*lamp,strip);
    vec2 loc=vec2(cabin/200.,(1021.-q.y)/50.);
    vec4 coach=textureGrad(transit,loc,vec2(aa/200.,0.),vec2(0.,aa/50.));
    vec3 body=mix(coach.rgb*vec3(.9,.815,.828),coach.rgb*vec3(.48,.54,.8),night);
    body=mix(body,coach.rgb*ramp(.0,.5,coach.r),ramp(.41,.61,coach.g));
    float glint=exp(-sq((dx-6.)/12.)-sq((q.y-1000.)/5.));
    body+=glint*lamp;
    base=mix(base,body,coach.a*coverage*ramp(1017.,1013.,q.y)*ramp(969.,973.,q.y));
    float fence=barMask(q.y-1016.,1.6,aa*.63)*ramp(1306.,1289.,q.x);
    base=mix(base,mix(vec3(.091,.166,.252),vec3(.034,.066,.158),night),
             max(beam,fence)*max(strip,coverage*barMask(q.y-994.,23.,aa)));
  }
  if(q.y>1110.){
    float d=(q.y-1110.)*.00239;
    // Remove the stationary band of amber underneath the old painted coach.
    float old=ramp(755.,859.,q.x)*ramp(1321.,1221.,q.x)*ramp(.921,.215,d);
    float amber=ramp(-.04,.193,base.r-base.b);
    base=mix(base,mix(vec3(.217,.292,.44),vec3(.064,.136,.301),night),
             old*amber*.938);
    float waterX=dx+wave*(72.+d*231.);
    float shine=ramp(-6.,16.,waterX)*ramp(617.,588.,waterX)*ramp(1.,.03,d)*end;
    float panes=barMask(mod(waterX,18.)-9.,6.,2.)*ramp(-.092,.38,wave);
    float glimmer=ramp(.369,.796,n(vec2(q.x*.012,q.y*.245-t*1.742)));
    base+=lamp*shine*(.027+.53*panes+.226*glimmer)*ramp(.041,.11,d);
  }
  return base;
}
vec3 road(vec2 uv,vec3 base,float wave){
  vec2 p=vec2(uv.x*1050.,(1.-uv.y)*446.);
  float leg=floor((t+16.)/18.5),k=mod(t+16.,18.5);
  float phase=k/(10.7+.96*sin(leg*7.4));
  float dir=mod(leg,2.)>.1?-1.:1.;
  float tx=mix(223.,1146.,dir>0.?phase:1.-phase);
  float size=mix(78.,37.,smoothstep(272.,1070.,tx));
  float lit=ramp(328.,376.,tx)*ramp(1050.,848.,tx);
  if(lit<=0.)return base;
  float y=256.4+max(0.,p.x-444.)*.037;
  float x=(p.x-tx)*dir;
  float lamp=tx+size*.431*dir;
  vec3 tungsten=vec3(1.,.677,.269);
  if(p.y>298.){
    float z=p.y-298.;
    float band=exp(-sq((p.x-lamp+wave*z*.28)/(5.+z*.058)));
    base+=tungsten*(.054+.449*ramp(-.08,.42,wave))*band*lit*exp(-.023*z);
    return base;
  }
  float pier=ramp(335.,343.,p.x);
  float leaf=step(.276,base.r)*ramp(.214,.058,abs(base.r-base.g))*
    max(barMask(p.x-436.,73.,13.),barMask(p.x-865.,47.,6.));
  float cover=pier*ramp(.72,-.48,p.y-y)*(1.-leaf*.89)*lit;
  vec2 q=vec2(x/size+.5,(y+size*.079-p.y)/(size*.40));
  vec4 taxi=texture2D(transit,clamp(q,0.,1.));
  float headlights=(q.x-.932)*3.1;
  float d=length(vec2(headlights,(q.y-.42)*1.56));
  float beam=ramp(.02,.324,headlights)*ramp(2.1,.04,headlights)*exp(-sq((q.y-.4)*7.));
  vec3 tail=vec3(.99,.119,.038)*exp(-length((q-vec2(.04,.42))*vec2(14.,6.)));
  vec3 color=mix(taxi.rgb,vec3(.22,.389,.364),.27+.21*ramp(570.,976.,tx));
  base=mix(base,color,cover*taxi.a);
  return base+cover*(tungsten*(.144*beam+.56*exp(-5.64*d))+.528*tail);
}`
