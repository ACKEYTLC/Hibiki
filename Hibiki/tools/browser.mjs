import {listen} from '../serve.mjs'
import {chromium} from 'playwright'
import {once} from 'node:events'
import {mkdirSync,writeFileSync} from 'node:fs'
export function report(name,obj){writeFileSync('checks/'+name+'.json',JSON.stringify(obj,null,2))}
export async function check(name,run){
  mkdirSync('checks',{recursive:true})
  const server=listen(0);await once(server,'listening')
  const url='http://127.0.0.1:'+server.address().port+'/'
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true,
    args:['--enable-gpu','--mute-audio','--disable-renderer-backgrounding','--enable-precise-memory-info',
      ...(process.platform==='win32'?['--use-angle=d3d11']:[])]})
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  const errors=[],requests=[]
  page.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.stack))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+': '+r.url())})
  page.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('data:'))requests.push(r.url())})
  page.setDefaultTimeout(9500)
  const info={version:browser.version(),errors,requests}
  try{
    await page.goto(url+'?inspect')
    await page.waitForFunction(()=>window.exhibit?.stage.live?.name==='opening')
    const gpu=await page.evaluate(()=>{
      const gl=exhibit.stage.r.getContext()
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    })
    info.gpu=gpu;console.log(gpu)
    const snap=async (id,time=0)=>{
      if(time)await page.waitForTimeout(time)
      await page.screenshot({path:'checks/'+id+'.jpg',quality:95})
    }
    const ready=async id=>page.waitForFunction(id=>{
      const {player:p,stage:s}=exhibit
      return p.track?.id===id&&p.score&&p.el.readyState>=2&&!p.el.seeking&&!s.pending&&s.live&&
        s.live.name===(p.track.scene==='letter'?'letter-'+p.track.no:p.track.scene)&&!s.fade.oldFrame.value
    },id)
    await run({page,info,browser,snap,ready,url})
    if(errors.length||requests.length)throw Error(JSON.stringify({errors,requests}))
    info.pass=true
  }catch(e){
    info.failure=e.stack
    console.log(info)
    await page.screenshot({path:'checks/'+name+'-error.jpg',quality:80}).catch(()=>{})
    throw e
  }finally{
    report(name,info)
    await browser.close();server.close()
  }
}
