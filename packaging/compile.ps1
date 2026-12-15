<#
.SYNOPSIS
  Kompilasi installer Inno Setup R10 RC dari staging whitelist.

.DESCRIPTION
  Mandat R9: skrip ini adalah alat template. Pada mandat R9 skrip HANYA dijalankan
  dalam mode -Qa dengan payload sintetik di folder kerja QA. Mode produksi
  (tanpa -Qa) dilarang dijalankan sampai mandat build/sign berikutnya.

  Validasi whitelist staging FINAL (path relatif persis, tanpa wildcard):
    wajib   : tr_studio.exe, tr_estimator.exe, NOTICE.txt,
              Notices/SBOM.cdx.json, Notices/THIRD-PARTY-LICENSES.txt
    boleh   : Panduan.md (opsional)
    ditolak : StageDir di folder contoh, symlink/junction apa pun (LinkType/
              ReparsePoint), subfolder selain Notices, berkas lain termasuk
              data contoh/master/pengguna (.tre3 .xlsx .rvt .sqlite .json lain)
  Add-in Revit tidak termasuk (paket terpisah, jangan pasang otomatis).

.PARAMETER StageDir
  Folder staging aplikasi (kontrak resmi: P\stage\Studio; QA: folder sintetik).

.PARAMETER OutputDir
  Folder keluaran WAJIB eksplisit (mencegah installer final tak sengaja lahir
  di C\packaging). Folder dibuat bila belum ada.

.PARAMETER Qa
  Mode QA: AppId QA berbeda, tanpa [Icons], nama keluaran *-QA-Setup.

.PARAMETER QaRoot
  Wajib bila -Qa: akar folder kerja; installer QA menolak /DIR di luar sini
  (diuji pada InitializeWizard di studio-r10.iss).

.PARAMETER PreflightOnly
  Hanya validasi whitelist + ketersediaan ISCC, TANPA membuat OutputDir dan
  TANPA menjalankan ISCC. Dipakai untuk memeriksa kesiapan staging (mis. dari
  T\Studio di folder final R10 RC) sebelum mandat compile resmi.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][string]$StageDir,
  [Parameter(Mandatory=$true)][string]$OutputDir,
  [switch]$Qa,
  [string]$QaRoot = '',
  [switch]$PreflightOnly
)
$ErrorActionPreference = 'Stop'

if($Qa -and [string]::IsNullOrWhiteSpace($QaRoot)){ throw 'Mode -Qa wajib -QaRoot (akar folder kerja QA).' }
$stageFull = [IO.Path]::GetFullPath($StageDir)
# Folder contoh = data pemilik; penjaga ini SEBELUM enumerasi isi staging agar
# skrip tidak pernah menginventarisasi/membaca berkas contoh.
$studioRootPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$contohRootPath = [IO.Path]::GetFullPath((Join-Path $studioRootPath 'contoh'))
if($stageFull -ieq $contohRootPath -or $stageFull.StartsWith($contohRootPath + '\')){ throw 'WHITELIST_FAIL: StageDir berada di folder contoh (data pemilik, dilarang masuk installer).' }
if(-not (Test-Path -LiteralPath $stageFull -PathType Container)){ throw "WHITELIST_FAIL: StageDir tidak ditemukan (path usang?): $stageFull" }
$stageItem = Get-Item -LiteralPath $stageFull -Force -ErrorAction Stop
if($stageItem.LinkType -or ($stageItem.Attributes -band [IO.FileAttributes]::ReparsePoint)){ throw 'WHITELIST_FAIL: StageDir adalah symlink/junction (LinkType/ReparsePoint); tolak.' }

# Whitelist final dua level: berkas root + berkas di subfolder Notices saja.
$requiredRel = @('tr_studio.exe','tr_estimator.exe','NOTICE.txt','Notices/SBOM.cdx.json','Notices/THIRD-PARTY-LICENSES.txt')
$allowedRel = @($requiredRel) + @('Panduan.md')
$foundRel = @()
function Assert-NotLink($fsItem, $relLabel){
  if($fsItem.LinkType -or ($fsItem.Attributes -band [IO.FileAttributes]::ReparsePoint)){ throw "WHITELIST_FAIL: symlink/junction staging ditolak: $relLabel" }
}
$topItems = @(Get-ChildItem -LiteralPath $stageFull -Force -ErrorAction Stop)
foreach($topItem in $topItems){
  Assert-NotLink $topItem $topItem.Name
  if($topItem.PSIsContainer){
    if($topItem.Name -cne 'Notices'){ throw "WHITELIST_FAIL: subfolder staging di luar whitelist: $($topItem.Name)" }
    foreach($noticeItem in @(Get-ChildItem -LiteralPath $topItem.FullName -Force -ErrorAction Stop)){
      Assert-NotLink $noticeItem "Notices/$($noticeItem.Name)"
      if($noticeItem.PSIsContainer){ throw "WHITELIST_FAIL: subfolder di dalam Notices dilarang: $($noticeItem.Name)" }
      $foundRel += "Notices/$($noticeItem.Name)"
    }
  } else {
    $foundRel += $topItem.Name
  }
}
foreach($reqRel in $requiredRel){
  if($foundRel -notcontains $reqRel){ throw "WHITELIST_FAIL: berkas wajib staging hilang (stale/incomplete): $reqRel" }
}
foreach($foundName in $foundRel){
  if($allowedRel -notcontains $foundName){ throw "WHITELIST_FAIL: berkas di luar whitelist final (contoh/master/data pengguna ditolak): $foundName" }
}

$isccCandidates = @(
  (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6\ISCC.exe'),
  'C:\Program Files (x86)\Inno Setup 6\ISCC.exe',
  'C:\Program Files\Inno Setup 6\ISCC.exe'
)
$iscc = $isccCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if(-not $iscc){ throw 'ISCC.exe (Inno Setup 6) tidak ditemukan di lokasi umum. Pasang dari sumber offline tepercaya pada mandat build.' }

if($PreflightOnly){
  Write-Host "PREFLIGHT_OK StageDir=$stageFull ISCC=$iscc Files=$($foundRel.Count) (tanpa OutputDir/compile)"
  return
}

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$scriptIss = Join-Path $PSScriptRoot 'studio-r10.iss'
if(-not (Test-Path -LiteralPath $scriptIss)){ throw "Template tidak ditemukan: $scriptIss" }
$qaValue = if($Qa){ '1' } else { '0' }
$argsList = @(
  "`"$scriptIss`"",
  "/DStageDir=`"$stageFull`"",
  "/DOutputDir=`"$([IO.Path]::GetFullPath($OutputDir))`"",
  "/DQaMode=`"$qaValue`"",
  "/DQaRoot=`"$QaRoot`""
)
Write-Host "Compiling: $scriptIss (QaMode=$qaValue, StageDir=$stageFull)"
& $iscc @argsList
if($LASTEXITCODE -ne 0){ throw "ISCC gagal, exit=$LASTEXITCODE" }
Write-Host "Compile OK. OutputDir=$OutputDir"
