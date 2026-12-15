$ErrorActionPreference='Stop'
Set-Location (Resolve-Path "$PSScriptRoot\..")
if (!(Select-String 'Finished' studio/rapi-build.log)){throw 'Belum selesai'}
& "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" studio/setup.iss *>studio/rapi-setup.log
if($LASTEXITCODE){Get-Content studio/rapi-setup.log -Tail 5;throw 'Build'}
$exe=(Resolve-Path "dist\Studio-5.4.1\*Setup.exe").Path
$inst=Start-Process $exe -ArgumentList '/VERYSILENT /NORESTART /SUPPRESSMSGBOXES' -PassThru -Wait -WindowStyle Hidden
if($inst.ExitCode){throw $inst.ExitCode}
$app="$env:LOCALAPPDATA\Programs\Titik Rancang Studio\5.4.1"
foreach($f in 'tr_studio.exe','tr_estimator.exe','data\ck.tre3','data\referensi.tre3'){
 $source=if($f.StartsWith("data")){Join-Path studio/seed (Split-Path $f -Leaf)}else{"target\release\$f"}
 if((Get-FileHash "$app\$f").Hash -ne (Get-FileHash $source).Hash){throw $f}
 "OK $f"
}
$manifest=([xml](Get-Content "$env:APPDATA\Autodesk\Revit\Addins\2027\TitikRancang.Estimator3.addin" -Raw)).RevitAddIns.AddIn.Assembly
if(!(Test-Path $manifest) -or !$manifest.StartsWith($app)){throw 'manifest'}
$manifest
py uji/test_cost.py "$app\tr_studio.exe" *>studio/cost-ui-test.log
Get-Content studio/cost-ui-test.log -Tail 18
