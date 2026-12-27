# 素材审计

检查了项目根目录、用户音乐、下载与桌面目录，以及 D 盘的迅雷和百度网盘下载目录。六张唱片均在项目根目录，关联音源均为 FLAC，没有发现 Impression。共 89 份源 FLAC，拆分后 102 首，时长 27,572.17 秒，约 3.69 GiB。所有图片和音乐处理都在本机完成。

| 专辑 | 轨数 | 时长，四舍五入到秒 | 规格 | 封面来源及尺寸 |
| --- | ---: | ---: | --- | --- |
| Modal Soul | 14 | 1:03:30 | 16 bit / 44.1 kHz | 独立 JPG，500 × 500 |
| Departure | 17 | 1:08:12 | 24 bit / 96 kHz | [Victor 发行页](https://www.jvcmusic.co.jp/flyingdog/-/Discography/A010090/VICL-61411.html)，651 × 600 |
| Metaphorical Music | 15 | 1:02:30 | 16 bit / 44.1 kHz | 内嵌 JPG，320 × 320 |
| Hydeout Productions 2nd Collection | 14 | 1:02:17 | 16 bit / 44.1 kHz | 内嵌 JPG，400 × 354 |
| Spiritual State · Tribe Edition | 16 | 1:10:34 | 正片 14 首 16 bit / 44.1 kHz，附赠 2 首 24 bit / 96 kHz | Artwork 正面扫描，4680 × 4680 |
| Luv(sic) Hexalogy | 26 | 2:12:29 | 16 bit / 44.1 kHz | 双碟附带 JPG，2349 × 2345 |

## 拆轨与完整性

- 三份 CUE 中只有 Modal Soul 是单文件。本次按 `INDEX 01` 和每秒 75 帧计算样本位置，每帧正好 588 个采样帧。`INDEX 00` 的间隙归在上一曲末尾。没有删静音或做幅度处理。重组后的 168,025,704 个立体声采样帧和整轨的 PCM MD5 都是 `82d29be5deff9dfc19ec7c53df1703e7`。详见[拆轨凭证](../library/split.json)。
- 另外两份已经分轨。Spiritual State 的 CUE 引用 14 个 WAV 文件名，实际归档是分轨 FLAC，另有两首附赠曲。Metaphorical Music 的 CUE 也引用独立文件。保留全部扫描和抓轨日志在原目录中。
- 102 首都通过 FFmpeg 完整解码。其中 87 首还有 FLAC 内置摘要可比对，全部匹配。Metaphorical Music 的 15 首缺少内置摘要，保留本次解码的 PCM MD5 作为基准。没有两份解码数据完全相同。这项检查不判断母带来源、录音版权或感知近似程度。
- Modal Soul 第 4 轨和六部曲第 3 轨同名但时长和 PCM 不同，均保留。混音、伴奏、第二碟和特别版不会被自动合并。
- Departure 第 17 轨的文件标签是 Song of the Seasons，按 [Victor 的 CD 顺序](https://www.jvcmusic.co.jp/flyingdog/-/Discography/A010090/VICL-61411.html)显示为 MINMI 的《四季ノ唄》。保留 Fat Jon 的 7–16 轨署名。六部曲原文件的 artist 为 Nujabes，albumartist 为 Shing02，六章在展览中合并署名。其他大小写、客席标点与简称仅在网页调整。
- Hydeout 第 5 轨没有内嵌图，使用同专辑其他轨的封面。Departure 本地无原封，下载目录中的横图是宣传插画，另取 [Victor 的封面原图](https://www.jvcmusic.co.jp/img/jackets/VICL-61411.jpg)缓存到 `library/covers/departure.jpg`。重建时沿用这份缓存。其余五张封面全部取自本地收藏。WebP 浏览副本最长边 1536，部分非方形封面在唱片模型中适配为方形，未做 AI 补画。
- [完整索引表](../library/tracks.csv)包含源相对路径、标签、曲序、声道、位深、时长、校验信息和场景。[图像和轨道审计](../library/audit.json)还记录了内页、海报分块、碟面、内嵌图及尺寸。录音及专辑图像的权利归原权利人所有，详见仓库根目录的 [第三方素材与组件说明](../NOTICE.md)。
