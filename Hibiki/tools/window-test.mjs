import {_electron} from 'playwright'
import {resolve} from 'node:path'
import fs from 'node:fs'
const dir=resolve(process.argv[2]||'Release/Hibiki')
const app=await _electron.launch({executablePath:resolve(dir,'Hibiki.exe'),args:['--mute-audio','--user-data-dir='+resolve('checks/isolated/full-'+Date.now())],
  timeout:22000,env:{...process.env,HIBIKI_APP_TEST:'1'}})
try{
  const p=await app.firstWindow()
  await p.waitForFunction(()=>!!document.querySelector('#full')?.onclick)
  p.on('console',m=>console.log(m.text().slice(0,130)))
  for(let i=0;i<2;i++){
    await p.keyboard.press('f')
    await p.waitForTimeout(950)
    console.log(await p.evaluate(()=>[document.visibilityState,document.querySelector('#full').getAttribute('aria-pressed')==='true',document.querySelector('#toast').textContent]), await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isFullScreen()))
  }
}finally{await app.close()}
