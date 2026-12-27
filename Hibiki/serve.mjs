import {createServer} from 'node:http'
import {createReadStream,statSync,existsSync,watchFile,unwatchFile,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,extname,resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {pipeline} from 'node:stream'
const root=fileURLToPath(new URL('.',import.meta.url))
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.flac':'audio/flac','.webp':'image/webp','.jpg':'image/jpeg','.hdr':'application/octet-stream','.glb':'model/gltf-binary','.png':'image/png','.woff2':'font/woff2','.svg':'image/svg+xml'}
function send(req,res,file) {
  const stop=code=>{res.writeHead(code);res.end()}
  if(!['GET','HEAD'].includes(req.method))return stop(405)
  const type=mime[extname(file)]
  const stat=type&&statSync(file,{throwIfNoEntry:false})
  if(!stat?.isFile())return stop(404)
  const size=stat.size
  let start=0,end=size-1
  res.setHeader('Content-Type',type)
  res.setHeader('Accept-Ranges','bytes')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Cache-Control','private, no-cache')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'")
  const range=req.headers.range
  if(range){
    const parts=/^bytes=(\d*)-(\d*)$/.exec(range)
    if(!parts||(!parts[1]&&!parts[2]))return stop(416)
    if(parts[1]){
      start=Number(parts[1])
      if(parts[2])end=Math.min(end,Number(parts[2]))
    }else start=Math.max(0,size-Number(parts[2]))
    if(start>end||start>=size){res.setHeader('Content-Range','bytes */'+size);return stop(416)}
    res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`)
  }
  res.setHeader('Content-Length',end-start+1)
  res.writeHead(range?206:200)
  if(req.method==='HEAD')return res.end()
  pipeline(createReadStream(file,{start,end}),res,()=>{})
}
export function media(req,res,next){
  const path=req.url.split('?')[0]
  if(/^\/media\/[a-z]+-\d{2}\.flac$/.test(path))return send(req,res,join(root,'library/audio',path.slice(7)))
  next()
}
export function listen(port=17842,open=false){
  if(!existsSync(join(root,'dist/index.html')))throw Error('Missing dist. Run npm run build.')
  const server=createServer((req,res)=>{
    if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(req.headers.host||'')||req.headers['sec-fetch-site']==='cross-site'){
      res.writeHead(403);return res.end()
    }
    media(req,res,()=>{
      let path=req.url.split('?')[0]
      if(path==='/')path='/index.html'
      if(!/^\/[a-zA-Z0-9/_.-]+$/.test(path)||path.includes('..')){res.writeHead(404);return res.end()}
      send(req,res,join(root,process.env.HIBIKI_PREVIEW==='yes'?'candidate':'dist',path))
    })
  })
  server.on('error',e=>{
    if(e.code==='EADDRINUSE'&&port!==0)server.listen(0,'127.0.0.1')
    else throw e
  })
  server.listen(port,'127.0.0.1',()=>{
    const url='http://127.0.0.1:'+server.address().port+'/'
    console.log('Hibiki  /  Nujabes     '+url+'\nKeep this window open. Press Ctrl+C to stop.')
    if(open){
      let bin='open',args=[url]
      if(process.platform==='win32'){bin='rundll32.exe';args=['url.dll,FileProtocolHandler',url]}
      else if(process.platform==='linux')bin='xdg-open'
      spawn(bin,args,{windowsHide:true,stdio:'ignore',detached:true}).unref()
    }
  })
  return server
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  // A local signal stops only instances serving this copy of Hibiki.
  const signal=join(root,'library','.stop')
  if(process.argv.includes('--stop')){
    writeFileSync(signal,String(Date.now()))
  }else{
    const started=Date.now()
    const server=listen(17842,process.argv.includes('--open'))
    watchFile(signal,{interval:750,persistent:false},stat=>{
      if(stat.mtimeMs<started)return
      unwatchFile(signal)
      server.close()
      server.closeAllConnections()
    })
  }
}
