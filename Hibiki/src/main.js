import './site.css'
import './editions.css'
import {icon} from './icons'
import {mountIndex} from './indexer'
import {poster} from './poster'
import {motifs,program} from './program'
import {cloudscape} from './air'
import {Player,readScore,loadScore} from './audio'
import {Stage,clamp} from './stage'
import {shelf,turntable} from './studio'
import {cuts,feather} from './studies'
import {lake} from './pond'
import {hanabi,breath,stars} from './lights'
import {seasons} from './rail'
import {morning,letter,pigment} from './paper'

const $=id=>document.getElementById(id)
const all=sel=>Array.from(document.querySelectorAll(sel))
const pad=n=>String(n).padStart(2,'0')
const time=sec=>Math.floor(sec/60)+':'+pad(Math.floor(sec%60))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const data=await (await fetch('/index.json')).json()
program(data)
const tracks=data.flatMap((a,i)=>a.tracks.map(t=>Object.assign(t,{album:i})))
const getTrack=id=>tracks.find(t=>t.id===id)
const journey=['hydeout-06','modal-01','metaphor-03','modal-10','departure-01','departure-17','modal-03','hydeout-14','departure-03','spirit-01'].map(getTrack)
const letters=tracks.filter(t=>t.scene==='letter')
const themes={
  journey:['星引','轻羽','暖木','呼吸','破阵','四季','花影','余烬','月下','天光'],
  letters:['落笔','雨信','灯火','相遇','离岸','重逢']
}
const nav={pos:0,target:0,hover:0,panel:false}
let view='opening',pure=false,hideJob,flashJob,sliding=false,previousView='collection'
let menuTracks=[],menuMode='album',focus=0,gesture,lastWheel=0,scrub=false
const body=document.body
function toast(text,ms=2400){
  $('toast').textContent=text;$('toast').style.opacity='1'
  clearTimeout(flashJob);if(ms)flashJob=setTimeout(()=>$('toast').style.opacity='0',ms)
}
const player=new Player(sync,ended,toast)
const album=()=>data[focus]
const surface=$('stage')
let stage
try{
  // Match Three's RGBA drawing buffer, including the alpha channel used by dissolve copies.
  if(surface.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'}))
    stage=new Stage(surface,()=>({...player.frame(),track:player.track}))
}catch(err){console.warn('Graphics unavailable',err)}
if(!stage){
  stage=poster(surface,album)
  $('prefs').querySelector('h4').textContent='静态画册 · 当前设备无法使用 WebGL 2'
  $('prefs').querySelector('.choices').style.display='none'
  toast('未能启用显卡加速，已切换到静态画册',6500)
}else{
  surface.addEventListener('webglcontextlost',()=>toast('正在恢复画面，音乐会继续播放',0))
  surface.addEventListener('webglcontextrestored',()=>toast('画面已恢复',1350))
}
const show=(make,key='dawn')=>stage.show(make,key).catch(e=>{console.error(e);toast('画面加载失败，请重新选择画面')})
const route=next=>{
  clearTimeout(hoverTimer)
  current=-1
  closeChoices()
  view=next;body.dataset.view=view
  stage.resize()
  body.classList.remove('hidden')
  $('stage').style.cursor=''
  for(const b of all('[data-nav]'))b.classList.toggle('active',b.dataset.nav===(view==='album'?'collection':view))
  $('stage').inert=false
  nav.panel=['album','journey','letters'].includes(view)
  nav.special=['journey','letters'].includes(view)
  nav.hover=0
  wake()
}
let lowering=false
function open(){
  if(view!=='opening'||lowering)return
  lowering=true
  if(!player.track)player.select(data[3].tracks,5,'album')
  else if(player.el.paused)player.play()
  stage.live?.drop?.()
  $('opening').classList.add('lower')
  setTimeout(()=>{
    if(view==='opening')browse()
    lowering=false
    $('opening').classList.remove('lower')
  },870)
}
function intro(){
  player.el.pause()
  document.title='Nujabes · 余響'
  route('opening')
  show(()=>morning(true))
}
function browse(next='collection'){
  pure=false
  $('toast').style.opacity=0
  if(!nav.panel&&view==='collection')nav.target=Math.round(nav.target)
  const need=view==='opening'||view==='listen'||nav.special
  route(next)
  if(need&&!nav.special)show(()=>shelf(data,nav),'collection')
  caption(false)
  if(nav.panel)list()
}
function move(step){
  nav.target=Math.round(nav.target)+step
  caption(true)
}
function caption(fade){
  focus=((Math.round(nav.target)%data.length)+data.length)%data.length
  const a=album()
  stage.album?.()
  $('albumTitle').textContent=a.name
  $('albumTitle').style.fontSize=a.name.length>24?'min(4.64vh,4.48vw)':''
  $('summary').textContent=a.year+'　 / 　'+a.tracks.length+' TRACKS'
  if(fade)$('album').animate([{opacity:.15,translate:'0 4px'},{opacity:1,translate:'0'}],{duration:440})
}
function list(){
  const a=album(),special=view!=='album',isJourney=view==='journey'
  menuMode=view
  menuTracks=special?(isJourney?journey:letters):a.tracks
  const total=menuTracks.reduce((sum,t)=>sum+t.duration,0)
  $('sub').textContent=(special?(isJourney?'音乐旅程':'六部曲'):'NUJABES  /  '+a.year)+'　 · 　'+pad(menuTracks.length)+' TRACKS　 · 　'+time(Math.round(total))
  $('panelTitle').textContent=special?(isJourney?'A Listening Journey':'Luv(sic) Hexalogy'):a.name
  if(isJourney)$('panelTitle').textContent='曲序'
  if(view==='letters')$('panelTitle').innerHTML='Luv(sic) <em>Hexalogy</em>'
  $('legend').innerHTML=special?(isJourney?'音乐旅程':'Nujabes　×　Shing02'):icon('gem')+'主题曲目'
  $('begin').lastElementChild.textContent=special?(isJourney?'开始旅程':'连听六部曲'):'播放整张'
  const multiple=!special&&a.tracks.at(-1).disc>1
  $('tracks').innerHTML=menuTracks.map((t,i)=>{
    const credit=(t.artist!=='Nujabes'?t.artist:t.credit?'feat. '+t.credit:'')
    return `<button class="row" title="从此曲开始播放" data-index="${i}" data-track="${t.id}">
       <small>${multiple?t.disc+'·':''}${pad(special?i+1:t.no)}</small>
       ${view==='letters'?'<img class="postage" src="/minis/'+t.motif+'.webp" alt="">':''}
       <span class="name">${esc(t.title)}${credit&&!special?'<span class="artist">'+esc(credit)+'</span>':''}</span>
       ${special?'<span class="mood">'+themes[view][i]+'</span>':'<span class="mood">'+motifs[custom.get(t.id)||t.motif]+'</span>'+(t.scene!=='press'?icon('gem'):'')}
       <time>${time(t.duration)}</time></button>`
  }).join('')
  if(special){
    routeMap()
    choose(Math.max(0,menuTracks.indexOf(player.track)))
  }
  sync()
  $('tracks').scrollTop=0
  $('tracks').querySelector('.active')?.scrollIntoView({block:'nearest'})
}
function activate(queue,index,mode,start=0){
  player.select(queue,index,mode,start)
  listen()
}
function listen(){
  const t=player.track
  if(!t)return
  if(view!=='listen')previousView=view
  route('listen')
  const mode=player.mode
  $('chapter').textContent=mode==='album'?data[t.album].name:
    (mode==='journey'?'旅程':'Luv(sic)')+'　/　'+pad(player.idx+1)+'　'+themes[mode][player.idx]

  showScene(t)
  sync()
}
const custom=new Map()
const finder=mountIndex({data,tracks,player,stage,motifs,custom,esc,time,toast,wake,select(t,at){
  nav.pos=nav.target=t.album
  caption(false)
  pure=false
  activate(data[t.album].tracks,data[t.album].tracks.indexOf(t),'album',at)
  previousView='album'
}})
function index(){
  if($('prefs').open||view==='opening')return
  pure=false
  closeChoices()
  clearTimeout(hoverTimer)
  finder.open()
}
$('library').onclick=index

async function makeScene(t,key){
  const designs={lake,cut:cuts,feather,breath,stars,hanabi,pigment,seasons,clouds:cloudscape,
    deck:()=>turntable(t,data[t.album]),dawn:()=>morning(false)}
  const scene=designs[key]?await designs[key]():await letter(t,Number(key.at(-1)))
  scene.design=key
  scene.name=t.scene==='letter'?'letter-'+t.no:t.scene
  return scene
}
function showScene(t){
  const key=custom.get(t.id)||t.motif
  $('visuals').querySelector('span').textContent=motifs[key]
  show(()=>makeScene(t,key),key)
}

const verses={
  journey:[
    '屋顶上的人，替晚归的列车数着星。',
    '风托起一根羽毛，城市忽然轻了。',
    '木纹里藏着午后，唱针慢慢读过。',
    '低音退下去，留出一口呼吸。',
    '墨落在鼓点上，纸面裂开一道光。',
    '同一扇车窗，坐过春夏秋冬。',
    '蝴蝶停在哪儿，颜色就从哪儿醒来。',
    '烟火散尽，河面还留着一小片夏天。',
    '月光沉下去，游成一尾锦鲤。',
    '最后一盏灯熄了，湖心泛起日光。'
  ],
  letters:[
    '花落在信封上的时候，船刚刚离岸。',
    '雨声太密，我把没说完的话留在桥下。',
    '两岸的灯都亮了。我认得你的那一盏。',
    '列车向西，我们在晚霞里擦肩。',
    '一场雪，把两行脚印折进同一页。',
    '绕过最后一座岛，白帆与朱帆又在一起。'
  ]
}
const chapters=['I','II','III','IV','V','VI']
let hoverTimer,current=-1
function routeMap(){
  if(view!=='journey'){$('atlas').replaceChildren();return}
  const path=[[3,69],[13,41],[23,57],[33,30],[45,52],[56,37],[66,68],[75,48],[84,31],[96,52]]
  const line=path.map(([x,y])=>x*10+','+y*2).join(' ')
  $('atlas').innerHTML=`<svg class="route" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
    <path d="M-6 170Q343 -95 1006 119M120 191Q359 14 944 19" fill="none" stroke="currentColor" stroke-width=".8" stroke-dasharray="3 6" opacity=".57"/>
    <polyline points="${line}" stroke="currentColor" stroke-width="1.1" fill="none" opacity=".68"/>
    <polyline id="line" points="${line}" stroke="currentColor" stroke-width="2.5" fill="none" pathLength="100"/>
  </svg>`+path.map(([x,y],i)=>`<button class="star" data-place="${i}" style="left:${x}%;top:${y}%" title="预览 · ${menuTracks[i].title}" aria-label="预览 ${menuTracks[i].title}">${icon('gem')}<small>${pad(i+1)}</small></button>`).join('')
}
function choose(i){
  if(!nav.special||i===current)return
  const t=menuTracks[i],isJourney=view==='journey',key=custom.get(t.id)||t.motif
  current=i
  body.dataset.paperLight=['dawn','cut','feather','pigment','seasons','post1','post5','post6','clouds','deck'].includes(key)?'bright':'dark'
  $('selected').textContent=isJourney?t.title:themes.letters[i]
  $('place').textContent=isJourney?pad(i+1)+'　/　'+themes.journey[i]:'第'+('一二三四五六'[i])+'封信'
  $('inscription').textContent=verses[view][i]
  if(!isJourney)$('cancelNo').textContent=chapters[i]+' / VI'
  const play='从 '+t.title+' 开始播放'
  $('previewPlay').title=play;$('previewPlay').setAttribute('aria-label',play)
  for(const el of [$('previewPlay'),$('inscription'),$('letterpress')]){
    el.animate([{opacity:.13,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:482})
  }
  for(const [k,row] of [...$('tracks').children].entries())row.classList.toggle('preview',i===k)
  for(const star of all('#atlas .star'))star.setAttribute('aria-pressed',Number(star.dataset.place)===i)
  if(isJourney)$('line').style.strokeDashoffset=100-i*100/9
  const cue=(isJourney?[29,20,4,65,26,5,105,1.1,53,343]:[93,99,54,155,86,36])[i]
  show(async()=>{
    const score=await loadScore(t.id)
    const w=await makeScene(t,key)
    // Separate visual clock for browsing. Selecting a destination never seeks
    // or swaps the FLAC the listener has playing in the background.
    w.preview=age=>({...readScore(score,(cue+age)%t.duration,t.duration),track:t})
    return w
  },key)
}
function highlight(e){
  const row=e.target.closest('[data-place],.row')
  if(!nav.special||!row||e.pointerType==='touch')return
  if(e.relatedTarget instanceof Node&&row.contains(e.relatedTarget))return
  clearTimeout(hoverTimer)
  const i=Number(row.dataset.index??row.dataset.place)
  if(e.type==='focusin')choose(i)
  else hoverTimer=setTimeout(()=>choose(i),185)
}
for(const el of [$('tracks'),$('atlas')]){
  el.addEventListener('pointerover',highlight)
  el.addEventListener('focusin',highlight)
  el.addEventListener('pointerleave',()=>clearTimeout(hoverTimer))
}
$('atlas').onclick=e=>{
  const star=e.target.closest('[data-place]')
  if(!star)return
  clearTimeout(hoverTimer)
  choose(Number(star.dataset.place))
  $('tracks').children[current].scrollIntoView({block:'nearest'})
}
$('previewPlay').onclick=()=>{if(nav.special&&current>=0)activate(menuTracks,current,menuMode)}
function closeChoices(){
  $('choices').hidden=true
  $('visuals').setAttribute('aria-expanded','false')
}
function toggleChoices(){
  const t=player.track
  if(!t||view!=='listen')return
  if(!$('choices').hidden){closeChoices();wake();return}
  pure=false
  const current=custom.get(t.id)||t.motif
  $('choices').innerHTML=Object.entries(motifs).map(([key,name])=>`<button data-scene="${key}" aria-pressed="${key===current}"><img alt="" src="/minis/${key}.webp"><span>${name}</span>${key===t.motif?'<small>原配</small>':''}</button>`).join('')
  $('choices').hidden=false
  $('visuals').setAttribute('aria-expanded','true')
  wake()
}
$('visuals').onclick=toggleChoices
$('choices').onclick=e=>{
  const key=e.target.closest('[data-scene]')?.dataset.scene
  if(!key)return
  const t=player.track
  closeChoices()
  if(key!==(custom.get(t.id)||t.motif)){
    custom.set(t.id,key);showScene(t)
  }
  wake()
}
function step(offset){
  if(!player.track)return
  const i=(player.idx+player.queue.length+offset)%player.queue.length
  player.select(player.queue,i,player.mode)
  if(view==='listen')listen()
}
function ended(){
  if(player.idx+1<player.queue.length)step(1)
  else if(player.mode==='album')step(1)
  else{
    pure=false
    browse(player.mode)
    toast(player.mode==='letters'?'六封信，已寄达。':'天亮了。')
  }
}
function setRange(el,value){
  el.value=value
  el.style.setProperty('--p',100*Number(el.value)/Number(el.max)+'%')
}
function sync(){
  if(!player.track)return
  const t=player.track,a=data[t.album],paused=player.el.paused
  if(view!=='opening')document.title=t.title+'  ·  '+t.artist+'  /  余響'
  if($('thumb').dataset.id!==t.id){
    $('thumb').src='/covers/'+a.id+'.webp';$('thumb').dataset.id=t.id
    $('song').textContent=t.title
    $('byline').textContent=t.artist+(t.credit?'  ·  '+t.credit:'')
    $('duration').textContent=time(t.duration)
    $('progress').max=t.duration
    if('mediaSession' in navigator&&window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist,album:a.name})
  }
  for(const row of all('[data-track]'))row.classList.toggle('active',row.dataset.track===t.id)
  $('now').title=view==='listen'?'展开当前曲单':'进入聆听画面'
  $('play').innerHTML=icon(paused?'play':'pause')
  $('play').setAttribute('aria-label',paused?'播放':'暂停')
  setRange($('volume'),player.muted?0:player.volume)
  $('mute').innerHTML=icon(player.muted||player.volume===0?'mute':'volume')
  if(view==='listen')wake()
}
let marked=null
function tick(){
  if(!scrub&&player.track){
    setRange($('progress'),player.el.currentTime)
    $('elapsed').textContent=time(player.el.currentTime)
  }
  if(marked!==player.score){
    marked=player.score
    $('marks').innerHTML=marked?marked.sections.map(t=>`<i style="left:${t*100/player.track.duration}%"></i>`).join(''):''
  }
}
setInterval(tick,100)
function wake(){
  clearTimeout(hideJob)
  if(view!=='listen')return
  body.classList.toggle('hidden',pure)
  if(pure||player.el.paused||$('prefs').open||$('finder').open||!$('choices').hidden||scrub)return
  hideJob=setTimeout(()=>{if(view==='listen'&&!player.el.paused&&!$('prefs').open&&!scrub)body.classList.add('hidden')},3600)
}
function focusMode(){
  closeChoices()
  if(view!=='listen')listen()
  pure=!pure
  wake()
  if(pure)toast('纯净模式　·　点击画面或按 H 返回',1700)
  else $('toast').style.opacity=0
}
async function screen(){
  if(window.hibikiWindow){window.hibikiWindow.toggle();return}
  try{
    if(!document.fullscreenElement)await document.documentElement.requestFullscreen()
    else await document.exitFullscreen()
  }catch{toast('浏览器未允许全屏，可尝试 F11')}
}
function prefs(){
  closeChoices()
  if($('prefs').open){$('prefs').close();return}
  const t=player.track
  $('details').textContent=t?`FLAC　 ${t.bits} bit  /  ${t.rate/1000} kHz　·　${t.artist}`:'NUJABES   /   余響'
  for(const b of all('[data-quality]'))b.classList.toggle('chosen',stage.quality===b.dataset.quality)
  $('prefs').showModal();wake()
}
$('keys').innerHTML=[['曲目索引与书签','Ctrl K'],['收藏此刻','B'],['播放、暂停','Space'],['上、下一首','P　N'],['换唱片、预览选曲或跳转 5 秒','←　→'],['调整音量','↑　↓'],['静音','M'],['聆听时切换画面','V'],['纯净模式','H'],['全屏','F'],['返回','Esc'],['设置','S']].map(([desc,key])=>`<div>${desc}<kbd>${key}</kbd></div>`).join('')
function reflectWindow(full){
  const el=$('full')
  el.innerHTML=icon(full?'small':'full')
  el.setAttribute('aria-pressed',String(full))
  el.title=full?'退出全屏  /  F':'全屏  /  F'
  el.setAttribute('aria-label',el.title)
}
window.hibikiWindow?.observe(reflectWindow)
document.addEventListener('fullscreenchange',()=>reflectWindow(!!document.fullscreenElement))
$('prefs').onclose=wake
$('prefs').onclick=e=>{
  if(e.target===$('prefs')){
    const r=e.target.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()
  }
}
for(const b of all('[data-quality]'))b.onclick=()=>{
  stage.quality=b.dataset.quality;localStorage.setItem('render',stage.quality);stage.auto=1;stage.resize()
  all('[data-quality]').forEach(btn=>btn.classList.toggle('chosen',btn===b))
}
for(const b of all('[data-nav]'))b.onclick=()=>browse(b.dataset.nav)
function goBack(){
  if(pure)focusMode()
  else if(view==='listen')browse(previousView==='opening'?'collection':previousView)
  else if(nav.panel)browse()
}
$('opening').onclick=open
$('settings').onclick=prefs
$('dismiss').onclick=()=>$('prefs').close()
$('full').onclick=screen
$('brand').onclick=intro
$('close').onclick=()=>browse()
$('back').onclick=()=>browse()
$('album').onclick=$('openList').onclick=()=>browse('album')
$('prevAlbum').onclick=()=>move(-1)
$('nextAlbum').onclick=()=>move(1)
$('tracks').onclick=e=>{
  const b=e.target.closest('.row')
  if(b)activate(menuTracks,Number(b.dataset.index),menuMode)
}
$('begin').onclick=()=>activate(menuTracks,0,menuMode)
$('previous').onclick=()=>step(-1)
$('next').onclick=()=>step(1)
$('play').onclick=()=>player.toggle()
$('mute').onclick=()=>player.mute()
$('volume').oninput=e=>player.setVolume(+e.target.value)
$('pure').onclick=focusMode
$('now').onclick=()=>{
  if(view!=='listen'){listen();return}
  if(player.mode==='album'){nav.pos=nav.target=player.track.album;caption(false)}
  browse(player.mode)
}
$('progress').onpointerdown=()=>{scrub=true}
function release(){scrub=false;wake()}
addEventListener('blur',()=>{if(scrub)release();if(gesture)canvas.onpointercancel()})
for(const type of ['pointercancel','pointerup'])addEventListener(type,()=>{if(scrub)release()})
$('progress').onchange=release
$('progress').onlostpointercapture=release
$('progress').oninput=e=>{
  const v=+e.target.value
  $('elapsed').textContent=time(v)
  setRange(e.target,v)
  player.seek(v)
}
$('scrub').onpointermove=e=>{
  const r=$('progress').getBoundingClientRect(),pct=clamp((e.clientX-r.left)/r.width)
  $('hoverTime').textContent=time(player.track.duration*pct)
  $('hoverTime').style.left=pct*100+'%'
}
const canvas=$('stage')
function pick(e){return stage.live?.pick?.(e.clientX,e.clientY)??-1}
canvas.onpointerdown=e=>{
  if(view!=='collection'||e.button!==0)return
  canvas.setPointerCapture(e.pointerId)
  gesture={x:e.clientX,t:e.timeStamp,base:nav.target,i:pick(e)}
  sliding=false
}
canvas.onpointermove=e=>{
  if(view!=='collection')return
  if(!gesture){
    const selected=pick(e)
    nav.hover=selected===focus?1:0
    canvas.style.cursor=selected<0?'grab':'pointer'
  }else{
    if(Math.abs(e.clientX-gesture.x)>5)sliding=true
    if(!sliding)return
    canvas.style.cursor='grabbing'
    nav.target=gesture.base+clamp((gesture.x-e.clientX)/Math.min(innerWidth*.34,innerHeight*.63),-2,2)
    nav.hover=0
    caption(false)
  }
}
canvas.onpointerleave=()=>{nav.hover=0}
canvas.onpointercancel=()=>{gesture=null;nav.target=Math.round(nav.target);caption(false)}
canvas.onpointerup=e=>{
  if(view==='listen'){
    if(e.button!==0)return
    if(!$('choices').hidden){closeChoices();wake();return}
    if(pure)focusMode()
    else if(body.classList.contains('hidden'))wake()
    else player.toggle()
    return
  }
  if(nav.panel&&view==='album'){browse();return}
  if(!gesture)return
  const {i,x,t,base}=gesture
  gesture=null;canvas.style.cursor=''
  if(sliding){
    const velocity=(x-e.clientX)/Math.max(42,e.timeStamp-t)
    nav.target=Math.round(nav.target+clamp(velocity*.35,-.52,.52))
    if(nav.target===base&&Math.abs(x-e.clientX)>innerWidth*.075)nav.target+=Math.sign(x-e.clientX)
    caption(true)
  }else if(i===focus)browse('album')
  else if(i>=0)move((i-focus+9)%6-3)
}
window.addEventListener('wheel',e=>{
  if(view!=='collection'||gesture||$('finder').open||$('prefs').open||Math.max(Math.abs(e.deltaY),Math.abs(e.deltaX))<4)return
  if(e.timeStamp-lastWheel>430){
    move(Math.sign(Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX))
    lastWheel=e.timeStamp
  }
},{passive:true})
addEventListener('pointermove',wake,{passive:true})
addEventListener('keydown',e=>{
  const key=e.key.toLowerCase()
  if((e.ctrlKey||e.metaKey)&&key==='k'){
    e.preventDefault()
    if(!e.repeat)index()
    return
  }
  if(e.ctrlKey||e.altKey||e.metaKey||$('finder').open||e.isComposing||e.defaultPrevented)return
  if($('prefs').open){if(key==='s')prefs();return}
  if(key==='f'){if(!e.repeat)screen();return}
  if(key==='escape'&&window.hibikiWindow&&$('full').getAttribute('aria-pressed')==='true'&&!pure&&$('choices').hidden){
    if(!e.repeat)screen()
    return
  }
  if(key==='s'){prefs();return}
  if(view==='opening'){
    if(['enter',' '].includes(key)&&!e.target.closest('aside')){e.preventDefault();open()}
    return
  }
  if(key==='escape'){if(!$('choices').hidden){closeChoices();wake()}else goBack();return}
  if(key==='b'&&view==='listen'){if(!e.repeat)finder.capture();return}
  if(key==='v'&&view==='listen'){if(!e.repeat)toggleChoices();return}
  if(key==='tab'){if(pure)focusMode();wake();return}
  if(e.target.matches('input')&&key.startsWith('arrow'))return
  if(key==='enter'&&e.target.matches('button'))return
  wake()
  switch(key){
    case ' ':if(!e.repeat)player.toggle();break
    case 'enter':if(view==='collection')browse('album');else if(nav.special)$('previewPlay').click();else if(nav.panel)$('begin').click();break
    case 'arrowleft':case 'arrowright':{
      const dir=key==='arrowleft'?-1:1
      if(view==='collection')move(dir)
      else if(nav.special){
        clearTimeout(hoverTimer)
        choose((current+dir+menuTracks.length)%menuTracks.length)
        const selected=$('tracks').children[current]
        selected.scrollIntoView({block:'nearest'})
        if(e.target.matches('button'))selected.focus({preventScroll:true})
      }
      else player.seek(player.el.currentTime+dir*5)
      break
    }
    case 'arrowup':case 'arrowdown':player.setVolume(player.volume+(key==='arrowup'?.04:-.04));break
    case 'h':if(!e.repeat)focusMode();break
    case 'm':player.mute();break
    case 'n':step(1);break
    case 'p':step(-1);break
    default:return
  }
  e.preventDefault()
})
if('mediaSession' in navigator){
  for(const [action,fn] of Object.entries({play:()=>player.play(),pause:()=>player.el.pause(),
    previoustrack:()=>step(-1),nexttrack:()=>step(1),seekto:e=>player.seek(e.seekTime)})){
    try{navigator.mediaSession.setActionHandler(action,e=>{if(player.track)fn(e)})}catch{}
  }
}
window.addEventListener('unhandledrejection',e=>console.error(e.reason))
if(new URLSearchParams(location.search).has('inspect'))window.exhibit={stage,readScore,player,nav,tracks,data,journey,letters,activate,browse,listen,view:()=>view}
intro()
