import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {listen} from '../serve.mjs'
import {once} from 'node:events'
const local=process.argv.includes('--isolated')?listen(0):null
if(local)await once(local,'listening')
const url='http://127.0.0.1:'+(local?local.address().port:17842)+'/'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=d3d11','--enable-gpu']})
const page=await browser.newPage({viewport:{width:1640,height:830}})
const record={errors:[],nonlocal:[],loaded:[],tests:[]}
page.on('response',r=>{if(r.status()>=400)record.errors.push(r.url());if(r.url().includes('/objects/')||r.url().includes('/prints/'))record.loaded.push(r.url().slice(url.length))})
page.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('data:'))record.nonlocal.push(r.url())})
page.on('console',m=>{if(['warning','error'].includes(m.type()))record.errors.push(m.text())})
page.on('pageerror',e=>record.errors.push(e.message))
try{
  await page.goto(url)
  await page.waitForTimeout(2200)
  assert(record.loaded.find(s=>s.endsWith('dawn.png')))
  assert.equal(await page.evaluate(()=>typeof window.exhibit),'undefined')
  const get=sel=>page.locator(sel)
  const shot=async name=>page.screenshot({path:'checks/'+name+'.jpg',quality:95})
  await get('#enter').click()
  await page.waitForTimeout(2350)
  for(const step of ['Right','Right','Left','Right','Left']){
    await page.keyboard.press('Arrow'+step)
    await page.waitForTimeout(160)
  }
  await page.waitForTimeout(840)
  assert.equal(await get('#albumTitle').innerText(),'Departure')
  record.tests.push('Rapid navigation')
  await get('#album').click()
  await get('[data-track=departure-17]').click()
  await page.waitForTimeout(2100)
  await page.keyboard.press('v')
  assert.equal(await get('[data-scene]').count(),17)
  await page.waitForTimeout(425)
  await shot('09-Visuals')
  await get('[data-scene=lake]').click()
  await page.waitForTimeout(1280)
  assert.equal(await get('#visuals span').textContent(),'月下锦鲤')
  record.tests.push('Alternative visual')
  await get('#back').click()
  await page.waitForTimeout(1200)
  await get('#album').click()
  await get('[data-track=departure-17]').click()
  await page.waitForTimeout(1450)
  assert.equal(await get('#visuals span').textContent(),'月下锦鲤')
  record.tests.push('Remembers the choice for the current session')
  await page.keyboard.press('v')
  await get('[data-scene=seasons]').click()
  await page.waitForTimeout(1500)
  assert.equal(await get('#visuals span').textContent(),'四季列车')
  record.tests.push('Return to default')
  assert.equal(record.errors.length+record.nonlocal.length,0)
  record.pass=true
}finally{
  await browser.close()
  local?.close()
  writeFileSync('checks/release.json',JSON.stringify(record,null,2))
  console.log(record)
}
