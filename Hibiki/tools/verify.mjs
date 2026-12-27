import {check} from './browser.mjs'
import assert from 'node:assert/strict'
await check('integrity',async({page,info})=>{
 const motifs=info.scenes=await page.evaluate(()=>[...new Set(exhibit.tracks.map(t=>t.motif))]);assert.equal(motifs.length,17);assert(motifs.every(Boolean))
 const rows=info.tracks=await page.evaluate(async()=>{
   const result=[],audio=new Audio()
   audio.preload='metadata'
   for(const t of exhibit.tracks){
     const ok=await new Promise(resolve=>{
       const timeout=setTimeout(()=>resolve(false),5000)
       audio.onloadedmetadata=()=>{clearTimeout(timeout);resolve(true)}
       audio.onerror=()=>{clearTimeout(timeout);resolve(false)}
       audio.src='/media/'+t.id+'.flac'
     })
     const score=await(await fetch('/scores/'+t.id+'.json')).json()
     const length=atob(score.data).length/score.fields.length/score.rate
     const a=score.accents
     const gestures=Object.fromEntries(['thump','snap','ticks','inflection'].map(k=>[k,a[k].length]))
     const complete=Object.keys(gestures).every(k=>a[k].length&&a[k].every(([sec,w],i)=>sec>=0&&sec<t.duration+.012&&w>=0&&w<=1&&(!i||sec>a[k][i-1][0])))
     const envelopeSeconds=atob(a.env).length/(4*a.rate)
     result.push({gestures,complete,gestureEndMs:Math.round(1e3*Math.abs(envelopeSeconds-t.duration)),id:t.id,scene:t.motif,ok,bpm:score.bpm,sections:score.sections.length,beats:score.beats.length,
        metadataErrorMs:Math.round(1e3*Math.abs(audio.duration-t.duration)),
        scoreEndErrorMs:Math.round(1e3*Math.abs(length-t.duration))})
   }
   audio.removeAttribute('src');audio.load()
   return result
 })
 const failed=rows.filter(d=>!d.ok||!d.complete||d.gestureEndMs>52||d.metadataErrorMs>5||d.scoreEndErrorMs>52||d.beats<1)
 console.log(rows.length,'tracks, mismatches',failed)
 assert.equal(failed.length,0)
})
