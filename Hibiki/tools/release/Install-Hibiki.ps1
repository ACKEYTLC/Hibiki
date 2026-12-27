param(
  [string]$Destination = (Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Downloads'),
  [string]$SourceDirectory = '',
  [switch]$ArchiveOnly,
  [switch]$KeepArchive
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if (-not $SourceDirectory) { $SourceDirectory = $PSScriptRoot }

$releaseTag = 'v1.5.0'
$baseUrl = "https://github.com/ACKEYTLC/Hibiki/releases/download/$releaseTag"
$expectedZip = '9dd0cca19c2e83d517fff5950a218e4661a3e3bd5c3ac9873bbc1a6666d17981'
$parts = @(
  [pscustomobject]@{ Name = 'Hibiki-Windows-x64.zip.001'; Bytes = 1610612736; Sha256 = '58fab9d43c775ebe586a54267c97714274a8aa8369b30d4f781b1dad1aca8c62' },
  [pscustomobject]@{ Name = 'Hibiki-Windows-x64.zip.002'; Bytes = 1610612736; Sha256 = 'e45f666dd51a9ed6366c9ca6960195df3fc07bd5b122a6f42d74153f8c2492d2' },
  [pscustomobject]@{ Name = 'Hibiki-Windows-x64.zip.003'; Bytes = 1327413172; Sha256 = '55ce87551e0f93034a09ee5afefdb42efccf7158bc58b6e31afaef7f346c7b77' }
)

function Write-Step([string]$Text) {
  Write-Host ''
  Write-Host "==> $Text" -ForegroundColor Cyan
}

function Get-Sha256([string]$Path) {
  return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Save-ReleaseFile([string]$Url, [string]$Path) {
  $client = New-Object System.Net.WebClient
  $client.Headers.Add('User-Agent', 'Hibiki-Installer/1.5.0')
  try {
    $client.DownloadFile($Url, $Path)
  } finally {
    $client.Dispose()
  }
}

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
} catch {
  # PowerShell 7 uses the operating system TLS defaults.
}

$temp = Join-Path ([IO.Path]::GetTempPath()) ('Hibiki-install-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $temp -Force | Out-Null

try {
  $ready = @()
  foreach ($part in $parts) {
    $local = Join-Path $SourceDirectory $part.Name
    $file = $local
    if (Test-Path -LiteralPath $local -PathType Leaf) {
      $actualBytes = (Get-Item -LiteralPath $local).Length
      if ($actualBytes -ne $part.Bytes) {
        throw "Unexpected size for $($part.Name) next to the installer. Expected $($part.Bytes) bytes, found $actualBytes bytes. Move the incomplete file away and run again."
      }
      Write-Step "Using local $($part.Name)"
    } else {
      $file = Join-Path $temp $part.Name
      $gib = [Math]::Round($part.Bytes / 1GB, 2)
      Write-Step "Downloading $($part.Name) ($gib GiB)"
      Save-ReleaseFile "$baseUrl/$($part.Name)" $file
    }

    Write-Host "    Checking SHA-256 for $($part.Name)"
    $actualHash = Get-Sha256 $file
    if ($actualHash -ne $part.Sha256) {
      throw "SHA-256 mismatch for $($part.Name). Downloaded data is incomplete or changed; run the installer again."
    }
    $ready += $file
  }

  if (-not (Test-Path -LiteralPath $Destination -PathType Container)) {
    New-Item -ItemType Directory -Path $Destination -Force | Out-Null
  }

  if ($ArchiveOnly) {
    $zip = Join-Path $Destination 'Hibiki-Windows-x64.zip'
  } else {
    $zip = Join-Path $temp 'Hibiki-Windows-x64.zip'
  }
  if (Test-Path -LiteralPath $zip) {
    throw "The output already exists: $zip. Move it away or choose another -Destination."
  }

  Write-Step 'Joining the three parts into the original portable ZIP'
  $output = [IO.File]::Open($zip, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
  try {
    foreach ($file in $ready) {
      $input = [IO.File]::Open($file, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
      try {
        $input.CopyTo($output, 8388608)
      } finally {
        $input.Dispose()
      }
    }
  } finally {
    $output.Dispose()
  }

  Write-Step 'Checking the reconstructed ZIP against the published SHA-256'
  $actualZipHash = Get-Sha256 $zip
  if ($actualZipHash -ne $expectedZip) {
    throw 'The reconstructed ZIP did not match the published SHA-256. No files were extracted.'
  }
  Write-Host "    $actualZipHash"

  if ($KeepArchive -and -not $ArchiveOnly) {
    $savedZip = Join-Path $Destination 'Hibiki-Windows-x64.zip'
    if (Test-Path -LiteralPath $savedZip) {
      throw "The archive already exists: $savedZip. Move it away or omit -KeepArchive."
    }
    Copy-Item -LiteralPath $zip -Destination $savedZip
    Write-Host "    Saved ZIP: $savedZip"
  }

  if ($ArchiveOnly) {
    Write-Host ''
    Write-Host "ZIP ready: $zip" -ForegroundColor Green
  } else {
    $target = Join-Path $Destination 'Hibiki'
    if (Test-Path -LiteralPath $target) {
      throw "The destination already exists: $target. Move it away or choose another -Destination."
    }

    Write-Step 'Extracting Hibiki into the destination folder'
    $tar = Get-Command tar.exe -ErrorAction SilentlyContinue
    if ($tar) {
      & $tar.Source -xf $zip -C $Destination
      if ($LASTEXITCODE -ne 0) { throw "tar.exe could not extract the ZIP (exit code $LASTEXITCODE)." }
    } else {
      Expand-Archive -LiteralPath $zip -DestinationPath $Destination -Force
    }

    $exe = Join-Path $target 'Hibiki.exe'
    if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) {
      throw "Extraction finished without the expected $exe. Check free disk space and run the installer again."
    }
    if (-not $KeepArchive) {
      Write-Host '    The temporary combined ZIP is removed after extraction.'
    }
    Write-Host ''
    Write-Host 'Hibiki is ready.' -ForegroundColor Green
    Write-Host "Open: $exe"
    Write-Host 'Keep the whole Hibiki folder together. Run Hibiki.exe directly; no install or service is needed.'
  }
} finally {
  if (Test-Path -LiteralPath $temp) {
    Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
  }
}
