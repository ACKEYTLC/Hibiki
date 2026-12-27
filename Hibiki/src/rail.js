import {grove,reeds} from './grove'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {World,common,art,texture2d,random} from './stage'

const wrap=(x,L)=>x-L*Math.floor(x/L+.5)
const phase=(a,b,t)=>T.MathUtils.smootherstep(t,a,b)
const season=`
  uniform vec4 season;
  uniform float echoing;
  vec3 day(vec3 a,vec3 b,vec3 c,vec3 d){
    return season.x*a+season.y*b+season.z*c+season.w*d;
  }
  vec3 air(){return day(vec3(1.,.84,.7),vec3(.61,.79,.78),vec3(1.,.57,.39),vec3(.67,.776,.851));}
`
// Batch all small fittings and buildings by geometry. The paint is shaded in print space.
function assembly(world){
  const root=world.add(new T.Group()),objects={}
  function solid(key,c,x,y,z,w,h,d,angle=0,rx=0,ry=0){
    const m=new T.Object3D()
    m.position.set(x,y,z);m.rotation.set(rx,ry,angle);m.scale.set(w,h,d);m.updateMatrix()
    ;(objects[key]??=[]).push([m.matrix,new T.Color(c).convertLinearToSRGB()])
  }
  const box=(...v)=>solid('box',...v),tub=(...v)=>solid('round',...v)
  const rod=(c,x,y,x2,y2,z,w=.052,d=w)=>box(c,(x+x2)/2,(y+y2)/2,z,Math.hypot(x2-x,y2-y),w,d,Math.atan2(y2-y,x2-x))
  const wheel=(c,x,y,z,r,d)=>solid('wheel',c,x,y,z,r,d,r,0,Math.PI/2)
  function finish(){
    for(const [k,list] of Object.entries(objects)){
      const geo=k==='box'?new T.BoxGeometry():k==='round'?new RoundedBoxGeometry(1,1,1,2,.12):new T.CylinderGeometry(1,1,1,24)
      const mat=new T.ShaderMaterial({
        uniforms:world.u,vertexShader:`varying vec2 v;varying vec3 col,wp,N;varying float depth;
          void main(){
            col=instanceColor;v=uv;wp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
            mat3 m=mat3(modelMatrix*instanceMatrix);
            N=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
            vec4 p=viewMatrix*vec4(wp,1.);depth=-p.z;gl_Position=projectionMatrix*p;
          }`,fragmentShader:common+season+`
          varying vec3 col,wp,N;varying float depth;
          void main(){
            if(echoing>.5&&wp.y< -7.14)discard;
            float lit=dot(normalize(N),normalize(vec3(-.52,.793,.312)));
            float shade=n(vec2(.3*(wp.x+flow*7.5)-wp.y*.13,wp.z*.36+.15*wp.y));
            float light=ramp(.24,.46,shade);
            vec3 c=col*(vec3(.61,.696,.80)+vec3(.47,.4,.29)*ramp(-.15,.35,lit)*(.64+.36*light));
            if(wp.y<.01)c*=vec3(.77,.84,.91);
            if(wp.y<-.57)c*=.84+.23*ramp(.0,2.7,-wp.y);
            if(wp.z> -4.&&wp.y< -3.14){
              vec2 stone=vec2(wp.x+flow*7.5+wp.z,wp.y);
              vec2 blocks=stone*vec2(1.61,3.4);
              blocks.x+=.5*mod(floor(blocks.y),2.);
              float joint=ramp(.057,.009,min(fract(blocks.x),fract(blocks.y)));
              float patina=fb(stone*vec2(7.,2.6));
              c*=.763+.16*hash(floor(blocks))+.217*patina-.17*joint;
              c*=.85+.15*ramp(-7.12,-5.99,wp.y);
              c=mix(c,vec3(.109,.195,.113),ramp(-6.337,-7.21,wp.y+.9*(patina-.6))*.48);
            }
            if(wp.y>.85&&abs(wp.z)<1.55){
              float stripe=wp.x+.52*wp.y+flow*7.5;
              float veil=n(vec2(stripe*.29,wp.y*.18+wp.z*.1));
              float pole=exp(-sq((mod(stripe+1.745,24.)-.36)*6.));
              float gloss=exp(-sq((wp.y-1.849)*5.3))+.4*exp(-sq((wp.y-3.32)*23.));
              c*=.8+.184*veil-.19*pole;
              c+=gloss*vec3(.123,.097,.066);
              if(wp.z>1.4&&wp.y>1.997&&wp.y<3.189&&col.b>.319&&col.g>.292&&col.r<.342){
                float k=floor((abs(wp.x)-8.24)/1.046+.5);
                float dx=(abs(wp.x)-8.24)-1.046*k;
                float seed=hash(vec2(k,sign(wp.x)));
                float dy=wp.y-2.025;
                float lamp=.37+.63*(season.z+.78*season.w+.88*season.y);
                vec3 glass=vec3(.09,.232,.276)+vec3(.224,.231,.159)*ramp(.03,.95,dy);
                vec3 light=vec3(1.,.64,.267)*(.89+.134*seed+.071*body);
                glass=mix(glass,light,lamp*(.329+.482*ramp(.0,.99,dy)));
                glass*=1.-.219*ramp(.037,.009,abs(dx+.34));
                float lean=fract(seed*6.)-.5;
                vec2 d=vec2(dx-.494*lean,dy-.372-.141*fract(14.*seed));
                float face=length(d*vec2(1.,.81));
                float chin=length((d-vec2(lean*.147,-.06))*vec2(.96,1.31));
                float hood=length((d-vec2(-.21*lean,-.454))*vec2(1.12,.59));
                float silhouette=max(max(ramp(.15,.112,face),ramp(.13,.101,chin)),ramp(.251,.195,hood));
                if(abs(k)!=5.&&k!=0.&&seed>.356)glass=mix(glass,vec3(.067,.102,.146)+.085*seed,silhouette);
                float reflection=n(vec2((stripe-wp.y)*.68,wp.y*1.12+flow*.086));
                glass+=vec3(.104,.193,.217)*reflection;
                float ray=ramp(.824,.96,sin((stripe+wp.y*.43)*1.14));
                glass+=vec3(.243,.208,.146)*ray*ramp(.0,.599,dy);
                float blind=step(.806,seed)*ramp(.36,.398,dy)*ramp(.786,.739,dy);
                glass=mix(glass,vec3(.816,.655,.481),blind*.692);
                c=glass;
              }
              if(abs(wp.x)>16.3&&wp.y<1.65&&wp.y>1.212&&col.r>.846)c+=vec3(.53,.48,.204);
            }
            c+=vec3(.15,.084,.032)*pow(max(lit,0.),18.);
            c=mix(c,vec3(.89,.917,.96),season.w*.93*ramp(.61,.95,N.y)*ramp(-.15,.5,wp.y));
            c*=.949+.056*n(vec2((wp.x+wp.z)*7.,wp.y*13.))+.029*grain();
            float fog=ramp(57.,148.,depth);
            c=mix(c,air(),.04+.59*fog);
            gl_FragColor=vec4(c,1.);
          }`})
      const mesh=new T.InstancedMesh(geo,mat,list.length)
      list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
      root.add(mesh);world.own(mesh)
    }
    return root
  }
  return {box,tub,rod,wheel,finish}
}
function carriages(world){
  const {box,tub,rod,wheel,finish}=assembly(world)
  const red=0xb32b20,sun=0xec5a32,white=0xffebba,shadow=0x292938,ink=0x162231,steel=0x657275,rim=0xd3ccb4
  const rand=random(542)
  // Two short electric cars with a folded current collector and glazed sliding doors.
  for(const sign of [-1,1]){
    const c=8.24*sign
    tub(red,c,2.29,0,16.1,2.94,2.68)
    tub(white,c,2.614,0,16.13,1.985,2.713)
    tub(0x60594c,c,3.691,0,16.06,.396,2.69)
    tub(0x9d9b87,c,3.817,0,15.98,.313,2.57)
    box(shadow,c,.88,0,15.78,.284,2.56)
    for(const j of [-1,1]){
      const g=c+j*5.408
      box(ink,g,.587,0,3.1,.52,2.32)
      for(const x of [g-1,g+1]){
        wheel(ink,x,.414,0,.423,2.455)
        wheel(steel,x,.414,1.255,.316,.054)
        wheel(shadow,x,.414,1.299,.242,.05)
        wheel(rim,x,.414,1.332,.084,.032)
      }
      for(let i=-1;i<2;i++)box(0x454549,g+i*.69,.654,1.303,.374,.208,.116)
      rod(0x88827b,g-1,.55,g+1,.55,1.353,.079)
      for(let k=0;k<5;k++)box(steel,g,.32+k*.066,1.14,.545,.022,.328)
    }
    for(let k=-3;k<=3;k++){
      const x=c+k*1.066
      box(k%2?0x34353f:0x525252,x,.549,0,1,.6,2.028)
      for(let b=0;b<7;b++)box(shadow,x,.36+.063*b,1.023,.76,.029,.031)
    }
    for(const z of [-1.366,1.366]){
      box(shadow,c,3.506,z,15.6,.084,.049)
      box(sun,c,3.443,z,15.62,.044,.041)
      box(white,c,1.431,z,15.51,.073,.027)
      box(sun,c,1.304,z,15.51,.042,.026)
      box(rim,c,.972,z,15.51,.042,.037)
      for(let k=-7;k<8;k++){
        const x=c+k*1.046,door=Math.abs(k)===5||!k,dir=Math.sign(z)
        if(door){
          box(steel,x,2.168,z,1.086,2.481,.061)
          for(let h of [-.246,.246]){
            box(white,x+h,2.543,z+dir*.043,.473,1.676,.04)
            box(red,x+h,1.301,z+dir*.044,.473,.715,.04)
            tub(shadow,x+h,2.675,z+dir*.078,.358,.95,.037)
            box(0x446569,x+h,2.613,z+dir*.1,.284,.734,.022)
            box(rim,x+h,2.017,z+dir*.092,.045,.173,.04)
          }
          box(ink,x,.906,z,1.16,.055,.19);continue
        }
        tub(steel,x,2.594,z,.963,1.308,.039)
        tub(ink,x,2.592,z+dir*.025,.927,1.21,.056)
        tub(rand()<.32?0x305159:0x345861,x,2.563,z+dir*.057,.846,1.049,.016)
        box(0x729195,x,2.948,z+dir*.073,.814,.27,.019)
        box(ink,x,2.853,z+dir*.09,.85,.036,.017)
        box(rim,x,2.809,z+dir*.09,.85,.034,.032)
        if(k===3||k===-3){
          const dx=x+.19
          box(0x8e2919,dx,1.622,z+dir*.03,.69,.247,.039)
          for(let n=0;n<4;n++)box(0xffe5b7,dx-.21+n*.135,1.624,z+dir*.056,.061,.14,.017)
        }
        box(0xffedbb,x,3.119,z+dir*.084,.79,.044,.04)
        box(rim,x,1.93,z+dir*.118,.99,.061,.07)
      }
    }
    for(let j=-1;j<=1;j++){
      const x=c+j*4.75
      tub(steel,x,4.12,0,2.63,.368,1.786)
      box(0xbab6a4,x,4.318,0,2.58,.045,1.7)
      for(let n=-7;n<=7;n++)box(shadow,x+n*.143,4.129,.899,.049,.222,.038)
    }
    const x=c+sign*8.079
    box(red,x,2.332,0,.107,2.417,2.3)
    box(white,x+.062*sign,2.722,0,.046,1.391,2.34)
    for(let z of [-.816,0,.816]){
      tub(ink,x+.13*sign,2.724,z,.13,1.152,.716)
      tub(0x446370,x+.21*sign,2.702,z,.045,.978,.608)
      box(steel,x+.232*sign,2.544,z,.046,.031,.619)
      if(z!==0){
        tub(ink,x+.187*sign,1.421,z,.149,.334,.335)
        tub(0xfff2bf,x+.245*sign,1.421,z,.069,.266,.261)
      }
    }
    box(shadow,x+.144*sign,3.539,0,.122,.364,1.041)
    box(steel,x,.629,0,.328,.519,2.22)
    box(ink,x+.314*sign,.515,0,.31,.262,.36)
    for(let j=0;j<6;j++)box(white,x+.22*sign,3.549,(j-2.5)*.14,.026,.193,.09)
  }
  box(ink,0,2.17,0,.39,2.578,2.164)
  for(const x of [-5.83,5.83]){
    box(shadow,x,4.146,0,1.547,.16,1.65)
    for(let z of [-.454,.454]){
      rod(ink,x-.5,4.2,x+.756,4.907,z,.064)
      rod(ink,x+.756,4.907,x-.429,5.622,z,.063)
      rod(steel,x,4.213,x+1.123,4.905,z,.043)
      rod(steel,x+1.123,4.905,x-.092,5.569,z,.043)
    }
    box(shadow,x-.313,5.624,0,.545,.069,2.275)
  }
  return finish()
}

function bridge(world){
  const {box,rod,finish}=assembly(world)
  const green=0x305451,deep=0x24313a,trim=0x809287
  for(const z of [-.983,.983])box(0x795948,0,-.097,z,192,.193,.151)
  for(let i=-128;i<128;i++)box(0x58483b,i*.75,-.263,0,.32,.222,3.5)
  box(deep,0,-.515,0,192,.364,4.306)
  for(let i=-4;i<4;i++){
    const x=i*24
    box(0x756b5f,x,-6.36,0,1.859,7.522,3.7)
    box(0x534f4c,x,-3.272,0,2.136,1.062,4.314)
    box(0xc7ac82,x,-3.001,0,2.27,.347,4.686)
    box(0x716760,x,-8.346,0,2.305,1.831,4.641)
    for(let j=0;j<8;j++){
      const u=x+3*j
      box(green,u,-1.427,2.107,.199,2.53,.314)
      for(let k=0;k<5;k++)box(trim,u,-.513-.481*k,2.288,.056,.064,.066)
      rod(green,u,-.642,u+1.5,-2.565,2.09,.2,.157)
      rod(green,u+1.5,-2.565,u+3,-.642,2.09,.2,.157)
      box(trim,u,.217,2.093,.056,.926,.055)
      box(deep,u,-.116,2.09,.132,.493,.163)
    }
    // Catenary and insulators on the far side of the viaduct.
    box(deep,x,3.1,-2.243,.162,8.992,.175)
    box(trim,x+.094,3.1,-2.231,.053,8.934,.18)
    box(green,x,6.466,-.714,.142,.146,3.589)
    box(deep,x,6.047,.069,.054,.953,.065)
    box(deep,x,6.046,-1.617,.075,1.886,.087,.0,.712)
    for(const y of [6.58,6.689,6.799])box(0xf7ddbb,x,y,-1.589,.255,.063,.261)
    for(let j=0;j<12;j++){
      const sag=i=>6.858-.64*Math.sin(Math.PI*i/12)
      rod(deep,x+j*2,sag(j),x+2+j*2,sag(j+1),-1.58,.062)
      if(!(j%3))rod(deep,x+j*2,sag(j),x+j*2,5.66,-1.58,.022)
    }
  }
  box(green,0,-2.624,2.053,192,.223,.408)
  box(trim,0,-.424,2.186,192,.084,.238)
  for(const y of [.321,.673])box(green,0,y,2.11,192,.039,.03)
  box(deep,0,5.671,0,192,.063,.049)
  return finish()
}
// A continuous riverside panorama at the waterline. A depth-dependent
// travel rate separates the receding ridges from the passing houses.
function embankment(w,sky,season){
  const material=new T.ShaderMaterial({
    uniforms:{...w.u,sky:{value:sky}},side:T.DoubleSide,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:common+season+`
    uniform sampler2D sky;
    void main(){
      vec2 uv=v;
      float h=v.y*1.45;
      float close=ramp(.673,.376,h);
      float travel=flow*.0419;
      // Periodic, centred overlap instead of mirroring the village.
      float tx=fract(.012+travel);
      float u=(v.x-.5)*1.84+.5+tx*.941;
      vec2 q=vec2(mod(u,.941),h);
      vec2 dx=dFdx(v)*1.84,dy=dFdy(v)*1.45;
      vec3 land=textureGrad(sky,q,dx,dy).rgb;
      if(q.x<.059){
        vec3 edge=textureGrad(sky,q+vec2(.941,0.),dx,dy).rgb;
        land=mix(edge,land,ramp(.016,.045,q.x+.034*(n(v*37.)-.5)));
      }
      vec2 mountain=vec2(.5+.837*(v.x-.5)+.065*sin(.031*flow),min(.99,h));
      vec3 far=texture2D(sky,mountain).rgb;
      float distance=ramp(.681,.472,h+.046*(n(q*7.)-.5));
      vec3 c=mix(far,land,distance);
      c=mix(c,vec3(.27,.633,.71),ramp(.881,1.06,h));
      float grey=dot(c,vec3(.235,.681,.084));
      vec3 summer=c*vec3(.626,.748,.787)+vec3(.071,.162,.189);
      vec3 winter=mix(c*vec3(.691,.817,.986),vec3(.131,.224,.315)+grey*.826,.73);
      float grass=ramp(.026,.171,c.g-c.b)*ramp(.47,.117,c.r-c.g);
      float snow=ramp(.338,.729,grey+.25*grass+.17*n(uv*87.))*close;
      winter=mix(winter,vec3(.883,.919,.939),.583*snow);
      vec3 amber=mix(c*vec3(1.,.727,.558),vec3(.74,.304,.11)*grey,grass*.624);
      amber+=vec3(.188,.043,.047)*ramp(.236,.694,h);
      float window=ramp(.752,.935,c.r)*close;
      c=day(c,summer,amber,winter);
      c=mix(c,air(),.141+.148*ramp(.262,.855,h));
      c+=vec3(1.,.528,.17)*window*(.223*season.y+.373*season.z+.263*season.w);
      vec2 d=(vec2(v.x,h)-vec2(.43+.036*sin(t*.014),.773-.053*season.z))*vec2(4.6,1.);
      float light=(1.-.96*season.y-.69*season.w);
      c+=vec3(.994,.73,.373)*exp(-length(d)*7.6)*(.604+.248*season.z+.086*body)*light;
      c=mix(c,vec3(1.16,1.12,.982),ramp(.027,.024,length(d))*light);
      gl_FragColor=vec4(c,1.);
    }`})
  const wall=w.add(new T.Mesh(new T.PlaneGeometry(1,1),material))
  return (yaw,track,lens)=>{
    const setback=54
    const height=(lens+setback)*.414
    wall.scale.set(height*4.6,height*1.45,1)
    wall.position.set(track-Math.sin(yaw)*setback,-7.14+height*.627,-Math.cos(yaw)*setback)
    wall.rotation.y=yaw
  }
}

function drift(world){
  const r=random(505),xyz=[]
  for(let i=0;i<926;i++)xyz.push(r(),r(),r())
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  const m=world.add(new T.Points(g,new T.ShaderMaterial({
    uniforms:world.u,depthTest:false,depthWrite:false,transparent:true,
    vertexShader:`uniform vec4 season;uniform float t,ratio,tone;uniform vec2 resolution;
      varying float angle,s,bright;
      void main(){
        s=position.z;bright=position.x;
        float rain=season.y;
        float u=t*(.23+s*.37);
        vec2 p=position.xy+vec2(-u*(.11+.244*s)+.023*sin(u*2.+s*177.),-u*(.095+position.x*.083+rain*.73)+.015*cos(6.*u+position.x*44.));
        angle=sin(u*3.42+s*273.)*2.44;
        gl_Position=vec4(fract(p)*2.-1.,0.,1.);
        gl_PointSize=max(1.6,resolution.y*(.0015+pow(s,6.)*(.014-.007*season.w)+.009*rain));
      }`,
    fragmentShader:`uniform vec4 season;varying float angle,s,bright;
      void main(){
        vec2 p=gl_PointCoord-.5;float a=mix(angle,.51,season.y);
        p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
        p.x*=mix(1.7+.86*cos(a*3.),1.,season.w)+season.y*6.;
        float alpha=smoothstep(.0,.24,.5-length(p))*(.17+s*.78-.36*season.y);
        vec3 c=vec3(1.,.89,.835)-vec3(.0,.25,.17)*bright;
        c=mix(c,vec3(1.,.22+bright*.44,.063),season.z);
        c=mix(c,vec3(.915,.941,1.),season.w+season.y);
        gl_FragColor=vec4(c,alpha);
      }`})))
  m.frustumCulled=false;m.renderOrder=100
}
export async function seasons(){
  const w=new World('seasons'),sky=await art('/art/hillside.png')
  w.camera.near=4;w.camera.far=275;w.camera.fov=29;w.camera.updateProjectionMatrix()
  const palette=new T.Vector4(1,0,0,0)
  w.u.season={value:palette};w.u.echoing={value:0}
  const cars=carriages(w),span=bridge(w)
  const hillside=embankment(w,sky,season)
  grove(w,season)
  reeds(w,season)
  const water=river(w)
  const finish=w.through(season+`
    uniform float focus;
    void main(){
      float depth=1100./(275.-texture2D(depthTex,v).r*271.);
      float blur=clamp((focus/depth-1.)*3.3,0.,3.6)+.37;
      vec2 pix=blur/resolution;
      vec3 c=texture2D(frameTex,v).rgb;
      vec2 d=vec2(.96,0.);
      for(int i=0;i<8;i++){
        c+=texture2D(frameTex,v+pix*d).rgb;
        d=mat2(.737,.676,-.676,.737)*d;
      }
      c/=9.;
      c=mix(c,c*vec3(.719,.919,.997)+vec3(.013,.026,.032),season.y);
      c=mix(c,c*vec3(1.039,.902,.793)+vec3(.043,.021,.042),season.z);
      c=mix(c,c*vec3(.877,.949,1.)+vec3(.034,.041,.069),season.w);
      c+=vec3(.057,.032,.013)*exp(-3.*length(center()+vec2(.327,-.21)))*(1.+.55*tone);
      c=clamp(1.07*c-.028,0.,1.);
      gl_FragColor=vec4(finish(c,.032),1.);
    }`,{focus:54},{depth:true})
  drift(w)
  w.scene.traverse(o=>{if(o.isPoints)o.layers.set(1)})
  w.buffer.samples=4
  w.during(f=>{
    const t=300*f.progress,a=phase(60,72.762,t),b=phase(121,134.86,t),c=phase(195,207.675,t),d=phase(270.175,290.925,t)
    palette.set(1-a+d,a-b,b-c,c-d)
    const lens=(64+4*Math.sin(t*.065-.9)-12*phase(28,51,t)+14*phase(75,96,t)-10*phase(148,166,t)+16*phase(211,237,t))*Math.max(1,1.413/f.ratio)
    const yaw=.406+.317*Math.sin(.041*t)+f.x*.071
    const target=1.341*Math.sin(t*.107-.4)
    const y=3.58+1.639*Math.cos(t*.078+.64)+f.y*1.27
    w.camera.position.set(Math.sin(yaw)*lens+target,y,Math.cos(yaw)*lens)
    const aim=2.52+.733*Math.sin(.096*t)
    w.camera.lookAt(target,aim,0)
    water.update(f,target,aim)
    finish.focus.value=lens
    hillside(yaw,target,lens)
    cars.position.y=.021*Math.sin(t*17)+.015*f.kick
    span.position.x=wrap(-f.flow*7.5,24)
  })
  return w
}


// Render a second camera with the viewer reflected about the actual river plane.
// Its reversed handedness is corrected in the surface shader.
function river(w){
  const level=-7.14
  const color=w.own(new T.WebGLRenderTarget(1,1,{samples:4}))
  const mirror=w.camera.clone()
  w.camera.layers.enable(1)
  const material=new T.ShaderMaterial({
    uniforms:{...w.u,reflection:{value:color.texture}},
    side:T.DoubleSide,
    vertexShader:`varying vec2 v;varying vec3 wp;
      void main(){
        v=uv;wp=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:common+season+`uniform sampler2D reflection;uniform vec3 shadows[26];varying vec3 wp;
      void main(){
        vec2 q=gl_FragCoord.xy/resolution;
        vec2 world=wp.xz+vec2(flow*7.5,0.);
        float first=n(world*vec2(.78,3.6)+vec2(.163*t,-.67*t));
        float wave=first-.5+.53*(n(world*vec2(1.7,9.)-.39*t)-.5);
        float nearBank=ramp(-28.,24.,wp.z);
        float strength=.46+.69*nearBank+.12*wind;
        float d=abs(mod(world.x+12.,24.)-12.);
        float radius=length(vec2(d,wp.z*.61));
        wave+=.214*sin(radius*16.-t*2.)*exp(-.28*radius);
        vec2 normal=vec2(.009*(first-.5),.036*wave)*strength;
        vec3 reflected=texture2D(reflection,vec2(1.-q.x,q.y)+normal).rgb;
        vec3 depth=day(vec3(.125,.313,.326),vec3(.074,.251,.272),vec3(.457,.203,.209),vec3(.187,.37,.499));
        vec3 sky=mix(air(),vec3(.42,.773,.852),season.x*.76);
        vec3 water=mix(reflected,mix(depth,sky,.16+.21*first),.38+.29*nearBank);
        water*=.73+.29*ramp(.96,4.7,radius);
        float sun=exp(-sq((q.x-.284)*7.));
        float sparkle=ramp(.444,.668,wave);
        water+=sky*sparkle*(.269+.726*sun);
        water+=vec3(.23,.16,.087)*sun*(.26+first*.39);
        if(wp.z>11.){
          float bank=wp.z-14.7+1.14*(fb(world*vec2(.31,.8))-.5);
          float cover=ramp(-.09,.04,bank);
          float grass=fb(world*vec2(4.,2.));
          vec3 green=day(vec3(.406,.498,.228),vec3(.124,.285,.23),vec3(.489,.29,.107),vec3(.789,.821,.83));
          float brushField=fb(world*.435);
          float stain=fb(world*vec2(.186,.257)+57.);
          vec3 turf=green*(.62+.393*grass+.31*brushField-.23*stain);
          turf=mix(turf,vec3(.219,.193,.108),ramp(.33,.13,brushField)*(.46-.37*season.w));
          float shadow=0.;
          for(int i=0;i<26;i++){
            vec3 tree=shadows[i];
            vec2 offset=(wp.xz-tree.xy)/tree.z;
            float shade=exp(-8.9*dot(offset-vec2(.17,.045),offset-vec2(.17,.045)));
            shadow=max(shadow,shade);
          }
          turf=mix(turf,turf*vec3(.463,.534,.629),shadow*(.749+.25*stain));
          vec3 soil=vec3(.145,.162,.181)*(.91+.48*grass);
          water=mix(water,mix(soil,turf,ramp(.248,1.193,bank+.613*grass)),cover);
        }
        gl_FragColor=vec4(water,1.);
      }`})
  const plane=w.add(new T.Mesh(new T.PlaneGeometry(615,400),material))
  plane.rotation.x=-Math.PI/2;plane.position.y=level;plane.position.z=-44.
  plane.layers.set(1)
  w.capture=r=>{
    const scale=Math.min(.625,1440/r.domElement.width,1080/r.domElement.height)
    color.setSize(Math.max(1,Math.round(r.domElement.width*scale)),Math.max(1,Math.round(r.domElement.height*scale)))
    w.u.echoing.value=1
    r.setRenderTarget(color)
    r.render(w.scene,mirror)
    r.setRenderTarget(null)
    w.u.echoing.value=0
  }
  return {update(f,x,y){
    if(mirror.aspect!==w.camera.aspect){
      mirror.aspect=w.camera.aspect;mirror.updateProjectionMatrix()
    }
    mirror.position.copy(w.camera.position)
    mirror.position.y=level*2-mirror.position.y
    mirror.up.set(0,-1,0)
    mirror.lookAt(x,level*2-y,0)
  }}
}

