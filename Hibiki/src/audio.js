export function indexAt(list,t){
  let a=0,b=list.length
  while(a<b){
    const mid=(a+b)>>>1
    if(list[mid]<=t)a=mid+1
    else b=mid
  }
  return a-1
}
const scoreCache=new Map()
export async function loadScore(id){
  if(scoreCache.has(id))return scoreCache.get(id)
  const data=await (await fetch('/scores/'+id+'.json')).json()
  data.raw=Uint8Array.from(atob(data.data),ch=>ch.charCodeAt(0));delete data.data
  scoreCache.set(id,data)
  if(scoreCache.size>4)scoreCache.delete(scoreCache.keys().next().value)
  return data
}
// A finite impulse response evaluated from source time also scrubs backwards.
// Each pulse reaches its peak after the sound and blends into the preceding tail.
function envelope(events,t,attack,decay){
  let power=0
  for(let i=indexAt(events,t);i>=0&&t-events[i]<decay*5;i--){
    const d=t-events[i]
    const a=1-Math.exp(-d/attack)
    power+=a*a*Math.exp(-Math.max(0,d-attack*1.65)/decay)
  }
  return 1-Math.exp(-power*1.27)
}
function motion(s){
  const stride=s.fields.length
  const amplitudes=new Float32Array(s.raw.length/stride*4)
  let flow=0,body=0,wind=0,shimmer=0
  const bin=['trend','low','tone','high'].map(x=>s.fields.indexOf(x))
  const coeff=dt=>1-Math.exp(-1/(s.rate*dt))
  const a=coeff(.63),b=coeff(.29),c=coeff(.18)
  for(let k=0,i=0;i<s.raw.length;i+=stride,k+=4){
    const x=j=>s.raw[i+bin[j]]/255
    body+=a*(.64*x(0)+.36*x(2)-body)
    wind+=b*(x(1)-wind)
    shimmer+=c*(.47*x(2)+.53*x(3)-shimmer)
    flow+=(.58+.43*body+.32*wind+.17*shimmer)/s.rate
    amplitudes.set([flow,body,wind,shimmer],k)
  }
  return amplitudes
}

const defaultEvents={sections:[],onsets:[],notes:[],beats:[],kicks:[],hats:[],barOffset:0}
function expression(data,t){
  const {env,rate}=data
  const samples=data.samples??=Uint8Array.from(atob(env),ch=>ch.charCodeAt(0))
  const k=Math.max(0,Math.min(samples.length/4-1,t*rate)),i=Math.floor(k)*4
  const bin=j=>(samples[i+j]+((samples[i+4+j]??samples[i+j])-samples[i+j])*(k%1))/255
  const out={pressure:bin(0),phraseLevel:bin(1),weight:bin(2),air:bin(3)}
  for(const [key,attack,decay] of [['thump',.013,.184],['snap',.007,.116],['ticks',.005,.067],['inflection',.023,.226]]){
    const events=data[key]
    let lo=0,hi=events.length
    while(lo<hi){
      const m=(lo+hi)>>1
      if(events[m][0]<=t)lo=m+1
      else hi=m
    }
    let energy=0
    for(let n=lo-1;n>=0&&t-events[n][0]<5.5*decay;n--){
      const [at,strength]=events[n]
      const delta=t-at
      energy+=strength**1.47*(1-Math.exp(-delta/attack))*Math.exp(-Math.max(0,delta-attack*2.6)/decay)
    }
    out[key]=1-Math.exp(-1.94*energy)
    out[key+'Index']=lo-1
  }
  return out
}
export function readScore(score,t,duration){
  const s=score||defaultEvents
  const values={t,progress:Math.min(t/duration,1),rms:0,low:0,mid:0,high:0,bright:0,attack:0,tone:0,drum:0,trend:0,hueX:.5,hueY:.5}
  Object.assign(values,{flow:t,body:0,wind:0,shimmer:0})
  if(s.raw){
    const width=s.fields.length
    const pos=Math.min(t*s.rate,s.raw.length/width-1)
    const i=Math.floor(pos)*width,alpha=pos%1
    const eased=s.motion??=motion(s)
    const at=Math.floor(pos)*4
    ;['flow','body','wind','shimmer'].forEach((key,j)=>{
      const a=eased[at+j],b=eased[at+j+4]??a
      values[key]=a+(b-a)*alpha
    })
    for(let j=0;j<width;j++){
      const a=s.raw[i+j],b=s.raw[i+width+j]??a
      values[s.fields[j]]=(a+(b-a)*alpha)/255
    }
  }
  const pulse=(list,decay)=>{
    const k=indexAt(list,t)
    return k<0?0:Math.exp(-(t-list[k])/decay)
  }
  if(s.accents)Object.assign(values,expression(s.accents,t))
  else Object.assign(values,{pressure:values.tone,phraseLevel:values.trend,weight:values.low,air:values.high,
    snap:0,thump:0,ticks:0,inflection:0,snapIndex:-1,thumpIndex:-1,ticksIndex:-1,inflectionIndex:-1})
  values.brilliance=values.air
  values.glint=.58*values.ticks+.29*values.air+.13*values.mid
  const step=indexAt(s.beats,t)
  const section=indexAt(s.sections,t)
  const sectionT=t-(s.sections[section]||0)
  return Object.assign(values,{score:s,step,bar:Math.floor((step-s.barOffset)/4),section:section+1,sectionT,
    phrase:sectionT/((s.sections[section+1]??duration)-(s.sections[section]||0)||1),
    kick:envelope(s.kicks,t,.053,.247),note:envelope(s.notes,t,.103,.416),hat:envelope(s.hats,t,.026,.111),beat:envelope(s.beats,t,.056,.29),
    onset:pulse(s.onsets,.15),noteIndex:indexAt(s.notes,t),hit:indexAt(s.onsets,t)})
}

// One native FLAC stream. Never decode a whole record into the JS heap.
export class Player {
  constructor(onchange,onend,fail){
    const el=this.el=new Audio()
    this.onchange=onchange; this.fail=fail; this.serial=0
    const stored=Number(localStorage.getItem('volume')??.5)
    this.volume=stored>=0&&stored<=1?stored:.5
    this.muted=false
    el.preload='metadata'
    el.volume=this.volume
    el.onended=()=>{if(el.ended)onend()}
    el.onerror=()=>fail('无法读取本地 FLAC · '+(this.track?.title||''))
    el.onplay=el.onpause=el.onloadedmetadata=onchange
    this.queue=[]
  }
  unlock(){
    if(!this.ctx&&window.AudioContext){
      try{
        const ctx=this.ctx=new AudioContext({latencyHint:'playback'})
        const source=ctx.createMediaElementSource(this.el)
        const analyser=this.analyser=ctx.createAnalyser()
        analyser.fftSize=4096;analyser.smoothingTimeConstant=.23
        this.short=this.ctx.createAnalyser()
        this.short.fftSize=512;this.short.smoothingTimeConstant=.095
        this.peaks=new Float32Array(this.short.frequencyBinCount)
        this.spectrum=new Float32Array(analyser.frequencyBinCount)
        this.bin=new Uint8Array(analyser.frequencyBinCount)
        this.gain=ctx.createGain()
        source.connect(this.short).connect(analyser).connect(this.gain).connect(ctx.destination)
        this.el.volume=1
        this.setVolume(this.volume,false)
      }catch(e){console.warn('Web Audio unavailable',e)}
    }
    if(this.ctx?.state==='suspended')this.ctx.resume().catch(()=>{})
  }
  setVolume(v,persist=true){
    this.volume=Math.max(0,Math.min(v,1))
    if(persist){localStorage.setItem('volume',this.volume);this.muted=false}
    const level=this.muted?0:this.volume
    if(this.gain)this.gain.gain.setTargetAtTime(level,this.ctx.currentTime,.023)
    else this.el.volume=level
    this.onchange()
  }
  mute(){this.muted=!this.muted;this.setVolume(this.volume,false)}
  play(){
    this.unlock()
    this.el.play().catch(e=>{ if(e.name!=='AbortError')this.fail('请点击播放继续 · '+e.name) })
  }
  toggle(){if(this.el.paused)this.play();else this.el.pause()}
  select(queue,idx,mode,start=0){
    this.unlock()
    const track=queue[idx],serial=++this.serial
    this.track=track;this.queue=queue;this.idx=idx;this.mode=mode;this.score=null
    this.el.src='/media/'+track.id+'.flac'
    if(start>0)this.el.currentTime=Math.min(start,Math.max(0,track.duration-.3))
    this.play()
    this.onchange()
    loadScore(track.id).then(data=>{if(serial===this.serial)this.score=data}).catch(()=>this.fail('未载入分析文件，使用实时音频'))
    if(this.gain){
      const {gain}=this.gain,t=this.ctx.currentTime
      gain.cancelScheduledValues(t);gain.setValueAtTime(0,t);gain.linearRampToValueAtTime(this.muted?0:this.volume,t+(serial===1?1.4:.085))
    }
  }
  frame(){
    const f=readScore(this.score,this.el.currentTime,this.track?.duration||1)
    const analyser=this.analyser
    if(analyser&&!this.el.paused&&!this.el.seeking){
      analyser.getByteFrequencyData(this.bin)

      analyser.getFloatFrequencyData(this.spectrum)
      this.short.getFloatFrequencyData(this.peaks)
      const energy=(a,b,live=false)=>{
        const spectrum=live?this.peaks:this.spectrum
        const scale=spectrum.length*2/this.ctx.sampleRate
        let e=0
        for(let k=Math.ceil(a*scale);k<Math.ceil(b*scale);k++)e+=Math.pow(10,spectrum[k]*.1)
        return Math.max(0,Math.min(1,(10*Math.log10(e+1e-9)+64)/54))
      }
      const bass=energy(30,143),reed=energy(250,1670),crisp=energy(1350,5200,true),air=energy(6300,11500,true)
      const blend=(a,b,u)=>this.score?a+(b-a)*u:b
      f.low=blend(f.low,bass,.21);f.mid=blend(f.mid,reed,.18);f.high=blend(f.high,air,.28)
      f.pressure=blend(f.pressure,reed,.125);f.air=blend(f.air,air,.23)
      // Only local surface detail receives live energy. Choreography and hit
      // positions are independent of frame rate, volume and a seek history.
      f.brilliance=f.air
      f.glint=Math.min(1,f.ticks*.58+air*.29+crisp*.13)
    }
    return f
  }
  seek(pos){
    if(this.track)this.el.currentTime=Math.min(this.track.duration,Math.max(0,pos))
  }
}
