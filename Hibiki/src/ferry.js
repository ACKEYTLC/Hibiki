import * as T from 'three'
import {TAU,mix,random} from './stage'

// A shallow river ferry in five strakes. Coordinates are in half hull lengths.
// Each batten, rail and rib has a physical profile that also appears in the water.
export function ferry(layer,world,chapter,twin){
  const points=[],pigment=[],roles=[],rand=random(280),swatches=new Map()
  function tri(a,b,c,col,role=0){
    if(!swatches.has(col))swatches.set(col,new T.Color('#'+col).convertLinearToSRGB().toArray())
    const rgb=swatches.get(col)
    points.push(...a,...b,...c)
    for(let j=0;j<3;j++){pigment.push(...rgb);roles.push(role)}
  }
  function quad(a,b,c,d,col,role){
    tri(a,b,c,col,role);tri(a,c,d,col,role)
  }
  function rod(a,b,r,col,end=r,n=6){
    const along=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const u=new T.Vector3(0,0,1)
    if(Math.abs(along.z)>.92)u.set(0,1,0)
    u.cross(along).normalize()
    const v=new T.Vector3().crossVectors(along,u)
    const ring=(p,r,i)=>p.map((x,j)=>x+r*(u.getComponent(j)*Math.cos(TAU*i/n)+v.getComponent(j)*Math.sin(TAU*i/n)))
    for(let i=0;i<n;i++)quad(ring(a,r,i),ring(a,r,i+1),ring(b,end,i+1),ring(b,end,i),col)
  }
  function lamp(x,y,z,r){
    const at=(i,j)=>[x+r*Math.sin(i*TAU/24)*Math.sin(j*TAU/16),y+r*1.21*Math.cos(i*TAU/24),z+r*Math.sin(i*TAU/24)*Math.cos(j*TAU/16)]
    for(let i=2;i<10;i++)for(let j=0;j<16;j++)
      quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),'ff6930',2)
    for(let s of [-1,1])rod([x,y+s*r,z],[x,y+s*1.24*r,z],.43*r,'241820')
  }
  const ink='272334',cedar='74402b',honey='eca651'
  const hull=(x,s,k)=>{
    const lift=(.135+.074*x)*x*x*x*x
    return [x*(.88+.12*k),-.106+k*.222+lift*(.45+.55*k),
      s*(.21+.063*k)*(1.-Math.pow(Math.abs(x),3.2))]
  }
  for(let s of [-1,1]){
    const bands=[0,.21,.31,.6,.65,.8,.94,1,1.075]
    const colors=[ink,cedar,twin?'b33423':'4f3840','bd6c3a',ink,twin?'ab2a1c':'824331',ink,'d99750']
    for(let j=0;j<44;j++){
      const x=j/22-1,next=(j+1)/22-1
      for(let i=0;i<colors.length;i++){
        const a=bands[i],b=bands[i+1]
        quad(hull(x,s,a),hull(x,s,b),hull(next,s,b),hull(next,s,a),colors[i])
      }
      if(s>0)quad(hull(x,1,1),hull(x,-1,1),hull(next,-1,1),hull(next,1,1),'523133')
    }
    for(let j=-4;j<5;j++){
      const x=j*.159
      rod(hull(x,s,.48),hull(x,s,1.12),.008,'321f21')
      if(j%2===0)rod(hull(x,s,1.12),hull(x,s,1.2),.012,'f5ba63')
    }
    for(let j=0;j<3;j++)rod([.5+j*.095,.144,-.16],[.5+j*.095,.144,.16],.013,cedar)
  }
  // A vermilion pennant carries through all six chapters.
  function banner(x,y,z){
    const q=(u,v)=>[x-u*.336,y-v*.094-.021*u+.026*Math.sin(u*5),z+.047*Math.cos(u*4)]
    for(let i=0;i<20;i++)for(let j=0;j<2;j++){
      const a=j*.17,b=j?1:.17
      quad(q(i/20,a),q(i/20,b),q((i+1)/20,b),q((i+1)/20,a),j?'c9361d':'ffb63b',4)
    }
  }
  if(chapter!==6){
    // Lantern-lit compartment with a cambered copper roof and a row of shoji.
    for(let s of [-1,1]){
      const z=s*.198
      for(let i=0;i<6;i++){
        const x=-.604+i*.161
        quad([x,.174,z],[x,.423,z],[x+.16,.423,z],[x+.16,.174,z],rand()>.52?'ffb65b':'ff8331',1)
        for(let j=0;j<3;j++){
          const a=x+j*.054
          rod([a,.145,z*1.039],[a,.44,z*1.039],j?.004:.013,j?cedar:ink)
        }
      }
      for(const y of [.153,.241,.365,.417])
        rod([-.62,y,z*1.04],[.38,y,z*1.04],y===.153?.028:.006,ink)
      for(let i=0;i<8;i++){
        const x=-.621+i*.127
        quad([x,.415,z*1.19],[x+.123,.415,z*1.19],[x+.121,.373,z*1.24],[x,.369,z*1.24],twin?'ae442c':'21374b')
      }
      const tile=(x,j)=>[x,.512-.074*(j/9)**2+.034*Math.pow((x+.13)/.61,4),s*.032*j]
      for(let j=0;j<9;j++)for(let i=0;i<18;i++){
        const x=-.723+i*.066,b=x+.066
        quad(tile(x,j),tile(x,j+1),tile(b,j+1),tile(b,j),j%2?'434354':'333443')
        if(j===8)rod(tile(x,9),tile(b,9),.011,honey)
      }
      for(let j=0;j<10;j++){
        const x=-.702+j*.129
        for(let i=0;i<9;i++)rod(tile(x,i),tile(x,i+1),.008,'62535c')
      }
      for(const x of [-.55,-.118,.3]){
        const lz=.316*s
        rod([x,.473,lz],[x,.365,lz],.006,ink)
        lamp(x,.312,lz,.052)
      }
      const x=s===1?.362:-.606
      quad([x,.13,-.2],[x,.13,.2],[x,.455,.2],[x,.455,-.2],cedar)
      for(let j=0;j<4;j++)rod([x,.179+.069*j,-.216],[x,.179+.069*j,.216],.014,ink)
      rod([x,.127,.204],[x,.467,.204],.019,ink)
      rod([x,.127,-.204],[x,.467,-.204],.019,ink)
    }
    rod([.595,.135,0],[.642,.696,0],.012,ink,.007)
    rod([.645,.647,0],[.897,.659,0],.01,cedar)
    rod([.641,.479,0],[.792,.646,0],.006,ink)
    rod([.83,.657,0],[.83,.56,0],.005,ink)
    lamp(.83,.479,0,.074)
    banner(.645,.688,0)
    rod([-.77,.18,.12],[-1.218,-.072,.312],.016,ink,.026)
    rod([-.77,.18,.12],[-.58,.28,.026],.012,cedar)
  }else{
    // Full batten sails, bowed in two directions, cut on a rising diagonal.
    for(let j=0;j<2;j++){
      const x=j?.574:-.089, h=j?.904:1.388
      rod([x,.132,0],[x,h,0],.018,ink,.01)
      for(const p of [[-.84,.19,.12],[.977,.298,.01]])rod(p,[x,h-.012,0],.0035,cedar)
      if(!j)banner(x,h,0)
      const sail=(u,v)=>[x-(j?.475:.945)*(.8-.39*v*v+.17*Math.sin(v*Math.PI))*(u-.207)-.086*v,
        .219+v*(h-.398)+.072*u+.138*u*v,.093*Math.sin(u*Math.PI)+.043*Math.sin(v*3.17)]
      for(let row=0;row<7;row++)for(let i=0;i<16;i++){
        const a=i/16,b=(i+1)/16,c=row/7,d=(row+1)/7
        const color=twin?['bc3d27','e55222','fb6d27']:['f8cc87','fff2c6','ffdf97']
        quad(sail(a,c),sail(b,c),sail(b,d),sail(a,d),color[(row+j)%3],3)
        rod(sail(a,c),sail(b,c),.007,cedar)
        if(!row)rod(sail(a,1),sail(b,1),.011,ink)
        if(!i||i===15)rod(sail(a,c),sail(a,d),.007,cedar)
      }
    }
    rod([-.807,.235,-.061],[-.224,.235,-.061],.093,ink)
    rod([-.789,.281,.064],[-.256,.281,.064],.07,twin?'c74226':'ba903d')
    lamp(-.63,.239,.179,.045)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(pigment,3))
  g.setAttribute('role',new T.Float32BufferAttribute(roles,1))
  g.computeVertexNormals()

  const mat=new T.ShaderMaterial({
    uniforms:{...world.u,part:{value:chapter}},side:T.DoubleSide,vertexColors:true,
    vertexShader:`attribute float role;varying float id; varying vec3 ink,P,N;uniform float t;
    void main(){
      ink=color;id=role;P=position;N=normalMatrix*normal;
      if(role==4.){
        float u=clamp((position.y>.9?-.09:.645)-position.x,0.,.34);
        P.z+=.127*u*sin(t*3.12+u*15.);
        P.y+=.08*u*cos(t*2.86+u*21.);
      }
      gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
    }`,
    fragmentShader:`varying float id;varying vec3 ink,P,N;
    uniform float t,part,body,shimmer,progress;uniform sampler2D paper;
    void main(){
      float night=part==3.?1.:part==2.?.66:part==1.?.12:part==6.?.04:.43+.47*progress;
      vec3 normal=gl_FrontFacing?N:-N;
      float rim=clamp(dot(normal,vec3(.69,.76,-.08)),0.,1.);
      vec3 env=mix(vec3(1.,.94,.86),vec3(.36,.39,.53),night);
      if(part==5.||part==2.)env*=vec3(.66,.85,1.);
      float grain=texture2D(paper,P.xy*vec2(.13,.36)+P.z*.19).x;
      vec3 c=ink*env*(.79+.31*rim+.073*grain);
      c+=vec3(1.,.57,.136)*rim*(.06+.055*night);
      float lamp=exp(-9.*length(P.xy-vec2(.83,.483)));
      float lantern=exp(-11.*length(vec2(mod(P.x+.334,.426)-.213,P.y-.31)))*step(P.x,.38);
      if(part!=6.)c+=vec3(.74,.214,.033)*(.4+.91*night)*(lamp+lantern);
      if(abs(id-1.)<.1){
        float bloom=.49+.52*night+.18*body+.046*cos(t*2.17+P.x*23.);
        c=mix(ink*vec3(.51,.548,.728),ink*bloom,.82)+vec3(.26,.29,.07)*exp(-pow(abs(P.y-.275)*14.,2.));
      }
      if(abs(id-2.)<.1){
        c=ink*vec3(1.18,.81,.46)+vec3(.58,.58,.18)*pow(abs(normal.z),2.2)*(.82+.25*shimmer);
        c*=.952+.048*cos(151.*P.y);
      }
      if(abs(id-3.)<.1)c=ink*(.879+.166*rim+.055*grain)+vec3(.109,.058,.021)*sin(P.y*1.86);
      c=mix(c,vec3(.115,.107,.17),(.78-.21*night)*(1.-smoothstep(-.028,.12,P.y)));
      gl_FragColor=vec4(c,1.);
    }`
  })
  return layer.add(new T.Mesh(g,mat))
}
