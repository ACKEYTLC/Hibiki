// The archive uses an application-private origin. No socket, file:// bridge,
// browser installation, developer checkout or network service is needed.
const {app,BrowserWindow,protocol,session,dialog,Menu,screen,ipcMain}=require('electron')
const {join,extname,dirname}=require('node:path')
const fs=require('node:fs')
const {Readable}=require('node:stream')
const origin='hibiki://gallery/'
const appRoot=__dirname
const root=dirname(process.execPath)
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript',
  '.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp',
  '.woff2':'font/woff2','.json':'application/json','.flac':'audio/flac','.glb':'model/gltf-binary'}
protocol.registerSchemesAsPrivileged([{scheme:'hibiki',privileges:{
  standard:true,secure:true,supportFetchAPI:true,stream:true,corsEnabled:true
}}])
app.setAppUserModelId('Hibiki.ListeningGallery')
app.commandLine.appendSwitch('disable-background-networking')
const test=process.env.HIBIKI_APP_TEST==='1'
let win
if(!app.requestSingleInstanceLock()){app.quit()}else{
  app.on('second-instance',()=>{
    if(!win||win.isDestroyed())return
    if(win.isMinimized())win.restore()
    win.show();win.focus()
  })
  app.on('window-all-closed',()=>app.quit())
  app.whenReady().then(start).catch(e=>{
    dialog.showErrorBox('余響 · 启动未完成','请完整解压 Hibiki 文件夹后再运行。\n'+e.message)
    app.quit()
  })
}
function range(value,size){
  if(!value)return [0,size-1]
  const parts=/^bytes=(\d*)-(\d*)$/i.exec(value)
  if(!parts||(!parts[1]&&!parts[2]))return
  const left=parts[1]?Number(parts[1]):Math.max(0,size-Number(parts[2]))
  const right=parts[1]&&parts[2]?Math.min(size-1,Number(parts[2])):size-1
  if(left<=right&&left<size)return [left,right]
}
async function start(){
  Menu.setApplicationMenu(null)
  const ses=session.defaultSession
  ses.setPermissionRequestHandler((_c,_p,cb)=>cb(false))
  ses.setPermissionCheckHandler(()=>false)
  ses.on('will-download',e=>e.preventDefault())
  ses.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_d,cb)=>cb({cancel:true}))
  const files=new Map()
  for(const rel of fs.readdirSync(join(appRoot,'dist'),{recursive:true})){
    const file=join(appRoot,'dist',rel)
    if(fs.statSync(file).isFile())files.set('/'+rel.replaceAll('\\','/'),file)
  }
  const music=JSON.parse(fs.readFileSync(join(appRoot,'music.json'),'utf8'))
  for(const [id,rel] of Object.entries(music))files.set('/media/'+id+'.flac',join(root,'Music',rel))
  if(!files.has('/index.html'))throw Error('缺少 resources/app/dist/index.html')
  if(!Object.values(music).some(rel=>fs.existsSync(join(root,'Music',rel))))throw Error('请保留与 Hibiki.exe 同级的 Music 文件夹。')
  protocol.handle('hibiki',async req=>{
    if(!req.url.startsWith(origin)||!['GET','HEAD'].includes(req.method))return new Response(null,{status:403})
    let route
    try{route=decodeURIComponent(new URL(req.url).pathname)}catch{return new Response(null,{status:400})}
    const file=files.get(route==='/'?'/index.html':route)
    if(!file)return new Response(null,{status:404})
    const meta=await fs.promises.stat(file).catch(()=>null)
    if(!meta)return new Response(null,{status:404})
    const size=meta.size,request=req.headers.get('range'),bounds=range(request,size)
    if(!bounds)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
    const [start,end]=bounds
    const headers={'Content-Type':types[extname(file)]||'application/octet-stream','Accept-Ranges':'bytes',
      'Content-Length':String(end-start+1),'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}
    if(request)headers['Content-Range']='bytes '+start+'-'+end+'/'+size
    if(extname(file)==='.html')headers['Content-Security-Policy']="default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob:; base-uri 'none'"
    let body=null
    if(req.method!=='HEAD'){
      const stream=fs.createReadStream(file,{start,end,highWaterMark:128*1024})
      body=Readable.toWeb(stream,{strategy:{highWaterMark:2,size:()=>1}})
      const cancel=()=>stream.destroy()
      req.signal.addEventListener('abort',cancel,{once:true})
      stream.once('close',()=>req.signal.removeEventListener('abort',cancel))
    }
    return new Response(body,{headers,status:request?206:200})
  })
  const {width,height}=screen.getPrimaryDisplay().workAreaSize
  win=new BrowserWindow({
    title:'Nujabes · 余響',show:false,backgroundColor:'#132526',
    width:Math.min(width,1540),height:Math.min(height,928),
    minWidth:800,minHeight:540,autoHideMenuBar:true,
    webPreferences:{preload:join(appRoot,'preload.cjs'),backgroundThrottling:!test,contextIsolation:true,nodeIntegration:false,sandbox:true,spellcheck:false}
  })
  const web=win.webContents
  web.setWindowOpenHandler(()=>({action:'deny'}))
  web.on('will-navigate',e=>e.preventDefault())
  web.on('will-attach-webview',e=>e.preventDefault())
  const publish=()=>web.send('gallery:window-state',win.isFullScreen())
  win.on('enter-full-screen',publish)
  win.on('leave-full-screen',publish)
  web.on('did-finish-load',publish)
  ipcMain.on('gallery:toggle-window',e=>{
    if(e.sender===web&&e.senderFrame===web.mainFrame&&web.getURL().startsWith(origin))
      win.setFullScreen(!win.isFullScreen())
  })
  web.on('before-input-event',(e,input)=>{
    if(input.type!=='keyDown'||input.isAutoRepeat)return
    if(input.key==='F11'){
      e.preventDefault()
      win.setFullScreen(!win.isFullScreen())
    }
  })
  win.once('ready-to-show',()=>{
    if(!test){win.maximize();win.show()}
  })
  let lastRestart=0
  web.on('render-process-gone',(_,details)=>{
    if(win.isDestroyed()||details.reason==='clean-exit')return
    if(Date.now()-lastRestart<15000){
      if(!test)dialog.showErrorBox('余響','画面初始化失败，请检查显卡驱动，再重新打开。')
      app.quit();return
    }
    lastRestart=Date.now()
    win.loadURL(origin+'index.html?lite')
  })
  await win.loadURL(origin+'index.html')
}
