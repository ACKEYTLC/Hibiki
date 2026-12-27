import {check} from './browser.mjs'
import {mkdirSync} from 'node:fs'
mkdirSync('checks/atelier',{recursive:true})
await check('atelier/frames',async({page:p,info,snap})=>{
  const w=Number(process.env.WIDTH||1440),h=Number(process.env.HEIGHT||810)
  const rendered=info.plates=[]
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-1400))})
  await p.setViewportSize({width:w,height:h})
  await p.click('#enter')
  await p.waitForFunction(()=>exhibit.stage.live.name==='collection')
  await p.evaluate(()=>{exhibit.stage.quality='high';exhibit.stage.resize()})
  await p.addStyleTag({content:'.chrome,#toast,#vignette{display:none!important}'})
  let previous
  for(const arg of process.argv.slice(2)){
    const [mode,at,title,id='departure-16']=arg.split(':')
    if(previous!==mode+id){
      await p.evaluate(({id,mode})=>{
        const {player:p,tracks,activate}=exhibit
        if(id!==p.track?.id||exhibit.view()!=='listen')activate(tracks,tracks.findIndex(t=>t.id===id),'album')
        document.querySelector('#visuals').click()
        document.querySelector('[data-scene="'+mode+'"]').click()
        p.el.pause()
      },{id,mode})
      await p.waitForFunction(([mode,id])=>{const {stage:s,player:p}=exhibit
        return p.el.readyState>=2&&p.track.id===id&&p.score&&s.live.design===mode&&!s.fade.oldFrame.value&&!s.pending
      },[mode,id])
    }
    previous=mode+id
    await p.evaluate(t=>{exhibit.player.el.pause();exhibit.player.seek(t)},+at)
    await p.waitForFunction(t=>!exhibit.player.el.seeking&&Math.abs(exhibit.stage.live.u.t.value-t)<.02,+at)
    await p.waitForTimeout(117)
    await snap('atelier/'+title)
    rendered.push({mode,id,at:+at,title})
    console.log(title,mode,id,at)
  }
})
