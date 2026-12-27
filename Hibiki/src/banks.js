import * as T from 'three'
import {common,random,surfaceLayer,clamp} from './stage'

// Paint-space landmarks. A bank is 1050 units across, y runs down the print.
// A leaf released at t0 samples precisely the same bend as its parent twig.
const blossom=[[104,256],[138,299],[168,250],[190,266],[222,233],[252,230],[264,273],[288,289],
  [218,196],[318,245],[273,208],[297,157],[318,116],[330,166],[346,178],[388,136],
  [395,154],[410,133],[452,170],[462,182],[269,103],[242,60],[122,128],[194,84],[158,159],[332,44]]
const fan=[[273,178],[291,192],[306,166],[326,156],[361,190],[383,190],[348,111],[371,100],
  [393,99],[419,123],[431,102],[467,106],[420,42],[446,56],[469,37],[500,32],
  [532,12],[561,33],[619,50],[640,66],[663,56],[703,20],[751,32]]
const {sin,cos,PI}=Math
function gust(x,y,t){
  const stem=x*.014+y*.009
  const wind=sin(t*1.24+stem)+.59*sin(.724*t-.4*stem)+.18*sin(t*3.31+.37*stem)
  return [2.03*wind,wind*(.47+.53*cos(stem))+.71*sin(t*1.61+.58*stem)]
}
export const branches=`
vec2 branchUv(vec2 uv,float part){
  vec2 p=vec2(uv.x*1050.,(1.-uv.y)*446.);
  float x=p.x,y=p.y;
  if(part!=1.&&part!=3.)return uv;
  float weight=0.;
  if(part==1.){
    float reach=max(ramp(328.,294.,x)*ramp(316.,286.,y),ramp(485.,452.,x)*ramp(214.,163.,y));
    float branch=ramp(26.,218.,x)*ramp(306.,185.,y-.29*x);
    float twig=ramp(120.,269.,y)*ramp(17.,113.,x);
    weight=reach*max(branch,twig);
  }else{
    float crown=ramp(234.,293.,x)*ramp(792.,716.,x);
    weight=crown*ramp(327.-x*.324,278.-x*.324,y);
    weight=max(weight,ramp(432.,383.,x)*ramp(229.,279.,x)*ramp(226.,196.,y));
  }
  if(weight<=0.)return uv;
  float stem=x*.014+y*.009;
  float wind=sin(t*1.24+stem)+.59*sin(.724*t-.4*stem)+.18*sin(t*3.31+.37*stem);
  vec2 swing=vec2(2.03*wind,wind*(.47+.53*cos(stem))+.71*sin(t*1.61+.58*stem));
  // Pin the thick parts, overlap a little clear air at the edges of the crowns.
  vec3 leaf=texture2D(river,uv).rgb;
  float mask=part==1.?ramp(.02,.166,leaf.r-leaf.g):ramp(.028,.127,leaf.r-leaf.b);
  mask=max(mask,part==1.?ramp(.34,.14,leaf.g)*.21:.31);
  return uv-weight*(.55+.45*mask)*swing*vec2(1./1050.,-1./446.);
}`

// One instanced draw per kind. Water impulses are signed gradients used by
// the colour pass to refract the actual print, reflection and lamp light.
function layer(w,scene,N,view,code,uniforms={},add=false){
  const geometry=new T.InstancedBufferGeometry()
  const quad=new T.PlaneGeometry(2,2)
  geometry.index=quad.index;geometry.attributes.position=quad.attributes.position
  const field=()=>new T.InstancedBufferAttribute(new Float32Array(4*N),4).setUsage(T.DynamicDrawUsage)
  const pos=field(),params=field()
  geometry.setAttribute('place',pos);geometry.setAttribute('state',params)
  const mat=new T.ShaderMaterial({
    side:T.BackSide,transparent:true,depthTest:false,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,
    uniforms:{...w.u,view:{value:view},...uniforms},
    vertexShader:`
      attribute vec4 place,state;uniform vec4 view;
      varying vec4 data;varying vec2 v;
      void main(){
        data=state;v=position.xy;
        vec2 p=(place.xy+v*place.zw)/vec2(1050.,446.);
        vec2 q=(vec2(p.x,1.-p.y)-view.zw)/view.xy;
        gl_Position=vec4(2.*q-1.,.0,1.);
      }`,
    fragmentShader:common+'varying vec4 data;\n'+code
  })
  const mesh=scene.add(new T.Mesh(geometry,mat));mesh.frustumCulled=false
  let n=0
  return {
    put(x,y,w,h,a,b,c,d){
      pos.setXYZW(n,x,y,w,h);params.setXYZW(n++,a,b,c,d)
    },
    end(){geometry.instanceCount=n;n=0;pos.needsUpdate=true;params.needsUpdate=true}
  }
}

const rings=`
  void main(){
    float age=data.x,seed=data.y;
    vec2 p=v;
    float bristle=n(p*vec2(4.,8.)+seed);
    float r=length(p)+.027*(bristle-.5);
    float front=.071+.806*(1.-exp(-age*2.74));
    float s=(r-front)*mix(21.,29.,data.z);
    float amplitude=smoothstep(.0,.057,age)*ramp(1.,.09,age);
    float pattern=sin(1.37*s)*exp(-sq(.268*(s+2.6)));
    float crest=pattern*amplitude*(.35+.9*bristle)*data.w*(.34+.64*abs(v.y));
    float dash=exp(-sq(10.*p.x)-sq(8.*p.y))*ramp(.167,.018,age);
    float crown=clamp(age*5.27,0.,1.);
    float y=p.y+1.54*crown*(1.-crown);
    float spit=exp(-sq(20.*(abs(p.x)-crown*.264))-sq(7.*y));
    dash=dash*.59+spit*ramp(1.,.34,crown)*smoothstep(.0,.16,crown);
    gl_FragColor=vec4(max(0.,crest),max(0.,-crest),dash*data.w,1.);
  }`
const showers=`
  uniform sampler2D hull;
  void main(){
    float a=v.x-data.x*v.y;
    float drop=exp(-sq(5.06*a))*(.93+.62*v.y)*ramp(.99,.43,abs(v.y));
    float occlude=texture2D(hull,gl_FragCoord.xy/resolution).a;
    gl_FragColor=vec4(.793,.912,.839,drop*data.y*(1.-data.z*occlude));
  }`

function rain(w,view,surface,hull){
  const r=random(5013),N=1260
  const hits=layer(w,surface,N,view,rings,{},true)
  const show=layer(w,w,N,view,showers,{hull:{value:hull}})
  const drops=Array.from({length:N},()=>[r()*46,1.43+r()*1.47,r(),r(),r(),r()])
  w.during(({t})=>{
    for(const [offset,step,x0,y0,m,k] of drops){
      const cycle=Math.floor((t+offset)/step)
      const age=t+offset-step*cycle-1.03
      const x=((x0+.38731*cycle)%1)*1180-28
      const d=((y0+.61421*cycle)%1)**1.26
      const y=326+124*d
      const speed=482+240*d+110*k
      if(age<0){
        const height=(2.17+5.14*d)*(.61+m)
        const tilt=.071+.037*sin((t-age)*.65+x*.007)+.028*k
        const len=height*tilt
        const span=len+.821+.72*d
        const top=y+speed*age-height
        if(top>-9)show.put(x+tilt*(top-y),top,span,height,len/span,(.168+.266*d)*(.48+.61*k),d<.49?1:.27,m)
      }else{
        const u=age/(.55+.31*m+.24*d)
        const radius=(6.5+d*10.6)*(.67+.56*m)
        if(u<1)hits.put(x+.96*age,y,radius,radius*(.185+.202*d),u,offset,d,.67+.45*m)
      }
    }
    hits.end();show.end()
  })
}

const leaves=`
  uniform sampler2D hull;uniform float autumn;
  void main(){
    float wet=data.z,phase=data.w;
    float tilt=data.x;
    vec2 q=v;
    q.y/=(1.-.58*wet);
    vec2 p=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*q;
    p.x/=mix(.27+.73*abs(cos(phase)),1.,wet);
    p.x+=.14*(1.-p.y*p.y)*sin(phase)*(1.-wet);
    vec3 c;
    float a;
    if(autumn>.5){
      vec2 f=vec2(p.x,p.y-.424)*1.087;
      float ang=atan(f.x,-f.y),r=length(f);
      float edge=1.+.07*sin(ang*7.)+.045*sin(ang*19.)-.23*exp(-sq(ang*10.));
      a=max(r-edge,abs(ang)-1.055);
      a=min(a,max(abs(p.x)-.032,abs(p.y-.589)-.228));
      float ribs=pow(.5+.5*cos(ang*22.),6.);
      c=mix(vec3(.618,.227,.035),vec3(1.,.727,.198),ramp(.15,.95,r));
      c+=vec3(.107,.118,.029)*ribs;
      c+=vec3(.1,.197,.068)*ramp(-.11,.0,a);
    }else{
      p.y+=.195*exp(-sq(p.x*12.))*ramp(-.28,-.6,p.y);
      p.x*=1.48+.49*p.y;
      a=length(p)-.746;
      c=mix(vec3(.971,.471,.427),vec3(1.03,.85,.742),ramp(.75,-.684,p.y));
      c.r+=.042;c.gb+=.089*ramp(-.174,-.024,a);
      c.gb-=.082*exp(-sq((p.x+p.y*.14)*9.));
    }
    c*=.876+.156*sin(phase+.4)+.06*grain();
    float aa=clamp(fwidth(a)*.7,.034,.54);
    float area=ramp(aa,-aa,a);
    float cover=texture2D(hull,gl_FragCoord.xy/resolution).a;
    vec3 shade=mix(vec3(.145,.33,.304),vec3(.06,.084,.15),autumn);
    c=mix(c,shade,wet*(.126+.17*(1.-data.y)));
    float contact=exp(-sq(q.x*1.64)-sq((q.y-.47)*3.1));
    float slip=ramp(.74,.92,abs(v.y));
    float opacity=wet*contact*.86*(1.-area)*(1.-slip);
    vec3 col=mix(shade*.24,c,area);
    gl_FragColor=vec4(col,min(1.,area+opacity)*data.y*(1.-smoothstep(.06,.88,cover)));
  }`

function orchard(w,view,surface,hull,autumn){
  const landmarks=autumn?fan:blossom
  const N=autumn?66:118,r=random(4773)
  const drops=layer(w,surface,N,view,rings,{},true)
  const petals=layer(w,w,N,view,leaves,{hull:{value:hull},autumn:{value:Number(autumn)}})
  const sequence=Array.from({length:N},(_,i)=>({
    seed:r()*17,period:15+r()*10,offset:r()*62,depth:r(),speed:r(),reach:r(),origin:i%landmarks.length
  })).sort((a,b)=>a.depth-b.depth)
  w.during(({t})=>{
    for(const {seed,period,offset,depth,speed,reach,origin} of sequence){
      const age=(t+offset)%period,birth=t-age,index=Math.floor((t+offset)/period)
      const [ax,ay]=landmarks[(origin+13*index)%landmarks.length]
      const [bx,by]=gust(ax,ay,birth)
      const x0=ax+bx,y0=ay+by
      const endY=(autumn?314:334)+(autumn?117:96)*depth
      const fall=1.18+(endY-y0)*(.011+.006*speed)
      const afloat=age-fall
      const lifespan=Math.min(14.9,period-fall-1)
      if(afloat>=lifespan)continue
      const drift=Math.max(afloat,0)
      const u=Math.min(1,age/fall)
      const flutter=seed+u*PI*(2.2+speed*2.1)
      const wet=clamp(drift*3.6)
      // Flutter dies away on contact. Current only takes over after contact.
      const air=sin(PI*u)
      const reachX=(autumn?-.207:.282)+reach*.75+.15*sin(birth*.73)
      const x=x0+u*(endY-y0)*reachX*.67+air*(16*sin(flutter)+7*cos(flutter*1.62))
                 +drift*(5+speed*6.47)+wet*2.2*sin(drift*.84+seed)
      const y=y0+(endY-y0)*u+air*5.4*sin(1.34*flutter)+wet*(.72*sin(t*2.1+seed)+drift*.28)
      const angle=seed+u*5.1+air*.914*cos(flutter)+wet*(drift*.13+.24*sin(seed+.7*t))
      const fade=clamp((lifespan-drift)/(4.3+depth*2.72))
      const opacity=clamp(age*3.4)*fade*fade*(3-2*fade)*(1.-wet*.162)
      const radius=(autumn?6.24:3.96)*(.72+depth*.65)*(.83+.37*u)*(1.-wet*.237)*(fade*.49+.51)
      petals.put(x,y,radius,radius,angle,opacity,wet,flutter*.87+wet*.35*sin(drift))
      if(afloat>0&&afloat<1.63){
        const ring=10.3+depth*9.2
        drops.put(x0+(endY-y0)*reachX*.67+drift*2.75,endY,ring,ring*(.194+.159*depth),afloat/1.63,seed,depth,1.47)
      }
    }
    petals.end();drops.end()
  })
}

export function bank(w,part,hull,aspect,seam,view){
  const field=surfaceLayer(w,{samples:0,depth:false})
  w.during(f=>{
    const u=PI*f.progress
    const lens=.966-.044*sin(u)-.026*sin(.029*f.t)
    const shift=part===1?.37+.245*cos(u):.5+(part===3?-.3337:.3337)*cos(u)
    const width=Math.min(.98,f.ratio*lens/aspect)
    const line=part===1?.325:.356
    view.set(width,lens,(1.-width)*shift+f.x*.013,seam-line*lens+f.y*.006)
  })
  if(part===2)rain(w,view,field,hull)
  else orchard(w,view,field,hull,part===3)
  return field.map
}
