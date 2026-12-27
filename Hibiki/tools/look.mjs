import {check} from './browser.mjs'
const args=process.argv.slice(2)
await check('work/review',async ({page:p,info,snap})=>{
  await p.setViewportSize({width:+process.env.WIDTH||1280,height:+process.env.HEIGHT||720})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-1300))})
  let got=false,last=''
  for(const a of args){
    const [id,s,alias]=a.split(':')
    if(id==='open'){await snap('work/'+(alias||id),Number(s||2250));continue}
    if(!got){
      await p.evaluate(()=>document.getElementById('enter').click())
      await p.waitForFunction(()=>exhibit.view()==='collection'&&exhibit.stage.live?.name==='collection')
      got=true
    }
    if(['collection','album','journey','letters'].includes(id)){
      await p.evaluate(id=>{if(exhibit.view()!==id)exhibit.browse(id)},id)
      await snap('work/'+(alias||id),Number(s||2020))
      continue
    }
    if(id!==last){
      await p.evaluate(id=>{
        const x=exhibit.tracks.findIndex(t=>t.id===id)
        exhibit.activate(exhibit.tracks,x,'album')
      },id)
      await p.waitForFunction(id=>exhibit.player.track.id===id&&exhibit.player.score&&exhibit.player.el.readyState>=2&&exhibit.stage.live.name===(exhibit.player.track.scene==='letter'?'letter-'+exhibit.player.track.no:exhibit.player.track.scene),id)
      await p.waitForTimeout(1480)
    }
    last=id
    await p.evaluate(t=>{exhibit.player.el.pause();exhibit.player.seek(t);document.body.classList.add('hidden');document.getElementById('toast').style.opacity=0},Number(s))
    await p.waitForTimeout(826)
    await snap('work/'+(alias||id+'-'+s))
    console.log(id,s,await p.evaluate(()=>exhibit.stage.r.info.memory))
  }
})
