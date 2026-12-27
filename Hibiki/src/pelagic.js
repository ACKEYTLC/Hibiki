import * as T from 'three'
import {World,common,random} from './stage'
import {dust} from './studies'

// A bell, the four folded feeding arms, and the peripheral filaments all
// share the same moving ring. Parameters describe a continuous surface.
function jelly(detail){
  const coords=[],indices=[]
  function patch(kind,key,N,M){
    const base=coords.length/4
    for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){
      coords.push(i/N,j/M,kind,key)
      if(i&&j){
        const k=base+i*(M+1)+j
        indices.push(k-M-2,k-1,k,k-M-2,k,k-M-1)
      }
    }
  }
  patch(0,0,detail?72:28,detail?256:96)
  for(let j=0;j<4;j++)patch(1,j,detail?126:58,detail?16:6)
  for(let j=0;j<8;j++)patch(2,j,detail?66:36,detail?8:5)
  const total=detail?40:19
  for(let j=0;j<total;j++)patch(3,j/total,detail?128:54,1)
  const g=new T.BufferGeometry()
  g.setAttribute('coord',new T.Float32BufferAttribute(coords,4))
  g.setIndex(indices)
  return g
}

const animate=`
  attribute vec4 coord;
  uniform float t,flow,body,pressure,phraseLevel,offset,weight;
  varying vec2 v;
  varying float facing,pulse,kind,light,randomness;
  const float TAU=6.283185;
  vec3 hood(float u,float angle,float k){
    float bell=u*1.816;
    float stroke=.5+.5*cos(k-.77*u);
    float r=sin(bell)*(1.-.163*stroke*u*u+.031*body);
    r*=1.+.023*cos(angle*8.+u)-.035*pow(u,6.)*cos(angle*32.+.57*k);
    float height=(.71+.194*stroke+.071*phraseLevel)*cos(bell);
    height+=.052*sin(k+angle*4.)*u+.041*cos(angle*16.)*pow(u,6.);
    return vec3(r*cos(angle),height+.139,r*sin(angle));
  }
  void main(){
    v=coord.xy;
    float u=v.x,w=v.y*2.-1.,key=coord.w;
    float speed=flow*1.43+offset;
    float theta=v.y*TAU;
    float k=speed+pressure*.22+weight*.113;
    vec3 p;
    float seed=fract(sin(key*117.25+offset)*536.8);
    kind=coord.z;randomness=seed;
    facing=.5;
    pulse=.5+.5*cos(k-3.21*u);
    light=1.;
    if(kind==0.){
      p=hood(u,theta,k);
      vec3 du=hood(u+.002,theta,k)-hood(u-.002,theta,k);
      vec3 dv=hood(max(.004,u),theta+.001,k)-hood(max(.004,u),theta-.001,k);
      vec3 norm=normalize(normalMatrix*cross(dv,du));
      facing=abs(norm.z);
      light=.63+.37*dot(norm,vec3(-.57,.66,.39));
    }else if(kind==2.){
      float a=key*TAU/8.;
      float l=.271+.321*sin(u*3.14159);
      float ang=a+.239*w*sin(u*3.14159);
      p=vec3(l*cos(ang),.594-u*.753+.074*sin(k+3.4*u),l*sin(ang));
      facing=abs(w);
    }else{
      float a=kind==1.?key*1.57079:key*TAU;
      float len=kind==1.?1.814+.648*seed:1.047+2.67*seed;
      float s=u*len;
      float phi=k-s*1.86;
      float undulate=sin(s*4.37-speed+key*3.);
      float fall=1.-exp(-1.83*s);
      vec3 origin=hood(1.,a,k);
      if(kind==1.){
        float twist=a+u*8.83+.481*sin(speed*.437+2.*u);
        float breadth=(.087+.098*sin(3.01*u))*(1.-pow(u,3.));
        float fringe=sin(s*33.+w*1.65+phi)+.54*sin(s*59.-speed+w*2.41);
        float radius=.18+.097*undulate+w*breadth*(1.+.234*fringe);
        p=vec3(cos(twist)*radius,.253-s+fringe*.065*w*w,sin(twist)*radius);
        p.x+=.14*sin(s*4.+a)*fall;
      }else{
        float az=a+.136*fall*sin(s*2.1+speed*.507);
        float flare=.61+seed*.348;
        float r=mix(length(origin.xz),flare,fall)+fall*.131*sin(phi*1.37+a);
        p=vec3(r*cos(az),origin.y-s,r*sin(az));
        // Keep the silk camera-facing even when the bell rolls.
        float width=(.0018+.0042*seed+.0014*sin(7.14*s+phi))*(1.-.737*u);
        p+=vec3(modelViewMatrix[0].x,modelViewMatrix[1].x,modelViewMatrix[2].x)*width*w;
      }
      p.x+=fall*(.149*cos(s*3.2-.79*speed)+.061*undulate+.281*sin(.377*speed+s*1.2));
      p.z+=fall*.171*sin(s*1.77-speed*.542);
      p.y+=fall*(.072*sin(phi*1.6)-.058*pressure);
      pulse=pow(.5+.5*sin(s*5.7-speed*2.42+seed*4.),4.);
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`

const dye=`
  varying float facing,pulse,kind,light,randomness;
  uniform float offset,opacity;
  void main(){
    // An MSAA edge can cover samples without covering the pixel centre.
    // A sub-pixel silk must not extrapolate to a negative HDR contribution.
    float u=sat(v.x);
    float a=fract(v.y)*6.283185;
    float w=sat(abs(v.y-.5)*2.);
    float flash=sat(pulse);
    vec3 coral=vec3(1.,.228,.109);
    vec3 gold=vec3(1.,.614,.194);
    vec3 blue=vec3(.104,.739,.963);
    vec3 frost=vec3(.752,.947,1.);
    vec3 c;
    if(kind==0.){
      vec2 uv=vec2(cos(a),sin(a))*u;
      float rim=pow(1.-facing,3.4);
      float frill=pow(u,15.);
      float wave=fb(uv*9.+vec2(.04*flow,0.));
      float tilt=a*8.+.49*sin(u*6.3+flow*.252)+.89*wave;
      float branches=cos(tilt*4.+.67*sin(tilt+u*8.)+.42*wave);
      float thread=ramp(.775,1.,branches)*ramp(.13,.84,u);
      float rib=pow(.5+.5*cos(tilt),23.);
      float stars=ramp(.83,.992,n(uv*78.))*(.42+.58*wave);
      float ring=ramp(.949,.983,u);
      float edge=exp(-sq((u-.94-.018*cos(a*32.))*92.));
      float line=exp(-sq((u-.82-.05*cos(a*8.))*64.));
      float lace=pow(.5+.5*cos(tilt*4.),7.)*frill;
      float heart=exp(-sq((u-.33)*3.1));
      float shine=.44+.311*light+.23*pulse+.39*pressure;
      c=mix(coral,blue,ramp(.33,.91,u-.12*wave))*(.088+.192*wave+.141*heart);
      c+=mix(coral,gold,rib)*(.141+.72*rib+.27*thread)*(heart+.16);
      c+=mix(coral,blue,smoothstep(.21,.81,u))*(.54*rim+.211*thread+.24*frill);
      c+=mix(gold,frost,u)*(stars*.96+.226*edge+.132*line+.68*lace+.47*ring+.54*rim*rim);
      c*=shine*(.76+.315*light);
    }else if(kind==1.){
      float lace=pow(.5+.5*cos(w*12.+9.*u),9.);
      c=mix(coral,mix(blue,frost,pulse),u)*
          (.153+.261*pulse+.31*pow(w,3.)+.21*lace)*ramp(1.,.48,u);
    }else if(kind==2.){
      c=mix(gold,coral,u)*(.224+.678*pow(w,4.)+.372*inflection)*sin(u*3.14159);
    }else{
      float bead=pow(.5+.5*cos(236.*u+randomness*11.),7.);
      c=mix(blue,mix(coral,gold,randomness),ramp(.39,.85,randomness));
      c*=(.448+.536*flash+.42*bead+.3*glint)*(1.-.74*w)*ramp(1.,.26,u);
      c+=frost*.463*bead*flash*ramp(.96,.32,u);
    }
    if(offset>0.)c=mix(c,c.bgr,.5+.4*sin(offset));
    gl_FragColor=vec4(clamp(c*opacity,0.,2.1),1.);
  }`

export function breath(){
  const {sin,cos}=Math
  const w=new World('breath')
  w.screen(`
    void main(){
      vec2 p=center();
      vec2 q=p-vec2(-.39,.744);
      float r=length(q);
      float a=atan(q.x,-q.y);
      float haze=fb(vec2(p.x*2.81,p.y*2.3)+flow*.033);
      float ray=n(vec2(a*6.3+flow*.054,1.34));
      float shaft=n(vec2(a*31.+flow*.039+haze*.13,flow*.079));
      float glow=exp(-r*2.75)*(.56+.3*pressure+.12*brilliance);
      vec3 c=mix(vec3(.007,.029,.106),vec3(.026,.356,.427),sat((p.y+.67)*(.11+haze*.69)));
      vec3 cyan=vec3(.165,.826,1.);
      c+=cyan*(.72+.791*ray+.891*shaft*ray)*glow;
      float depth=1./max(.14,.64-p.y);
      vec2 caustic=vec2(p.x*5.1*depth,depth*3.1);
      float shine=fb(caustic-vec2(.29,.21)*flow);
      c+=cyan*sq(ramp(.48,.756,shine))*ramp(.22,.59,p.y)*(.14+.22*ray);
      c+=vec3(.15,.032,.081)*exp(-length(p-vec2(.22,-.21))*3.1);
      c*=1.-.341*dot(p,p);
      gl_FragColor=vec4(c,1.);
    }`)
  const models=[jelly(true),jelly(false)]
  // ordered by optical depth, scale measured in chamber heights
  const group=[
    [.292,.223,.04,.611,-.477,1.],
    [-1.34,-.032,-.81,.343,.44,.517],
    [1.76,-.113,-1.27,.232,.39,.371],
    [-.87,.679,-1.16,.176,-.24,.343],
    [-.722,-.84,-1.48,.153,-.26,.244],
    [1.4,.861,-.96,.104,.53,.257],
    [-1.81,.58,-1.54,.126,.24,.276],
    [2.08,.318,-1.731,.124,.37,.271]
  ]
  const r=random(987)
  group.forEach(([x,y,z,size,tilt,value],i)=>{
    let offset=i*4.622
    const mat=new T.ShaderMaterial({
      vertexShader:animate,fragmentShader:common+dye,
      uniforms:{...w.u,offset:{value:offset},opacity:{value:value}},
      blending:T.AdditiveBlending,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,
      forceSinglePass:true
    })
    const m=w.add(new T.Mesh(models[i?1:0],mat))
    m.frustumCulled=false
    const sway=.146+.05*r()
    w.during(f=>{
      const fit=Math.min(1,.89*f.ratio+.176)
      const t=f.flow
      const k=t*1.43+offset
      const swim=.13*sin(t*.158+offset)+.046*sin(k-.47)
      const reach=Math.min(f.ratio/1.53,1)
      m.position.set((x+.144*cos(t*.211+offset)+.144*f.x)*reach,
        y+swim*size+.059*f.y+.054*sin(t*.163+offset)-(i?0:.077),z+.21*cos(t*.193+offset))
      m.scale.setScalar(size*fit*(.993+.092*sin(.168*t+offset)+.097*f.phraseLevel))
      m.rotation.set(-.26+.188*cos(.329*t+offset)+.199*f.y,.157*t+offset,tilt+.202*sin(t*sway+offset)+f.x*.158,'ZXY')
    })
  })
  dust(w,778,'.58,.866,.982')
  w.through(`
    void main(){
      vec3 c=texture2D(frameTex,v).rgb,halo=vec3(0.);
      vec2 px=vec2(1./ratio,1.)*.00149;
      for(int i=0;i<12;i++){
        float a=2.39996*float(i);
        vec2 d=px*vec2(cos(a),sin(a))*(1.+.093*sq(float(i)));
        vec3 glow=max(vec3(0.),texture2D(frameTex,v+d).rgb);
        halo+=max(vec3(0.),glow-.278);
      }
      c+=halo*.031;
      c=(1.-exp(-1.29*c));
      gl_FragColor=vec4(finish(c,.029),1.);
    }`,{},{hdr:true,samples:4})
  return w
}

