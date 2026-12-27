import * as T from 'three'
import {World,art,TAU,random,texture2d} from './stage'

// Build all vane details in local space once. A full mip chain integrates fine
// strokes when a barb turns edge on. There is no periodic screen-space comb.
function plumeInk(w,seed,large){
  const rand=random(seed)
  const px=large?1024:448
  const map=texture2d(px,px*3,(c)=>{
    c.scale(px/1024,px/1024)
    c.lineCap='round'
    const line=(x,y,x1,y1,x2,y2,x3,y3,color,size)=>{
      c.strokeStyle=color;c.lineWidth=size;c.beginPath()
      c.moveTo(x,y);c.bezierCurveTo(x1,y1,x2,y2,x3,y3);c.stroke()
    }
    const shaft=512
    for(const side of [-1,1]){
      const gaps=side>0?[.107,.29,.36,.532,.553,.608,.77,.865]:[.185,.248,.443,.476,.575,.703,.841]
      const notches=gaps.map(a=>[a+(rand()-.5)*.023,rand()*.012+.003,.18+rand()*.43])
      const width=side===1?368:309
      for(let j=0;j<1430;j++){
        const u=(j+rand()*.81)/1430
        const base=2574-2464*u
        const down=Math.max(0,1-u*5)
        const skirt=Math.pow(Math.sin(u*Math.PI),.626)*(1.26-.653*u)
        let spread=1,drift=0
        for(const [a,b,amount] of notches){
          const t=(u-a)/b
          spread-=amount*Math.exp(-t*t*1.8)
          drift+=Math.sign(t)*Math.exp(-Math.abs(t)*1.3)*amount*37
        }
        const edge=width*skirt*(.968+.011*Math.sin(u*47+side)+.011*Math.sin(u*83)+.013*rand())
        const len=side*(edge*(1+down*rand())*spread+rand()*11)*(1-u**12*.46)
        const height=(1-u)*(.282+.24*u)*1170*(.149+.846*(1-down))+rand()*7
        const sway=down*(rand()-.35)*233+drift
        const twig=rand()*15
        const x2=shaft+len*.827
        const val=rand()
        const glow=side>0?1:.81
        const grey=glow*(177+64*val+19*u)
        const color='rgba('+Math.round(grey*.998)+','+Math.round(grey*1.021)+','+Math.round(grey*1.069)+','+(.62+.27*rand())+')'
        line(shaft,base,shaft+len*.193,base-height*.285,x2,base-height*.465+sway*.41,shaft+len,base-height+sway,color,2.45+rand()*2.8)
        if(j%5===0)line(shaft,base,shaft+len*.25,base-height*.35,x2,base-height*.46+sway*.45,shaft+len+side*twig,base-height+sway-twig,'rgba(255,249,218,.57)',1.46)
      }
      for(let j=0;j<226;j++){
        const y=2424+rand()*239,x=side*(36+rand()*217),h=rand()*245+83
        line(shaft,y,shaft+x*.54,y-h*.21,shaft+x*.71,y-h,shaft+x,y-h+rand()*104,'rgba(246,244,233,'+(.126+.331*rand())+')',1.05+rand()*2.3)
      }
    }
    for(let j=0;j<144;j++){
      const a=j/144,y=2970-a*2868
      const size=17.1*Math.pow(1-a,.83)+1
      line(511,y,511,y-7,511,y-16,511,y-20,'#987142',size+2.46)
      line(513,y,513,y-7,513,y-16,513,y-20,'#f2d9a7',size)
      line(515,y,515,y-7,515,y-16,515,y-20,'#fffbee',size*.526)
    }
  })
  map.anisotropy=8;map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.premultiplyAlpha=true
  return w.own(map)
}
const plumeVertex=`
  varying vec2 v;varying vec3 normalV;varying float flex;
  uniform float flow,wind,offset;
  void main(){
    v=uv;
    float x=position.x,y=position.y;
    float stroke=flow*2.07+offset;
    float lift=sin(stroke+y*1.47);
    float bend=.243+.095*sin(stroke*.48);
    float arc=.133*y*y+.062*lift*v.y;
    float torsion=.43*sin(stroke*.784+y*1.32);
    vec3 p=vec3(x*.382+bend*y*y+.061*y+.019*lift,y,
      arc-abs(x)*.089+x*.31*torsion+v.y*v.y*wind*.049*lift);
    p.y+=x*x*.033*sin(5.*v.y+stroke);
    float slope=.266*y+.091*cos(stroke+y*1.47)*v.y+.043*lift;
    vec3 U=vec3(.382,.0,-.089*sign(x)+.31*torsion);
    vec3 V=vec3(bend*2.*y+.06,1.,slope+.176*x*cos(stroke*.784+y*1.32));
    normalV=normalMatrix*normalize(cross(U,V));flex=arc;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`
const plumeFragment=`varying vec2 v;varying vec3 normalV;varying float flex;
uniform sampler2D barbs;uniform float blur,opacity,shimmer;
void main(){
  vec4 ink=texture2D(barbs,v,blur);
  if(ink.a<.003)discard;
  vec3 d=ink.rgb/max(.05,ink.a);
  vec3 N=normalize(normalV);
  float grazing=1.-abs(N.z);
  float light=dot(N,normalize(vec3(.63,.44,.58)));
  float x=abs(2.*v.x-1.);
  float edge=smoothstep(.29,.89,x);
  float cool=clamp(.48-.44*light+.34*(1.-v.y)-.41*edge,.02,.96);
  vec3 color=mix(vec3(1.142,1.048,.894),vec3(.43,.674,.899),cool);
  color*=mix(.544,1.19,d.g);
  float shaft=1.-smoothstep(.001,.012,abs(v.x-.501));
  color=mix(color,vec3(1.,.913,.708),shaft*.72);
  color+=vec3(.22,.175,.092)*(edge+.41*grazing+.094*shimmer+.35*flex);
  gl_FragColor=vec4(color,ink.a*opacity*(.969-.228*edge));
}`
export function dust(world,quantity,color,seed=51){
  const g=new T.BufferGeometry(),rand=random(seed),p=[],pos=[]
  for(let i=0;i<quantity;i++){
    p.push(rand(),rand(),rand(),rand());pos.push(0,0,0)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('params',new T.Float32BufferAttribute(p,4))
  const material=new T.ShaderMaterial({uniforms:world.u,transparent:true,depthWrite:false,
    vertexShader:`attribute vec4 params; uniform float t,high,hat;uniform vec2 resolution,pointer;varying float a;
      void main(){
        vec2 p=params.xy;
        p.x+=t*(.004+.009*params.z)+.032*sin(t*.27+p.y*56.);
        p.y+=t*(.014-.019*params.z)+.016*cos(t*.47+p.x*19.);
        gl_Position=vec4(fract(p+params.w*pointer*.041)*2.-1.,.91,1.);
        gl_PointSize=(1.6+9.*pow(params.z,9.)+hat*.33)*(resolution.y/960.);
        a=params.w*(.58+.3*high)*(.51+.49*sin(params.x*81.+t*.85));}`,
    fragmentShader:`varying float a;void main(){gl_FragColor=vec4(${color},a*(1.-smoothstep(.08,.49,length(gl_PointCoord-.5))));}`})
  const points=world.add(new T.Points(g,material));points.frustumCulled=false
}
export async function feather(){
  const world=new World('feather'),sky=await art('/art/cloud.png')
  world.screen(`uniform sampler2D sky;
    void main(){
      vec2 uv=fit(1.778);
      uv=(uv-.5)*(.921+.049*sin(t*.036))+.5+pointer*.017;
      vec3 c=texture2D(sky,uv).rgb;
      vec2 d=uv-vec2(.834,.155+ .69);
      float ray=atan(d.x,-d.y);
      float stream=pow(n(vec2(ray*18.+.08*t,3.)),3.)*.6+n(vec2(ray*8.-.063*t,6.))*.45;
      c+=vec3(1.,.873,.61)*(.19*stream+.113+.038*note+.073*shimmer)*exp(-length(d)*2.9);
      gl_FragColor=vec4(finish(c,.029),1.);
    }`,{sky})

  const rand=random(45),geom=new T.PlaneGeometry(2,2,22,76)
  const maps=[plumeInk(world,349,true),plumeInk(world,74,false),plumeInk(world,3,false)]
  for(let i=0;i<16;i++){
    const main=i===0
    const k=rand()*TAU,r=rand(),b=rand(),speed=.017+.016*rand()
    const z=main?.22:rand()*3.47-2.12
    const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
      uniforms:{...world.u,offset:{value:k},barbs:{value:maps[main?0:1+i%2]},blur:{value:main?0:.8+Math.abs(z)*.497},opacity:{value:main?1:.32+rand()*.45}},
      vertexShader:plumeVertex,fragmentShader:plumeFragment})
    const mesh=world.add(new T.Mesh(geom,mat))
    mesh.scale.setScalar(main?.475:.057+.108*rand())
    world.during(f=>{
      const t=f.flow,wind=t*.57+k,far=(4-z)/4
      if(main){
        mesh.position.set((.26*Math.sin(t*.303)+.15*Math.sin(t*.584)+f.x*.22)*Math.min(f.ratio,1),
          .017+.135*Math.sin(t*.437)+.032*f.wind,.127+.41*Math.cos(t*.248))
        mesh.rotation.set(.3*Math.cos(t*.456),.53*Math.sin(.642*t)+.46*Math.sin(.394*t),
          -.84+Math.sin(t*.479)*.69+.138*Math.cos(t*.91)+.09*f.body,'ZXY')
        mesh.scale.setScalar((.428+.058*Math.sin(.134*t)) * Math.min(1,f.ratio*1.43))
      }else{
        const y=(b+t*speed)%1
        mesh.position.set(((r+t*.01+.038*Math.cos(wind))%1-.5)*2.48*f.ratio*far,
          (1.28-y*2.56+.072*Math.sin(wind))*far+.028*f.wind,z+.162*Math.sin(wind))
        mesh.rotation.set(Math.sin(wind)*.58,wind*.8,Math.sin(wind+k)+k+t*.22)
      }
    })
  }
  dust(world,173,'1.,.99,.856')
  return world
}

export async function cuts(){
  const world=new World('cut')
  const [wing,hand]=await Promise.all([art('/art/wing.png'),art('/art/lettering.png')])
  const strikes=Array.from({length:5},()=>new T.Vector4())
  world.screen(`
    uniform sampler2D wing,hand;
    uniform vec4 strikes[5];
    float brush(vec2 q){
      vec2 st=clamp(q,0.,1.);
      float mask=ramp(.986,.039,texture2D(hand,st).g);
      return mask*float(st==q);
    }
    void main(){
      vec2 p=center(),uv=fit(1.779),q=uv-.5;
      float scene=mod(floor(max(0.,bar)/4.)+section,5.);
      float hard=float(scene==2.||scene==4.);
      float closeup=float(scene==3.||scene==1.);
      float impact=thump*thump;
      float tilt=.019*sin(section*8.51)+.012*sin(flow*.7)+.006*impact;
      vec2 s=mat2(1.,-tilt,tilt,1.)*q*(.961-.059*phase-closeup*.188-.024*impact)+.5;
      s+=closeup*vec2(.081,.103)+pointer*.017;
      vec2 dx=dFdx(s),dy=dFdy(s);
      float pulp=n(p*331.),dye=fb(p*6.+19.);
      float score=0.,flake=0.,cut=0.,offset=0.;
      // The strongest mid-band attacks leave physical strokes. Each stroke
      // has its own length, angle, brush tooth, attack and drying time.
      for(int i=0;i<5;i++){
        vec4 z=strikes[i];
        if(z.x>1.35)continue;
        float w=z.y,angle=z.w;
        vec2 b=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*vec2(p.x-.067,p.y-z.z);
        float u=b.x/max(.72,.565*ratio)+.5;
        float show=ramp(0.,.105+.056*(1.-w),z.x);
        float drag=ramp(1.173,.065,z.x)*ramp(0.,.013,z.x);
        float gen=z.z*413.;
        float yr=b.y+.048*sq(b.x)+.009*(dye-.5)+.011*(pulp-.5);
        float bristle=n(vec2(6.*b.x+gen,434.*yr))+.217*pulp;
        float head=show*1.88-.38;
        float width=(.012+.054*w*w)*ramp(-.6,.42,u)*ramp(1.43,.764,u)*drag;
        float dist=abs(yr)/max(.0003,width);
        float fill=ramp(bristle+.65,bristle+.219,dist)*ramp(head,head-.086,u);
        cut=max(cut,fill*drag*w);
        score=max(score,ramp(.004+.003*w,.0001,abs(yr+width*1.54))*fill*drag);
        offset+=fill*drag*w*sign(yr)*.021;
        vec2 cell=vec2(b.x*58.,b.y*92.)+gen;
        float seed=hash(floor(cell));
        float fleck=ramp(.12,.004,length(fract(cell)-.5)*(.8+seed));
        flake+=fleck*step(.67,seed)*ramp(.17,.02,abs(yr))*ramp(.46,.013,abs(u-head))*drag;
      }
      s+=vec2(offset,.41*offset);
      vec3 ink=vec3(.063,.044,.043),cream=vec3(1.,.921,.778),red=vec3(.943,.122,.048);
      vec3 c=textureGrad(wing,s,dx,dy).rgb;
      float sun=ramp(.29,.64,c.r-c.g);
      if(hard>.5){
        vec3 reversed=mix(ink,mix(red,cream,sun),ramp(.18,.57,c.r));
        c=mix(c,reversed,.94)+.076*(c-.46);
      }
      vec3 mis=textureGrad(wing,s+vec2(.0064,-.0023)*snap,dx,dy).rgb;
      c.r=mix(c.r,mis.r,.77*snap);
      c+=vec3(.11,.055,.018)*sun*thump;
      c=mix(c,mix(red,ink,step(.46,c.r)),cut*.89);
      c=mix(c,cream,sat(score+flake*glint));
      // Ragged hand-inked field. The wet edge grows with the phrasing of
      // the voice, while only the registration of the ink reacts to the hit.
      float width=min(.447,ratio*.355);
      vec2 local=vec2(p.x+ratio*.5-min(ratio*.229,.345),p.y-.017)/width;
      vec2 st=vec2(local.x+.059*local.y,local.y*.66667)+.5;
      vec2 edge=vec2(st.x+.017*inflection,st.y);
      float torn=fb(edge*vec2(27.,3.7))+.31*n(edge*vec2(152.,9.))+.23*pulp;
      float dry=abs(st.x-.47+.068*st.y)-.633-.235*(torn-.79)-.043*pressure;
      float field=ramp(.071,-.113,dry)*ramp(.38,-.086,abs(st.y-.56)-.513);
      float strip=ramp(.029,.004,abs(dry-.042))*ramp(.54,.93,torn);
      c=mix(c,ink*(.64+.52*dye),field*.982);
      c=mix(c,red,strip*.845);
      float print=brush(st),echo=brush(st+vec2(-.006,.008)*(.51+snap*2.22));
      float eng=ramp(.24,.204,st.y+.036*st.x);
      vec3 letter=mix(cream,vec3(1.,.267,.079),eng*.87);
      letter+=vec3(.113,.092,.04)*glint;
      c=mix(c,red,echo*(.5+.43*snap));
      c=mix(c,letter*(.913+.119*pulp),print);
      gl_FragColor=vec4(finish(c,.057),1.);
    }`,{wing,hand,strikes})
  world.during(f=>{
    const hits=f.score.accents?.snap
    let count=0
    if(hits)for(let i=f.snapIndex;i>=0&&count<5;i--){
      const [at,power]=hits[i]
      if(f.t-at>1.35)break
      if(power<.464)continue
      strikes[count++].set(f.t-at,power,.267*Math.sin(i*7.328),.284+.345*Math.cos(i*3.799))
    }
    for(;count<5;count++)strikes[count].x=20
  })
  return world
}
