import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join,resolve,basename} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import pkg from '7zip-bin'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const file='Hibiki-Windows-x64.zip',zip=resolve('Release',file)
const parent=resolve('checks','解压 体验'+(process.argv.includes('--fresh')?'-'+Date.now():''))
const root=join(parent,'Hibiki')
fs.mkdirSync('checks',{recursive:true})
fs.mkdirSync(parent)
execFileSync(pkg.path7za,['x','-y',zip],{windowsHide:true,cwd:parent,stdio:['ignore','pipe','inherit']})
console.log('Unpacked to',parent)
const digest=async p=>{
  const hash=createHash('sha256')
  for await(const b of fs.createReadStream(p,{highWaterMark:1048576}))hash.update(b)
  return hash.digest('hex')
}
const stamp=await digest(zip)
const rep={file,archiveBytes:fs.statSync(zip).size,sha256:stamp,unpackedBytes:0,files:0,folder:parent,tracks:[],fileHashes:{}}
const source=resolve('Release','Hibiki')
const names=p=>fs.readdirSync(p,{recursive:true}).filter(f=>fs.statSync(join(p,f)).isFile()).sort()
const files=names(root)
assert.deepEqual(files,names(source))
const map=JSON.parse(fs.readFileSync(join(root,'resources/app/music.json'),'utf8'))
const audio=new Map(Object.entries(map).map(([id,path])=>[join('Music',path),id]))
for(const rel of files){
  const id=audio.get(rel)
  const orig=id?join('library','audio',id+'.flac'):join(source,rel)
  const path=join(root,rel)
  const size=fs.statSync(path).size
  const checksum=await digest(path)
  assert.equal(checksum,await digest(orig),rel)
  rep.unpackedBytes+=size
  rep.files++
  if(id)rep.tracks.push({id,name:basename(rel),size,sha256:checksum})
  else rep.fileHashes[rel]=checksum
}
assert.equal(rep.tracks.length,102)
assert.equal(files.filter(n=>n.endsWith('.flac')).length,102)
rep.pass=true
fs.writeFileSync('checks/unpack.json',JSON.stringify(rep,null,2))
fs.writeFileSync('Release/Hibiki-Windows-x64.sha256',stamp+'  '+file+'\n')
console.log([stamp,rep.files,rep.archiveBytes,rep.unpackedBytes,rep.tracks.length])
