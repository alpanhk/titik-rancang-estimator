$ErrorActionPreference='Stop'
Set-Location (Resolve-Path "$PSScriptRoot\..")
$dest="$env:LOCALAPPDATA\Programs\Titik Rancang Studio"
if(Get-Process tr_studio,tr_estimator -ErrorAction SilentlyContinue){throw 'Active app'}
$iss=Get-Content studio/setup.iss -Raw
$iss.Replace('AppVersion=5.0.0','AppVersion=5.0.1').Replace('dist\Studio5','dist\Cetak-5.0.1').Replace('Studio-5-Setup','Studio-5.0.1-Setup') | Set-Content studio/setup.iss -Encoding utf8BOM
& "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" studio/setup.iss *> studio/setup51.log
if($LASTEXITCODE){Get-Content studio/setup51.log -Tail 6;throw 'installer'}
$exe=(Resolve-Path 'dist/Cetak-5.0.1/*Setup.exe').Path
$p=Start-Process $exe -ArgumentList '/VERYSILENT /NORESTART /SUPPRESSMSGBOXES' -WindowStyle Hidden -PassThru -Wait
if($p.ExitCode){throw $p.ExitCode}
foreach($f in 'tr_studio.exe','tr_estimator.exe'){
 if((Get-FileHash "target/release/$f").Hash -ne (Get-FileHash "$dest\$f").Hash){throw $f}
 "OK $f"
}
$dir=(Resolve-Path dist/Cetak-5.0.1).Path
$p=Start-Process "$dest\tr_estimator.exe" -ArgumentList "--export dist/4.0.0/Rumah-Latihan.tre3 uji/installed-print-$([guid]::NewGuid()).xlsx" -WindowStyle Hidden -Wait -PassThru
if($p.ExitCode){throw 'installed export'}
