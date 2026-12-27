import {check,report} from './browser.mjs'
import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const duration=Number(process.env.SAMPLE_MS||4000)
const capture=process.env.SCREEN!=='0'
const points=[
 ['Counting-Stars','hydeout-06',106],['Feather','modal-01',44],['Lady-Brown','metaphor-03',104],
 ['Modal-Soul','modal-10',68],['Battlecry','departure-01',67],['Shiki-no-Uta','departure-17',161],
 ['Reflection-Eternal','modal-03',95],['After-Hanabi','hydeout-14',0],['Aruarian-Dance','departure-03',132],
 ['Spiritual-State','spirit-01',343],
 ['Luvsic-I','luv-01',175],['Luvsic-II','luv-02',123],['Luvsic-III','luv-03',92],
 ['Luvsic-IV','luv-04',182],['Luvsic-V','luv-05',235],['Luvsic-VI','luv-06',272],
 ['Record','modal-02',36],['Kumomi','metaphor-04',107]
]
async function rendererMemory(browser){
 if(process.platform!=='win32')return null
 const session=await browser.newBrowserCDPSession()
 const {processInfo}=await session.send('SystemInfo.getProcessInfo')
 await session.detach()
 const ids=processInfo.filter(x=>x.type.toLowerCase()==='renderer').map(x=>x.id)
 if(!ids.length)return
 const values=execFileSync('powershell.exe',['-NoProfile','-Command',
    '$p=Get-Process -Id '+ids.join(',')+' -ErrorAction SilentlyContinue; ($p | Measure-Object WorkingSet64 -Sum).Sum; ($p | Measure-Object PrivateMemorySize64 -Sum).Sum'],{windowsHide:true,encoding:'utf8'})
 const [working,priv]=values.trim().split(/\s+/).map(val=>Math.round(Number(val)/1048576))
 return {working,priv,count:ids.length}
}
mkdirSync('checks/scenes',{recursive:true})
await check('performance',async({page:p,info,browser,snap,ready})=>{
  info.sampleMs=duration
  const results=info.scenes=[]
  const wait=ms=>p.waitForTimeout(ms)
  await p.click('#enter')
  await p.waitForFunction(()=>exhibit?.stage.live?.name==='collection'&&exhibit.player.score)
  await wait(1450)
  await p.evaluate(()=>{
    const {stage}=exhibit
    stage.quality='high';stage.resize()
    window.auditFrames=ms=>new Promise(resolve=>{
      let initialRender,last,start,frames=[],drift=[],audioStart=exhibit.player.el.currentTime,bins=0
      const read=now=>{
        const {stage:s,player:p}=exhibit
        if(start==null){start=now;last=now;initialRender=s.presented}
        else{
          frames.push(now-last);last=now
          if(!s.live.free)drift.push(1000*Math.abs(s.live.u.t.value-p.el.currentTime))
          bins=Math.max(bins,p.bin[4],p.bin[9],p.bin[21])
        }
        if(now-start<ms)return requestAnimationFrame(read)
        frames.sort((a,b)=>a-b)
        const heap=performance.memory?.usedJSHeapSize||0,gl=s.r.info.memory
        const renders=s.presented-initialRender
        const fps=Number((renders*1000/(now-start)).toFixed(2))
        const pct=q=>+frames[Math.floor(frames.length*q)].toFixed(2)
        resolve({fps,renders,frames:frames.length,ms:Math.round(now-start),p50:pct(.5),p95:pct(.95),p99:pct(.99),
          misses:frames.filter(f=>f>25).length,heapMiB:Math.round(heap/1048576),textures:gl.textures,
          geometries:gl.geometries,programs:s.r.info.programs.length,width:s.r.domElement.width,
          height:s.r.domElement.height,driftMaxMs:+Math.max(0,...drift).toFixed(2),
          audioDelta:+(p.el.currentTime-audioStart).toFixed(3),bins})
      }
      requestAnimationFrame(read)
    })
  })
  const measure=async(name,id,stamp,i)=>{
    const sample=await p.evaluate(ms=>window.auditFrames(ms),duration)
    const mem=await rendererMemory(browser)
    results.push({name,id,stamp,...sample,mem})
    console.log(name,sample.fps,'p95',sample.p95,sample.heapMiB,mem)
    assert(sample.renders===sample.frames&&sample.width===1920&&sample.height===1080&&sample.audioDelta>duration/1000-.25)
    report('profile-progress',results)
  }
  await measure('Collection','','',-1)
  await p.click('#pure');await wait(1770)
  for(const [i,[name,id,stamp]] of points.entries()){
    await p.evaluate(id=>{
      const queue=exhibit.tracks.filter(t=>t.scene!=='press'||t.id==='modal-02')
      exhibit.activate(queue,queue.findIndex(t=>t.id===id),'album')
    },id)
    await ready(id)
    await p.waitForFunction(()=>exhibit.stage.live.design===exhibit.player.track.motif)
    const at=await p.evaluate(stamp=>{
      const player=exhibit.player
      if(!stamp)stamp=player.score.beats[8*8+player.score.barOffset]+.31
      player.seek(stamp);return stamp
    },stamp)
    await p.waitForFunction(at=>!exhibit.player.el.seeking&&exhibit.player.el.currentTime>at+.44,at)
    if(capture)await snap('scenes/'+name)
    await measure(name,id,at,i)
  }
  const revisit=info.revisit=[]
  const cdp=await p.context().newCDPSession(p)
  for(let i=0;i<3;i++){
    for(const j of [2,4,1,6,8]){
      const id=points[j][1]
      await p.evaluate(id=>exhibit.activate(exhibit.journey,exhibit.journey.findIndex(t=>t.id===id),'journey'),id)
      await ready(id)
    }
    await cdp.send('HeapProfiler.collectGarbage')
    revisit.push(await p.evaluate(()=>({heapMiB:Math.round(performance.memory.usedJSHeapSize/1048576),
      ...exhibit.stage.r.info.memory,programs:exhibit.stage.r.info.programs.length})))
    console.log('residency',i,revisit[i])
  }
  assert.equal(revisit[0].textures,revisit.at(-1).textures)
  assert.equal(revisit[0].geometries,revisit.at(-1).geometries)
})
