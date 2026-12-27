# Windows 便携版发布

成品是 `Hibiki-Windows-x64.zip`，长度为 4,548,638,644 字节，SHA-256 为：

```text
9dd0cca19c2e83d517fff5950a218e4661a3e3bd5c3ac9873bbc1a6666d17981
```

GitHub Release 单附件上限为 2 GiB，因此发布为三个按顺序拼接的二进制分卷：

| 分卷 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `Hibiki-Windows-x64.zip.001` | 1,610,612,736 | `58fab9d43c775ebe586a54267c97714274a8aa8369b30d4f781b1dad1aca8c62` |
| `Hibiki-Windows-x64.zip.002` | 1,610,612,736 | `e45f666dd51a9ed6366c9ca6960195df3fc07bd5b122a6f42d74153f8c2492d2` |
| `Hibiki-Windows-x64.zip.003` | 1,327,413,172 | `55ce87551e0f93034a09ee5afefdb42efccf7158bc58b6e31afaef7f346c7b77` |

## 自动安装

把 `Install-Hibiki.cmd` 和 `Install-Hibiki.ps1` 放在同一目录，双击 CMD。脚本默认把三个分卷下载到临时目录，逐个核对 SHA-256，按编号合并、核对 ZIP 总摘要，再用系统工具解压到当前用户的“下载”文件夹。已有同名 `Hibiki` 目录时会停止，避免覆盖。

```powershell
# 解压到指定目录（Windows PowerShell 5.1 或 PowerShell 7）
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-Hibiki.ps1 -Destination 'D:\Games'
```

如果分卷已与脚本放在同一目录，脚本直接使用本地分卷。可选参数：

- `-ArchiveOnly`：只合并并校验，输出 `Hibiki-Windows-x64.zip` 到 `-Destination`，不解压。
- `-KeepArchive`：解压后把已校验的 ZIP 留在 `-Destination`。
- `-SourceDirectory <目录>`：从指定目录寻找本地分卷。

## 本地生成发布分卷

在 `Hibiki` 目录完成 `npm.cmd run zip:win` 并确认 `Release/Hibiki-Windows-x64.sha256` 与上面的总摘要一致后：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tools\release\Install-Hibiki.ps1 -ArchiveOnly -Destination '.\dist-release'
```

随后按 1,610,612,736、1,610,612,736、剩余字节数拆分 ZIP。发布上传顺序固定为 `.001`→`.002`→`.003`；三个文件都是原 ZIP 的原始字节切片，并非三个独立 ZIP。
