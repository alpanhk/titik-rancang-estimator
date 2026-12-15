<#
.SYNOPSIS
  Prosedur penandatanganan resmi (WAJIB sertifikat organisasi; jangan self-sign).

.DESCRIPTION
  Skrip ini TIDAK dijalankan pada mandat R9. Ia tersedia untuk mandat sign
  berikutnya, setelah pemilik menunjuk sertifikat code-signing resmi.

  Aturan:
  - Sertifikat dipilih pemilik dengan -Thumbprint saat runtime; skrip tidak
    menyimpan thumbprint, kunci, kata sandi, atau berkas .pfx di mana pun.
  - Hanya sertifikat valid dengan private key lokal DAN EKU Code Signing
    (OID 1.3.6.1.5.5.7.3.3) yang diterima; selain itu skrip menolak (anti
    self-sign-format: sertifikat uji/self-signed tanpa EKU code-signing resmi
    tidak akan lolos pemeriksaan EKU ini, tetapi kelayakan penerbit tetap
    keputusan pemilik/prosedur organisasi).
  - Timestamp RFC3161 wajib (-TimestampUrl).
  - Verifikasi pasca-sign: signtool verify /pa untuk setiap berkas.

.PARAMETER Thumbprint
  Thumbprint sertifikat yang ditunjuk pemilik pada sesi sign (tidak disimpan).

.PARAMETER TimestampUrl
  URL server RFC3161 (cth. dari CA/HSM organisasi). Wajib eksplisit.

.PARAMETER File
  Berkas yang ditandatangani (exe staging, lalu installer .exe).

.PARAMETER SignToolPath
  Opsional: jalan absolut signtool.exe; default dicari di Windows Kits SDK.
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][string]$Thumbprint,
  [Parameter(Mandatory=$true)][string]$TimestampUrl,
  [Parameter(Mandatory=$true)][string[]]$File,
  [string]$SignToolPath = ''
)
$ErrorActionPreference = 'Stop'

$cleanThumb = ($Thumbprint -replace '\s','').ToUpperInvariant()
if($cleanThumb -notmatch '^[0-9A-F]{40,128}$'){ throw 'Thumbprint tidak valid (hex 40-128 karakter).' }
if($TimestampUrl -notmatch '^https?://'){ throw 'TimestampUrl harus URL RFC3161 http/https eksplisit.' }

if(-not $SignToolPath){
  $found = Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin\*\x64\signtool.exe' -ErrorAction SilentlyContinue |
           Sort-Object FullName -Descending | Select-Object -First 1
  if($found){ $SignToolPath = $found.FullName }
}
if(-not $SignToolPath -or -not (Test-Path -LiteralPath $SignToolPath)){ throw 'signtool.exe tidak ditemukan (Windows SDK).' }

$cert = $null; $storeName = $null
foreach($loc in @([System.Security.Cryptography.X509Certificates.StoreLocation]::CurrentUser,
                 [System.Security.Cryptography.X509Certificates.StoreLocation]::LocalMachine)){
  $store = [System.Security.Cryptography.X509Certificates.X509Store]::new('My', $loc)
  $store.Open([System.Security.Cryptography.X509Certificates.OpenFlags]::ReadOnly)
  try{
    foreach($candidateCert in $store.Certificates){
      if($candidateCert.Thumbprint -eq $cleanThumb){ $cert = $candidateCert; $storeName = $loc.ToString() }
    }
  } finally { $store.Close() }
  if($cert){ break }
}
if(-not $cert){ throw 'Sertifikat thumbprint tersebut tidak ditemukan.' }
$now = Get-Date
$hasCodeSigningEku = $false
foreach($eku in $cert.EnhancedKeyUsageList){ if($eku.Oid.Value -eq '1.3.6.1.5.5.7.3.3'){ $hasCodeSigningEku = $true } }
if(-not $cert.HasPrivateKey){ throw 'Sertifikat tanpa private key lokal; sign ditolak.' }
if(-not ($cert.NotBefore -le $now -and $cert.NotAfter -ge $now)){ throw 'Sertifikat di luar masa berlaku; sign ditolak.' }
if(-not $hasCodeSigningEku){ throw 'Sertifikat tanpa EKU Code Signing; sign ditolak (jangan self-sign).' }
Write-Host "Certificate OK (store=$storeName, HasPrivateKey=True, CurrentlyValid=True, CodeSigningEku=True). Identitas tidak dicetak."

foreach($f in $File){
  $full = [IO.Path]::GetFullPath($f)
  if(-not (Test-Path -LiteralPath $full)){ throw "Berkas tidak ditemukan: $full" }
  & $SignToolPath sign /fd SHA256 /td SHA256 /tr $TimestampUrl /sha1 $cleanThumb $full
  if($LASTEXITCODE -ne 0){ throw "signtool sign gagal untuk $f exit=$LASTEXITCODE" }
  & $SignToolPath verify /pa $full | Out-Null
  if($LASTEXITCODE -ne 0){ throw "signtool verify gagal untuk $f exit=$LASTEXITCODE" }
  Write-Host "Signed+verified: $full"
}
