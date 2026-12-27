import assert from 'node:assert/strict'
import {check} from './browser.mjs'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

await check('editions',async({page:p,info,snap,ready})=>{
  const tests=info.tests=[]
  const ok=(value,label)=>{assert.ok(value,label);tests.push(label);console.log(label)}
  const dip=async key=>p.waitForFunction(key=>{
    const s=exhibit.stage
    return s.live?.preview&&s.live.design===key&&!s.pending&&!s.fade.oldFrame.value
  },key)
  const click=sel=>p.locator(sel).click()
  const after=t=>p.waitForTimeout(t)
  const song=()=>p.evaluate(()=>[exhibit.player.track.id,exhibit.player.el.currentTime])
  const prints=JSON.parse(readFileSync('models/prints.json','utf8'))
  const sum=b=>createHash('sha256').update(b).digest('hex')
  for(const a of prints){
    const b=readFileSync('dist/prints/'+a.name+'.png')
    assert.equal(b.readUInt32BE(16),a.original[0]*2)
    assert.equal(b.readUInt32BE(20),a.original[1]*2)
    assert.equal(sum(b),a.sha256)
  }
  ok(prints.length===18,'All eighteen doubled prints match the Upscayl manifest')
  const names=await p.evaluate(()=>[...new Set(exhibit.tracks.map(t=>t.motif))])
  ok(new Set(names.map(n=>sum(readFileSync('dist/minis/'+n+'.webp')))).size===17,'Seventeen distinct scene plates')
  await p.setViewportSize({width:1253,height:873})
  await click('#enter')
  await p.waitForFunction(()=>exhibit.stage.live.name==='collection'&&!exhibit.stage.fade.oldFrame.value)
  await click('[data-nav=journey]')
  await dip('stars')
  ok(await p.locator('#atlas button').count()===10,'Ten selectable points in the route')
  const [src,start]=await song()
  await click('#atlas [data-place="1"]')
  await dip('feather')
  await snap('10-SkyChart',330)
  await p.locator('[data-index="7"]').hover()
  await dip('hanabi')
  await p.mouse.move(3,151)
  await p.keyboard.press('ArrowRight')
  await dip('lake')
  ok(await p.locator('#selected').textContent()==='Aruarian Dance','Pointer and keyboard change the selected stop')
  for(const i of [2,5,0,7,3,1,4,8]){
    await click('#atlas [data-place="'+i+'"]')
    await after(79)
  }
  await dip('lake')
  const [endId,end]=await song()
  ok(endId===src&&end-start>2,'Rapid star choices settle on the last requested scene and audio continues')
  await click('#previewPlay')
  await ready('departure-03')
  ok(await p.evaluate(()=>exhibit.player.mode==='journey'&&exhibit.player.idx===8&&!exhibit.stage.live.preview),'Listen from selected station')
  await p.keyboard.press('Escape')
  await dip('lake')
  await click('[data-nav=letters]')
  await dip('post1')
  ok(await p.evaluate(()=>[...document.querySelectorAll('.postage')].every(t=>t.complete&&t.naturalWidth===416)),'Postage miniatures decoded')
  for(let i=1;i<=6;i++){
    await p.locator('#tracks [data-index="'+(i-1)+'"]').hover()
    await dip('post'+i)
    await p.mouse.move(9,93)
    const s=await p.evaluate(()=>({caption:document.querySelector('#selected').textContent,
      number:document.querySelector('#cancelNo').textContent,
      poster:exhibit.stage.frameState.track.id}))
    assert.equal(s.poster,'luv-0'+i)
    if(i===3)await snap('11-Postcard',280)
    if(i===6)await snap('12-Finale',280)
  }
  ok((await song())[0]==='departure-03','All six letters preview the correct piece while previous queue plays')
  await click('[data-index="3"]')
  await ready('luv-04')
  ok(await p.evaluate(()=>exhibit.player.mode==='letters'&&exhibit.player.idx===3),'Open the fourth chapter with its own queue')
  await p.keyboard.press('Escape')
  await dip('post4')
  await p.setViewportSize({width:390,height:844})
  await snap('13-MobileLetters',558)
  await click('[data-nav=journey]');await dip('stars')
  await snap('14-MobileStars',250)
  await click('#atlas [data-place="9"]')
  await dip('dawn')
  await click('#previewPlay');await ready('spirit-01')
  await click('#visuals')
  await p.waitForFunction(()=>[...document.querySelectorAll('#choices img')].every(i=>i.complete&&i.naturalWidth))
  await snap('15-MobileScenes',510)
  await click('[data-scene=post6]')
  await p.waitForFunction(()=>exhibit.stage.live.design==='post6'&&!exhibit.stage.fade.oldFrame.value)
  ok((await song())[0]==='spirit-01','Narrow layout can reach the last stop and last visual')
  await p.keyboard.press('Escape')
  await dip('post6')
  await click('#close')
  await p.waitForFunction(()=>exhibit.stage.live.name==='collection'&&!exhibit.stage.fade.oldFrame.value)
  ok(await p.locator('#caption').isVisible(),'Narrow layout returns to collection')
})
