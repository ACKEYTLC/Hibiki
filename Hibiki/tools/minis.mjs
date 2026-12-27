import {check} from './browser.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
const times={deck:4,lake:53,seasons:4,clouds:119,feather:21,pigment:107,stars:29,breath:72,cut:27,hanabi:1.86,dawn:330,post1:87,post2:99,post3:110,post4:158,post5:46,post6:12}
mkdirSync('public/minis',{recursive:true})
await check('work/contact',async({page:p,ready})=>{
  await p.setViewportSize({width:1088,height:612})
  await p.click('#enter')
  await p.waitForFunction(()=>exhibit.stage.live?.name==='collection')
  for(const [motif,at] of Object.entries(times)){
    if(process.argv.length>2&&!process.argv.slice(2).includes(motif))continue
    const id=await p.evaluate(key=>{
      const {tracks,activate}=exhibit
      const i=tracks.findIndex(t=>key==='clouds'?t.id==='metaphor-04':t.motif===key)
      activate(tracks,i,'album')
      return tracks[i].id
    },motif)
    await p.waitForFunction(m=>exhibit.stage.live.design===m&&exhibit.stage.frameState.track===exhibit.player.track&&!exhibit.stage.fade.oldFrame.value,motif)
    await ready(id)
    const src=await p.evaluate(at=>new Promise(resolve=>{
      const {player:p,stage:s,readScore}=exhibit
      p.el.pause()
      requestAnimationFrame(()=>{
        s.live.update({...s.frameState,...readScore(p.score,Math.min(at,p.track.duration*.94),p.track.duration)})
        s.render(s.live)
        const cv=document.createElement('canvas')
        cv.width=416;cv.height=234
        const ctx=cv.getContext('2d')
        ctx.imageSmoothingQuality='high'
        ctx.drawImage(s.r.domElement,0,0,416,234)
        resolve(cv.toDataURL('image/webp',.93).split(',')[1])
      })
    }),at)
    writeFileSync('public/minis/'+motif+'.webp',Buffer.from(src,'base64'))
    console.log(motif,id)
  }
})
