import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  await p.goto(pathToFileURL('checks/index.html').href)
  const result=await p.evaluate(async()=>{
    const images=[...document.querySelectorAll('section img')]
    for(const i of images){i.loading='eager';await i.decode()}
    const v=document.querySelector('video')
    if(v.readyState<1)await new Promise(r=>v.onloadedmetadata=r)
    return {valid:images.filter(i=>i.naturalWidth>1000).length,total:images.length,seconds:v.duration}
  })
  await p.locator('section button').first().click()
  await p.keyboard.press('ArrowLeft')
  await p.locator('dialog img').evaluate(a=>a.decode())
  assert((await p.locator('dialog label').textContent()).startsWith(String(result.total)))
  await p.keyboard.press('Escape')
  assert(result.valid===result.total&&result.seconds>40&&!errors.length)
  console.log(result)
}finally{await browser.close()}
