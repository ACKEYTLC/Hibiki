import {check} from './browser.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {motifs} from '../src/program.js'
await check('catalogue',async({page:p,info})=>{
  await p.setViewportSize({width:1024,height:576})
  await p.click('#enter')
  await p.waitForFunction(()=>exhibit.stage.live.name==='collection'&&!exhibit.stage.fade.oldFrame.value)
  info.items=[]
  const count=await p.evaluate(()=>exhibit.tracks.length)
  for(let i=0;i<count;i++){
    const id=await p.evaluate(i=>{
      const {stage:s,player:p,activate,tracks}=exhibit
      const t=tracks[i]
      activate(tracks,i,'album')
      p.el.pause()
      return t.id
    },i)
    await p.waitForFunction(()=>{
      const {stage:s,player:p}=exhibit
      return p.score&&p.el.readyState>=2&&s.live.design===p.track.motif&&!s.pending&&s.frameState.track===p.track
    })
    const time=await p.evaluate(i=>{
      const {player:p,stage:s}=exhibit
      const target=p.track.duration*(.14+.67*((i*37)%101)/101)
      p.seek(target)
      // Skip only the waiting time for the dissolves. Real transitions are exercised separately.
      s.start=performance.now()-1200
      return target
    },i)
    await p.waitForFunction(t=>!exhibit.stage.fade.oldFrame.value&&!exhibit.player.el.seeking&&Math.abs(exhibit.stage.live.u.t.value-t)<.08,time)
    const frame=await p.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(resolve))
      const {stage:s,player:p,data}=exhibit
      const gl=s.r.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
      const pixels=new Uint8Array(4*W*H)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let lo=255,hi=0,total=0,n=0
      for(let k=0;k<pixels.length;k+=532){
        const y=(pixels[k]*.21+pixels[k+1]*.72+pixels[k+2]*.07)
        lo=Math.min(lo,y);hi=Math.max(hi,y);total+=y;n++
      }
      const t=p.track
      return {id:t.id,title:t.title,album:data[t.album].name,seconds:+p.el.currentTime.toFixed(2),chosen:s.live.design,default:t.motif,contrast:Math.round(hi-lo),brightness:Math.round(total/n)}
    })
    info.items.push(frame)
    assert(frame.id===id&&frame.chosen===frame.default&&frame.contrast>13&&frame.brightness>1&&frame.brightness<254,JSON.stringify(frame))
    if(!(i%10))console.log(i+1,id,frame.chosen)
  }
  const rows=info.items.map(x=>'| '+[x.id,x.album,x.title,motifs[x.chosen],x.seconds].join(' | ')+' |')
  writeFileSync('docs/Catalogue.md',['# 全曲画面索引','',
    '逐曲载入音频与画面，在各曲不同时间处暂停并回读一次 1024 × 576 画布。核对媒体编号、画面选择、进度与亮度范围。过场等待已缩短。此表记录抽帧检查，不代表全曲试听。','',
    '| 编号 | 专辑 | 曲名 | 默认画面 | 抽帧位置（秒） |','| --- | --- | --- | --- | ---: |',...rows,''].join('\n'))
})
