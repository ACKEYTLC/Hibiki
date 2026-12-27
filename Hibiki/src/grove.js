import * as T from 'three'
import {texture2d,random,TAU,common} from './stage'

// A single sprig stores leaf coverage, pigment and snow on the upper side.
// It lives on the outer tips of a branching model, never on a whole-tree card.
function spray(){
  const r=random(3262)
  return texture2d(384,320,c=>{
    for(let i=0;i<1120;i++){
      const a=TAU*r(),d=Math.pow(r(),.62)*(1+.131*Math.sin(a*6.))
      const x=188+Math.cos(a)*d*143,y=163+Math.sin(a)*d*119
      const l=3+r()*12,w=l*(.3+.43*r())
      const light=.16+r()*.5+(1-y/320)*.32
      c.fillStyle='rgb('+Math.floor(255*light)+','+Math.floor(255*r())+','+Math.floor(255*r())+')'
      c.beginPath();c.ellipse(x,y,l,w,a*.377+r()*2.78,0,TAU);c.fill()
    }
  })
}
const dir=(a,b)=>new T.Vector3(Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b))
// Bend the growing direction a little at each fork. Separate faces for bark,
// branch collars, and the many tilted clusters around the outside of the crown.
function tree(seed){
  const r=random(seed),points=[],features=[],indices=[]
  function vertex(p,u,v,d,seed){
    points.push(p.x,p.y,p.z);features.push(u,v,d,seed)
  }
  function trunk(from,to,a,b){
    const start=points.length/3
    const axis=to.clone().sub(from).normalize()
    const u=new T.Vector3(0,0,1).cross(axis).normalize(),v=axis.clone().cross(u)
    const sections=a>.026?8:5
    for(let j=0;j<=sections;j++){
      const theta=j*TAU/sections
      const side=u.clone().multiplyScalar(Math.cos(theta)).addScaledVector(v,Math.sin(theta))
      const shade=side.dot(new T.Vector3(-.66,.64,.363))
      vertex(from.clone().addScaledVector(side,a),j/sections,0,-1,shade)
      vertex(to.clone().addScaledVector(side,b),j/sections,1,-1,shade)
      const k=start+j*2
      if(j)indices.push(k-2,k-1,k,k+1,k,k-1)
    }
  }
  function bloom(p,rad,tone){
    const az=r()*TAU,tilt=(r()-.5)*1.75
    const side=new T.Vector3(Math.cos(az),.198*(r()-.5),Math.sin(az)).multiplyScalar(rad)
    const up=new T.Vector3(-Math.sin(az)*Math.sin(tilt),Math.cos(tilt),Math.cos(az)*Math.sin(tilt)).multiplyScalar(rad*(.53+.284*r()))
    const a=points.length/3
    for(const i of [-1,1])for(const j of [-1,1]){
      const point=p.clone().addScaledVector(side,i).addScaledVector(up,j)
      vertex(point,.5+.5*i,.5+.5*j,tone,p.x*61+p.z*7)
    }
    indices.push(a,a+1,a+2,a+2,a+1,a+3)
  }
  function limb(p,az,tilt,len,radius,k){
    const middle=p.clone().addScaledVector(dir(az,tilt),len*.57)
    const end=middle.clone().addScaledVector(dir(az+(r()-.5)*.86,tilt-(r()*.6-.178)),len*.51)
    trunk(p,middle,radius,radius*.78)
    trunk(middle,end,radius*.78,radius*.581)
    if(k>0){
      for(let j=0;j<(k===3?3:2);j++){
        const from=j===2?middle:end
        limb(from,az+(j===0?-1:1)*(.42+r()*.779)+j*1.11,Math.min(1.823,Math.max(.19,tilt*.71+(r()-.41)*1.629)),len*(.5+r()*.35),radius*.567,k-1)
      }
    }
    if(k<2){
      for(let i=0;i<(k===0?5:2);i++){
        const leaf=end.clone().addScaledVector(dir(r()*TAU,r()*2.37),.078*r())
        const tone=T.MathUtils.clamp((leaf.y-.48)*.84+.34-leaf.x*.34+.28*r(),.026,.998)
        bloom(leaf,.057+r()*.068,tone)
      }
    }
  }
  const foot=new T.Vector3(0,-.108,0),crook=new T.Vector3((r()-.5)*.091,.139,.028)
  trunk(foot,crook,.052,.035)
  const top=crook.clone().add(new T.Vector3((r()-.5)*.14,.154,.015))
  trunk(crook,top,.036,.027)
  for(let i=0;i<6;i++)limb(i===2?crook:top,i*2.399+seed,i===0?.24:.64+r()*.84,.214+.082*r(),.013+r()*.009,3)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('sprig',new T.Float32BufferAttribute(features,4))
  g.setIndex(indices);g.computeBoundingSphere()
  return g
}
export function grove(w,season){
  const rand=random(1774),atlas=w.own(spray())
  const shapes=[33,42,59,74,380].map(tree)
  const mat=new T.ShaderMaterial({uniforms:{...w.u,leaves:{value:atlas}},side:T.DoubleSide,
    alphaToCoverage:true,
    vertexShader:`attribute vec4 sprig;varying vec2 v;varying vec4 spr;
      varying vec3 worldAt,objectAt;varying float depth;
      uniform float t,flow;
      void main(){
        v=sprig.xy;spr=sprig;objectAt=position;
        vec3 p=position;
        float q=modelMatrix[3].z*.63+position.x*4.;
        float sway=.009*sin(1.68*t+q)+.005*cos(t*.73+q*.61)+.003*sin(3.3*t+q+position.z*7.);
        p.x+=sway*position.y*position.y;
        worldAt=(modelMatrix*vec4(p,1.)).xyz;
        vec4 mv=viewMatrix*vec4(worldAt,1.);
        depth=-mv.z;gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:common+season+`
      uniform sampler2D leaves;
      varying vec4 spr; varying vec3 worldAt,objectAt;varying float depth;
      void main(){
        if(echoing>.5&&worldAt.y< -7.14)discard;
        vec3 p=objectAt;
        float grain=n(p.xy*vec2(151.,66.)+p.z*29.);
        float alpha=1.;
        float frost=season.w;
        float sunlight=sat(.926*p.y-.5*p.x+.32*(n(p.xz*5.)-.55));
        vec3 bark=mix(vec3(.089,.105,.142),vec3(.387,.266,.202),sat(.24+.31*spr.w+.371*grain));
        vec3 c=bark;
        if(spr.z>0.){
          vec4 stamp=texture2D(leaves,v);
          float winter=ramp(.26,.92,frost);
          float retained=step(.84,fract(sin(spr.w*13.)*413.1));
          alpha=stamp.a*mix(1.,retained,winter);
          if(alpha<.041)discard;
          float vein=stamp.r+.171*grain-.109;
          float k=sat(.34*spr.z+.291*sunlight+.712*vein-.196);
          vec3 shade=day(vec3(.403,.192,.247),vec3(.041,.141,.184),vec3(.299,.073,.063),vec3(.149,.244,.318));
          vec3 midtone=day(vec3(.912,.559,.594),vec3(.18,.362,.281),vec3(.761,.176,.052),vec3(.415,.55,.647));
          vec3 gold=day(vec3(1.092,.945,.835),vec3(.586,.768,.38),vec3(1.238,.703,.124),vec3(1.025,1.052,1.138));
          c=mix(shade,midtone,ramp(.083,.669,k));
          c=mix(c,gold,ramp(.59,.926,k));
          c+=vec3(.085,.085,.067)*step(.746,stamp.g)*sunlight;
          c*=.884+.127*grain+.058*n(p.xz*14.+31.);
        }else{
          c=mix(c,vec3(.749,.82,.86),frost*ramp(.4,.998,spr.w)*.83);
        }
        c=mix(c,air(),ramp(39.,146.,depth)*.512);
        gl_FragColor=vec4(c,alpha);
      }`})
  const shadows=[]
  function plant(x,y,z,h,span,front){
    const m=w.add(new T.Mesh(shapes[Math.floor(rand()*5)],mat))
    m.rotation.y=TAU*rand()
    m.scale.set(h,h*(.94+.28*rand()),h)
    m.position.set(x,y,z)
    if(front){m.layers.set(1);shadows.push(new T.Vector3(x,z,h))}
    const spot=front?shadows.at(-1):null
    w.during(f=>{m.position.x=wrap(x-f.flow*7.5,span);if(spot)spot.x=m.position.x})
  }
  const wrap=(x,L)=>x-L*Math.floor(x/L+.5)
  for(let i=-13;i<=13;i++)plant(i*11.5+rand()*6,-7.07,-26.-rand()*13,6.8+rand()*7.73,310.5,false)
  for(let i=-7;i<7;i++)plant(i*13.5+rand()*7,-7.53,14.4+rand()*4,1.4+rand()*3.87,189,true)
  for(const x of [-101,-82,-64,-36,-27,11,18,37,63,72,81,107])plant(x,-8.72,17+rand()*2,5.4+rand()*7.43,240,true)
  w.u.shadows={value:shadows}
}

// Each stem keeps a permanent root on the bank as the camera tracks past.
export function reeds(w,season){
  const r=random(1441),N=8900,g=new T.InstancedBufferGeometry()
  const leaf=new T.PlaneGeometry(1,1,1,3)
  g.setIndex(leaf.index);g.setAttribute('position',leaf.attributes.position)
  const fields=[]
  for(let i=0;i<N;i++){
    const x=(r()-.5)*123,y=14.96+Math.pow(r(),2)*8.12
    const clump=.47+.28*Math.sin(x*2.23+y)+.195*Math.cos(x*7.1-y*.73)
    fields.push(x,y,r(),.083+clump*(.21+.821*r()))
  }
  g.setAttribute('blade',new T.InstancedBufferAttribute(new Float32Array(fields),4))
  g.instanceCount=N
  const shader=new T.ShaderMaterial({
    uniforms:w.u,side:T.DoubleSide,
    vertexShader:`uniform float t,flow;
      attribute vec4 blade;varying vec2 v;varying vec3 bladeAt;
      void main(){
        float h=position.y+.5,k=blade.z;
        float x=mod(blade.x-flow*7.5+61.5,123.)-61.5;
        float breeze=sin(.76*blade.x+1.317*t)+.37*cos(3.*t+.16*blade.y);
        float lean=.231*breeze+.41*(k-.5);
        float bladeWidth=mix(.069,.012,h);
        x+=position.x*bladeWidth+h*h*blade.w*lean;
        v=uv;bladeAt=vec3(k,h,blade.w);
        vec3 pos=vec3(x,-7.187+blade.w*h,blade.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:common+season+`varying vec3 bladeAt;
      void main(){
        float h=bladeAt.y;
        float s=sat(.67*bladeAt.x+.47*h-.18);
        vec3 a=day(vec3(.233,.281,.119),vec3(.051,.175,.19),vec3(.266,.124,.062),vec3(.384,.361,.337));
        vec3 b=day(vec3(.847,.832,.348),vec3(.381,.697,.411),vec3(1.,.663,.209),vec3(.909,.823,.708));
        vec3 c=mix(a,b,s*s);
        if(bladeAt.x>.87&&h>.69)c=mix(c,vec3(1.,.844,.626),.77);
        gl_FragColor=vec4(c,1.);
      }`})
  const mesh=w.add(new T.Mesh(g,shader));mesh.layers.set(1);mesh.frustumCulled=false
}
