import './indexer.css'
import {icon} from './icons'

const $=id=>document.getElementById(id)
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
const storage='hibiki.moments'

export function mountIndex({data,tracks,player,stage,motifs,custom,esc,time,toast,wake,select}){
  const panel=$('finder'),box=$('lookup'),list=$('matches')
  const byId=new Map(tracks.map(t=>[t.id,t]))
  let saved=false,moments=[]
  try{
    const m=JSON.parse(localStorage.getItem(storage))
    if(Array.isArray(m))moments=m.filter(p=>p&&byId.has(p.id)&&Object.hasOwn(motifs,p.key)&&Number.isFinite(p.at)&&p.at>=0&&p.at<byId.get(p.id).duration).slice(0,128)
  }catch{}
  function store(next){
    try{
      localStorage.setItem(storage,JSON.stringify(next))
      moments=next
      return true
    }catch{toast('此设备暂时无法写入书签');return false}
  }
  function capture(){
    const t=player.track
    if(!t)return
    const key=custom.get(t.id)||t.motif,at=Math.min(t.duration-.35,player.el.currentTime)
    const keep=moments.filter(m=>m.id!==t.id||m.key!==key||Math.abs(m.at-at)>1.5)
    const mark={id:t.id,key,at}
    if(!store([mark,...keep].slice(0,128)))return
    // The WebGL back buffer is cleared after presentation. Read once at the
    // end of the next rendered frame, without storing a full-size screenshot.
    if(!stage.flat)stage.onCapture=(canvas,design,track)=>{
      if(design!==key||track!==t||!moments.includes(mark))return
      const card=document.createElement('canvas')
      card.width=320;card.height=180
      const ctx=card.getContext('2d')
      ctx.imageSmoothingQuality='high'
      const k=Math.max(card.width/canvas.width,card.height/canvas.height)
      ctx.drawImage(canvas,(card.width-canvas.width*k)/2,(card.height-canvas.height*k)/2,canvas.width*k,canvas.height*k)
      try{
        mark.img=card.toDataURL('image/webp',.79)
        localStorage.setItem(storage,JSON.stringify(moments))
        if(saved&&panel.open)render(false)
      }catch{delete mark.img}
    }
    $('bookmark').animate([{scale:1},{scale:1.24,color:'#ffca81'},{scale:1}],{duration:520})
    toast('已收藏　'+motifs[key]+'　·　'+time(at)+'　 /　Ctrl K 查看',2300)
  }
  function render(reset=true){
    const query=box.value.trim().split(/\s+/).map(normalize).filter(Boolean)
    const source=saved?moments:tracks
    const matches=[]
    source.forEach((item,i)=>{
      const t=byId.get(item.id),a=data[t.album],key=saved?item.key:custom.get(t.id)||t.motif
      const credit=t.artist+(t.credit?'  ·  '+t.credit:'')
      const search=normalize([t.title,credit,a.name,a.year,motifs[key],key].join(' '))
      if(query.some(q=>!search.includes(q)))return
      const image=saved&&/^data:image\/webp;base64,[a-z0-9+/=]+$/i.test(item.img)
        ?item.img:(saved?'/minis/'+key:'/covers/'+a.id)+'.webp'
      const label=saved?motifs[key]:a.name
      const at=saved?item.at:t.duration
      matches.push(`<div class="hit">
        <button data-song="${t.id}" data-at="${i}" ${player.track===t?'aria-current="true"':''}>
          <img loading="lazy" src="${image}" alt=""><span><strong>${esc(t.title)}</strong><small>${esc(credit)}</small></span>
          <span class="hit-label">${esc(label)}</span><time>${time(at)}</time>
        </button>
        ${saved?'<button data-drop="'+i+'" aria-label="移除书签" title="移除书签">'+icon('close')+'</button>':''}
      </div>`)
    })
    $('allSongs').querySelector('span').textContent=tracks.length
    $('saved').querySelector('span').textContent=moments.length
    $('saved').setAttribute('aria-pressed',saved)
    $('allSongs').setAttribute('aria-pressed',!saved)
    $('hitCount').textContent=query.length?matches.length+' 项匹配':''
    list.classList.toggle('moments',saved&&matches.length>0)
    const y=reset?0:list.scrollTop
    list.innerHTML=matches.join('')||'<div class="empty">'+(saved&&!moments.length?icon('bookmark')+'听到喜欢的地方，按 B 留下书签。<small>再打开时，会从同一首曲子、同一幅画的这一秒继续。</small>':'没有找到匹配的曲目。<small>试试输入曲名的一部分，或搜索「花火」。</small>')+'</div>'
    list.scrollTop=y
  }
  function tab(mode){
    saved=mode;box.value='';box.focus();render()
  }
  function open(){
    if(!panel.open)panel.showModal()
    tab(false)
    wake()
  }
  panel.onclose=()=>{list.replaceChildren();wake()}
  panel.onclick=e=>{
    if(e.target!==panel)return
    const r=panel.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()
  }
  $('closeIndex').onclick=()=>panel.close()
  $('allSongs').onclick=()=>tab(false)
  $('saved').onclick=()=>tab(true)
  box.oninput=()=>render()
  list.onclick=e=>{
    const drop=e.target.closest('[data-drop]')
    if(drop){
      if(store(moments.filter((_,i)=>i!==Number(drop.dataset.drop))))render(false)
      return
    }
    const row=e.target.closest('[data-song]')
    if(!row)return
    const t=byId.get(row.dataset.song),moment=saved?moments[Number(row.dataset.at)]:null
    panel.close()
    if(moment)custom.set(t.id,moment.key)
    select(t,moment?.at||0)
  }
  panel.onkeydown=e=>{
    if(e.isComposing)return
    if(e.key==='Enter'&&e.target===box){e.preventDefault();list.querySelector('[data-song]')?.click();return}
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
    e.preventDefault()
    const buttons=[...list.querySelectorAll('[data-song]')]
    const i=buttons.indexOf(document.activeElement)
    const j=e.key==='ArrowDown'?Math.min(i+1,buttons.length-1):i-1
    ;(buttons[j]||box).focus()
  }
  $('bookmark').onclick=capture
  return {open,capture}
}
