import {check} from './browser.mjs'
import assert from 'node:assert/strict'
// Follow a grid on the moving jackets, sampling the actual presented frame.
// Dark/bright flips within ~33 ms show up as a second difference, independent of screen translation.
const before=process.argv.includes('--baseline')
await check(before?'stability-original':'stability',async({page,info})=>{
  await page.setViewportSize({width:1640,height:830})
  await page.click('#enter')
  await page.waitForFunction(()=>exhibit.stage.live?.name==='collection'&&!exhibit.stage.fade.oldFrame.value)
  await page.waitForTimeout(800)
  const result=await page.evaluate(async()=>{
    const {nav,stage}=exhibit, {r,live:w}=stage
    stage.quality='high';stage.resize()
    const gl=r.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,buf=new Uint8Array(W*H*4)
    // Use the same motion step in both builds despite GPU readback stalls.
    const update=w.update.bind(w)
    w.update=f=>{f.dt=1/60;update(f)}
    const faces=[],pt=w.camera.position.clone()
    w.scene.traverse(o=>{if(o.isMesh&&(o.name==='PrintedFace'||o.material?.uniforms?.cover))faces.push(o)})
    const prev=new Map(),flips=[],means=[],counts=[]
    for(let i=0;i<324;i++){
      if(i%54===0)nav.target+=1
      await new Promise(res=>requestAnimationFrame(res))
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,buf)
      let count=0
      for(const face of faces){
        let show=true
        for(let o=face;o;o=o.parent)if(!o.visible)show=false
        if(!show)continue
        const values=[]
        for(let x=-5;x<=5;x++)for(let y=-5;y<=5;y++){
          pt.set(x*.065,y*.065,0).applyMatrix4(face.matrixWorld).project(w.camera)
          const px=Math.round((pt.x+1)*.5*W),py=Math.round((pt.y+1)*.5*H)
          if(px<2||px>W-3||py<2||py>H-3)continue
          let s=0
          for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
            const p=((py+a)*W+px+b)*4
            s+=buf[p]*.213+buf[p+1]*.715+buf[p+2]*.072
          }
          values.push(s/25)
        }
        if(values.length!==121)continue
        count++
        const last=prev.get(face)
        if(last?.i===i-1&&last?.before){
          const err=values.map((v,k)=>v-2*last.values[k]+last.before[k])
          means.push(Math.abs(err.reduce((a,b)=>a+b)/121))
          flips.push(err.filter(v=>Math.abs(v)>40).length)
        }
        prev.set(face,{values,i,before:last?.i===i-1?last.values:null})
      }
      counts.push(count)
    }
    const p=(a,f)=>a.sort((x,y)=>x-y)[Math.floor(a.length*f)]
    return {faces:faces.length,frames:counts.length,three:counts.filter(x=>x===3).length,samples:means.length,meanP99:p(means,.99),meanWorst:Math.max(...means),flipsP99:p(flips,.99),flipsWorst:Math.max(...flips)}
  })
  info.result=result;console.log(result)
  assert(result.faces===6&&result.samples>240)
  if(!before)assert(result.meanP99<5)
})
