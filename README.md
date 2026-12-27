# 余響 · Hibiki

**Nujabes 离线音乐展**：六张唱片、102 首无损 FLAC，以及随音乐变化的实时画面。桌面程序从本地读取歌曲，完整运行环境随程序提供。

![余響 · Hibiki 聆听画面](Hibiki/docs/screenshots/hero.jpg)

## 下载与运行

前往 [GitHub Releases](https://github.com/ACKEYTLC/Hibiki/releases/latest) 下载 **Hibiki v1.5.0 · Windows x64**。

最终便携包是一个 **4.24 GiB 的 ZIP**，解压后直接双击 `Hibiki.exe`，不需要 Node.js、浏览器、Python 或安装服务。由于 GitHub 的单个 Release 附件上限为 2 GiB，成品 ZIP 以三个分卷发布，并提供自动还原脚本：

1. 从同一 Release 下载 `Install-Hibiki.cmd` 和 `Install-Hibiki.ps1`，放在同一目录。
2. 双击 `Install-Hibiki.cmd`。脚本会下载三个分卷、核对原 ZIP 的 SHA-256、合并并解压到“下载”目录下的 `Hibiki` 文件夹。
3. 打开该文件夹，双击 **Hibiki.exe**。请保留同级的 `Music`、`resources` 和其他运行文件。

也可以手动下载 `Hibiki-Windows-x64.zip.001`、`.002`、`.003`，按编号合并为 `Hibiki-Windows-x64.zip`，确认其 SHA-256 为：

```text
9dd0cca19c2e83d517fff5950a218e4661a3e3bd5c3ac9873bbc1a6666d17981
```

然后解压整个 ZIP 并运行其中的 `Hibiki.exe`。完整操作与快捷按键见 [使用与开发说明](Hibiki/README.md)。

## 仓库内容

| 路径 | 内容 |
| --- | --- |
| [Hibiki/src](Hibiki/src) | 网页界面、Web Audio、Three.js / WebGL 2 场景和交互源码 |
| [Hibiki/desktop](Hibiki/desktop) | Electron 桌面外壳、预加载脚本与图标 |
| [Hibiki/tools](Hibiki/tools) | 素材处理、音频分析、构建、打包与测试脚本 |
| [Hibiki/public](Hibiki/public) | 原创画层、封面浏览副本、模型贴图、唱机 GLB、高分辨率画作与音频分析数据 |
| [Hibiki/library/audio](Hibiki/library/audio) | 102 首分轨 FLAC（六张专辑的运行时音源） |
| [Hibiki/models](Hibiki/models) | Blender 源文件与导出脚本 |
| [Hibiki/docs](Hibiki/docs) | 设计、曲目、素材、测试与第三方许可说明 |
| `Hibiki/Release` | 本地生成物：未压缩桌面目录与最终 ZIP，不纳入 Git 历史 |

最终可运行的 `Hibiki.exe` 和完整便携包通过上述 Release 发布。原始下载目录、历史网页快照、候选构建、测试截图与依赖缓存留在制作机上，不纳入源码仓库。102 首分轨中有 2 首超过 GitHub 的普通 Git 单文件上限，使用 Git LFS 管理；克隆前请安装 Git LFS（`git lfs install`），正常克隆会自动取回。其余音轨和素材均为普通 Git 文件。

## 从源码重建

环境：Windows 10/11 x64、Node.js 22 或更新版本、Chrome，以及首次构建时访问 GitHub 下载官方 Electron 运行包的网络。

```powershell
cd Hibiki
npm.cmd ci
npm.cmd run build:win
```

`build:win` 会重建 Vite 网页产物，生成 `Release/Hibiki/Hibiki.exe`，并把全部歌曲和程序资源组装为可直接运行的目录。源码中已包含打包所需的 `library/audio`、`public`、`models` 与桌面脚本。再次生成 ZIP 前先移走已有的同名 ZIP，然后执行 `npm.cmd run zip:win`。

Python 环境只用于重新处理原始专辑和重算分析，普通构建不需要安装。素材来源、转换步骤、逐曲清单与验证记录见 [素材审计](Hibiki/docs/Library.md)、[创作与架构](Hibiki/docs/Design.md)、[图层与提示词](Hibiki/docs/art.md)、[测试记录](Hibiki/docs/Tests.md)。

## 许可

项目代码、界面及项目自制素材以 [MIT License](LICENSE) 发布。第三方录音、唱片封面与再分发素材的权利归各自权利人，不在项目 MIT 授权范围内，详见 [第三方素材与组件说明](NOTICE.md)。随程序分发的 Electron、Chromium、字体与 Three.js 保留各自许可。
