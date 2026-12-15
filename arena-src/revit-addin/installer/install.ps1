#requires -Version 5.1
[CmdletBinding()]param([string]$RevitDir = "$env:ProgramFiles\Autodesk\Revit 2027")
$ErrorActionPreference='Stop'
if(-not [Environment]::Is64BitOperatingSystem){throw 'Windows x64 diperlukan.'}
if(Get-Process -Name Revit -ErrorAction SilentlyContinue){throw 'Tutup Revit sendiri sebelum memasang. Installer tidak menutup dokumen Anda.'}
$api=Join-Path $RevitDir 'RevitAPI.dll'
if(-not (Test-Path -LiteralPath $api)){throw "Revit 2027 tidak ditemukan di $RevitDir. Gunakan parameter -RevitDir untuk lokasi khusus."}
$version=[Reflection.AssemblyName]::GetAssemblyName($api).Version
if($version.Major -ne 27){throw "Versi API $version bukan Revit 2027."}
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$src=Join-Path $root 'Release'
if(-not (Test-Path -LiteralPath (Join-Path $src 'TitikRancang.Estimator.dll'))){throw 'Ekstrak seluruh ZIP Release dahulu; DLL tidak ditemukan.'}
$hashes=Get-Content (Join-Path $root 'sha256-release.json') -Raw|ConvertFrom-Json
foreach($f in (Get-ChildItem $src -File)){$expected=$hashes.PSObject.Properties[$f.Name].Value;if(-not $expected -or (Get-FileHash $f.FullName -Algorithm SHA256).Hash -ne $expected){throw "Checksum gagal: $($f.Name)"}}
foreach($f in $hashes.PSObject.Properties){if(-not(Test-Path -LiteralPath (Join-Path $src $f.Name))){throw "Dependensi hilang: $($f.Name)"}}
if(Get-ChildItem $src -Filter 'RevitAPI*.dll'){throw 'Paket tidak valid: berisi DLL Autodesk.'}
$base=Join-Path $env:LOCALAPPDATA 'TitikRancang\Estimator\2027'
$target=Join-Path $base ('2.0.0-'+[Guid]::NewGuid().ToString('N').Substring(0,8))
$manifestDir=Join-Path $env:APPDATA 'Autodesk\Revit\Addins\2027'
New-Item -ItemType Directory -Force -Path $target,$manifestDir|Out-Null
$manifest=Join-Path $manifestDir 'TitikRancang.Estimator.addin'
$tmp=$manifest+'.'+[Guid]::NewGuid().ToString('N')+'.tmp'
try{Copy-Item -Path (Join-Path $src '*') -Destination $target -Recurse
 Copy-Item -LiteralPath (Join-Path $root 'sha256-release.json') -Destination (Join-Path $target 'installed-files.json')
 [xml]$m=Get-Content -Raw (Join-Path $root 'TitikRancang.Estimator.addin');$m.RevitAddIns.AddIn.Assembly=Join-Path $target 'TitikRancang.Estimator.dll';$m.Save($tmp)
 if(Test-Path $manifest){[IO.File]::Replace($tmp,$manifest,$manifest+'.previous')}else{[IO.File]::Move($tmp,$manifest)}
 Write-Host "Pemasangan selesai. API terdeteksi: $version" -ForegroundColor Green
 Write-Host "Manifest: $manifest";Write-Host 'Buka Revit > Titik Rancang > Ruang kerja. Uji pertama: Proyek contoh, atau Model uji untuk menguji RVT nyata.'
}catch{Remove-Item -LiteralPath $target -Force -Recurse -ErrorAction SilentlyContinue;throw}finally{if(Test-Path $tmp){Remove-Item $tmp -Force}}
