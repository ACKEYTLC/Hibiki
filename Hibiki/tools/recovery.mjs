import {listen} from '../serve.mjs'
import {chromium} from 'playwright'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const server=listen(0)
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port+'/?inspect'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--mute-audio']})
const log={tests:[],errors:[]}
function ok(t){log.tests.push(t);console.log(t)}
try{
  for(const flat of [false,true]){
    const c=await browser.newContext({viewport:{width:1366,height:768}})
    if(flat)await c.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        return kind==='webgl2'?null:get.call(this,kind,...args)
      }
      localStorage.setItem('volume','bad-value')
      localStorage.setItem('render','unavailable')
    })
    const p=await c.newPage()
    p.setDefaultTimeout(12000)
    p.on('pageerror',err=>log.errors.push(err.message))
    p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error/.test(m.text()))log.errors.push(m.text().slice(0,250))})
    const press=k=>p.keyboard.press(k)
    const play=async()=>{
      await p.click('#enter')
      await p.waitForFunction(()=>exhibit.view()==='collection'&&exhibit.player.el.currentTime>0)
    }
    await p.goto(url)
    await play()
    assert.equal(!!await p.evaluate(()=>exhibit.stage.flat),flat)
    await press('Control+k')
    await p.fill('#lookup','KUMOMI')
    assert.equal(await p.locator('#matches [data-song]').count(),1)
    await press('Enter')
    await p.waitForFunction(()=>exhibit.player.track.id==='metaphor-04'&&exhibit.player.el.currentTime>.2)
    await press('v')
    await p.click('[data-scene=seasons]')
    await p.waitForFunction(()=>exhibit.stage.flat||exhibit.stage.live.design==='seasons'&&!exhibit.stage.fade.oldFrame.value)
    if(flat){
      await p.waitForFunction(()=>document.querySelector('#stage').style.backgroundImage.includes('hillside'))
      await p.waitForTimeout(710)
      await p.screenshot({path:'checks/flat-mode.jpg'})
      ok('Static player plays, searches and switches artwork without WebGL2')
      await c.close(); continue
    }
    for(const pos of [3,73,129,192]){
      await p.evaluate(t=>{exhibit.player.el.pause();exhibit.player.seek(t)},pos)
      await p.waitForFunction(t=>!exhibit.player.el.seeking&&Math.abs(exhibit.stage.frameState.t-t)<.01,pos)
      await press('b')
      await p.waitForFunction(()=>JSON.parse(localStorage.getItem('hibiki.moments'))[0].img?.startsWith('data:image/'))
    }
    await p.reload()
    await play()
    await press('Control+k');await p.click('#saved')
    assert.equal(await p.locator('#matches [data-song]').count(),4)
    await p.waitForFunction(()=>[...document.querySelectorAll('#matches img')].every(i=>i.naturalWidth===320))
    await p.waitForTimeout(480)
    await p.screenshot({path:'checks/bookmarks.jpg'})
    await p.locator('[data-drop]').last().click()
    assert.equal(await p.locator('#matches [data-song]').count(),3)
    await p.locator('#matches [data-song]').first().click()
    await p.waitForFunction(()=>exhibit.player.el.currentTime>=192&&exhibit.player.el.currentTime<198&&exhibit.player.track.id==='metaphor-04'&&exhibit.stage.live.design==='seasons'&&!exhibit.stage.fade.oldFrame.value)
    ok('Cross-track, custom scene, time and real frame restored after reload. Individual deletion checked')
    const t0=await p.evaluate(()=>{
      const s=exhibit.stage
      window.ext=s.r.getContext().getExtension('WEBGL_lose_context')
      window.ext.loseContext()
      return exhibit.player.el.currentTime
    })
    await p.waitForFunction(()=>exhibit.stage.lost)
    await p.waitForTimeout(470)
    await p.evaluate(()=>window.ext.restoreContext())
    await p.waitForFunction(()=>!exhibit.stage.lost)
    const frames=await p.evaluate(()=>exhibit.stage.presented)
    await p.waitForFunction(f=>exhibit.stage.presented>f+20,frames)
    assert(await p.evaluate(()=>exhibit.player.el.currentTime)>t0)
    await p.screenshot({path:'checks/recovery.jpg'})
    ok('WebGL context restored during train, clock continued and at least 20 new frames drawn')
    await c.close()
  }
  assert.deepEqual(log.errors,[])
  log.pass=true
}finally{
  fs.writeFileSync('checks/recovery.json',JSON.stringify(log,null,2))
  await browser.close()
  server.close()
}
