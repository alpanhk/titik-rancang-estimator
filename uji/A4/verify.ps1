<#
.SYNOPSIS
  Uji ulang noninteraktif A4 (TR560-1312) — hanya untuk kandidat lokal.
.DESCRIPTION
  Semua jalur ditentukan dari lokasi skrip (candidate/uji/A4).
  Berhenti bila akar kandidat berbeda (versi Tauri bukan 5.6.0) atau bila
  folder keluaran berada di luar K\run\A4 dan P\uji\A4.
  Mode default: tes pustaka Rust, tes qa560_audit + qa560_r2 + qa560_r3,
  tes Node A1/A2/A3/A4 bila tersedia, dan build web ke folder run unik
  (bukan dist). Keluaran default putaran R3 berada di K\run\A4\R3\<unik>.
  -Full menjalankan urutan integrasi A4-08 termasuk build web ke dist,
  cargo test/build Tauri. Tanpa -Full langkah Tauri ditandai
  BELUM-DIJALANKAN (bukan lulus).
  Skrip tidak mengunduh, tidak memasang, tidak mengubah environment global
  (variabel hanya untuk proses anak skrip ini), tidak mematikan proses
  pengguna, dan tidak mengakses Revit/profil aplikasi.
  Tes tulis Rust memakai salinan di QA560_WORKDIR pada folder keluaran ini.
.EXAMPLE
  powershell -File .\verify.ps1
  powershell -File .\verify.ps1 -Full
#>
[CmdletBinding()]
param(
    [switch]$Full,
    [string]$OutputDir = ''
)
$ErrorActionPreference = 'Stop'
if (Get-Variable -Name PSNativeCommandUseErrorActionPreference -ErrorAction SilentlyContinue) {
    $PSNativeCommandUseErrorActionPreference = $false
}

$ScriptDir = (Resolve-Path -LiteralPath $PSScriptRoot).Path
$P = (Resolve-Path -LiteralPath (Join-Path $ScriptDir '..\..')).Path
$K = (Resolve-Path -LiteralPath (Join-Path $P '..')).Path

# Berhenti bila akar berbeda.
if ((Split-Path -Leaf $P) -ne 'candidate') { throw "Akar kandidat salah: $P" }
if (-not (Test-Path -LiteralPath (Join-Path $P 'tests\qa560_audit.rs'))) {
    throw 'tests/qa560_audit.rs tidak ditemukan; skrip A4 belum lengkap.'
}
$versi = (Get-Content -Raw -LiteralPath (Join-Path $P 'studio\src-tauri\tauri.conf.json') | ConvertFrom-Json).version
if ($versi -ne '5.6.0') { throw "Versi salah: $versi (harus 5.6.0)" }

if ([string]::IsNullOrWhiteSpace($OutputDir)) {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $OutputDir = Join-Path $K ("run\A4\R3\" + $stamp + '-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
}
$OutputDir = [System.IO.Path]::GetFullPath($OutputDir)
$runA4 = [System.IO.Path]::GetFullPath((Join-Path $K 'run\A4'))
$ujiA4 = [System.IO.Path]::GetFullPath((Join-Path $P 'uji\A4'))
$diRun = $OutputDir.StartsWith($runA4 + '\')
$diUji = $OutputDir.StartsWith($ujiA4 + '\')
if (-not ($diRun -or $diUji)) {
    throw "Keluaran di luar folder uji/run A4: $OutputDir"
}
New-Item -ItemType Directory -Force -Path $OutputDir, (Join-Path $OutputDir 'logs'), (Join-Path $OutputDir 'work') | Out-Null
$WorkDir = Join-Path $OutputDir 'work'
$Ringkasan = Join-Path $OutputDir 'ringkasan.txt'

# Environment hanya untuk proses anak skrip ini.
$env:CARGO_TARGET_DIR = [System.IO.Path]::GetFullPath((Join-Path $K 'run\cargo'))
$env:CARGO_BUILD_JOBS = '2'
$env:CARGO_PROFILE_DEV_DEBUG = '0'
$env:CARGO_PROFILE_TEST_DEBUG = '0'
$env:QA560_WORKDIR = $WorkDir
$env:QA560_FIXTURE_DIR = Join-Path $K 'fixtures'

$hasil = @()
function Invoke-Step {
    param([string]$Nama, [string]$Dir, [string]$Exe, [string[]]$ArgList)
    $log = Join-Path $OutputDir ("logs\" + $Nama + '.log')
    Write-Host "== $Nama : $Exe $($ArgList -join ' ')"
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location -LiteralPath $Dir
    # PowerShell 5.1: stderr proses native dapat menjadi NativeCommandError
    # terminasi saat $ErrorActionPreference='Stop'. Yang menentukan hanya
    # exit code proses, jadi turunkan preferensi selama pemanggilan.
    $preferensiLama = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $Exe @ArgList *> $log
        $code = $LASTEXITCODE
    } catch {
        ($_ | Out-String) | Out-File -LiteralPath $log -Encoding utf8 -Append
        $code = 1
    } finally {
        $ErrorActionPreference = $preferensiLama
        Pop-Location
    }
    $sw.Stop()
    $status = if ($code -eq 0) { 'LULUS' } else { 'GAGAL' }
    Write-Host "   $status exit=$code durasi=$([math]::Round($sw.Elapsed.TotalMinutes,2)) menit log=$log"
    $script:hasil += [pscustomobject]@{ Langkah = $Nama; Status = $status; ExitCode = $code; Log = $log }
    return $code
}
function Invoke-NodeTests {
    param([string]$Nama, [string]$Folder)
    $files = @()
    if (Test-Path -LiteralPath $Folder) {
        $files = @(Get-ChildItem -LiteralPath $Folder -Filter '*.test.mjs' -File | ForEach-Object { $_.FullName })
    }
    if ($files.Count -eq 0) {
        $log = Join-Path $OutputDir ("logs\" + $Nama + '.log')
        "BELUM-TERSEDIA: tidak ada berkas *.test.mjs di $Folder" | Out-File -LiteralPath $log -Encoding utf8
        Write-Host "== $Nama : BELUM-TERSEDIA (tidak ada tes Node)"
        $script:hasil += [pscustomobject]@{ Langkah = $Nama; Status = 'BELUM-TERSEDIA'; ExitCode = 1; Log = $log }
        return 1
    }
    return (Invoke-Step -Nama $Nama -Dir $P -Exe 'node' -ArgList (@('--experimental-strip-types', '--test') + $files))
}

$kodeAkhir = 0
Push-Location -LiteralPath $P
try {
    if ((Invoke-Step 'cargo-lib' $P 'cargo' @('test', '--offline', '--locked', '--lib')) -ne 0) { $kodeAkhir = 1 }
    if ((Invoke-Step 'cargo-qa560' $P 'cargo' @('test', '--offline', '--locked', '--test', 'qa560_audit')) -ne 0) { $kodeAkhir = 1 }
    if ((Invoke-Step 'cargo-qa560-r2' $P 'cargo' @('test', '--offline', '--locked', '--test', 'qa560_r2')) -ne 0) { $kodeAkhir = 1 }
    if ((Invoke-Step 'cargo-qa560-r3' $P 'cargo' @('test', '--offline', '--locked', '--test', 'qa560_r3')) -ne 0) { $kodeAkhir = 1 }
    if ((Invoke-NodeTests 'node-A1' (Join-Path $P 'uji\A1')) -ne 0) { $kodeAkhir = 1 }
    if ((Invoke-NodeTests 'node-A2' (Join-Path $P 'uji\A2')) -ne 0) { $kodeAkhir = 1 }
    if ((Invoke-NodeTests 'node-A3' (Join-Path $P 'uji\A3')) -ne 0) { $kodeAkhir = 1 }
    if ((Invoke-NodeTests 'node-A4' (Join-Path $P 'uji\A4')) -ne 0) { $kodeAkhir = 1 }

    $studio = Join-Path $P 'studio'
    if ($Full) {
        if ((Invoke-Step 'web-build-dist' $studio 'npm' @('run', 'build')) -ne 0) { $kodeAkhir = 1 }
        $tauriToml = Join-Path $P 'studio\src-tauri\Cargo.toml'
        if ((Invoke-Step 'cargo-tauri-test' $P 'cargo' @('test', '--offline', '--locked', '--manifest-path', $tauriToml)) -ne 0) { $kodeAkhir = 1 }
        if ((Invoke-Step 'cargo-tauri-build' $P 'cargo' @('build', '--offline', '--locked', '--manifest-path', $tauriToml)) -ne 0) { $kodeAkhir = 1 }
    } else {
        $web = Join-Path $OutputDir 'web'
        New-Item -ItemType Directory -Force -Path $web | Out-Null
        if ((Invoke-Step 'web-build-run' $studio 'npm' @('run', 'build', '--', '--outDir', $web)) -ne 0) { $kodeAkhir = 1 }
        $logTauri = Join-Path $OutputDir 'logs\cargo-tauri.log'
        'BELUM-DIJALANKAN: langkah Tauri hanya pada mode -Full setelah A1-A3 SIAP-DIUJI (bukan lulus).' | Out-File -LiteralPath $logTauri -Encoding utf8
        $script:hasil += [pscustomobject]@{ Langkah = 'cargo-tauri'; Status = 'BELUM-DIJALANKAN'; ExitCode = -1; Log = $logTauri }
    }
} finally {
    Pop-Location
}

$baris = @(
    'TR560-1312 A4 verify.ps1'
    "Kandidat: $P"
    "Keluaran: $OutputDir"
    "Mode Full: $([bool]$Full)"
    "Tanggal: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
    ''
    ($hasil | ForEach-Object { "$($_.Langkah)`t$($_.Status)`texit=$($_.ExitCode)`t$($_.Log)" })
    ''
    "Kode akhir: $kodeAkhir"
)
$baris | Out-File -LiteralPath $Ringkasan -Encoding utf8
$baris | ForEach-Object { Write-Host $_ }
Write-Host "Ringkasan: $Ringkasan"
exit $kodeAkhir
