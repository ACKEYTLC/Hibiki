import fs from 'node:fs'
import {join,resolve,basename} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import * as PE from 'pe-library'
import {Resource,Data} from 'resedit'
import {chromium} from 'playwright'
import pkg from '7zip-bin'
import {downloadArtifact} from '@electron/get'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const out=resolve('Release'),title='Hibiki',target=join(out,title)
const zip=join(out,'Hibiki-Windows-x64.zip')
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const save=(p,obj)=>fs.writeFileSync(p,JSON.stringify(obj,null,2))
const extract=(args,cwd=process.cwd())=>execFileSync(pkg.path7za,args,{cwd,windowsHide:true,stdio:['ignore','pipe','inherit']})
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const version=read('node_modules/electron/package.json').version
const filename='electron-v'+version+'-win32-x64.zip'
const expected=read('node_modules/electron/checksums.json')[filename]
const exe=join(target,'Hibiki.exe')
const app=join(target,'resources','app')
const cache='checks/runtime'
fs.mkdirSync(cache,{recursive:true})
const local=join(cache,filename)
const archive=fs.existsSync(local)?local:await downloadArtifact({version,platform:'win32',arch:'x64',artifactName:'electron'})
if(!expected||sha(archive)!==expected)throw Error('Unverified Electron build')
fs.mkdirSync(target,{recursive:true})
const source=join(cache,'electron-'+version)
if(!fs.existsSync(join(source,'electron.exe')))extract(['x','-y',archive,'-o'+source])
for(const entry of fs.readdirSync(source)){
  if(['electron.exe','resources'].includes(entry))continue
  const path=join(target,entry)
  if(!fs.existsSync(path))fs.cpSync(join(source,entry),path,{recursive:true})
}
fs.mkdirSync(app,{recursive:true})
async function emblem(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    const images=await page.evaluate(()=>[16,24,32,48,64,128,256].map(size=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=size
      const c=canvas.getContext('2d')
      c.scale(size/256,size/256)
      function circle(x,y,r,fill){
        c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()
      }
      circle(128,128,125,'#e7ccb0')
      circle(128,128,120,'#191e24')
      const shine=c.createConicGradient(.5,128,128)
      for(const [i,tone] of ['#18242a','#504236','#101b21','#202935','#344043','#141c27','#7f644b','#191c23','#18242a'].entries())shine.addColorStop(i/8,tone)
      circle(128,128,116,shine)
      c.lineWidth=1
      if(size>32)for(let r=83;r<115;r+=4){c.strokeStyle='#0a111866';c.beginPath();c.arc(128,128,r,0,6.284);c.stroke()}
      circle(128,128,78,'#e8cfa2');circle(128,128,72,'#c34328')
      circle(128,128,48,'#ffdc96')
      c.fillStyle='#23363b'
      c.fill(new Path2D('M53 133L78 108L93 119L147 83L173 115L184 103L203 135Q193 199 130 201Q64 200 53 133'))
      c.fillStyle='#f6ce91'
      for(let j=0;j<3;j++)c.fillRect(89+15*j,152+9*j,82-26*j,3.4)
      circle(128,128,11,'#fce2af')
      return [size,canvas.toDataURL('image/png').split(',')[1]]
    }))
    const head=Buffer.alloc(6+images.length*16)
    head.writeUInt16LE(1,2);head.writeUInt16LE(images.length,4)
    let offset=head.length
    const bodies=images.map(([n,png],i)=>{
      const b=Buffer.from(png,'base64'),at=6+16*i
      head[at]=head[at+1]=n%256;head.writeUInt16LE(1,at+4)
      head.writeUInt16LE(32,at+6);head.writeUInt32LE(b.length,at+8);head.writeUInt32LE(offset,at+12)
      offset+=b.length
      return b
    })
    return Buffer.concat([head,...bodies])
  }finally{await browser.close()}
}
if(!fs.existsSync(exe)||process.argv.includes('--icon')){
  const ico=await emblem()
  fs.writeFileSync('desktop/Hibiki.ico',ico)
  const binary=PE.NtExecutable.from(fs.readFileSync(join(source,'electron.exe')))
  const meta=PE.NtExecutableResource.from(binary)
  const icons=Data.IconFile.from(ico).icons.map(i=>i.data)
  for(const group of Resource.IconGroupEntry.fromEntries(meta.entries))
    Resource.IconGroupEntry.replaceIconsForResource(meta.entries,group.id,group.lang,icons)
  for(const vi of Resource.VersionInfo.fromEntries(meta.entries)){
    for(const lang of vi.getAllLanguagesForStringValues()){
      vi.setStringValues(lang,{FileDescription:'Hibiki • 余響',ProductName:'Hibiki',InternalName:'Hibiki',
        OriginalFilename:'Hibiki.exe',CompanyName:'Hibiki Listening Gallery'})
      vi.setProductVersion(1,5,0,0,lang.lang)
    }
    vi.outputToResourceEntries(meta.entries)
  }
  meta.outputResource(binary)
  fs.writeFileSync(exe,Buffer.from(binary.generate()))
}
save(join(app,'package.json'),{name:'hibiki-gallery',productName:title,version:'1.5.0',main:'main.cjs',private:true})
for(const name of ['main.cjs','preload.cjs'])fs.copyFileSync(join('desktop',name),join(app,name))
fs.cpSync('dist',join(app,'dist'),{recursive:true})
// Only prune obsolete, content-hashed entry points from this output.
for(const file of fs.readdirSync(join(app,'dist','assets'))){
  if(/^index-[-\w]+\.(css|js)$/.test(file)&&!fs.existsSync(join('dist','assets',file)))
    fs.unlinkSync(join(app,'dist','assets',file))
}
fs.cpSync('docs/licenses',join(target,'Notices'),{recursive:true})
const clean=t=>t.normalize('NFC').replace(/[\\/:*?"<>|]/g,'-').replace(/[. ]+$/g,'').slice(0,88)
const pad=n=>String(n).padStart(2,'0')
const library={}
let count=0,bytes=0
for(const [i,a] of read('dist/index.json').entries()){
  const dir=pad(i+1)+' '+clean(a.name)
  fs.mkdirSync(join(target,'Music',dir),{recursive:true})
  for(const t of a.tracks){
    const track=(a.tracks.at(-1).disc>1?t.disc+'-':'')+pad(t.no)+' '+clean(t.title)+'.flac'
    const rel=dir+'/'+track,input=join('library','audio',t.id+'.flac'),dest=join(target,'Music',rel)
    if(Object.values(library).includes(rel))throw Error('Duplicate '+rel)
    const stat=fs.statSync(input)
    if(!fs.existsSync(dest)||fs.statSync(dest).size!==stat.size||fs.statSync(dest).mtimeMs<stat.mtimeMs){
      fs.copyFileSync(input,dest)
    }
    library[t.id]=rel;count++;bytes+=stat.size
  }
}
save(join(app,'music.json'),library)
fs.writeFileSync(join(target,'请先读我.txt'),'\ufeff'+fs.readFileSync('desktop/guide.txt','utf8').replace(/\r?\n/g,'\r\n'))
console.log({exe,version,count,bytes})
if(process.argv.includes('--zip')){
  if(fs.existsSync(zip))throw Error('Existing package, choose a new release path first')
  extract(['a','-tzip','-mx=0','-mcu=on','-y',zip,title],out)
  console.log(zip,fs.statSync(zip).size)
}
