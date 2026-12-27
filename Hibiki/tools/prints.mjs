import {execFileSync} from 'node:child_process'
import {mkdirSync,existsSync,writeFileSync,statSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const home=process.env.UPSCAYL_RESOURCES||'C:/Program Files/Upscayl/resources'
const exe=join(home,'bin','upscayl-bin.exe')
const dir='public/prints'
const stash='checks/prepress'
mkdirSync(stash,{recursive:true});mkdirSync(dir,{recursive:true})
const digest=b=>createHash('sha256').update(b).digest('hex')
const dimensions=b=>[b.readUInt32BE(16),b.readUInt32BE(20)]
const list=[]
for(const name of 'lanternbank dawn river cloud inland underpass canal snow roofs ridge garden wing canopy year stratos lettering hillside bay'.split(' ')){
  const source='public/art/'+name+'.png',target=dir+'/'+name+'.png'
  const model=['garden','snow','cloud','stratos','hillside','bay'].includes(name)?'high-fidelity-4x':'digital-art-4x'
  const [w,h]=dimensions(readFileSync(source))
  if(!existsSync(target)||statSync(target).mtimeMs<statSync(source).mtimeMs||process.argv.includes('--force')){
    console.log('Rendering',name,model)
    const args=['-i',source,'-o',target,'-n',model,'-s','2','-z','4','-t','192','-m',join(home,'models'),'-j','1:1:1','-f','png','-v']
    try{
      const log=execFileSync(exe,args,{windowsHide:true,stdio:['ignore','pipe','pipe']})
      writeFileSync(stash+'/'+name+'.log',log)
    }catch(e){console.error(e.stderr?.toString().slice(-700));throw e}
  }
  const result=readFileSync(target),[width,height]=dimensions(result)
  if(width!==2*w||height!==2*h)throw new Error(name+' dimensions')
  list.push({name,model,original:[w,h],width,height,sha256:digest(result),bytes:result.length})
  console.log(name,width,height,result.length)
}
writeFileSync('models/prints.json',JSON.stringify(list,null,2))
