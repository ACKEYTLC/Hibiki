import {bank,branches} from './banks'
import {traffic,vehicle} from './street'
import * as T from 'three'
import {art,World,random,common,surfaceLayer} from './stage'
import {ferry} from './ferry'
import {dust} from './studies'

// The camera is parallel to the print. The foreground flock has articulated wings.
function flock(world,opening){
  const rand=random(85)
  for(let i=0;i<9;i++){
    const bird=world.add(new T.Group()),wings=[]
    const mat=new T.MeshBasicMaterial({color:0x25221e,side:T.DoubleSide})
    for(const sign of [-1,1]){
      const s=new T.Shape()
      s.moveTo(0,0)
      s.quadraticCurveTo(sign*.39,.41,sign,.34)
      s.quadraticCurveTo(sign*.48,.56,0,.13)
      s.closePath()
      const wing=new T.Mesh(new T.ShapeGeometry(s,10),mat)
      bird.add(wing);wings.push(wing)
    }
    const x=rand(),y=rand(),z=rand(),speed=rand(),j=rand()
    bird.scale.setScalar(.012+.02*z)
    world.during(f=>{
      const t=f.t
      bird.position.set((((opening?.59:.38)+t*.018+x*.19)%1-.5)*2.46*f.ratio,
        .083+y*.185+x*.15+.043*Math.cos(t*.32+j*5),-.05)
      const angle=Math.sin(t*(4+speed)+x*93)
      bird.rotation.z=(j-.5)*.56+Math.sin(t*.32+x*5)*.12
      wings[0].rotation.z=-angle*.28;wings[1].rotation.z=angle*.28
    })
  }
}
export async function morning(opening=false){
  const world=new World(opening?'opening':'dawn'),sun=await art('/art/dawn.png')
  world.free=opening
  const fx=world.screen(`uniform sampler2D sun;uniform float intro,entered;
    void main(){
      float night=(1.-intro)*(1.-ramp(.0,.87,progress));
      float zoom=intro*.012+(1.-intro)*(.019+night*.062);
      vec2 uv=(fit(1.778)-.5)*(1.-zoom)+.5+pointer*.011;
      vec3 c=texture2D(sun,uv).rgb;
      float water=ramp(.284,.24,uv.y)*ramp(.12,.17,uv.x)*ramp(.856,.817,uv.x);
      float highLight=0.;
      if(water>0.){
        float z=.32-uv.y;
        vec2 p=uv*vec2(39.,465.)+vec2(.32*t,-t*1.63);
        float h=n(p)+n(p*2.17+t*.25)*.42-.68;
        float elapsed=max(0.,t-entered);
        float radius=length((v-vec2(.5,.193))*vec2(ratio,3.6));
        float pulse=radius-.49*sqrt(elapsed)+.012*h+.006*(n(uv*38.)-.5);
        float echo=sin(89.*pulse)*exp(-sq(pulse*11.3))*ramp(0.,.09,elapsed)*exp(-elapsed*1.87);
        vec2 bent=uv+vec2(.011,.008)*h*water+vec2(.003,.009)*echo*water;
        c=textureGrad(sun,bent,dFdx(uv),dFdy(uv)).rgb;
        float glints=ramp(-.12,.47,h)*max(echo,0.)+.18*echo;
        c+=vec3(.228,.152,.067)*water*glints;
        highLight=ramp(.39,.615,h)*water*(.28+.75*exp(-sq((uv.x-.79)*13.)));
      }
      vec2 p=(uv-vec2(.79,.66))*vec2(1.78,1.);
      float bloom=exp(-length(p)*4.);
      float warmth=(.12+.047*shimmer)*bloom;
      c+=vec3(.99,.64,.25)*(warmth+highLight*.53);
      vec3 blue=vec3(.044,.123,.22)+dot(c,vec3(.28,.57,.15))*vec3(.38,.46,.57);
      c=mix(c,blue,night*(1.-bloom*.77));
      c=mix(c,c*vec3(1.,.895,.767),intro*ramp(.27,.01,v.y)*.4);
      gl_FragColor=vec4(finish(c,.024),1.);
    }`,{sun,intro:+opening,entered:1e6})
  world.drop=()=>{fx.entered.value=world.u.t.value}
  flock(world,opening)
  if(!opening)dust(world,125,'1.,.94,.63')
  return world
}

export async function pigment(){
  const world=new World('pigment')
  butterflies(world)
  const seeds=Array.from({length:7},()=>new T.Vector3())
  world.screen(`uniform sampler2D painting;uniform vec3 seeds[7];
    void main(){
      vec2 uv=(fit(1.779)-.5)*(.965-.11*progress)+.5+pointer*.024;
      vec2 p=center();
      vec3 ink=texture2D(painting,uv).rgb;
      float rough=fb(p*14.+vec2(99.,57.));
      float tooth=n(p*373.);
      float time=flow*.094;
      float wash=fb(p*2.+time*.23+rough*.217)+.17*rough+.066*tooth;
      float wet=0.;
      for(int i=0;i<7;i++){
        vec3 drop=seeds[i];
        vec2 delta=p-drop.xy;
        float d=length(delta)+.145*(rough-.5)+.014*tooth;
        wet=max(wet,ramp(.042,-.046,d-.187*sqrt(drop.z))*exp(-drop.z*.383));
      }
      float stroke=p.y+.18*sin(p.x*4.7-.26*flow)-.14*cos(.19*flow+p.x*2.);
      float trail=exp(-sq(stroke*4.42));
      float line=wash-.665+.073*sin(flow*.15)+.153*body+.21*ramp(.0,.26,progress)+wet*.53-.281*trail;
      line-=.38*(1.-ramp(0.,8.,t))+.299*ramp(.85,1.,progress);
      float edge=exp(-sq(line*22.));
      vec3 base=vec3(.982,.934,.838)+(tooth-.55)*.062+(rough-.55)*.089;
      vec3 edgeSample=texture2D(painting,uv+vec2(.0013,.0018)).rgb;
      float drawn=length(ink-edgeSample);
      vec3 sketch=mix(base,vec3(.195,.109,.046),ramp(.018,.471,drawn)*.48);
      vec3 c=mix(sketch,ink,.16+.26*rough);
      c=mix(c,ink,ramp(-.094,.023,line))*(1.-edge*.14);
      c+=vec3(.14,.077,.015)*ramp(.83,.91,tooth)*wet;
      c+=vec3(.119,.087,.016)*edge*ramp(.77,.85,tooth);
      gl_FragColor=vec4(finish(c,.054),1.);
    }`,{seeds,painting:await art('/art/garden.png')})
  world.during(f=>{
    for(let i=0;i<7;i++){
      const k=f.noteIndex-i,at=f.score.notes[k]
      seeds[i].set(.392*f.ratio*Math.sin(k*.583),.34*Math.cos(k*.6473),at==null?50:f.t-at)
    }
  })
  return world
}

function snowfall(world,amount){
  const rand=random(203),g=new T.BufferGeometry()
  const pos=Float32Array.from({length:3*amount},rand)
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  const mat=new T.ShaderMaterial({
    uniforms:world.u,transparent:true,depthWrite:false,
    vertexShader:`uniform float t,mid;uniform vec2 resolution;
      varying float a;
      void main(){
        float z=position.z;
        float angle=t*(.72+position.y)+position.x*43.;
        vec2 p=position.xy;
        p.y-=t*.058*(.47+z)+.02*sin(angle);
        p.x+=t*.031*z+sin(angle*.58)*.06;
        a=(.27+.58*z)*(.82+.18*mid);
        float size=6.*(.111+pow(z,3.));
        gl_Position=vec4(fract(p)*2.2-1.1,0.,1.);
        gl_PointSize=size*resolution.y/920.+1.4;
      }`,
    fragmentShader:`varying float a;
      void main(){
        gl_FragColor=vec4(.91,.971,1.,a*(1.-smoothstep(.06,.49,length(gl_PointCoord-.5))));
      }`})
  const pts=world.add(new T.Points(g,mat));pts.frustumCulled=false;pts.renderOrder=20
}
export async function letter(track,part=track.no){
  const world=new World('letter-'+part)
  const ships=surfaceLayer(world),anchor=[new T.Vector3(),new T.Vector3()]
  const name=['canal','underpass','lanternbank','river','snow','inland'][part-1]
  const seam=[.277,.291,.319,.414,.402,.426][part-1]
  const image=await art('/art/'+name+'.png')
  const view=new T.Vector4()
  const impact=part<4?bank(world,part,ships.map,image.image.width/image.image.height,seam,view):null
  world.screen(`
    ${traffic}
    uniform sampler2D river,boats,impact;
    uniform vec4 view;
    ${branches}
    uniform float part,seam,aspect;
    uniform vec3 anchor[2];
    void main(){
      float lens=.966-.044*sin(3.14159*progress)-.026*sin(.029*t);
      float shift=part==6.?.5:mix(.5+.47*cos(progress*3.14159),.5,.29);
      if(part==5.)shift=1.-shift;
      if(part==4.){lens=.878-.036*sin(progress*3.14159);shift=.39+.156*cos(progress*3.14159);}
      float w=min(.98,ratio*lens/aspect);
      float line=part==6.?.475:part==5.?.427:.356;
      vec2 uv=vec2(w*v.x+(1.-w)*shift,(v.y-line)*lens+seam)+pointer*vec2(.013,.006);
      if(part<=3.)uv=v*view.xy+view.zw;
      float z=seam-uv.y;
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      float wet=ramp(.002,.039,z);
      float depth=sat(z/.419);
      vec2 grid=vec2(uv.x*63.,log(1.+1.94*depth)*103.);
      vec2 water=grid+vec2(flow*.282,-flow*1.38);
      float a=n(water),b=n(water*2.48-vec2(.2,.63)*t);
      float wave=(a-.5)+.54*(b-.5)+.181*(n(water*6.+t)-.5);
      vec3 hit=part<=3.?texture2D(impact,v).rgb:vec3(0.);
      float pressureStep=hit.r-hit.g;
      float wobble=wet*(.003+depth*.011)*wave;
      vec2 bend=vec2(.002,.006)*pressureStep;
      vec3 c=textureGrad(river,branchUv(uv,part),dx,dy).rgb;
      if(wet>0.){
        vec2 q=uv+bend+vec2(wobble*.87,wobble*.93);
        q.y=abs(q.y);
        vec3 local=textureGrad(river,q,dx,dy).rgb;
        vec2 reflection=vec2(uv.x+wobble*2.,seam+z*.69+wobble*1.93)+bend*2.3;
        vec3 mirror=textureGrad(river,reflection,dx,dy).rgb;
        c=mix(c,mix(local,mirror,(.09+.19*depth)*(.52+.6*a)),wet);
        c*=1.-.162*depth*depth;
        c+=vec3(.95,.769,.451)*ramp(.38,.72,wave)*wet*(.083+.242*shimmer)*(.27+local.r);
      }
      vec3 light=vec3(.98,.599,.238);
      if(part==1.){
        float noon=exp(-sq((uv.x-.644)*4.)-sq((uv.y-.52)*5.));
        c+=light*noon*(.083+.195*progress+.093*body);
        c+=vec3(.39,.16,.084)*ramp(.48,.82,progress)*wet*ramp(.29,.64,wave);
      }else if(part==2.){
        float mist=fb(vec2(uv.x*4.-t*.071,uv.y*14.+flow*.054));
        c=mix(c,vec3(.52,.715,.727),mist*.243*ramp(.33,.05,abs(z)));
        c=road(uv,c,wave);
      }else if(part==3.){
        vec3 red=vec3(1.,.334,.075);
        float lantern=sat(c.r-c.b*1.4);
        c+=red*lantern*(.06+.161*shimmer+.074*sin(uv.x*45.+t*2.3));
        c+=red*ramp(.366,.674,wave)*wet*(.055+.141*note);
      }else if(part==4.){
        float sun=exp(-sq((uv.x-.289)*8.)-sq((uv.y-.531)*13.));
        c+=light*(.083+.124*body)*sun;
        c=mix(c,c*vec3(.713,.699,.796),ramp(.3,.87,progress));
        c=express(uv,c,wave,.39*ramp(.3,.87,progress));
      }else if(part==5.){
        float memory=exp(-sq((uv.x-.845)*16.)-sq((uv.y-.531)*31.));
        c+=light*memory*.297*(1.-ramp(.67,.94,progress));
        c=mix(c,c*vec3(.51,.637,.749),ramp(.2,.974,progress));
        c+=vec3(.19,.223,.23)*fb(vec2(uv.x*6.+flow*.17,uv.y*24.))*ramp(.32,.016,abs(z));
      }else{
        float sun=exp(-sq((uv.x-.508)*7.1)-sq((uv.y-.476)*6.8));
        c=mix(c,c*vec3(.814,.849,.922),1.-ramp(.0,.463,progress));
        c+=light*sun*(.07+.34*progress);
        c+=vec3(.48,.307,.163)*wet*exp(-abs(uv.x-.505)*12.)*(.3+a)*progress;
      }

      vec3 skyTint=part==2.?vec3(.54,.718,.688):part==3.?vec3(1.,.546,.187):vec3(.989,.784,.652);
      c+=wet*(skyTint*(hit.b*.52+hit.r*(.197+.428*b))-hit.g*c*.49);
      vec4 hull=texture2D(boats,v);
      float coverage=0.;
      for(int i=0;i<2;i++){
        float size=anchor[i].z;
        if(size<.001)continue;
        vec2 d=center()-anchor[i].xy;
        if(abs(d.x)>size*2.9||abs(d.y)>size*2.35)continue;
        float facing=(part==4.&&i==1)||(part==5.&&i==0)?-1.:1.;
        vec2 p=d/size;
        float chop=wave+.29*(n(water*vec2(2.,4.))-.5);
        float y=p.y-.061*chop;
        float wake=length(vec2(p.x*.82,p.y*5.4));
        float foam=(.51+.37*sin(25.*wake-4.6*t+1.6*wave))*ramp(2.1,.61,wake)*ramp(.31,.72,wake);
        float footprint=exp(-sq(p.x*1.15)-sq(y*5.3));
        c*=1.-.637*footprint-.146*foam;
        if(y<.033){
          float depth=max(0.,-y);
          vec2 q=v+vec2((.078+.36*depth)*chop/ratio, -2.18*p.y+(.088+.153*depth)*wave)*size;
          vec4 echo=texture2D(boats,q);
          float opacity=(.79-.22*b)*ramp(part==6.?1.44:.776,.013,depth)*ramp(.033,-.023,y);
          c=c*(1.-opacity*echo.a)+echo.rgb*opacity*vec3(.917,.865,.776);
          float glow=exp(-sq((p.x*facing-.802+.18*wave)*8.)-sq(depth*1.78));
          if(part!=6.)c+=vec3(1.,.392,.046)*glow*(.28+.69*a)*(.43+.62*float(part==3.));
        }
        c+=vec3(1.,.776,.44)*foam*(.146+.509*ramp(.17,.56,chop))*(.62+.38*shimmer);
        float streak=ramp(.14,.42,a)*ramp(.61,.89,abs(p.x))*ramp(1.73,1.04,abs(p.x));
        c+=vec3(.79,.765,.621)*streak*exp(-sq(36.*(y-.07*chop+.05)))*.72;
        float mask=ramp(-.014,.013,y);
        if(abs(p.x)<1.48&&p.y<(part==6.?1.7:.771))coverage=max(coverage,mask);
        if(part!=6.){
          vec2 dl=p-vec2(.83*facing,.472);
          c+=vec3(.94,.316,.053)*exp(-length(dl)*6.18)*(.39+.165*body);
        }
      }
      c=c*(1.-coverage*hull.a)+hull.rgb*coverage;
      gl_FragColor=vec4(finish(c,.018),1.);
    }`,{view,impact,transit:part===2||part===4?vehicle(world,part===2):null,river:image,boats:ships.map,part,anchor,aspect:image.image.width/image.image.height,seam})
  for(let i=0;i<(part>=4?2:1);i++){
    const boat=ferry(ships,world,part,i)
    world.during(f=>{
      const p=f.progress
      let x=-.326+.663*p
      if(part===2)x=-.262+.56*p
      if(part===3)x=.258*Math.cos(.014*f.t)
      if(part===4)x=i?.315-.436*p:-.354+.676*p
      if(part===5)x=i?.136+.61*p:-.069-.24*p
      if(part===6)x=i?.292-.186*p:-.299+.22*p
      const beat=f.flow*(i?1.12:1.39)+i*13
      const sway=.01*Math.sin(.066*f.flow+4*i)
      const offset=(x+sway)*f.ratio
      const distance=part===6?1-.55*p:1
      const size=(part===6?(i?.112:.073):(i?.08:.147))*distance*Math.min(1,.71*f.ratio+.17)
      const line=(part===6?(i?-.253+.146*p:-.168+.098*p):
                  part===4||part===5?(i?-.162:-.296):
                  part===1?-.243:-.232)+.009*Math.sin(.12*f.flow+i)+.003*Math.sin(beat)
      boat.position.set(2*offset,line*2,0)
      boat.scale.setScalar(size*2)
      if((part===4&&i)||(part===5&&!i))boat.scale.x*=-1
      boat.rotation.set(.149+.031*Math.sin(beat*.79),-.273+.122*Math.sin(f.flow*.144+i),.022*Math.sin(beat+.91))
      anchor[i].set(offset,line,size)
    })
  }
  if(part===4||part===6)flock(world,false)
  if(part===5)snowfall(world,362)
  return world
}

function butterflies(w){
  const line=new T.Shape()
  line.moveTo(.0,.0)
  line.bezierCurveTo(.069,.414,.735,.848,1.,.786)
  line.bezierCurveTo(1.163,.666,.903,.035,.694,-.067)
  line.bezierCurveTo(.959,-.18,.77,-.529,.572,-.557)
  line.lineTo(.453,-.724);line.lineTo(.419,-.565)
  line.bezierCurveTo(.289,-.649,.041,-.263,0,0)
  const g=new T.ShapeGeometry(line,26)
  const material=new T.ShaderMaterial({
    uniforms:w.u,side:T.DoubleSide,
    vertexShader:`varying vec2 v;varying float tilt;
      void main(){v=position.xy;tilt=abs(normalMatrix[2].z);
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:common+`varying float tilt;
      void main(){
        float angle=atan(v.y,v.x),r=length(v);
        float ribs=abs(sin((angle+.19*r)*17.));
        float inner=ramp(.015,.08,ribs);
        float edge=ramp(.739,.609,r-.327*angle-.11*cos(5.*angle));
        float dash=ramp(.79,.95,ribs)*exp(-sq((r-.81-.375*angle)*42.));
        vec3 pigment=mix(vec3(.024,.052,.064),vec3(.118,.525,.52),edge*inner*.88);
        vec3 c=mix(pigment,vec3(.991,.891,.639),dash);
        c*=.68+.41*tilt+.09*grain();
        gl_FragColor=vec4(c,1.);
      }`
  })
  for(let i=0;i<3;i++){
    const root=w.add(new T.Group()),wings=[]
    for(const sign of [-1,1]){
      const m=new T.Mesh(g,material)
      m.scale.x=sign;root.add(m);wings.push(m)
    }
    root.scale.setScalar([.079,.051,.032][i])
    w.during(f=>{
      const u=f.flow*.596+i*3.981
      const fwd=.44*Math.cos(u)+.094*Math.sin(u*4.3)
      root.position.set(.42*Math.sin(u)+.246*Math.cos(.57*u)+.096*Math.sin(2.82*u),.253*Math.cos(1.62*u)+.138*Math.sin(u*2.7)+.084*i,.21+i*.23+.281*Math.sin(.54*u))
      root.rotation.z=-1.116*fwd-.56*Math.sin(2*u)
      const tilt=.364+.84*Math.sin(36.*u+i)*(.59+.41*Math.cos(4.*u))
      wings[0].rotation.y=tilt;wings[1].rotation.y=-tilt
    })
  }
}

