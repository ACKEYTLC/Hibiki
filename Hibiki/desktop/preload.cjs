const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('hibikiWindow',{
  toggle:()=>ipcRenderer.send('gallery:toggle-window'),
  observe:callback=>{ipcRenderer.on('gallery:window-state',(_,full)=>callback(full))}
})
