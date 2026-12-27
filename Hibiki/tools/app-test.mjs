import {_electron} from 'playwright'
import assert from 'node:assert/strict'
import {resolve,dirname} from 'node:path'
import fs from 'node:fs'
const exe=resolve(process.argv[2]||'Release/Hibiki/Hibiki.exe')
const profile=resolve('checks/isolated/profile-'+Date.now())
const report={exe,errors:[],remote:[],music:[],views:[]}
const complete=process.argv.includes('--full')
const app=await _electron.launch({executablePath:exe,args:['--mute-audio','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--user-data-dir='+profile],
  timeout:20000,env:{...process.env,HIBIKI_APP_TEST:'1'}})
try{
  const page=await app.firstWindow({timeout:17000})
  page.setDefaultTimeout(13500)
  page.on('pageerror',e=>report.errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error|CONTEXT_LOST/.test(m.text())){console.log(m.text().slice(-900));report.errors.push(m.text().slice(-950))}})
  page.on('request',r=>{if(/^https?:/.test(r.url()))report.remote.push(r.url())})
  page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url()+' '+r.status());if(r.url().includes('/media/'))report.music.push([r.status(),r.url().split('/').at(-1)])})
  report.gpu=await page.evaluate(()=>{const gl=document.getElementById('stage').getContext('webgl2')
    return gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
  console.log(report.gpu)
  const inspect=async name=>{await page.screenshot({path:'checks/'+name+'.jpg',quality:92})}
  report.runtime=await app.evaluate(({app})=>[app.isPackaged,app.getPath('exe'),app.getVersion(),process.versions.electron,app.getPath('userData')])
  console.log(report.runtime,page.url())
  assert(report.runtime[0]&&page.url().startsWith('hibiki://gallery/'))
  await page.waitForTimeout(1360)
  await inspect('win-open')
  await page.click('#enter')
  await page.waitForSelector('body[data-view="collection"]')
  await page.waitForTimeout(1640)
  await inspect('win-shelf')
  await page.waitForFunction(()=>parseFloat(document.querySelector('#progress').value)>.22)
  await page.click('#now')
  await page.waitForTimeout(1540)
  const bar=await page.locator('#progress').boundingBox()
  await page.mouse.move(bar.x+bar.width*.48,bar.y+bar.height*.5)
  await page.waitForTimeout(320)
  await page.mouse.click(bar.x+bar.width*.48,bar.y+bar.height*.5)
  await page.waitForFunction(()=>parseFloat(document.querySelector('#progress').value)>25)
  report.seek=await page.inputValue('#progress')
  console.log('seek',report.seek)
  if(complete){
    await page.keyboard.press('Control+k')
    await page.fill('#lookup','四季')
    await page.locator('#matches [data-song="departure-17"]').click()
    await page.waitForFunction(()=>document.querySelector('#song').textContent.includes('四季'))
    await page.waitForTimeout(1740)
    await inspect('win-shiki')
    await page.keyboard.press('b')
    await page.waitForTimeout(220)
    await page.keyboard.press('Control+k')
    await page.click('#saved')
    await page.waitForFunction(()=>document.querySelector('#matches img')?.src.startsWith('data:image/webp'))
    const card=await page.locator('#matches img').boundingBox()
    assert(card.width>180&&card.height>90,'Bookmark image must fill the card')
    report.bookmark=card
    await inspect('win-saved')
    await page.locator('#matches [data-song="departure-17"]').click()
    await page.waitForTimeout(830)
    for(const name of ['clouds','breath','cut','seasons','post2','hanabi','deck','lake']){
      await page.keyboard.press('v')
      await page.locator('[data-scene="'+name+'"]').click()
      await page.waitForTimeout(1490)
      const current=await page.innerText('#visuals span')
      console.log(current)
      report.views.push([name,current])
      await inspect('win-'+name)
    }
    await page.keyboard.press('f')
    await page.waitForFunction(()=>document.querySelector('#full').getAttribute('aria-pressed')==='true')
    assert(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isFullScreen()))
    await page.keyboard.press('f')
    await page.waitForFunction(()=>document.querySelector('#full').getAttribute('aria-pressed')==='false')
    assert(!await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isFullScreen()))
    report.fullscreen=true
    await page.keyboard.press('Control+k')
    await page.click('#allSongs')
    await page.fill('#lookup','Kumomi')
    await page.locator('#matches [data-song="metaphor-04"]').click()
    await page.waitForFunction(()=>document.querySelector('#song').textContent==='Kumomi')
    await page.waitForTimeout(1680)
    assert(await page.locator('#progress').inputValue()>.25)
    const lookup=JSON.parse(fs.readFileSync(resolve(dirname(exe),'resources/app/music.json'),'utf8'))
    report.tracks=await page.evaluate(async ids=>{
      const result=[]
      const a=new Audio()
      a.preload='metadata'
      for(const id of ids){
        const url='/media/'+id+'.flac'
        const r=await fetch(url,{headers:{Range:'bytes=0-3'}})
        if(r.status!==206||await r.text()!=='fLaC')throw Error(id+' range response')
        const ok=await new Promise(resolve=>{
          const timer=setTimeout(()=>resolve(false),4000)
          a.onloadedmetadata=()=>{clearTimeout(timer);resolve(a.duration>0)}
          a.onerror=()=>{clearTimeout(timer);resolve(false)}
          a.src=url
        })
        if(!ok)throw Error('Metadata error '+id)
        result.push(id)
      }
      a.removeAttribute('src');a.load()
      return result
    },Object.keys(lookup))
    assert.equal(report.tracks.length,102)
  }
  assert.equal(report.errors.length+report.remote.length,0)
  report.pass=true
}catch(e){
  report.failure=e.stack
  const page=app.windows()[0]
  if(page){console.log(await page.evaluate(()=>[document.visibilityState,document.body.dataset.view,document.body.innerText.slice(0,403)]).catch(()=>null))
    await page.screenshot({path:'checks/app-error.jpg'}).catch(()=>{})}
  console.log(report.errors.slice(0,6))
  throw e
}finally{
  await app.close()
  fs.writeFileSync('checks/desktop.json',JSON.stringify(report,null,2))
}
