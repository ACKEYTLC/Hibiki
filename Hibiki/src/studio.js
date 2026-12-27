import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {art,World,random,texture2d,clamp,mix,TAU} from './stage'
import {dust} from './studies'
const standard=(color,roughness=.45,metalness=0,props={})=>new T.MeshStandardMaterial({color,roughness,metalness,...props})
function mesh(g,geo,mat,x=0,y=0,z=0,cast=true){
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z);g.add(m);m.castShadow=cast;m.receiveShadow=true
  return m
}
const cyl=(p,m,r,h,y,x=0,z=0)=>mesh(p,new T.CylinderGeometry(r,r,h,192),m,x,y,z)
const box=(p,m,w,h,d,x,y,z,b=.6)=>mesh(p,new RoundedBoxGeometry(w,h,d,2,b),m,x,y,z)
function top(p,material,w,d,x,y,z){
  const m=mesh(p,new T.PlaneGeometry(1,1),material,x,y,z,false)
  m.scale.set(w,d,1);m.rotation.x=-Math.PI/2
  return m
}
let hdr,hardware
const loadHardware=()=>hardware??=new GLTFLoader().loadAsync('/objects/H02.glb')
const lab=async(w,gallery=false)=>{
  const [env,map,normalMap,roughnessMap,canopy]=await Promise.all([
    hdr??=new HDRLoader().loadAsync('/objects/brown_photostudio_07_1k.hdr'),
    ...['diff','nor_gl','arm'].map(id=>art('/objects/black_walnut_veneer_01_'+id+'_2k.jpg')),
    art('/art/canopy.png')
  ])
  env.mapping=T.EquirectangularReflectionMapping
  w.scene.environment=env;w.scene.environmentIntensity=gallery?.59:.46
  w.scene.environmentRotation.y=gallery?1.7:.39
  w.scene.background=new T.Color(0x24170f)
  map.colorSpace=T.SRGBColorSpace
  for(const tex of [map,normalMap,roughnessMap]){
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.anisotropy=8;tex.rotation=Math.PI*.5
  }
  const timber=(n,stain)=>{
    const m=standard(stain,.947,.012,{map,normalMap,roughnessMap,aoMap:roughnessMap,aoMapIntensity:.84,normalScale:new T.Vector2(.39,.39)})
    m.onBeforeCompile=s=>{
      s.uniforms.divisor={value:n}
      s.vertexShader='uniform float divisor;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv*=divisor;vNormalMapUv*=divisor;vRoughnessMapUv*=divisor;vAoMapUv*=divisor;')
    }
    return m
  }
  const plane=top(w.scene,timber(3.64,gallery?0xd3aa85:0x9a734d),3950,3950,0,gallery?0:-68.12,0)
  const sun=w.add(new T.DirectionalLight(gallery?0xffead2:0xffd5aa,gallery?2.33:3.13))
  sun.position.set(-262,376,-308)
  sun.castShadow=true
  const shadow=sun.shadow,R=gallery?815:351
  shadow.mapSize.set(2048,2048)
  Object.assign(shadow.camera,{left:-R,right:R,top:R,bottom:-R,near:5,far:1610})
  shadow.camera.updateProjectionMatrix()
  shadow.bias=-.000086;shadow.normalBias=.327;shadow.radius=2.5
  w.own(shadow)
  w.add(new T.HemisphereLight(0xc9ddff,0xaa855c,gallery?.71:.387))
  const fill=w.add(new T.DirectionalLight(0xadd8f5,gallery?.259:.57))
  fill.position.set(355,176,250)
  const key=w.add(new T.DirectionalLight(0xffe6ba,gallery?.54:.953))
  key.position.set(155,99,-498)
  const cam=w.camera
  cam.near=gallery?340:4;cam.far=gallery?3840:1400
  cam.fov=gallery?37:32;cam.updateProjectionMatrix()
  // Inverse depth, a golden-angle lens disk, subtle highlight diffusion, then film response.
  const fx=w.through(`
    uniform float aperture,focal,exposure,edge,room,closePlane,farPlane;
    uniform sampler2D shadeMap;
    float distanceAt(vec2 p){
      float d=texture2D(depthTex,p).x;
      return farPlane*closePlane/(farPlane-(farPlane-closePlane)*d);
    }
    vec3 film(vec3 x){
      vec3 c=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
      return pow(clamp(c,0.,1.),vec3(.4545));
    }
    void main(){
      float distance=distanceAt(v);
      float coc=clamp(abs(1.-focal/distance)*aperture-.4,0.,7.75);
      vec3 image=texture2D(frameTex,v).rgb;
      vec2 pixel=1./resolution;
      float wt=1.;
      if(coc>.45){
        float theta=.88;
        vec2 dir=vec2(cos(theta),sin(theta));
        for(int i=0;i<28;i++){
          dir=mat2(-.7374,-.67549,.67549,-.7374)*dir;
          vec2 uv=v+dir*pixel*sqrt((float(i)+.5)/28.)*coc*resolution.y/1000.;
          vec3 sampleColor=min(texture2D(frameTex,uv).rgb,vec3(3.4));
          float bg=distanceAt(uv)-distance;
          float weight=(1.-ramp(.033,.172,abs(bg)/distance))*ramp(.45,1.4,coc);
          image+=sampleColor*weight;wt+=weight;
        }
      }
      image/=wt;
      vec2 uv=clamp(v*.99+vec2(.014*sin(.192*t),.017*cos(.21*t)),0.,1.);
      float shade=texture2D(shadeMap,uv,4.91).r;
      float stripe=sin((v.x-.413*v.y)*mix(10.6,20.47,room)+.2*sin(.14*t));
      float windowLight=mix(.54,1.,ramp(-.71,-.33,stripe));
      float dapple=mix(mix(.55,.94,shade)*mix(.78,1.,windowLight),mix(.447,1.,shade)*windowLight,room);
      image*=mix(vec3(.167,.21,.311),vec3(1.17,1.02,.883),dapple);
      image*=mix(1.-.39*ramp(.17,.5,abs(v.x-.5)),1.,room);
      vec3 c=film(image*exposure);
      c+=vec3(.026,.026,.039);
      c*=1.-dot(v-.5,v-.5)*edge;
      c+=vec3(.08,.041,.014)*room*exp(-length((v-vec2(.25,.89))*vec2(3.,2.)));
      gl_FragColor=vec4(c+(grain()-.5)*.013,1.);
    }`,{aperture:gallery?3.9:25,focal:940,exposure:gallery?.887:.868,edge:gallery?.81:.679,room:gallery?0:1,
      closePlane:cam.near,farPlane:cam.far,shadeMap:canopy},{depth:true,hdr:true})
  return {fx,plane,timber,sun,key}
}
function print(w,size,draw){
  const m=w.own(texture2d(size,size,draw))
  m.colorSpace=T.SRGBColorSpace;m.anisotropy=8
  return m
}
function label(w,album,track){
  const m=print(w,1024,(c,n)=>{
    c.translate(512,512)
    c.fillStyle='#dfcd9f';c.fillRect(-512,-512,n,n)
    c.fillStyle=album.ink||'#b34523';c.fillRect(-512,-512,n,388)
    c.textAlign='center';c.fillStyle='#f6e6bb'
    c.font='italic 700 125px Georgia';c.fillText('Nujabes',0,-204)
    c.fillStyle='#372518'
    c.font='bold 32px Arial';c.fillText('H   Y   D   E   O   U   T',0,-60)
    c.font='bold 29px Georgia';c.fillText('STEREO',-315,-8);c.fillText('33 ⅓ RPM',316,-8)
    c.font='24px Arial';c.fillText(album.year,-315,31);c.fillText('SIDE    A',316,31)
    c.font='bold 59px Georgia';c.fillText(track?.title||album.name,0,205,761)
    c.font='30px Georgia';c.fillText(track?.artist||'Nujabes',0,258,715)
    c.font='23px Arial';c.fillText('S E B A      /      T O K Y O',0,333)
    for(const r of [481,475,466,384,90,73,45]){
      c.lineWidth=r===481?7:2;c.strokeStyle='#3928168f';c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()
    }
    c.font='600 16px Arial'
    const text='•    余 響      NUJABES   /   H–02       FOR PRIVATE LISTENING     •     '+album.name.toUpperCase()+'     •     '+album.year+'     '
    for(let i=0;i<128;i++){c.save();c.rotate(i*TAU/128);c.fillText(text[i%text.length],0,-423);c.restore()}
  })
  return standard(0xfff6e6,.732,.012,{map:m})
}
function lp(w,parent,album,track){
  const base=new T.Group();parent.add(base)
  const rim=standard(0x101013,.188,.23)
  cyl(base,rim,150,1.79,-.916)
  const vinyl=new T.MeshPhysicalMaterial({color:0x101115,roughness:.318,metalness:.276,clearcoat:.21,clearcoatRoughness:.251,
    anisotropy:.72})
  vinyl.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 groove;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroove=position.xy;')
    s.fragmentShader='varying vec2 groove;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float r=length(groove);
      float turns=r*5.79-atan(groove.y,groove.x)*.159155;
      float cover=1.-smoothstep(.13,.61,fwidth(turns));
      float tooth=cos(turns*6.283185);
      float valley=1.-smoothstep(.029,.097,abs(fract(r*.069)-.12));
      float cut=smoothstep(56.,60.,r)*(1.-smoothstep(145.,146.,r))*(1.-valley*.824);
      float resolved=1.-smoothstep(.29,.83,fwidth(r));
      float variation=(.068*sin(r*2.31)+.051*cos(4.932*r)+.032*sin(3.223*r))*resolved;
      roughnessFactor=.187+cut*(.133+.051*tooth*cover+variation*.39);
      diffuseColor.rgb*=.627+cut*(.51+.23*tooth*cover+variation);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 radial=normalize(vec3(normalize(groove),0.)*mat3(1.));
      vec3 derivative=normalize(dFdx(-vViewPosition)*dFdy(groove.y)-dFdy(-vViewPosition)*dFdx(groove.y));
      vec3 gNormal=normalize(radial.x*derivative+radial.y*cross(normal,derivative));
      normal=normalize(normal+gNormal*(.073*cover*tooth*cut+.006*resolved*sin(r*3.82)));
      #ifdef USE_ANISOTROPY
        tbn=mat3(gNormal,cross(normal,gNormal),normal);
      #endif
    `)
  }
  const surface=mesh(base,new T.RingGeometry(50.41,149.93,256),vinyl,0,0,0,false)
  surface.rotation.x=-Math.PI/2
  const sticker=mesh(base,new T.RingGeometry(3.2,50.53,176),label(w,album,track),0,.176,0,false)
  sticker.rotation.x=-Math.PI/2
  sticker.renderOrder=1
  for(const r of [51.38,148.73,149.71]){
    const line=mesh(base,new T.TorusGeometry(r,.126,6,208),rim,0,.094,0,false)
    line.rotation.x=Math.PI/2
  }
  return base
}

function platter(w,album,track){
  const alloy=standard(0xbdb6ab,.348,.93)
  const black=standard(0x161416,.371,.3)
  const steel=standard(0xcfc8b9,.166,.96)
  const rubber=standard(0x141215,.714,.034)
  cyl(w.scene,rubber,158.6,4,2.5)
  cyl(w.scene,black,157.8,3,5.8)
  const motor=w.add(new T.Group())
  cyl(motor,alloy,156.08,19,16.67)
  for(let i=0;i<4;i++)cyl(motor,black,156.21,3.23,9.24+i*4.26)
  const teeth=new T.InstancedMesh(new T.CylinderGeometry(1,.781,.773,10),steel,4*249)
  const mat=new T.Object3D()
  for(let i=0;i<249;i++)for(let row=0;row<4;row++){
    const theta=(i+(row%2)*.5)*TAU/249
    mat.position.set(Math.sin(theta)*156.263,9.24+row*4.26,Math.cos(theta)*156.263)
    mat.rotation.set(Math.PI*.5,theta,0,'YXZ')
    mat.scale.setScalar(row===2?1.5:.984);mat.updateMatrix()
    teeth.setMatrixAt(4*i+row,mat.matrix)
  }
  motor.add(teeth);w.own(teeth)
  cyl(motor,steel,155.55,1.2,26.51)
  cyl(motor,rubber,151.5,3.6,28.64)
  for(const r of [150.12,148.93,146.68])cyl(motor,black,r,.176,30.452)
  const disc=lp(w,motor,album,track);disc.position.y=32.5
  cyl(w.scene,steel,3.44,13.73,35.53)
  const cap=mesh(w.scene,new T.SphereGeometry(3.44,32,18),steel,0,42.3,0)
  cap.scale.y=.61
  return motor
}
function legends(w){
  const lettering=print(w,2048,(p,n)=>{
    p.translate(815,1024);p.scale(2048/448,2048/352)
    p.textAlign='center';p.fillStyle='#fbe9c7'
    p.font='bold 3.12px Arial'
    p.fillText('START  /  STOP',-145,159);p.fillText('33',-109,162);p.fillText('45',-85,162)
    p.fillText('POWER',-145,-111);p.fillText('CUEING',246,162)
    p.fillText('PITCH',170,34);p.fillText('BRAKE',210,34)
    p.font='italic bold 11px Georgia';p.fillText('Hibiki',199,134)
    p.font='bold 3.46px Arial';p.fillText('DIRECT DRIVE    /    H–02',199,142)
    p.fillRect(175,149,47,.42)
    p.font='2.87px Arial';p.fillText('Q U A R T Z     L O C K',245,109)
    for(let i=-5;i<=5;i++)for(let x of [170,210])p.fillText(i>0?'+'+i:String(i),x+10,37+i*10)
    p.fillStyle='#ef7448';p.fillRect(177,154,3.9,3.9)
    p.fillStyle='#fff1cf';p.font='3px Arial';p.fillText('STEREO   •   33 ⅓  /  45 RPM',204,157)
  })
  top(w.scene,standard(0xfff2db,.54,.04,{map:lettering,alphaTest:.26}),448,352,45,.179,0)
  const seal=print(w,256,(p,n)=>{
    p.textAlign='center';p.fillStyle='#251912'
    p.font='bold 175px Georgia';p.fillText('H',128,185)
    p.fillRect(22,207,212,10)
  })
  return seal
}
const slow=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export async function turntable(track,album,opening=false){
  const w=new World(opening?'opening':track.scene)
  w.free=opening
  const [parts,{fx,timber,sun,key}]=await Promise.all([loadHardware(),lab(w)])
  const assembly=w.add(parts.scene.clone())
  assembly.traverse(m=>{
    if(!m.isMesh)return
    m.material=m.material.clone()
    if(m.material.name==='Lamp'){
      m.material.emissive.set(0xff480b);m.material.emissiveIntensity=3.56
    }
    m.castShadow=m.receiveShadow=true
  })
  const arm=assembly.getObjectByName('Arm'),gimbal=assembly.getObjectByName('Gimbal')
  const cabinet=timber(.733,0xf0c697)
  box(w.scene,cabinet,461,38,372,45,-24.1,0,6.32)
  box(w.scene,standard(0x1f1c1b,.263,.7),452,4.4,361,45,-44,0,1.947)
  box(w.scene,standard(0xb09268,.264,.851),455,2.16,366,45,-5.61,0,1.035)
  box(w.scene,standard(0x292b29,.438,.524),452,5.113,362,45,-2.557,0,2.29)
  const motor=platter(w,album,track)
  const seal=legends(w)
  const logo=mesh(arm,new T.PlaneGeometry(3.846,3.73),standard(0x3b2821,.548,0,{map:seal,alphaTest:.39}),-44.14,-6.393,232.64,false)
  logo.rotation.y=-.432
  dust(w,97,'vec3(.926,.659,.351)')
  const pos=new T.Vector3(),look=new T.Vector3(),point=new T.Vector3()
  const yaw0=Math.atan2(-228,-42)
  const A=Math.hypot(212,90),L=Math.hypot(228,42)
  const hero=track?.scene==='deck'
  const seed=opening?0:track.no%5
  let drop=null
  w.drop=()=>{drop=w.u.t.value}
  w.during(f=>{
    const t=f.t
    const radius=opening?136:142-77*f.progress
    const yaw=Math.atan2(-90,-212)+Math.acos((A*A+L*L-radius*radius)/(2*A*L))-yaw0
    const rise=opening?(drop==null?1:1-slow((t-drop)/.84)):1-slow(t/1.32)
    gimbal.rotation.y=yaw
    arm.rotation.set(-rise*.028,yaw,0,'YXZ')
    motor.rotation.y=-TAU*(opening?.141:5/9)*t
    point.set(-42,-21.49,228).applyQuaternion(arm.quaternion).add(arm.position)
    const v=point.x,z=point.z
    const x=f.x*18,y=f.y*11
    const phase=t*.078+seed
    const close=new T.Vector3(v-12+42*Math.sin(t*.083)+x,67+10*Math.cos(t*.12)-y,z+85+9*Math.sin(t*.11))
    const middle=new T.Vector3(243+102*Math.cos(phase*.7)+x,225+36*Math.cos(phase*.864),298+y)
    const wide=new T.Vector3(56+98*Math.sin(phase*.41)+x,551-28*Math.cos(phase),213+y)
    if(opening){
      pos.set(v-11+13*Math.cos(t*.092)+x,64+4*Math.sin(t*.23)-y,z+96+7*Math.sin(t*.139))
      look.set(v-16,48,z-4)
      fx.aperture.value=20
    }else{
      let reel=(t+(hero?0:seed*15))%93
      const a=slow((reel-8)/15)-slow((reel-71)/18)
      const b=slow((reel-31)/18)-slow((reel-55)/15)
      pos.copy(close).lerp(middle,a).lerp(wide,b)
      look.set(v-5,43,z-5).lerp(new T.Vector3(40,28,9),a).lerp(new T.Vector3(41,19,0),b)
      fx.aperture.value=21-10*a-7*b
    }
    w.camera.position.copy(pos)
    w.camera.lookAt(look)
    const fpoint=point.clone();fpoint.y+=10
    const distance=fpoint.sub(pos).dot(look.clone().sub(pos).normalize())
    fx.focal.value=mix(distance,pos.distanceTo(look),slow((pos.y-100)/245))
    key.intensity=.846+.336*Math.sin(t*.107)
    if(!opening)sun.intensity=2.46+.78*f.body+.25*Math.cos(t*.134)
  })
  return w
}


function jacket(w,album,cover){
  const sleeve=w.add(new T.Group())
  const ground=standard(0xb99864,.82)
  const liner=standard(0xe6d7bd,.84)
  const card=standard(0xefe7d6,.662,0,{map:cover})
  card.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 q=vMapUv;
      float r=length(q-.5);
      float seam=1.-smoothstep(.0,.004,abs(q.x-.015));
      float lip=1.-smoothstep(.0,.007,abs(q.x-.019));
      vec2 bound=min(q,1.-q);
      float d=min(bound.x,bound.y);
      float noise=fract(52.982*fract(dot(floor(q*1100.),vec2(.06711,.00584))));
      float wear=1.-smoothstep(.004,.027,abs(r-.463));
      diffuseColor.rgb*=1.-.19*seam;
      diffuseColor.rgb+=.038*lip+.019*wear*noise;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.679,.464),(.29+.52*noise)*(1.-smoothstep(0.,.006,d)));
    `)
  }
  // Single imaged front, shell has no competing top polygon.
  const face=top(sleeve,card,311,311,0,7.6,0);face.name='PrintedFace';face.castShadow=true
  const shell=new T.BoxGeometry(311,1.31,311)
  shell.clearGroups()
  for(const index of [0,1,3,4,5])shell.addGroup(6*index,6,index===3?1:0)
  mesh(sleeve,shell,[ground,liner],0,6.945,0)
  box(sleeve,liner,310,1.34,311,-.36,.758,0,.4)
  box(sleeve,ground,1.5,6.69,311,-155.45,3.782,0,.26)
  for(const z of [-155,155])box(sleeve,ground,311,6.48,1,0,3.695,z,.41)
  const record=lp(w,sleeve,album)
  record.position.set(0,4.982,0)
  const occlusion=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){
      vec2 q=abs(v-.5)-.377;
      float d=max(q.x,q.y);
      gl_FragColor=vec4(.008,.003,.001,.72*exp(-max(d,0.)*38.));
    }`})
  const shade=top(sleeve,occlusion,413,411,6,.013,7)
  shade.receiveShadow=false
  return {sleeve,face,record,shade,pull:0}
}
export async function shelf(albums,nav){
  const w=new World('collection')
  w.free=true
  const [{fx},covers]=await Promise.all([lab(w,true),Promise.all(albums.map(a=>art('/covers/'+a.id+'.webp')))])
  const items=albums.map((a,i)=>{
    covers[i].colorSpace=T.SRGBColorSpace;covers[i].anisotropy=12
    return jacket(w,a,covers[i])
  })
  let drawer=nav.panel?1:0,hide=nav.special?1:0,vel=0,hover=0
  const count=items.length
  w.during(f=>{
    // Exact critically damped spring, invariant under 60 / 120 / 144 Hz.
    const lambda=13,dis=nav.pos-nav.target,e=Math.exp(-lambda*f.dt),rate=vel+lambda*dis
    vel=(vel-rate*lambda*f.dt)*e;nav.pos=nav.target+(dis+rate*f.dt)*e
    if(Math.abs(nav.target-nav.pos)<.00005&&Math.abs(vel)<.002){nav.pos=nav.target;vel=0}
    drawer=mix(drawer,+nav.panel,1-Math.exp(-8.71*f.dt))
    hide=mix(hide,+nav.special,1-Math.exp(-9*f.dt))
    hover=mix(hover,nav.hover,1-Math.exp(-6.7*f.dt))
    const mobile=f.ratio<1.09
    const height=Math.max(673,512/f.ratio)
    const span=height*f.ratio,spacing=mobile?572:clamp(span*.376,417,610)
    const target=new T.Vector3(0,0,0)
    const distance=height*1.494
    w.camera.position.set(12*f.x,distance*.966,264+16*f.y)
    w.camera.lookAt(target)
    fx.focal.value=distance
    for(const [i,q] of items.entries()){
      const {sleeve:p,record:vinyl}=q
      const d=(i-nav.pos+count*100.5)%count-.5*count,a=Math.abs(d)
      const focus=1-slow(a),side=1-focus
      const scale=1-.166*side
      p.visible=a<2.3&&hide<.999&&(!mobile||drawer<.999)
      if(!p.visible)continue
      const shift=drawer*span*.251
      const pull=slow(1-a/.928)*(.449+.111*hover+.047*drawer)
      q.pull=mix(q.pull,pull,1-Math.exp(-f.dt*(pull<q.pull?22:5.73)))
      p.scale.setScalar(scale*(1-.154*drawer))
      p.position.x=d*spacing*(1+1.37*drawer)-q.pull*142-shift
      p.position.y=1.194+Math.abs(vel)*.391*focus+hover*focus*2.163
      p.position.z=-height*(mobile?.063:.105)+side*11+drawer*height*.069+hide*height*1.42
      if(mobile)p.position.z+=drawer*height*1.21
      p.rotation.y=(i%2?.032:-.044)+.109*Math.sign(d)*side-.021*hover*focus+clamp(vel,-3,3)*.011
      vinyl.position.x=q.pull*307
      vinyl.rotation.y=.14-.57*q.pull
    }
  })
  const caster=new T.Raycaster(),mouse=new T.Vector2()
  w.pick=(x,y)=>{
    caster.setFromCamera(mouse.set(2*x/innerWidth-1,1-2*y/innerHeight),w.camera)
    const hits=caster.intersectObjects(items.filter(q=>q.sleeve.visible).map(q=>q.sleeve),true)
    const hit=hits.find(h=>!items.some(q=>h.object===q.shade))
    if(!hit)return -1
    let p=hit.object
    while(p.parent!==w.scene)p=p.parent
    return items.findIndex(q=>q.sleeve===p)
  }
  return w
}

