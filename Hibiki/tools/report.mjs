import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>JSON.parse(readFileSync('checks/'+name+'.json','utf8'))
const profile=read('performance'),control=read('interaction'),integrity=read('integrity')
for(const suite of [profile,control,integrity])assert(suite.pass)
const live=read('release')
assert(live.pass)
const before=read('stability-original').result,after=read('stability').result
const proof=read('proofs'),catalogue=read('catalogue'),reel=read('reel')
for(const suite of [proof,catalogue,reel])assert(suite.pass)
const editions=read('editions'),fidelity=read('fidelity')
assert(editions.pass&&fidelity.pass)
const desktop=read('desktop'),unpack=read('unpack'),recovery=read('recovery')
assert(desktop.pass&&desktop.fullscreen&&desktop.bookmark&&desktop.tracks.length===102)
assert(unpack.pass&&unpack.folder===desktop.exe.slice(0,-'\\Hibiki\\Hibiki.exe'.length)&&recovery.pass)
const scenes=profile.scenes
const pages=[['01-Opening','序幕'],['00-Water','按下播放 · 湖光'],['02-Collection','唱片收藏'],['03-Listening','聆听'],['04-Tracks','专辑曲目'],['05-Journey','音乐旅程'],['06-Hexalogy','六封信'],['07-Settings','聆听设置'],['09-Visuals','画面选择']]
pages.push(['10-SkyChart','旅程 · 选曲预览'],['11-Postcard','第三封信 · 灯火'],['12-Finale','第六封信 · 重逢'],['16-Feather-QHD','轻羽 · 1440p'],['17-Ferry-QHD','灯街 · 1440p'],['18-Coast-QHD','云海 · 1440p'])
pages.push(['win-shelf','Windows · 唱片架'],['bookmarks','时光书签'],['recovery','恢复画面'],['flat-mode','静态兼容模式'])
const items=pages.concat(scenes.slice(1).map(s=>['scenes/'+s.name,s.name.replaceAll('-',' ').replace('Luvsic','Luv(sic)').replace('Record','更多曲目 · 黑胶唱机')]))
items.push(...proof.frames.map(x=>['details/'+x.name,x.name.replaceAll('-',' ')]))
const reactions=read('kinetics'),cuts=read('atelier/frames')
assert(reactions.pass&&cuts.pass)
const skyA=reactions.sky[0],skyB=reactions.sky.at(-1)
const labels={'Spring-Rail':'河堤 · 樱','Rain-Rail':'河堤 · 青雨','Maple-Rail':'河堤 · 西照','Snow-Rail':'河堤 · 初雪','High-Tide':'穿过云海','Summer-Sky':'云间港湾',Pelagic:'呼吸',Onset:'破阵 · 起音',Brush:'破阵 · 飞白',Festival:'花火',Fall:'花火 · 余烬',Spring:'春日来信',Taxi:'雨桥',Lanterns:'灯火',Bridge:'黄昏列车','After-Train':'列车驶离'}
items.unshift(...cuts.plates.map(({title,at})=>['atelier/'+title,labels[title]+' · '+at+' s']))
const gallery=items.map(([path,title],i)=>{
  assert(existsSync('checks/'+path+'.jpg'))
  return `<button data-num="${i}"><img alt="${title}" src="./${path}.jpg" loading="lazy"><span>${String(i+1).padStart(2,'0')}　<i>${title}</i></span></button>`
}).join('')
writeFileSync('checks/index.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<title>余響 · 实机图册</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}body{background:#f3eddd;color:#282017;margin:0;font:14px system-ui,sans-serif}
header{padding:5vw 0 2vw;display:flex;justify-content:space-between;align-items:center}
main{width:91%;margin:auto auto 8vw}header img{width:min(180px,28vw)}header div{letter-spacing:.14em;font-size:13px}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:3vw 2vw}
button{cursor:pointer;background:none;border:0;font:inherit;color:inherit;text-align:left;padding:0}
button img{width:100%;aspect-ratio:16/9;display:block;object-fit:contain;background:#1a1715}span{display:block;padding:12px 0;font-size:11px;color:#a73213}
i{font:18px Georgia,serif;color:#242018}button:hover i{color:#a73213}
dialog{padding:0;border:0;background:#131518;color:#fff4dc;max-width:100vw;max-height:100dvh;width:100vw;height:100dvh}
dialog img{display:block;width:100%;height:calc(100dvh - 68px);object-fit:contain;cursor:zoom-out}
footer{display:flex;align-items:center;justify-content:center;gap:3vw;height:68px}footer button{font-size:22px;padding:8px}
#close{position:absolute;right:12px;top:12px;font-size:26px;width:42px;height:42px;text-align:center;background:#19140ede}
</style><main><header><img src="../public/art/signature.png" alt="Nujabes"><div>余響　/　实机图册</div></header>
<video width="100%" controls playsinline preload="metadata" poster="./atelier/Spring-Rail.jpg" src="./Hibiki-motion.mp4"></video><p>画面预览　/　${(reel.sequence.reduce((t,r)=>t+r.count,0)/reel.fps).toFixed(1)} 秒　·　无声　·　${reel.fps} FPS　　点击看原图，方向键翻页</p>
<section>${gallery}</section></main>
<dialog><img id="image" alt=""><footer><button id="prev" aria-label="上张">←</button><label></label><button id="next" aria-label="下张">→</button></footer><button aria-label="关闭" id="close">×</button></dialog>
<script>
const d=document.querySelector('dialog'),big=d.querySelector('img'),list=[...document.querySelectorAll('[data-num]')]
let k=0
function show(i){k=(i+list.length)%list.length;big.src=list[k].querySelector('img').src;big.alt=list[k].querySelector('img').alt;d.querySelector('label').textContent=list[k].innerText;if(!d.open)d.showModal()}
list.forEach((b,i)=>b.onclick=()=>show(i))
d.querySelector('#prev').onclick=()=>show(k-1)
d.querySelector('#next').onclick=()=>show(k+1)
big.onclick=d.querySelector('#close').onclick=()=>d.close()
document.addEventListener('keydown',e=>{if(d.open&&e.key==='ArrowLeft')show(k-1);if(d.open&&e.key==='ArrowRight')show(k+1)})
</script></html>`)
const sum=k=>scenes.reduce((v,s)=>v+s[k],0)
const max=k=>Math.max(...scenes.map(s=>s[k]))
const min=k=>Math.min(...scenes.map(s=>s[k]))
const range=k=>[Math.min(...scenes.map(s=>s.mem?.[k])),Math.max(...scenes.map(s=>s.mem?.[k]))].join('–')
const line=s=>`| [${s.name}](../checks/${s.id?'scenes/'+s.name:'02-Collection'}.jpg) | ${s.renders} | ${s.fps.toFixed(2)} | ${s.p95} | ${s.p99} | ${s.heapMiB} | ${s.mem?.working??'—'} | ${s.driftMaxMs} |`
const totalErr=[profile,control,integrity].reduce((sum,r)=>sum+r.errors.length,0)
writeFileSync('docs/Tests.md',`# 余響 · Windows 版及画面验证

## 压缩包和桌面程序

- [压缩包解压与文件比对](../checks/unpack.json)在项目的独立测试子目录运行，目录名包含中文和空格。解压前 ${unpack.archiveBytes.toLocaleString('en-US')} 字节，解压后 ${unpack.unpackedBytes.toLocaleString('en-US')} 字节。共 ${unpack.files} 个文件逐一计算 SHA-256。音频对照本地曲库，其他文件对照打包目录。压缩包的 SHA-256 为 ${unpack.sha256}。
- [从解压副本启动](../checks/desktop.json)用全新的用户资料目录运行 Hibiki.exe。程序实际从应用内地址载入。检查开场、唱片架、FLAC 起播和拖动、索引搜索、收藏实际帧与返回书签、切换 ${desktop.views.length} 个画面及原生窗口进出全屏。逐曲读取 ${desktop.tracks.length} 份文件的 FLAC 标记和音频时长，检查部分文件读取响应。观察到的外部页面请求数为 ${desktop.remote.length}。
- [恢复与兼容性](../checks/recovery.json)在浏览器中重新加载并恢复跨曲目书签，核对指定时间与自选画面，单独删除卡片。测试模拟 WebGL 上下文丢失后恢复，再禁用 WebGL 2 验证静态播放界面。这些测试不代表其他物理电脑或驱动程序的实测。
- 独立程序使用受控的隐藏窗口、静音输出。没有实际试听整套曲库，也没有换到第二台 Windows 电脑测试。程序未作发行者代码签名。

## 浏览器验证

Windows，Chrome ${profile.version}，Playwright 无头模式，启用硬件加速。${profile.gpu}。独立浏览器配置，浏览器音频输出静音，保留系统音量。浏览器实际创建了 ${control.audio.sampleRate/1000} kHz 的 Web Audio 上下文，分析器读到了非零信号。测试了生产构建。

## 场景细节

- [截图时刻复现](../checks/atelier/frames.json)从《Kumomi》《624 Part1》《四季ノ唄》和六部曲打开对应画面，按播放时间进入，拍下 ${cuts.plates.length} 个时点。对应图像排在图册最前面。
- [花火与漂流](../checks/kinetics.json)在 1088 × 612 下，分离 80.8 秒绽放的那一朵焰火。读取整张浮点发光层中红通道的加权中心，从 ${skyA.at} 秒到 ${skyB.at} 秒，下落 ${(skyA.y-skyB.y).toFixed(2)} 像素，横向位移绝对值 ${Math.abs(skyA.x-skyB.x).toFixed(2)} 像素。单簇抽样不能代表每次开花。樱花、雨桥和银杏各取三个时点，检查水面扰动、飘落物数量和位置。跳回首次采样时刻后，这些读数一致。
- 《624 Part1》129.69 秒和 129.99 秒的中频重拍响应为 ${reactions.strikes[0].snap.toFixed(3)} 和 ${reactions.strikes[1].snap.toFixed(3)}。跳到 93.2 秒再回到 129.69 秒时，画笔位置、权重和已落笔时间一致。全库四类音头按时间排序、范围与包络长度核查。该测试不评判人耳听到的起音和算法是否一致。

## 结果

- [交互](../checks/interaction.json)通过 ${control.tests.length} 项，覆盖滚轮、拖动、立体唱片点选、播放暂停、音量与静音、上一首下一首、进度、清晰度、全屏 API、纯净模式、隐藏控件、键盘、返回，以及旅程和六部曲的自然曲终续播。续播测试先定位到尾声再等待 ended 事件。
- [本机地址复查](../checks/release.json)通过随机本机端口打开生产页面，全程关闭调试入口。通过快速翻盘、换景、当前会话重新进入曲目保留画面及恢复原配画面四项检查。\n- [选曲与画稿](../checks/editions.json)通过 ${editions.tests.length} 项。18 张图与 Upscayl 记录逐一比对 SHA-256 和宽高，17 个画面菜单小图均已去重。快速切换、鼠标与键盘预览、预览期间原音频继续、从指定站点开始和竖屏触达末项均已测试。\n- [边缘与余烬](../checks/fidelity.json)读取实际帧缓冲。唱片桌与羽毛的场景采样数分别为 ${fidelity.msaa.map(x=>x.scene).join('、')}。另取三张精细模式 2560 × 1440 画面作边缘复核。花火在 768 × 432、每秒 30 个时点下连续读取 ${fidelity.fall.curve.length} 帧。取屏幕左侧 52%、底边往上 41% 以上的天空，累计超过 108 的加权亮度部分。第 2.25 到 3.72 秒之间，单帧最大下降量占这一段采集峰值的 ${(100*fidelity.fall.largestRelativeDrop).toFixed(2)}%。回到第 2.45 秒复测数值一致。该采样只描述第一朵花火。\n- [媒体检查](../checks/integrity.json)读取 ${integrity.tracks.length} 份 FLAC 元数据及分析数据。浏览器时长与索引之差最高 ${Math.max(...integrity.tracks.map(x=>x.metadataErrorMs))} ms，分析序列终点误差最高 ${Math.max(...integrity.tracks.map(x=>x.scoreEndErrorMs))} ms。
- 交互、音源与性能这三项测试共记录 ${totalErr} 条控制台警告或异常。应用没有发出外部请求。播放时拖到 ${control.seek.seconds} 秒，画面时间读数 ${control.seek.visualTime} 秒，暂停后再取样保持不变。
- [场景采样](../checks/performance.json)固定画布 1920 × 1080，渲染质量为精细，显示模式 180 Hz。每项过渡结束后采样约 ${profile.sampleMs/1000} 秒，合计 ${sum('renders').toLocaleString('en-US')} 帧场景输出，${(sum('ms')/1000).toFixed(2)} 秒。各场景平均 ${min('fps').toFixed(2)}–${max('fps').toFixed(2)} FPS，所有帧间隔超过 25 ms 的样本共 ${sum('misses')} 帧。每个采样段都核对了输出画面数与浏览器动画回调数。镜像、阴影、景深等额外渲染过程不另计为新帧，音频时钟持续前进。
- 分别记录每段结束时 JavaScript 已用堆内存 ${min('heapMiB')}–${max('heapMiB')} MiB，以及测试实例中所有渲染进程的合计工作集 ${range('working')} MiB，私有内存 ${range('priv')} MiB。工作集在切歌期间有所增长，包含浏览器缓存、图片与媒体开销。另重复三次五曲轮换，每轮回到水面，显式 GC 后 JS 堆依次为 ${profile.revisit.map(x=>x.heapMiB).join('、')} MiB。三轮都保留 ${profile.revisit[0].geometries} 个几何体、${profile.revisit[0].textures} 张纹理和 ${profile.revisit[0].programs} 个着色器程序。

## 换盘与全曲覆盖

- 同一台电脑上，以 1640 × 830 画幅、1/60 秒的动画步长，连续向右切换六张封套。每帧按相机投影跟踪封套上的 11 × 11 个位置，取各处 5 × 5 像素的平均亮度。只统计 121 个位置都落在视口内的封套。共 ${after.frames} 帧，[旧版](../checks/stability-original.json) 有 ${before.samples} 组完整连续样本，[新版](../checks/stability.json) 有 ${after.samples} 组，其中 ${after.three} 帧能同时跟踪三张封套。两版构图不同。
- 以相邻三帧亮度的二阶差分绝对值超过 40（满量程 255）标记突变。单张封套的最坏突变点数从 ${before.flipsWorst} 降至 ${after.flipsWorst}，第 99 百分位从 ${before.flipsP99} 降至 ${after.flipsP99}。整张封套的平均亮度二阶差分绝对值第 99 百分位从 ${before.meanP99.toFixed(2)} 降至 ${after.meanP99.toFixed(2)}。这里测量的是渲染帧，无法覆盖实体屏幕、浏览器合成和所有操作速度。
- [逐曲抽帧](../checks/catalogue.json)记录 ${catalogue.items.length} 首的默认场景与帧亮度，详见[全曲画面索引](Catalogue.md)。[多时点截图](../checks/proofs.json)聚焦月下锦鲤、四季列车、唱头、云海等场景，检查 ${proof.frames.length} 处构图。
- [无声预览](../checks/Hibiki-motion.mp4)使用 1920 × 1080 的实际 WebGL 画布，按 30 FPS 固定时间步长合成，歌曲时间取本地分析数据。片段之间使用展馆转场。片长 ${(reel.sequence.reduce((t,r)=>t+r.count,0)/reel.fps).toFixed(1)} 秒。录制范围为场景画布，省略页面题字与播放按钮。文件不包含音乐，不用于计算帧率。

## 实测明细

帧间隔与时差用毫秒，内存用 MiB。时差为同一回调中画面时间与媒体元素时钟的最大绝对差，未测耳机到屏幕的物理延迟。收藏馆另用独立动画时钟，时差记为零。点击场景名可查看原尺寸截图。

| 场景 | 渲染次数 | FPS | P95 | P99 | JS 堆 | 渲染进程工作集 | 时差 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
${scenes.map(line).join('\n')}

## 适用范围

数据是本机短段渲染和浏览器播放测试。无头浏览器的帧计数不代表显示器实际呈现的帧数。未测长时间连续听完全库、音响听感、切歌瞬间的最差帧率、物理全屏显示器或 Apple Silicon。测试覆盖 390 × 844 窄屏截图，尚未在实体手机上验证手势和解码兼容性。

[浏览全部实机截图](../checks/index.html) · [窄屏布局](../checks/08-Narrow.jpg) · [竖屏明信片](../checks/13-MobileLetters.jpg) · [竖屏星图](../checks/14-MobileStars.jpg) · [竖屏切换画面](../checks/15-MobileScenes.jpg)
`)
console.log(items.length,'screens,',sum('renders'),'renders,',sum('ms'),'ms,',min('fps'),max('fps'),'FPS')
