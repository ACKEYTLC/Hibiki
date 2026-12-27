import * as T from 'three'
export const TAU=Math.PI*2, clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)), mix=(a,b,t)=>a+(b-a)*t
export function random(seed=1){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function texture2d(w,h,paint){
  const c=document.createElement('canvas')
  c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c)
  map.anisotropy=4
  return map
}
function noiseTex(){
  const data=new Uint8Array(512*512),rand=random(73)
  for(let i=0;i<data.length;i++)data[i]=rand()*256
  const tex=new T.DataTexture(data,512,512,T.RedFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
  return tex
}
const shared=noiseTex()
const loader=new T.TextureLoader()
const available=new Map()
export async function art(file){
  if(available.has(file)){const cached=available.get(file);available.delete(file);available.set(file,cached)}else{
    const url=file.startsWith('/art/')?file.replace('/art/','/prints/'):file
    const promise=loader.loadAsync(url).then(x=>{
      x.minFilter=T.LinearMipmapLinearFilter;x.magFilter=T.LinearFilter
      x.anisotropy=file.startsWith('/art/')?8:4
      return x
    })
    available.set(file,promise)
    promise.catch(()=>available.delete(file))
  }
  return available.get(file)
}
function shrink(){
  // Only screen art participates in the LRU. Small sleeve textures stay warm.
  const urls=[...available.keys()].filter(k=>k.startsWith('/art/'))
  for(const url of urls.slice(0,-2)){
    const tex=available.get(url);available.delete(url)
    tex.then(t=>t.dispose(),()=>{})
  }
}
export const vertex=`varying vec2 v;
void main(){ v=uv;gl_Position=vec4(position.xy,0.,1.); }`
export const common=`
varying vec2 v;
uniform sampler2D paper;
uniform float flow,body,wind,shimmer;
uniform float thump,snap,ticks,inflection,pressure,phraseLevel,weight,brilliance,glint;
uniform float t, ratio, progress, level, low, mid, high, tone, drum, trend, onset, beat, kick, note, phase, bar, section, sectionT, hat;
uniform vec2 pointer, hue, resolution;
float grain(){return texelFetch(paper,ivec2(gl_FragCoord.xy)%512,0).r;}
float hash(vec2 p){vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float n(vec2 p){vec2 f=fract(p);return texture2D(paper,(floor(p)+f*f*(3.-2.*f)+.5)/512.).x;}
float fb(vec2 p){
  mat2 r=mat2(1.8,1.05,-1.05,1.8);
  return n(p)*.52+n(r*p)*.27+n(r*r*p)*.14+n(r*r*r*p)*.07;
}
float sq(float x){return x*x;}
float sat(float a){return clamp(a,0.,1.);}
float ramp(float a,float b,float x){return smoothstep(0.,1.,(x-a)/(b-a));}
vec2 center(){return (v-.5)*vec2(ratio,1.);}
vec2 fit(float a){return (v-.5)*min(vec2(1.),vec2(ratio/a,a/ratio))+.5;}
vec3 finish(vec3 c,float strength){return c*(1.-dot(v-.5,v-.5)*.32)+(grain()-.5)*strength;}
`
function matUniforms(obj){
  return Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,{value:v}]))
}
export class World {
  constructor(name){
    this.name=name
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(2*Math.atan(.25)*180/Math.PI,1,.01,70)
    this.camera.position.z=4
    this.parts=[]
    this.local=new Set()
    this.linear=false
    this.u=matUniforms({paper:shared,pointer:new T.Vector2(),hue:new T.Vector2(),resolution:new T.Vector2()})
    for(const key of 'thump snap ticks inflection pressure phraseLevel weight brilliance glint flow body wind shimmer t ratio progress level low mid high tone drum trend onset beat kick note phase bar section sectionT hat'.split(' ')){
      this.u[key]={value:0}
    }
  }
  own(tex){this.local.add(tex);return tex}
  add(obj){this.scene.add(obj);return obj}
  during(fn){this.parts.push(fn)}
  screen(fragment,params={},overlay=false){
    const material=new T.ShaderMaterial({uniforms:{...this.u,...matUniforms(params)},vertexShader:vertex,
      fragmentShader:common+fragment,depthTest:false,depthWrite:false,transparent:overlay})
    const mesh=this.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
    mesh.frustumCulled=false;mesh.renderOrder=overlay?500:-500
    return material.uniforms
  }
  through(fragment,params={},settings={}){
    this.pass=new World(this.name+'-lens')
    this.pass.u=this.u
    this.buffer=this.own(new T.WebGLRenderTarget(32,32,{
      type:settings.hdr?T.HalfFloatType:T.UnsignedByteType,
      depthTexture:settings.depth?new T.DepthTexture(32,32,T.UnsignedIntType):null,
      samples:settings.samples??4
    }))
    this.finish=this.pass.screen('uniform sampler2D frameTex; uniform sampler2D depthTex;\n'+fragment,{
      frameTex:this.buffer.texture,depthTex:this.buffer.depthTexture,...params})
    return this.finish
  }
  update(f){
    const u=this.u
    for(const k in u)if(typeof f[k]==='number')u[k].value=f[k]
    u.resolution.value.set(f.w,f.h);u.pointer.value.set(f.x,f.y);u.hue.value.set(f.hueX,f.hueY)
    u.phase.value=f.phrase;u.level.value=f.rms
    if(f.ratio!==this.camera.aspect){
      this.camera.aspect=f.ratio;this.camera.updateProjectionMatrix()
    }
    for(const fn of this.parts)fn(f)
  }
  destroy(){
    const resources=new Set(this.local)
    this.scene.traverse(o=>{
      if(o.geometry)resources.add(o.geometry)
      if(o.material)for(const m of [o.material].flat())resources.add(m)
    })
    for(const r of resources)r.dispose()
    this.pass?.destroy()
    this.scene.clear()
  }
}
export class Stage {
  constructor(canvas,frame){
    this.r=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})
    this.r.setClearColor(0x100f0e)
    this.r.shadowMap.enabled=true
    this.r.shadowMap.type=T.PCFShadowMap
    const stored=localStorage.getItem('render')
    this.quality=new URLSearchParams(location.search).has('lite')?'low':(['high','low'].includes(stored)?stored:'auto')
    this.auto=1
    this.x=0;this.y=0;this.fx=0;this.fy=0
    this.version=0;this.presented=0;this.frames=[];this.frame=frame
    this.resize()
    addEventListener('resize',()=>this.resize())
    addEventListener('pointermove',e=>{this.x=e.clientX/innerWidth-.5;this.y=e.clientY/innerHeight-.5})
    this.sceneTarget=new T.WebGLRenderTarget(16,16,{samples:4})
    this.lensTarget=new T.WebGLRenderTarget(16,16,{depthBuffer:false})
    this.edges=new World('edges')
    this.aa=this.edges.screen(edgeResolve,{source:null,px:new T.Vector2()})
    this.veil=new World('transition')
    this.fade=this.veil.screen(`uniform sampler2D oldFrame;uniform float amount;
      void main(){
        vec2 p=center()-vec2(.044*ratio,.021);
        float stain=fb(p*4.87)+.19*n(p*137.);
        float radius=length(p)/length(vec2(.54*ratio,.54));
        float time=ramp(.0,1.,amount);
        float edge=mix(-.53,1.52,time)-radius+.35*(stain-.53);
        vec3 c=texture2D(oldFrame,v).rgb;
        float rim=exp(-sq((edge+.118)*8.2));
        float ring=pow(.5+.5*sin(radius*441.+stain*5.),5.);
        c=mix(c,vec3(1.,.848,.592),rim*(.14+.1*ring));
        gl_FragColor=vec4(c,1.-smoothstep(-.31,.31,edge));
      }`,{oldFrame:null,amount:0},true)
    this.last=performance.now()
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault()
      this.lost=true
    })
    canvas.addEventListener('webglcontextrestored',()=>{
      this.lost=false
      this.last=performance.now()
      this.resize()
      this.start=this.last-1500
      this.frozen=false
    })
    this.r.setAnimationLoop(now=>this.draw(now))
  }
  resize(){
    const cap={auto:4147200*this.auto**2,low:1036800,high:8294400}[this.quality]
    const {clientWidth:width,clientHeight:height}=this.r.domElement
    const scale=Math.min(devicePixelRatio,Math.sqrt(cap/Math.max(1,width*height)))
    const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
    if(this.r.domElement.width!==w||this.r.domElement.height!==h)this.r.setSize(w,h,false)
    this.frames.length=0
  }
  async show(make){
    const id=++this.version
    if(this.pending){this.pending.destroy();this.pending=null}
    const next=await make()
    if(id!==this.version){next.destroy();return}
    this.pending=next
  }
  render(w){
    const r=this.r
    if(w===this.veil){r.render(w.scene,w.camera);return}
    if(w.capture)w.capture(r)
    const out=w.buffer?this.lensTarget:this.sceneTarget
    out.setSize(r.domElement.width,r.domElement.height)
    if(w.buffer){
      const width=Math.round(r.domElement.width*(w.scale||1)),height=Math.round(r.domElement.height*(w.scale||1))
      if(w.buffer.width!==width||w.buffer.height!==height)w.buffer.setSize(width,height)
      r.setRenderTarget(w.buffer)
      r.render(w.scene,w.camera)
      r.setRenderTarget(out)
      r.render(w.pass.scene,w.pass.camera)
    }else{
      r.setRenderTarget(out)
      r.render(w.scene,w.camera)
    }
    this.aa.px.value.set(1/out.width,1/out.height)
    this.aa.source.value=out.texture
    r.setRenderTarget(null)
    r.render(this.edges.scene,this.edges.camera)
  }
  draw(now){
    const dt=Math.max(0,now-this.last);this.last=now
    if(this.lost||document.hidden||(!this.live&&!this.pending))return
    const r=this.r
    const w=r.domElement.width,h=r.domElement.height
    if(this.pending){
      if(this.live){
        const old=new T.FramebufferTexture(w,h)
        // On an interrupted dissolve keep the composite already seen by the
        // listener. Replacing it with the unfinished middle shot causes a flash.
        const prev=this.fade.oldFrame.value
        this.frozen=prev&&prev.image.width===w&&prev.image.height===h
        if(this.frozen){
          this.render(this.live)
          r.autoClear=false;this.render(this.veil);r.autoClear=true
          r.copyFramebufferToTexture(old)
        }
        this.previous?.destroy()
        this.previous=this.live
        this.outgoing={...this.frameState}
        prev?.dispose()
        this.fade.oldFrame.value=old;this.start=now
      }
      this.live=this.pending;this.pending=null;this.frames.length=0
      this.enter=now
    }
    let f=this.live.preview?this.live.preview((now-this.enter)*.001):this.frame()
    const a=1-Math.exp(-dt*.0038)
    this.fx=mix(this.fx,this.x,a);this.fy=mix(this.fy,this.y,a)
    Object.assign(f,{w,h,x:this.fx,y:this.fy,ratio:w/h,now:now*.001,age:(now-this.enter)*.001,dt:Math.min(.05,dt*.001)})
    const last=this.frameState
    if(!this.live.free&&last&&this.activeWorld===this.live&&f.track!==last.track){
      f={...last,t:last.t+f.dt,flow:last.flow+f.dt,age:f.age,dt:f.dt,w,h,ratio:w/h}
    }
    this.activeWorld=this.live
    if(this.live.free)f.t=f.age
    this.frameState=f
    if(this.previous){
      const g=this.outgoing,old=this.fade.oldFrame.value
      if(old.image.width!==w||old.image.height!==h){
        this.start=now-1200
      }else if(!this.frozen){
        g.w=w;g.h=h;g.ratio=w/h
        g.dt=f.dt;g.t+=g.dt;g.flow+=g.dt;g.age+=g.dt
        this.previous.update(g);this.render(this.previous)
        r.copyFramebufferToTexture(old)
      }
    }
    this.live.update(f);this.render(this.live);this.presented++
    if(this.fade.oldFrame.value){
      const u=(now-this.start)/(this.live.preview?627:986)
      if(u<1){
        this.fade.amount.value=u;this.fade.ratio.value=f.ratio
        r.autoClear=false;this.render(this.veil);r.autoClear=true
      }else{
        this.fade.oldFrame.value.dispose();this.fade.oldFrame.value=null
        this.previous.destroy();this.previous=null;this.outgoing=null
        shrink()
      }
    }
    if(this.onCapture){
      const snapshot=this.onCapture
      this.onCapture=null
      snapshot(r.domElement,this.live.design,f.track)
    }
    if(this.quality==='auto'&&f.age>2&&dt>0&&dt<150){
      this.frames.push(dt)
      if(this.frames.length>=150){
        const avg=this.frames.reduce((a,b)=>a+b)/this.frames.length
        const target=clamp(this.auto+(avg>20?-.12:avg<17.15?.04:0),.64,1)
        this.frames.length=0
        if(this.auto!==target){this.auto=target;this.resize()}
      }
    }
  }
}

// All geometry is resolved with MSAA, including the intermediate HDR surfaces.
// A short, oriented reconstruction handles contrast edges created inside shaders.
// Reject low-contrast paper grain and avoid averaging across a thin silhouette.
const edgeResolve=`
  uniform sampler2D source;uniform vec2 px;
  float lumaAt(vec2 q){return dot(texture2D(source,q).rgb,vec3(.299,.587,.114));}
  void main(){
    vec3 src=texture2D(source,v).rgb;
    float y=dot(src,vec3(.299,.587,.114));
    vec2 h=vec2(px.x,0.),k=vec2(0.,px.y);
    float l=lumaAt(v-h),r=lumaAt(v+h),u=lumaAt(v+k),d=lumaAt(v-k);
    float lo=min(y,min(min(l,r),min(u,d)));
    float hi=max(y,max(max(l,r),max(u,d)));
    float span=hi-lo;
    if(span<max(.054,hi*.123)){gl_FragColor=vec4(src,1.);return;}
    float ul=lumaAt(v+k-h),ur=lumaAt(v+k+h),dl=lumaAt(v-k-h),dr=lumaAt(v-k+h);
    vec2 dir=vec2(2.*(d-u)+dl+dr-ul-ur,2.*(r-l)+ur+dr-ul-dl);
    float a=length(dir);
    dir*=px/max(a,.08);
    vec3 core=(texture2D(source,v+dir*.46).rgb+texture2D(source,v-dir*.46).rgb)*.5;
    vec3 next=(texture2D(source,v+dir*1.37).rgb+texture2D(source,v-dir*1.37).rgb)*.5;
    vec3 candidate=mix(core,next,.39);
    float z=dot(candidate,vec3(.299,.587,.114));
    if(z<lo||z>hi)candidate=core;
    float contrast=abs(y-(l+r+u+d)*.25)/span;
    float weight=.74*smoothstep(.027,.313,contrast)*smoothstep(.11,.82,a);
    gl_FragColor=vec4(mix(src,candidate,weight),1.);
  }`


// Draw a physical object once. Use this same coverage for its reflected image.
export function surfaceLayer(w,{samples=4,depth=true,hdr=false,scale=1}={}){
  const layer=new World(w.name+'-layer')
  const rt=w.own(new T.WebGLRenderTarget(1,1,{samples,depthBuffer:depth,
    type:hdr?T.HalfFloatType:T.UnsignedByteType}))
  const oldColor=new T.Color()
  w.own({dispose:()=>layer.destroy()})
  const previous=w.capture
  w.capture=r=>{
    if(previous)previous(r)
    const alpha=r.getClearAlpha()
    r.getClearColor(oldColor)
    rt.setSize(Math.max(1,Math.round(r.domElement.width*scale)),Math.max(1,Math.round(r.domElement.height*scale)))
    r.setClearColor(0,0)
    r.setRenderTarget(rt)
    r.render(layer.scene,w.camera)
    r.setRenderTarget(null)
    r.setClearColor(oldColor,alpha)
  }
  layer.map=rt.texture
  return layer
}
