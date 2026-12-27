# Nujabes · 余響 / Hibiki

离线音乐展。6 张专辑，102 首 FLAC，共 7 小时 39 分 32 秒。桌面版自带 Electron 运行环境，从本地读取歌曲和画面素材，无需启动本地服务或联网。

[Windows 下载](https://github.com/ACKEYTLC/Hibiki/releases/latest)　·　[项目主页](../README.md)　·　[全部曲目的默认画面](docs/Catalogue.md)　·　[音乐资源清单](library/tracks.csv)　·　[创作与架构](docs/Design.md)　·　[图层和提示词](docs/art.md)

![旅程星图](docs/screenshots/sky-chart.jpg)

## Windows 桌面版 · 1.5

前往 [Release](https://github.com/ACKEYTLC/Hibiki/releases/latest) 下载。最终便携包是一个超过 4 GiB 的 ZIP，发布时按 GitHub 的附件大小限制拆为三个 `.zip.001`–`.zip.003` 分卷，并附自动校验、合并与解压脚本。也可以按根目录 [README](../README.md) 的步骤手动合并。在 Windows 10 或 11 x64 上把完整 ZIP 解压到一个目录，双击里面的 **Hibiki.exe**。

压缩包建议放在 NTFS 或 exFAT 盘，并预留约 10 GB 空间同时存放分卷、合并包和解压结果。文件夹可以整体移动。请保留 `Music` 下六个专辑的目录、文件名，以及 `resources` 里的程序资源。独立版本没有发行者代码签名。

打开后按「落针聆听」。**Ctrl + K** 打开全库，输入「四季」或「Kumomi」，按 Enter 播放。**B** 收藏播放时间、画面和当前曲目。打开索引，点「时光书签」可以回到该时刻。最多保留最近的 128 个书签，保存在当前电脑的 Windows 用户资料里。第一次打开时个人书签为空。完整动画需 WebGL 2，不可用时进入静态画册。

《四季ノ唄》随车窗光色、山坡与河畔树木由春转冬。可以试听 0:04、1:28、2:47、3:59。《Kumomi》在 1:22 左右进入云层，1:36 后沿海湾飞行。《624 Part1》按 **V** 可在 1:12 看「呼吸」、1:22 看「花火」、2:10 看「破阵」。

## 开始聆听

点 **落针聆听**，从《Counting Stars》进入唱片馆。滚轮、拖动或左右键翻片，点击封套选曲。曲目旁标有默认画面，四角星标出主题曲目。聆听时点右上角的画面名或按 **V**，可在 17 种画面间切换。选择在当前会话内按曲目记忆。点击底部曲名在聆听画面与曲单间切换。

- **音乐旅程** 串起十首完整曲目，约 43 分 48 秒。从《Counting Stars》的东京夜色出发，终点是《Spiritual State》。点星图、悬停曲目或按方向键预览，点左侧播放圈或右侧曲名从这一站开始。预览使用这首歌自己的时间线，当前音乐继续播放。
- **Luv(sic) 六部曲** 连听第一碟前六曲，约 31 分 51 秒。悬停、键盘聚焦或左右键可以翻看六幅动态明信片。点击对应曲目从该章开始，也可从第一章连听。混音与伴奏保留在唱片收藏里。
- **自由聆听** 自动顺序播放并循环当前专辑。两个特别节目播毕停在曲单。聆听画面静置 3.6 秒会淡出控件。

| 快捷键 | 操作 |
| --- | --- |
| Ctrl + K、B | 打开索引、收藏此刻 |
| 空格、P、N | 播放或暂停、上一首、下一首 |
| ← → | 收藏馆翻片，旅程与六部曲预览，聆听时前后 5 秒 |
| ↑ ↓、M | 音量、静音 |
| F、H | 全屏、纯净模式。点击画面或再按 H 退出纯净模式 |
| V | 选择画面，不打断音乐 |
| S、Esc | 画质与快捷键、返回 |

更多文档：[创作与架构](docs/Design.md) · [全部 102 首的默认画面](docs/Catalogue.md) · [音乐资源审计](docs/Library.md) · [历史测试记录](docs/Tests.md) · [图层和提示词](docs/art.md)。

## 从源码构建

在 `Hibiki` 目录运行。需要 Node.js 22 或更新版本；重建 Windows 图标时需要本机安装 Chrome；首次桌面打包会下载官方 Electron 45.8.2 x64 运行包并核对摘要。仓库已经包含运行时需要的 102 首分轨 FLAC、封面、网页素材、音频分析数据、模型与桌面脚本。

```powershell
npm.cmd ci
npm.cmd run dev
```

开发服务器仅监听 `127.0.0.1:17842`，也可以用 `Start.cmd` 启动、用 `Stop.cmd` 停止。`npm.cmd run build` 生成生产网页到 `dist`。浏览器不能直接双击打开其中的 HTML；开发或测试时通过本机服务访问。

### 重建 Windows 目录与 ZIP

```powershell
npm.cmd ci
npm.cmd run build:win
```

`tools/windows.mjs` 会恢复图标与版本资源、复制 `dist` 与桌面脚本、按 `public/index.json` 的索引把 `library/audio` 的 102 首音轨排入 `Release/Hibiki/Music`，并写出启动说明。生成的文件位于 `Release/Hibiki`，可以直接运行其中的 `Hibiki.exe`。干净源码树可直接执行以上命令；脚本从已校验的官方 Electron 包建立运行环境。

如需生成便携 ZIP，请先确认 `Release/Hibiki-Windows-x64.zip` 不存在或已移到安全位置，再运行：

```powershell
npm.cmd run zip:win
```

脚本会保留现有同名 ZIP，不会覆盖它。可以用 `node tools/unpack.mjs --fresh` 解压到新的 `checks` 子目录，逐一核对解压文件、102 首音轨和原始曲库的 SHA-256。随后用 `node tools/app-test.mjs "解压目录/Hibiki/Hibiki.exe" --full` 运行独立程序检查。

### 可选：从原始专辑重算素材

Python 3.13、FFmpeg 只在重新拆轨、生成封面副本或重算音频分析时使用。六个原始专辑目录属于制作机上的下载母带，未纳入 Git；仓库中的 `library/audio`、`library/covers` 和 `public/scores` 已足以完成常规网页与 EXE 构建。

若要把原始专辑放在仓库根目录、与 `Hibiki` 同级，再重新生成索引和素材：

```powershell
cd Hibiki
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r tools\requirements.txt
.\.venv\Scripts\python.exe tools\library.py
.\.venv\Scripts\python.exe tools\analyse.py --all
npm.cmd run build
```

`library.py` 会从原始 FLAC 生成 102 首运行音轨、封面副本和索引；`analyse.py` 按曲目计算节拍、力度、频段、色度及音头数据，写入 `public/scores`。详见 [素材审计](docs/Library.md) 和 [从节拍到运动](docs/Design.md#从节拍到运动)。

[Blender 唱机硬件](models/H02.blend)、GLB 与贴图已经包含在项目里。修改模型后，可在安装 Blender 的环境中执行 `blender -b --factory-startup --python-exit-code 1 -P models/deck.py`；脚本会更新 `H02.blend` 和网页 GLB，手工修改的版本请另存。图层原稿和超分结果位于 `public/art` 与 `public/prints`；只有重算 Upscayl 超分时才需要本机安装 Upscayl，入口为 `node tools/prints.mjs`。

### 测试

`npm.cmd test` 检查浏览器交互，`npm.cmd run verify` 核对 102 首音源的时长与分析数据。其余浏览器、桌面端与性能测试脚本位于 `tools`。这些命令需要已安装依赖、生产构建和 Chrome，输出写入本机 `checks` 目录；该目录属于可再生测试产物，不纳入版本控制。[历史测试记录](docs/Tests.md)保留了制作机的测量数据与说明，其中指向 `checks` 的链接只对运行过对应测试的本地工作区有效。

## 运行边界

- 仅使用本地音源。播放器按需读取原规格 FLAC。Web Audio 与系统可能重采样，实测上下文为 48 kHz。曲间保留完整头尾，未实现采样级无缝衔接。
- 11 首主题曲与六部曲的六段画面构成 17 种场景。其余 85 首从中选配，共用美术和空间，运动由各自的音频分析数据驱动。节拍与分段是算法估计，没有拆出独立人声或乐器音轨。部分背景为原创静态画层，与实时几何、着色和粒子组合。
- 未找到 Impression。小尺寸的内嵌封面在近看时会较柔和。Windows 桌面版已测，Apple Silicon 和实体移动设备未实测。
- 项目代码、界面和自制素材以 [MIT License](../LICENSE) 发布；原唱片录音、封面扫描等第三方素材的权利归各自权利人，见 [第三方素材与组件说明](../NOTICE.md)。字体和 Three.js 许可见 [docs/licenses](docs/licenses)。
