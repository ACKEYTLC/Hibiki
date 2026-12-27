// Repeatable checks at the listener's timecodes. Read the actual WebGL
// buffers before composition so street lighting does not bias a shell's centre.
import {check} from './browser.mjs'
import assert from 'node:assert/strict'
await check('kinetics',async({page:p,info})=>{
  await p.setViewportSize({width:1088,height:612})
  await p.click('#enter')
  await p.waitForFunction(()=>exhibit.stage.live.name==='collection'&&!exhibit.stage.fade.oldFrame.value)
  const enter=async(mode,id)=>{
    await p.evaluate(([mode,id])=>{
      const {tracks,activate,player}=exhibit
      if(player.track.id!==id||exhibit.view()!=='listen')activate(tracks,tracks.findIndex(x=>x.id===id),'album')
      document.querySelector('#visuals').click()
      document.querySelector('[data-scene="'+mode+'"]').click()
      player.el.pause()
    },[mode,id])
    await p.waitForFunction(([mode,id])=>{
      const {stage:s,player:p}=exhibit
      return p.track.id===id&&p.score&&s.live.design===mode&&!s.pending&&!s.fade.oldFrame.value
    },[mode,id])
  }
  await p.evaluate(()=>{
    window.probe=(at)=>{
      const {stage:s,readScore,player:p}=exhibit
      const w=s.live
      const frame={...s.frameState,...readScore(p.score,at,p.track.duration),track:p.track,x:0,y:0}
      w.update(frame)
      s.render(w)
      return {frame,w,s}
    }
  })
  await enter('cut','departure-16')
  info.strikes=await p.evaluate(()=>{
    const capture=at=>{
      const {w,frame:f}=probe(at)
      const strokes=w.scene.children[0].material.uniforms.strikes.value.filter(v=>v.x<1.35).map(v=>v.toArray())
      return {at,strokes,snap:f.snap,thump:f.thump,glint:f.glint}
    }
    return [129.69,129.99,93.2,129.69].map(capture)
  })
  assert.deepEqual(info.strikes[0],info.strikes[3])
  assert(info.strikes[0].snap>info.strikes[1].snap&&info.strikes[0].strokes[0][1]>.9)
  await enter('hanabi','departure-16')
  info.sky=await p.evaluate(()=>{
    const centre=at=>{
      const {s,w}=probe(at)
      const origins=w.scene.children[0].material.uniforms.origins.value
      // Keep the entire width of this shell. The rightmost sparks reach
      // across mid-screen. Exclude any older shells or climbing fuses.
      let found=false
      for(const o of origins){
        if(Math.abs(at-o.z-80.8)<.001)found=true
        else o.z=-100
      }
      if(!found)throw Error('No 80.8 s shell')
      s.render(w)
      const target=Array.from(w.local).find(t=>t.isWebGLRenderTarget)
      const {width,height}=target
      const pixels=new Uint16Array(width*height*4)
      s.r.readRenderTargetPixels(target,0,0,width,height,pixels)
      const bytes=new DataView(pixels.buffer)
      let x=0,y=0,sum=0
      for(let i=0;i<height;i++)for(let j=0;j<width;j++){
        const index=4*(i*width+j)
        if(!pixels[index])continue
        const value=bytes.getFloat16(index*2,true)
        sum+=value;x+=value*j;y+=value*i
      }
      return {at,x:x/sum,y:y/sum,sum}
    }
    return [81.46,81.82,82,82.33,82.62,82.97].map(centre)
  })
  console.log('light centres, y from bottom',info.sky)
  const a=info.sky[0],b=info.sky.at(-1)
  assert(a.y-b.y>18&&Math.abs(a.x-b.x)<6)
  for(const mode of ['post1','post2','post3']){
    await enter(mode,'departure-17')
    const t={post1:92,post2:210,post3:110}[mode]
    const result=info[mode]=await p.evaluate(t=>{
      function sample(at){
        const {w,s}=probe(at)
        const geom=w.scene.children.find(m=>m.geometry.isInstancedBufferGeometry).geometry
        const count=geom.instanceCount
        const {state,place}=geom.attributes
        const stateField=state.array.slice(0,4*count)
        const n=stateField.filter((v,i)=>i%4===2&&v>=.999).length
        const target=Array.from(w.local).filter(t=>t.isWebGLRenderTarget)[1]
        const px=new Uint8Array(target.width*target.height*4)
        s.r.readRenderTargetPixels(target,0,0,target.width,target.height,px)
        let energy=0,footprint=0
        for(let i=0;i<px.length;i+=4)energy+=Math.abs(px[i]-px[i+1])
        for(let i=0;i<count;i++)footprint+=place.getX(i)*.13+place.getY(i)
        return {at,count,flatOrFar:n,energy,footprint}
      }
      return [t,t+.39,t+6.7,t].map(sample)
    },t)
    console.log(mode,result[0])
    assert.deepEqual(result[0],result.at(-1))
    assert(result.every(r=>r.count>0&&r.flatOrFar>0&&r.flatOrFar<r.count))
    assert(result.some(r=>r.energy>0)&&result[0].footprint!==result[1].footprint)
  }
})
