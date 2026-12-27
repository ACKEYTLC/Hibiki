import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {check} from './browser.mjs'
import assert from 'node:assert/strict'
// Deterministic canvas capture. No desktop capture, no audio stream, no altered music.
await check('reel',async({page:p,info})=>{
  await p.setViewportSize({width:1920,height:1080})
  const fps=30
  const ff=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','-','-an',
    '-pix_fmt','yuv420p','-vcodec','libx264','-preset','veryfast','-threads','4','-crf','16','-movflags','+faststart','checks/Hibiki-motion.mp4'],
    {stdio:['pipe','ignore','inherit'],windowsHide:true})
  const completion=once(ff,'exit')
  try{
    await p.evaluate(fps=>{
      const {stage:s,player:p,readScore}=exhibit
      s.r.setAnimationLoop(null)
      s.quality='high';s.resize();s.x=0;s.y=0
      let time=s.last
      s.enter=time
      s.frame=()=>({...readScore(p.score,window.at,p.track?.duration||1),track:p.track})
      window.capture=(at,k,cmd)=>{
        window.at=at
        if(cmd==='opening'&&k===46)s.live.drop()
        if(cmd==='shelf'&&[47,81,115].includes(k))exhibit.nav.target++
        time+=1000/fps
        s.draw(time)
        const cv=s.r.domElement
        return cv.toDataURL('image/jpeg',.947).slice(23)
      }
    },fps)
    info.sequence=[]
    info.fps=fps
    async function block(id,from,seconds,design=null){
      if(id==='shelf'){
        await p.evaluate(()=>exhibit.browse())
        await p.waitForFunction(()=>exhibit.stage.pending?.name==='collection')
      }else if(id!=='opening'){
        await p.evaluate(({id,design})=>{
          const {player:p,tracks,activate}=exhibit
          activate(tracks,tracks.findIndex(t=>t.id===id),'album')
          if(design){
            document.getElementById('visuals').click()
            document.querySelector('[data-scene="'+design+'"]').click()
          }
          p.el.pause()
        },{id,design})
        await p.waitForFunction(key=>exhibit.stage.pending?.design===(key||exhibit.player.track.motif)&&exhibit.player.score,design)
      }
      const count=Math.round(fps*seconds)
      console.log(id,from,count)
      info.sequence.push({id,design,from,count})
      for(let k=0;k<count;k++){
        const data=await p.evaluate(([t,k,id])=>window.capture(t,k,id),[from+k/fps,k,id])
        if(!ff.stdin.write(Buffer.from(data,'base64')))await once(ff.stdin,'drain')
      }
    }
    await block('departure-17',2.2,4.25,'seasons')
    await block('departure-17',86,4.25,'seasons')
    await block('departure-17',163,4.25,'seasons')
    await block('departure-17',236,4.25,'seasons')
    await block('metaphor-04',79.6,19.6,'clouds')
    await block('departure-16',69,7.5,'breath')
    await block('departure-16',126.42,6.5,'cut')
    await block('departure-17',88,10,'post1')
    await block('departure-17',206.8,10.3,'post2')
    await block('departure-17',106,10,'post3')
    await block('luv-04',177.4,10.5,'post4')
    await block('departure-16',77.73,10,'hanabi')
    await block('hydeout-14',.06,6,'hanabi')
  }finally{
    ff.stdin.end()
    const [code]=await completion
    assert.equal(code,0)
  }
})
