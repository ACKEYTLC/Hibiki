import {check} from './browser.mjs'
import assert from 'node:assert/strict'
await check('fidelity',async({page:p,ready,info,snap})=>{
  await p.setViewportSize({width:1920,height:1080})
  await p.click('#enter')
  await p.waitForFunction(()=>exhibit.stage.live.name==='collection'&&!exhibit.stage.fade.oldFrame.value)
  const samples=()=>p.evaluate(()=>{
    const s=exhibit.stage,r=s.r,gl=r.getContext()
    const count=target=>{
      r.setRenderTarget(target)
      const n=gl.getParameter(gl.SAMPLES)
      r.setRenderTarget(null)
      return n
    }
    return {world:s.live.name,screen:count(null),scene:count(s.live.buffer||s.sceneTarget),max:gl.getParameter(gl.MAX_SAMPLES)}
  })
  const msaa=info.msaa=[await samples()]
  await p.evaluate(()=>{const s=exhibit.stage;s.quality='high';s.resize();document.getElementById('pure').click()})
  const enter=async id=>{
    await p.evaluate(id=>{
      const {tracks,activate}=exhibit
      activate(tracks,tracks.findIndex(t=>t.id===id),'album')
    },id)
    await ready(id)
  }
  await enter('modal-01')
  await p.setViewportSize({width:2560,height:1440})
  await p.evaluate(()=>{exhibit.player.el.pause();exhibit.player.seek(21)})
  await p.waitForFunction(()=>exhibit.stage.r.domElement.width===2560&&Math.abs(exhibit.stage.live.u.t.value-21)<.02)
  await snap('16-Feather-QHD',600)
  msaa.push(await samples())
  await enter('luv-03')
  await p.evaluate(()=>{exhibit.player.el.pause();exhibit.player.seek(47)})
  await snap('17-Ferry-QHD',521)
  await enter('metaphor-04')
  await p.evaluate(()=>{exhibit.player.el.pause();exhibit.player.seek(112)})
  await snap('18-Coast-QHD',415)
  console.log('multisample',msaa)
  assert(msaa.every(m=>m.scene>=4))
  await p.setViewportSize({width:768,height:432})
  await enter('hydeout-14')
  // Integrate high-luminance energy on the actual output, in the portion
  // of the sky occupied by the first shell. No particles from the next one.
  info.fall=await p.evaluate(()=>{
    const {stage:s,player:p,readScore}=exhibit
    p.el.pause();s.r.setAnimationLoop(null)
    const gl=s.r.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight
    const pixels=new Uint8Array(4*W*H)
    const curve=[]
    const probe=t=>{
      const f={...s.frameState,...readScore(p.score,t,p.track.duration)}
      s.live.update(f);s.render(s.live)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let total=0
      for(let j=Math.ceil(H*.41);j<H;j++)for(let i=0;i<W*.52;i++){
        const k=(j*W+i)*4
        const l=.65*pixels[k]+.27*pixels[k+1]+.08*pixels[k+2]
        total+=Math.max(0,l-108)
      }
      return Math.round(total)
    }
    for(let k=0;k<=102;k++)curve.push(probe(1.25+k/30))
    const peak=Math.max(...curve)
    const repeat=probe(1.25+36/30)
    const falling=curve.slice(30,75)
    const largest=Math.max(...falling.slice(1).map((v,i)=>falling[i]-v))
    return {curve,peak,at225:falling[0],at371:falling.at(-1),repeat,original:curve[36],largestRelativeDrop:largest/peak}
  })
  console.log('first shell',info.fall.peak,info.fall.at225,info.fall.at371,info.fall.largestRelativeDrop)
  assert(info.fall.peak>0&&info.fall.at225>info.fall.at371)
  assert.equal(info.fall.repeat,info.fall.original)
})
