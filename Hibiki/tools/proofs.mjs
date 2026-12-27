import {check} from './browser.mjs'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('checks/details',{recursive:true})
await check('proofs',async({page:p,info,snap,ready})=>{
  const wait=t=>p.waitForTimeout(t)
  const scenes=info.frames=[]
  await p.click('#enter')
  await p.waitForFunction(()=>exhibit.stage.live.name==='collection'&&!exhibit.stage.fade.oldFrame.value)
  await p.evaluate(()=>{
    exhibit.stage.quality='high';exhibit.stage.resize()
    document.querySelector('#pure').click()
  })
  await wait(1876)
  const scene=async(id,points)=>{
    await p.evaluate(id=>exhibit.activate(exhibit.tracks,exhibit.tracks.findIndex(t=>t.id===id),'album'),id)
    await ready(id)
    for(const [at,name] of points){
      await p.evaluate(t=>{exhibit.player.el.pause();exhibit.player.seek(t)},at)
      await p.waitForFunction(t=>!exhibit.player.el.seeking&&Math.abs(exhibit.stage.live.u.t.value-t)<.02,at)
      await wait(270)
      await snap('details/'+name)
      const data=await p.evaluate(async()=>{
        const s=exhibit.stage
        const initial=s.presented,t=performance.now()
        await new Promise(r=>setTimeout(r,720))
        return {fps:Math.floor(1000*(s.presented-initial)/(performance.now()-t)),key:s.live.design,draw:s.r.info.render.calls}
      })
      console.log(name,data.fps)
      scenes.push({name,id,at,...data})
    }
  }
  await scene('departure-03',[[5,'Aruarian-005'],[53,'Aruarian-053'],[183,'Aruarian-183']])
  await scene('departure-17',[[4,'Shiki-004'],[88,'Shiki-088'],[171,'Shiki-171'],[243,'Shiki-243']])
  await scene('metaphor-03',[[4,'Needle'],[19,'Cartridge'],[52,'Deck']])
  await scene('metaphor-04',[[16,'Kumomi-016'],[111,'Kumomi-111'],[197,'Kumomi-197']])
  await scene('modal-03',[[6,'Pigment-006'],[107,'Pigment-107']])
  await scene('hydeout-14',[[1.79,'Fireworks'],[2.54,'Willow'],[3.47,'Embers'],[4.64,'Blue']])
  await scene('modal-01',[[21,'Feather-021'],[42,'Feather-042']])
  await scene('luv-03',[[43,'Lanterns'],[255,'Ferry']])
  await scene('luv-04',[[151,'Approach'],[182,'Passing'],[221,'Parting']])
  await scene('luv-06',[[12,'Sails']])
  await scene('modal-10',[[65,'Breath']])
  await scene('hydeout-06',[[29,'Constellation']])
  assert(scenes.every(x=>x.key&&x.fps>0))
})
