import {traffic,vehicle} from './street'
import * as T from 'three'
import {World,art,random,surfaceLayer} from './stage'

export async function stars(){
  const world=new World('stars'),a=await art('/art/roofs.png')
  const nodes=Array.from({length:8},()=>new T.Vector3())
  world.screen(`uniform sampler2D town;uniform vec3 nodes[8];
    float shine(vec2 d){
      float r=length(d);
      return .96*exp(-r*212.)+.31*exp(-r*37.)+.38*exp(-min(abs(d.x),abs(d.y))*2125.-r*52.);
    }
    void main(){
      vec2 uv=(fit(1.779)-.5)*(.94+.037*progress)+.5+pointer*.019;
      vec2 p=center();
      vec3 c=texture2D(town,uv).rgb;
      float sky=ramp(.304,.4,uv.y);
      vec2 g=p*74.;
      vec2 id=floor(g);
      float seed=hash(id);
      vec2 d=fract(g)-.5+vec2(hash(id+11.),hash(id+63.))*.62-.31;
      float twinkle=.61+.39*sin(seed*145.+t*1.54);
      float little=ramp(.83,1.,seed)*ramp(.105,.0,length(d))*twinkle;
      vec3 star=vec3(1.,.871,.61);
      c+=star*little*sky+star*max(0.,c.r-.61)*(.19+.26*wind);
      vec2 prev=nodes[0].xy;
      float age=nodes[0].z;
      for(int i=0;i<8;i++){
        vec3 pt=nodes[i];
        float k=exp(-pt.z*.38)*ramp(-.024,.126,pt.z);
        c+=star*shine(p-pt.xy)*k*1.34;
        vec2 diff=pt.xy-prev;
        float u=sat(dot(p-prev,diff)/max(.00001,dot(diff,diff)));
        float line=length(p-prev-u*diff);
        float draw=ramp(.0,.437,age);
        float stroke=ramp(1.-draw-.03,1.-draw+.03,u);
        c+=star*ramp(.00113,.00015,line)*k*.54*stroke;
        if(i>0&&age<.47){
          vec2 tip=prev+diff*(1.-draw);
          c+=star*shine(p-tip)*ramp(.46,.32,age)*ramp(.0,.066,age)*.63;
        }
        age=pt.z;
        prev=pt.xy;
      }
      gl_FragColor=vec4(finish(c,.021),1.);
    }`,{town:a,nodes})
  world.during(f=>{
    for(let i=0;i<8;i++){
      const k=Math.floor(f.noteIndex/2)*2-i*2
      nodes[i].set(Math.sin(123.45*k)*.33*f.ratio,.176+.186*Math.cos(k*124.57),f.t-(f.score.notes[k]??-55))
    }
  })
  return world
}
export {breath} from './pelagic'

// Dates are absolute score times. A falling willow can coexist with several
// subsequent shells. Nothing is recycled until the faintest residue has died.
function displayPlan(score,duration){
  const dates=[],r=random(1769),beats=score.beats
  const add=(t,x,y,size,style)=>{
    if(t<duration-8)dates.push({t,x,y,size,style,seed:r()*53})
  }
  let bar=0
  for(let i=score.barOffset||0;i<beats.length;i+=8){
    const t=beats[i]
    if(t<.65)continue
    if(bar&&t-dates.at(-1)?.t<1.27)continue
    const side=bar%2?1:-1
    add(t,side*(.038+r()*.11),.177+.077*r(),.223+r()*.067,bar%5)
    if(t+1.5<(beats[i+4]||0)){
      add(beats[i+4],-side*(.15+r()*.121),.1+.124*r(),.103+.095*r(),(bar+2)%5)
    }
    if(bar%4===2&&beats[i+5])add(beats[i+5],side*.319,.118,.126,1)
    bar++
  }
  return dates
}
const colors=[[1,.369,.074],[1,.154,.192],[.167,.81,.976],[1,.69,.29],[.813,.379,.973]]
export async function hanabi(){
  const w=new World('hanabi'),river=await art('/art/river.png')
  const light=surfaceLayer(w,{samples:0,depth:false,hdr:true})
  const origins=Array.from({length:8},()=>new T.Vector4())
  const palette=origins.map(()=>new T.Vector3())
  w.screen(`
    ${traffic}
    uniform sampler2D town,sky;
    uniform vec4 origins[8];uniform vec3 tones[8];
    void main(){
      vec2 uv=vec2((v.x-.5)*min(1.,ratio/1.778)+.5,v.y*.81+.163);
      float water=ramp(.406,.381,uv.y);
      vec2 grid=vec2(uv.x*84.+flow*.29,uv.y*308.-flow*1.1);
      float waves=(n(grid)+.55*n(grid*2.+t*.23)-.775)*water;
      vec3 paint=textureGrad(town,uv+vec2(.008,.006)*waves,dFdx(uv),dFdy(uv)).rgb;
      float lit=ramp(.595,.916,paint.r)*ramp(.554,.498,uv.y);
      vec3 c=paint*vec3(.42,.494,.706)+vec3(.003,.008,.034);
      c=mix(c,vec3(1.,.59,.19),lit*.882);
      float dusk=ramp(.656,.406,uv.y);
      c*=.843+.134*dusk;
      c=express(uv,c,waves,1.);
      float low=ramp(.125,.465,uv.y);
      float depth=clamp((.3-v.y)*3.33,0.,1.);
      vec2 mirror=vec2(v.x+(waves*.105+(n(grid*.49)-.5)*.046)*(.3+depth)/ratio,
                        .298+depth*.63+waves*.152);
      vec2 q=mix(v,mirror,water);
      vec2 p=(q-.5)*vec2(ratio,1.);
      float haze=fb(p*6.-vec2(.074,.043)*t);
      float cloud=fb(p*17.-vec2(.207,.152)*t+1.93*haze);
      vec3 afterglow=vec3(0.);
      for(int i=0;i<8;i++){
        vec4 o=origins[i];float age=o.z;
        if(age<0.||age>6.65)continue;
        vec2 d=p-o.xy;
        float r=length(d);
        float radius=o.w*(1.-exp(-age*1.87));
        float energy=ramp(0.,.054,age)*exp(-age*.74);
        float flash=exp(-r*14.-age*4.)*ramp(.0,.047,age);
        d-=vec2(.002*sin(o.x*7.),.023)*age;
        float smoke=ramp(radius*1.42+.17,radius*.31,length(d)+.26*(haze-.5));
        float linger=ramp(.04,.77,age)*ramp(6.54,1.31,age);
        afterglow+=mix(tones[i],vec3(1.,.81,.68),.28)*
            (flash*.83+energy*exp(-r*4.3)*.48+smoke*cloud*cloud*(energy*.62+linger*.148));
      }
      vec2 px=vec2(1.26/resolution.x,1.26/resolution.y);
      vec3 energy=texture2D(sky,q).rgb;
      vec3 glow=vec3(0.);
      for(int i=0;i<6;i++){
        float a=float(i)*2.39996;
        vec2 delta=vec2(cos(a),sin(a))*px*(1.+.54*float(i));
        glow+=texture2D(sky,q+delta).rgb;
      }
      vec3 fire=energy+.134*glow+afterglow;
      float houses=ramp(.412,.485,uv.y)*(.22+.78*ramp(.184,.402,paint.b+paint.r*.76));
      float fade=mix(max(houses,ramp(.54,.63,uv.y)),(.48+.5*n(grid))*ramp(1.15,.26,depth),water);
      c+=vec3(.033,.038,.056)*haze*low;
      c+=(1.-c*.68)*(1.-exp(-fire*fade*1.49));
      gl_FragColor=vec4(finish(c,.012),1.);
    }`,{transit:vehicle(w),town:river,sky:light.map,origins,tones:palette})
  const rand=random(72),samples=[],prop=[]
  // Spherical shells, an inner core and a climbing fuse. Each luminous head
  // trails a series of progressively older, thinner samples of its trajectory.
  for(let i=0;i<180;i++){
    const angle=i*2.399963+rand()*.074,z=2*rand()-1
    const r=Math.sqrt(1-z*z)*(i<42?.39+.093*rand():.846+.16*rand())
    const life=rand(),mass=rand()
    for(const sign of [-1,1])for(let j=0;j<70;j++){
      samples.push(sign*r*Math.cos(angle),sign*r*Math.sin(angle),life)
      prop.push(j/70,mass,rand())
    }
  }
  for(let i=0;i<92;i++){samples.push(0,0,0);prop.push(i/92,-1,rand())}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(samples,3))
  g.setAttribute('param',new T.Float32BufferAttribute(prop,3))
  const pool=origins.map((o,i)=>{
    const m=new T.ShaderMaterial({uniforms:{...w.u,origin:{value:o},tint:{value:palette[i]},seed:{value:0},style:{value:0}},
      transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`uniform float ratio,seed,style;uniform vec2 resolution;
        uniform vec4 origin;uniform vec3 tint;attribute vec3 param;
        varying vec4 col;
        void main(){
          float age=origin.z,tail=param.x,mass=param.y;
          float head=exp(-tail*24.);
          float willow=float(style==0.||style==3.);
          float u=age-tail*(.49+.62*willow+.28*position.z);
          float time=max(u,0.);
          float life=1.47+position.z*1.73+willow*1.07;
          float spin=seed*.51;
          vec2 dir=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*position.xy;
          vec2 p=origin.xy+dir*origin.w*(1.-exp(-time*1.94));
          // Integrate vertical drag to a finite terminal speed. Diametrically
          // paired stars share a mass and a burn time, even in the last seconds.
          p.y-=(.062+.039*mass)*(time-(1.-exp(-.74*time))/.74);
          p.x+=.0034*dir.x*sin(time*4.+mass*33.)*time;
          p.x+=.0017*sin(seed*7.)*time;
          float visibility=smoothstep(0.,.107,u)*(1.-smoothstep(life*.43,life,time));
          visibility*=1.-smoothstep(life,life+1.08,age);
          float sparkle=mix(.74+.25*cos(position.z*75.+time*8.),.31+.69*param.z,tail);
          float power=(.405+1.34*head)*sparkle*visibility*(1.-tail);
          float size=(2.56+1.61*mass+1.78*head)*(1.-.47*tail);
          vec3 color=mix(tint,vec3(1.,.824,.54),.43*head+.126*tail);
          if(length(position.xy)<.49)color=mix(vec3(1.,.872,.521),tint,head);
          if(mass<0.){
            float s=age-tail*.45;
            float k=clamp(1.+s/.974,0.,1.);
            p=mix(vec2(origin.x-.011*sin(seed),-.197),origin.xy,1.-pow(1.-k,1.62));
            p.x+=.0021*sin(s*29.);
            power=(.138+head)*smoothstep(-.98,-.72,s)*(1.-smoothstep(-.041,.093,s))*(1.-tail);
            size=3.1+4.9*head+.78*param.z;color=vec3(1.,.61,.203);
          }
          power*=smoothstep(-.112,.043,p.y)*(1.-.34*smoothstep(1.42,3.5,age));
          gl_Position=vec4(2.*p.x/ratio,p.y*2.,0.,1.);
          gl_PointSize=max(1.,size*resolution.y/942.);
          col=vec4(color,power);
        }`,
      fragmentShader:`varying vec4 col;void main(){
        vec2 p=gl_PointCoord-.5;float r=dot(p,p);
        gl_FragColor=vec4(col.rgb,col.a*(exp(-r*19.)+.067*exp(-r*6.)));
      }`})
    const points=light.add(new T.Points(g,m));points.frustumCulled=false
    return points
  })
  let score,events=[]
  w.during(f=>{
    if(score!==f.score){score=f.score;events=displayPlan(score,f.track.duration)}
    const active=events.filter(d=>f.t-d.t>=-1&&f.t-d.t<6.7)
    pool.forEach((p,i)=>{
      const d=active[i]
      p.visible=!!d
      if(!d){origins[i].z=-100;return}
      origins[i].set(d.x*f.ratio,d.y,f.t-d.t,d.size*Math.min(1,f.ratio*1.31))
      palette[i].fromArray(colors[d.style])
      p.material.uniforms.seed.value=d.seed
      p.material.uniforms.style.value=d.style
    })
  })
  return w
}
