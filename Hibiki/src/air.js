import {dust} from './studies'
import * as T from 'three'
import {World,random,art,surfaceLayer} from './stage'
// A repeating three-dimensional noise lattice, sampled in world coordinates.
let lattice
function noise(){
  if(lattice)return lattice
  const r=random(811)
  const data=new Uint8Array(128**3)
  for(let i=0;i<data.length;i++)data[i]=r()*256
  lattice=new T.Data3DTexture(data,128,128,128)
  lattice.format=T.RedFormat
  lattice.minFilter=lattice.magFilter=T.LinearFilter
  lattice.wrapS=lattice.wrapT=lattice.wrapR=T.RepeatWrapping
  lattice.needsUpdate=true
  return lattice
}

// A low afternoon flight over the Izu coast. The distant bank and the
// fishing village are separate views, joined inside the actual cloud volume.
const {sin,cos}=Math
function swallows(w){
  const rnd=random(293),material=new T.MeshBasicMaterial({color:0x253f51,side:T.DoubleSide})
  const wing=new T.BufferGeometry()
  wing.setAttribute('position',new T.Float32BufferAttribute([
    0,.04,0,.48,.23,.05,1,.054,0,.5,.097,.08,.08,-.071,.02,
    .021,.083,.064,0,-.12,0,-.08,-.26,-.11,.074,-.223,-.096
  ],3))
  wing.setIndex([0,1,3,0,3,4,3,1,2,5,4,6,5,6,0,6,4,8,0,6,7])
  for(let i=0;i<11;i++){
    const root=w.add(new T.Group())
    const l=new T.Mesh(wing,material),r=new T.Mesh(wing,material)
    l.scale.x=-1;root.add(l,r)
    const u=rnd(),offset=rnd()*10,span=rnd(),y=rnd()
    root.scale.setScalar(.018+.022*span*span)
    w.during(f=>{
      const time=f.flow+offset*.11,arc=(time/31+u*.14+.41)%1
      const distance=1.7+u*4.3+1.18*cos(time*.169+offset)
      const x=(arc-.5)*2.98*f.ratio
      const h=.053+.147*sin(time*.283)+.13*y+.024*sin(offset+time*.81)
      const spread=sin(time*6.44+offset)*(.14+.53*Math.max(0,cos(time*1.2+offset)))
      root.position.set(x*(1+distance*.25),h*(1+distance*.25),-distance)
      root.rotation.set(.364,.253,-.141+.27*cos(.641*time+offset))
      l.rotation.z=-spread;r.rotation.z=spread
      root.visible=w.front.value<.32
    })
  }
}
export async function cloudscape(){
  const w=new World('clouds')
  const [plate,land]=await Promise.all([art('/art/stratos.png'),art('/art/bay.png')])
  const fog=surfaceLayer(w,{samples:0,depth:false,scale:.678})
  fog.u=w.u
  const mist=fog.screen(`
    uniform highp sampler3D field;
    uniform float tunnel,port,flight;
    float puff(vec3 p){return textureLod(field,p/128.,0.).x;}
    float density(vec3 q){
      return .448*puff(q)+.262*puff(q*2.076)+.148*puff(q*4.21)+.081*puff(q*8.87)+.043*puff(q*17.52)+.018*puff(q*36.74);
    }
    void main(){
      vec2 p=center();
      float angle=.029*sin(.123*flow)-.048*tunnel;
      p=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p;
      float sky=p.y+.37+.27*port-.784*tunnel;
      if(sky>.599+abs(p.x)*.15){gl_FragColor=vec4(0.);return;}
      vec3 ray=normalize(vec3(p,1.08));
      vec3 lamp=normalize(vec3(-.81,.47,.39));
      vec3 rgb=vec3(0.);
      float tr=1.;
      for(int i=0;i<22;i++){
        float d=.334+float(i)*.128;
        vec3 q=ray*d;
        float surface=q.y+1.113+.229*port-.202*abs(q.x)-1.473*tunnel+.12*sin(flow*.222);
        if(surface<1.06){
          q+=vec3(.037*flow,0.,flight);
          q*=vec3(1.52,2.54,1.28);
          float vapour=density(q);
          float k=(vapour-.449)*2.269-surface;
          if(k>-.046){
            float shade=density(q+lamp*.532);
            float sun=ramp(-.213,.193,vapour-shade+.132-.24*k);
            vec3 light=mix(vec3(.286,.397,.569),vec3(1.05,.835,.673),sun);
            light+=vec3(.173,.137,.086)*ramp(.26,-.04,k);
            light=mix(light,vec3(.955,.794,.712),ramp(1.1,3.2,d)*.379);
            float cov=ramp(-.051,.312,k)*.462;
            rgb+=light*tr*cov;
            tr*=1.-cov;
            if(tr<.008)break;
          }
        }
      }
      gl_FragColor=vec4(rgb,1.-tr);
    }`,{field:noise(),tunnel:0,port:0,flight:0})
  const sky=w.screen(`
    uniform sampler2D deck,bay,vapour;
    uniform float port,flight,tunnel,evening;
    void main(){
      vec2 q=fit(1.777)-.5;
      float wobble=.01*sin(flow*.18)+.007*pointer.x;
      q=mat2(1.,wobble,-wobble,1.)*q;
      vec2 uv=q*(.87+.042*sin(.083*flow))+.5+vec2(.024*sin(flow*.065),.014*cos(flow*.133))+pointer*.026;
      vec3 c=texture2D(deck,uv).rgb;
      vec2 beach=(uv-.5)*(.945+.05*evening)+.5+vec2(.027*cos(flow*.04),.014*(1.-port));
      vec3 coast=texture2D(bay,beach).rgb;
      vec2 r=vec2(beach.x*110.,beach.y*417.-flow*1.11);
      float wave=n(r)-.5+.56*(n(1.711*r+vec2(flow*.45,-flow*.41))-.5);
      float glow=exp(-sq((beach.x-.228)*10.));
      float water=ramp(.721,.679,beach.y)*ramp(.57,.282,beach.x)*ramp(.33,.54,coast.b);
      coast=mix(coast,texture2D(bay,beach+vec2(.0031,.0024)*wave).rgb,water*.71);
      coast+=vec3(1.,.695,.357)*glow*water*ramp(.257,.587,wave)*(.374+.33*shimmer);
      c=mix(c,coast,port);
      vec2 sun=mix(uv-vec2(.1288,.607),beach-vec2(.226,.781),port)*vec2(1.777,1.);
      float angle=atan(sun.y,sun.x);
      float shafts=n(vec2(angle*13.+flow*.067,3.8))*n(vec2(angle*5.-flow*.029,1.1));
      c+=vec3(1.,.788,.537)*exp(-length(sun)*3.2)*(.176+.168*shafts+.119*pressure);
      vec4 near=texture2D(vapour,v);
      c=c*(1.-near.a)+near.rgb;
      c=mix(c,vec3(1.,.891,.791),ramp(.59,1.,tunnel)*.26);
      vec3 night=c*vec3(.414,.487,.689)+vec3(.019,.028,.082);
      float village=ramp(.449,.247,beach.y)*ramp(.47,.81,beach.x);
      float windows=ramp(.693,.864,coast.r)*ramp(.52,.801,n(beach*vec2(421.,239.)));
      night+=vec3(.926,.478,.147)*(village*windows+.456*glow*ramp(.321,.751,coast.r));
      c=mix(c,night,evening*.932);
      gl_FragColor=vec4(finish(c,.023),1.);
    }`,{deck:plate,bay:land,vapour:fog.map,tunnel:0,port:0,flight:0,evening:0})
  w.front=sky.tunnel
  w.during(f=>{
    const clock=f.track?.id==='metaphor-04'?f.t:f.progress*206
    const k=T.MathUtils.smootherstep
    const cross=k(clock,86.2,90.93)
    const cloud=k(clock,82,88.44)-k(clock,88.44,95.32)
    sky.port.value=mist.port.value=cross
    sky.tunnel.value=mist.tunnel.value=cloud
    sky.evening.value=k(f.progress,.687,.993)
    sky.flight.value=mist.flight.value=.094*f.flow+2.457*k(clock,79,98)
  })
  swallows(w)
  dust(w,129,'1.,.886,.654')
  return w
}
