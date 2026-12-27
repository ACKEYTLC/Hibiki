import * as T from 'three'
import {World,common,art,TAU,random,clamp,mix} from './stage'
import {indexAt} from './audio'

const swimVert=`
  uniform float t,pace,k,style;
  varying vec2 v;
  varying vec3 N,local,wp;
  void main(){
    vec3 p=position;local=p;v=uv;
    float a=max(0.,-p.x-.086);
    float stroke=pace-5.66*a;
    float bend=.192*sin(.49*t+k);
    float amp=.045*a+.079*a*a;
    float slope=(.045+.158*a)*sin(stroke)-5.66*amp*cos(stroke)+2.*a*bend;
    vec2 axis=normalize(vec2(1.,-slope));
    float dx=a*mix(.93,.971,cos(stroke)*.5+.5);
    if(a>0.)p.x=-.086-dx;
    p.xy+=vec2(-axis.y,axis.x-1.)*position.y;
    p.y+=amp*sin(stroke)+bend*a*a;
    if(style==1.)p.z+=abs(p.y)*(.18+.22*sin(pace+uv.x*3.4+k));
    if(style==2.)p.z+=sin(v.x*5.+pace)*.064*a;
    p.z+=.015*sin(pace*.46+3.*p.x);
    N=normalMatrix*vec3(axis*normal.x+vec2(-axis.y,axis.x)*normal.y,normal.z);
    vec4 world=modelMatrix*vec4(p,1.);wp=world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`
const swimFrag=common+`
  uniform float k,style,shade;
  varying vec3 N,local,wp;
  void main(){
    float z=-local.x;
    vec3 norm=normalize(N);
    float skin=clamp(norm.z,0.,1.);
    float seed=k*41.53;
    vec2 coord=vec2(z,local.y);
    float tooth=n(coord*314.);
    float fleck=fb(coord*11.+seed);
    vec2 s=(coord+vec2(.02*sin(local.y*25.),.009*sin(z*22.)))*vec2(55.,88.);
    s.y+=floor(s.x)*.5;
    float speck=hash(floor(s));
    vec2 cell=fract(s)-.5;
    float scale=smoothstep(.26,.52,cell.x+sq(cell.y)*1.58);
    float scales=ramp(.19,.27,z)*ramp(.82,.67,z);
    float blotch=fb(vec2(z*5.1,local.y*7.1)+seed+.4*fleck)+.245*(fleck-.5)+.089*(tooth-.5);
    float red=ramp(.483,.521,blotch);
    float black=ramp(.66,.69,fb(coord*8.1-seed)+.17*fleck);
    vec3 pearl=mix(vec3(.42,.592,.642),vec3(1.,.948,.761),.37+.56*skin);
    vec3 c=pearl;
    vec3 rust=mix(vec3(.837,.066,.018),vec3(1.,.43,.047),fleck*.77+.23*skin);
    if(k<1.){
      red=max(red,ramp(.068,.036,length((coord-vec2(.13,0.))*vec2(.79,1.))+.017*fleck));
      c=mix(pearl,rust,red);
      c=mix(c,vec3(.058,.089,.12),black*ramp(.22,.29,z)*.92);
    }else if(k<2.){
      c=mix(pearl,vec3(.156,.335,.412),.77*red);
      c=mix(c,vec3(.03,.11,.16),black*.78);
      c=mix(c,vec3(1.,.269,.029),ramp(.053,.043,length((coord-vec2(.14,0.))*vec2(.77,1.))+.01*fleck));
    }else c=mix(rust,vec3(1.,.74,.145),.41+.22*fleck);
    float alpha=1.;
    if(style>0.&&style<4.){
      float end=v.x;
      float streaks=pow(.5+.5*cos(v.y*144.+2.*sin(3.*end)+.66*sin(v.y*344.)+end*2.),3.);
      float ray=pow(.5+.5*cos(v.y*301.-end*7.),4.);
      c=mix(pearl,vec3(1.,.835,.55),.22+.19*streaks);
      if(k>1.9)c=vec3(.93,.54,.116);
      c*=.73+.32*streaks+.14*ray;
      alpha=(.87-.38*end+.19*ray)*ramp(1.,.948+.025*streaks,end);
      if(style==3.)alpha*=.65;
      skin=.84;
    }else if(style==0.) {
      c*=1.-scales*(.148*scale+.072*speck);
      c+=scales*vec3(.17,.145,.116)*step(.92,speck)*ramp(.19,.48,cell.x);
      float gill=abs(z-.202+.012*sq(local.y*11.));
      c*=1.-.4*exp(-gill*410.)*ramp(.037,.087,abs(local.y));
      c*=.65+.35*skin;
      c+=.235*pow(sat(dot(norm,normalize(vec3(-.24,.24,.93)))),24.);
      c*=.96+.04*tooth;
    }else if(style==4.)c=vec3(.88,.601,.219);
    else if(style==5.)c=vec3(.023,.022,.015)+pow(skin,13.)*.12;
    else c=vec3(.97,.86,.71);
    float caustics=fb(wp.xy*vec2(5.,8.)+vec2(0.,t*.36));
    c+=vec3(.34,.47,.42)*exp(-sq((caustics-.44)*35.))*(.17+.18*skin);
    c+=vec3(.088,.153,.167)*(1.-skin);
    c=mix(c,vec3(.022,.154,.184),shade);
    gl_FragColor=vec4(c,alpha);
  }`

function net(rows,cols,fn){
  const xyz=[],uv=[],indices=[]
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const u=i/rows,v=j/cols
    xyz.push(...fn(u,v));uv.push(u,v)
    if(i>0&&j>0){
      const k=(cols+1)*i+j
      indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
const widths=[.036,.059,.075,.084,.098,.101,.099,.094,.086,.078,.066,.052,.039,.026,.023,.019]
function fish(world,k){
  const root=world.add(new T.Group()),time={value:0},shade={value:0}
  const mat=new Map()
  const part=(g,style=0)=>{
    if(!mat.has(style))mat.set(style,new T.ShaderMaterial({
      uniforms:{...world.u,k:{value:k},style:{value:style},shade,pace:time},
      side:T.DoubleSide,transparent:style>0&&style<4,depthWrite:!(style>0&&style<4),forceSinglePass:true,
      vertexShader:swimVert,fragmentShader:swimFrag}))
    const m=new T.Mesh(g,mat.get(style))
    root.add(m);return m
  }
  part(net(92,52,(u,v)=>{
    const a=v*TAU,i=u*(widths.length-1),j=Math.floor(i),r=mix(widths[j],widths[j+1]||.019,i-j)
    const tip=clamp(u*27)**.39
    return [-.783*u,Math.cos(a)*r*tip,Math.sin(a)*r*1.14*tip]
  }))
  // A forked, flowing caudal fin and two pairs of independently fanning fins.
  part(net(32,50,(u,v)=>{
    const b=v*2-1
    return [-.729-u*(.235+.088*Math.pow(Math.abs(b),1.48)+.01*Math.sin(v*12.)),b*(.015+.113*u**1.24)+.014*u*u,
      -.009+.034*Math.cos(b*4.+u*3.)*u+.052*b*u]
  }),2)
  for(const sign of [-1,1]){
    for(const [base,width,w] of [[.219,.074,1],[.481,.048,.61]]){
      part(net(21,32,(u,v)=>{
        const shape=(1-.34*v*v)*(.88+.12*Math.sin(4.*v))*(1-.09*Math.sin(v*10.))
        return [-base-w*(u*(.094+.166*v)*shape+.032*v),
          sign*(width+w*u*(.171-.108*v)*shape),-.012+u*w*.017*Math.sin(v*6.)]
      }),1)
    }
    for(const [x,y,z,r,style] of [[-.106,.068,.034,.015,4],[-.104,.073,.039,.011,5],[-.103,.073,.048,.0038,6]]){
      part(new T.SphereGeometry(r,14,9).translate(x,y*sign,z),style)
    }
    const curve=new T.CatmullRomCurve3([new T.Vector3(-.023,.039*sign,0),new T.Vector3(-.056,.069*sign,-.013),
      new T.Vector3(-.111,.095*sign,-.016)])
    part(new T.TubeGeometry(curve,10,.00164,5),6)
  }
  part(net(32,18,(u,v)=>[-.294-.363*u-.075*v,.036*v*Math.sin(3*u+k),
    .114-.065*u+.058*v*(1-u)*Math.sin(u*Math.PI)**.5]),3)
  return {root,time,shade}
}
function driftingLeaves(world){
  const rand=random(6221)
  const stem=new T.Shape()
  for(let i=0;i<7;i++){
    const a=(i-3)*.663
    const lines=[[0,.17],[-.081,.29],[-.16,.397],[-.09,.402],[-.155,.524],[-.09,.51],[-.12,.62],[-.072,.60],[0,.974]]
    const k=1-.045*Math.abs(i-3)**1.76
    for(const [x,y] of [...lines,...lines.slice(0,-1).reverse().map(([x,y])=>[-x,y])]){
      stem.lineTo(k*(Math.cos(a)*x+Math.sin(a)*y),k*(Math.cos(a)*y-Math.sin(a)*x))
    }
  }
  stem.lineTo(-.016,-.66);stem.lineTo(.012,-.66);stem.closePath()
  const geometry=new T.ShapeGeometry(stem)
  for(let i=0;i<19;i++){
    const material=new T.ShaderMaterial({uniforms:{...world.u,id:{value:rand()}},side:T.DoubleSide,
      vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:common+`uniform float id;
      void main(){
        float r=length(v);
        float vein=abs(sin(atan(v.x,v.y)*4.74));
        vec3 c=mix(vec3(.54,.09,.035),vec3(1.,.57,.08),id*.7+.27*r);
        c*=.68+.35*n(v*8.)+.17*grain();c+=.19*ramp(.077,.012,vein);
        gl_FragColor=vec4(c,1.);
      }`})
    const m=world.add(new T.Mesh(geometry,material))
    const a=rand(),theta=rand()*TAU,d=.34+.59*rand(),r=rand(),z=rand()
    m.scale.setScalar(.013+.043*r*r)
    world.during(f=>{
      const t=f.t,angle=theta+t*(.033+.048*a)
      m.position.set(d*2*Math.cos(angle)*1.49,d*1.37*Math.sin(angle),.46+.02*z)
      m.rotation.set(.21*Math.sin(.87*t+theta),.29*Math.cos(.81*t+theta),theta+t*.19+.21*Math.sin(angle*7))
    })
  }
}

export async function lake(){
  const world=new World('lake'),canopy=await art('/art/canopy.png')
  const pool=world.screen(`
    void main(){
      vec2 p=center();
      float blue=fb(p*2.48+vec2(.06,-.037)*t);
      float beam=fb(vec2((p.x-p.y*.59)*5.+.021*t,p.y*.68));
      float s=exp(-sq((p.x-.34*p.y+.1)*1.7));
      vec3 c=vec3(.006,.029,.045)+vec3(.019,.21,.244)*(blue*.35+s*beam*.79);
      c+=vec3(.05,.077,.115)*beam*s*ramp(-.37,.46,p.y);
      vec2 ripple=p*8.;
      float a=fb(ripple*.73+.13*t),b=fb(ripple-.08*t);
      float lattice=min(abs(.63-a),abs(.38-b));
      c+=vec3(.053,.136,.118)*exp(-sq(lattice*42.))*blue*s*.43;
      gl_FragColor=vec4(c,1.);
    }`)
  const pair=[fish(world,0),fish(world,1),fish(world,2)]
  const rings=Array.from({length:5},()=>new T.Vector3())
  const head=pair.map(()=>new T.Vector3())
  driftingLeaves(world)
  const rnd=random(32),bits=[]
  for(let i=0;i<780;i++)bits.push(rnd(),rnd(),rnd())
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(bits,3))
  const motes=world.add(new T.Points(g,new T.ShaderMaterial({uniforms:world.u,depthWrite:false,transparent:true,
    vertexShader:`uniform float t,high;uniform vec2 resolution;varying float a;
     void main(){
       vec2 p=position.xy;
       p+=vec2(.018*sin(447.*p.y+t*.47)+t*.004,-t*.009*position.z);
       gl_Position=vec4(fract(p)*2.-1.,.32,1.);
       gl_PointSize=max(1.,resolution.y*(.0011+.0042*pow(position.z,8.)));
       a=(.24+.18*high)*(.5+.5*sin(73.*position.y+t))*(.54+.45*position.z);
     }`,fragmentShader:`varying float a;void main(){vec2 d=gl_PointCoord-.5;gl_FragColor=vec4(1.,.844,.54,a*exp(-14.*dot(d,d)));}`
  })))
  motes.frustumCulled=false
  world.through(`
    uniform sampler2D canopy;
    uniform vec3 rings[5],head[3];
    void main(){
      vec2 p=center(),d=p-vec2(.142*cos(.031*t)+.035*pointer.x,.133+.073*sin(t*.052));
      vec2 river=p*vec2(7.,10.);
      float a=fb(river*.59+vec2(.127,-.125)*t);
      float b=n(river*1.86+vec2(.29,.41)*t);
      float micro=n(river*vec2(6.,12.)+t*.51);
      float jitter=.42*(b-.5)+.88*(a-.5)+.056*(micro-.5);
      vec2 gradient=vec2(0.);
      for(int i=0;i<5;i++){
        vec2 delta=p-rings[i].xy;
        float age=rings[i].z;
        float radius=length(delta*vec2(1.,1.047));
        float x=radius+.012*jitter-.101*age;
        float local=fb(river*2.8+.21*t+float(i)*3.);
        float front=x+.0037*(local-.5);
        float wave=(sin(front*411.)*.67+.33*sin(front*263.+local))*exp(-sq((x+.009)/.017)-1.39*age);
        float spread=ramp(.0,.115,age)*ramp(1.27,.72,age)*ramp(.19,.68,local);
        gradient+=.51*wave*spread*delta/max(radius,.008);
      }
      for(int i=0;i<3;i++){
        vec2 delta=p-head[i].xy;
        float r=length(delta);
        gradient+=delta/max(.001,r)*sin(113.*r-4.2*t)*exp(-r*19.)*.23*head[i].z;
      }
      vec2 normal=vec2(jitter,(a-.5)*.63+(b-.5)*.25+sin(253.*p.y+t)*.007)+gradient*.79;
      vec2 uv=v+normal*vec2(.008,.009);
      vec3 c=texture2D(frameTex,uv).rgb;
      vec2 ref=(fit(1.778)-.5)*.985+.5+normal*.031+pointer*.042+vec2(.009*sin(.13*t),0.);
      float openSky=texture2D(canopy,ref).r;
      float tree=1.-openSky;
      c*=1.-tree*.44;
      vec2 moon=d+normal*vec2(.026,.051);
      moon.y*=1.069;
      float r=length(moon);
      float mask=ramp(.114,.110,r);
      float silver=exp(-r*8.55);
      float glaze=fb(moon*61.+.006*t);
      float glowRing=ramp(.002,.0,abs(r-.1128));
      vec3 ambient=vec3(.178,.283,.291)*exp(-r*3.36)*(.61+a);
      c+=openSky*(ambient+silver*vec3(.144,.138,.094));
      vec3 highlight=vec3(1.,.963,.814)*(.76+.33*glaze)+glowRing*.21;
      float submerged=ramp(.17,.49,c.r);
      c=mix(c,highlight,mask*(.79-.213*submerged-.32*ramp(.85,1.,progress))*openSky);
      float spec=dot(normal,vec2(.75,.43));
      c+=vec3(.57,.85,.861)*sat(spec)*(.26+.41*silver)*openSky;
      c+=vec3(.821,.675,.365)*ramp(.32,.49,spec)*.35*(.61+shimmer*.21);
      c+=vec3(.14,.29,.29)*ramp(.173,.386,spec)*.48*openSky;
      c+=vec3(.184,.311,.29)*ramp(.89,1.,micro)*.22*openSky;
      c*=.99-.77*dot(v-.5,v-.5);
      c=pow(max(c,vec3(0.)),vec3(.944,.965,.987));
      gl_FragColor=vec4(c+(grain()-.5)*.038,1.);
    }`,{canopy,rings,head})
  world.during(f=>{
    const t=f.t
    const notes=f.score?.notes||[],idx=indexAt(notes,t)
    const step=(a,b)=>T.MathUtils.smootherstep(t,a,b)
    const crossing=step(35.587,52.51)-step(88,96.05)+step(144.41,161.33)-step(180.69,200.04)
    const quiet=step(200.04,219.38)
    const focus=.89+.123*Math.sin(.032*t)+.096*Math.sin(.096*t)+.176*crossing-.22*quiet
    const a=f.flow*.137-.617+.38*Math.sin(.047*t)
    const r=f.ratio
    const radius=Math.min(.705,r*.45)
    pair.forEach(({root,time,shade},i)=>{
      const far=i===2
      const theta=a+i*Math.PI+.064*Math.sin(t*.39+i)+(far?t*.08:0)+i*(.79*Math.sin(t*.071)+crossing*.56)
      const drift=Math.sin(.043*t+.18*i)**2
      const orbit=radius*(.84+.54*drift+.135*Math.sin(.07*t+i)-.216*crossing+.71*quiet)*(far?1.48:1)
      const x=Math.cos(theta)*orbit,y=(.56-.084*drift)*Math.sin(theta)+(far?.37:-.073+.162*Math.sin(t*.072+i))
      const speed=Math.sin(.39*t+i*1.5)
      const k=(far?.49:(i?.87:.98))*Math.min(1,r*1.15)*focus
      const rot=Math.atan2(.55*Math.cos(theta),-orbit*Math.sin(theta))
      root.rotation.set(.06*speed,.048*Math.sin(t*.61+i),rot,'ZYX')
      root.position.set(x+Math.cos(rot)*k*.295,y+Math.sin(rot)*k*.295,far?-.64:-.12+.173*speed)
      root.scale.setScalar(k)
      time.value=2.76*f.flow+2.1*i+.43*Math.sin(t*1.28)+.147*f.wind
      shade.value=far?.59+.32*quiet:.082+.13*(1-speed)+.461*quiet
      const p=root.position.clone().project(world.camera)
      head[i].set(p.x*.5*r,p.y*.5,1-shade.value)
    })
    for(let i=0;i<5;i++){
      const k=idx-i,age=t-(notes[k]??-20)
      rings[i].set(Math.sin(k*735.8)*r*.39,.328*Math.sin(k*37.17),age)
    }
  })
  return world
}
