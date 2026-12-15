<#
.SYNOPSIS
  Opsi kompilasi RESMI final R10 RC dari folder final T (terpisah dari compile.ps1 umum).

.DESCRIPTION
  Skrip ini SENGAJA aman secara default:
  - Tanpa switch: MENOLAK (SAFE_DEFAULT) dan hanya mencetak cara pakai.
  - -PreflightOnly: validasi whitelist T\Studio + ketersediaan ISCC via
    compile.ps1 -PreflightOnly; tidak membuat T\Installer, tidak compile.
  - -Compile: kompilasi produksi (QaMode=0) dari T\Studio ke T\Installer.
    Bila installer template sudah ada di sana, wajib -ForceReplace eksplisit;
    tanpa itu skrip menolak menimpa (REFUSE_EXISTS).

  Path final tetap (tidak dapat dialihkan parameter): StageDir adalah
  <P>\R10 RC\Studio dan OutputDir adalah <P>\R10 RC\Installer, diturunkan dari
  lokasi skrip ini (C\packaging\compile-resmi.ps1). Keluaran template bernama
  TitikRancangStudio-5.6.0-R10RC-beta-Setup.exe; rename operator ke nama
  final dilakukan manual sesudah verifikasi hash (skrip ini tidak me-rename).

.PARAMETER PreflightOnly
  Jalankan preflight saja (disarankan pertama kali / sebelum mandat compile).

.PARAMETER Compile
  Jalankan kompilasi resmi sesungguhnya (hanya pada mandat compile).

.PARAMETER ForceReplace
  Izinkan menimpa installer template yang sudah ada di T\Installer.
#>
[CmdletBinding()]
param(
  [switch]$PreflightOnly,
  [switch]$Compile,
  [switch]$ForceReplace
)
$ErrorActionPreference = 'Stop'

$finalRootPath = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\R10 RC'))
$stageFinalPath = Join-Path $finalRootPath 'Studio'
$outputFinalPath = Join-Path $finalRootPath 'Installer'
$templateOutName = 'TitikRancangStudio-5.6.0-R10RC-beta-Setup.exe'
$existingTemplateOut = Join-Path $outputFinalPath $templateOutName

if($PreflightOnly -and $Compile){ throw 'REFUSE: -PreflightOnly dan -Compile tidak boleh bersamaan.' }
if(-not $PreflightOnly -and -not $Compile){
  Write-Host 'SAFE_DEFAULT: tidak ada switch; tidak ada yang dijalankan.'
  Write-Host 'Pakai:  .\compile-resmi.ps1 -PreflightOnly   (aman, hanya validasi)'
  Write-Host 'Pakai:  .\compile-resmi.ps1 -Compile [-ForceReplace]   (mandat compile saja)'
  throw 'SAFE_DEFAULT_REFUSED'
}

if($Compile -and (Test-Path -LiteralPath $existingTemplateOut) -and -not $ForceReplace){
  throw "REFUSE_EXISTS: installer template sudah ada di $existingTemplateOut; pakai -ForceReplace secara eksplisit bila memang ingin menimpa."
}

$compileScriptPath = Join-Path $PSScriptRoot 'compile.ps1'
if($PreflightOnly){
  & powershell -NoProfile -ExecutionPolicy Bypass -File $compileScriptPath `
    -StageDir $stageFinalPath -OutputDir $outputFinalPath -PreflightOnly
  if($LASTEXITCODE -ne 0){ throw "PREFLIGHT_FAIL exit=$LASTEXITCODE" }
  Write-Host 'PREFLIGHT_RESMI_OK (tidak ada OutputDir/compile dibuat skrip ini)'
  return
}

& powershell -NoProfile -ExecutionPolicy Bypass -File $compileScriptPath `
  -StageDir $stageFinalPath -OutputDir $outputFinalPath
if($LASTEXITCODE -ne 0){ throw "COMPILE_RESMI_FAIL exit=$LASTEXITCODE" }
Write-Host "COMPILE_RESMI_OK OutputDir=$outputFinalPath Template=$templateOutName (rename operator + verifikasi hash sesudahnya)"
