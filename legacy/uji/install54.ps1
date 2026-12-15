$ErrorActionPreference='Stop'
Set-Location (Resolve-Path "$PSScriptRoot\..")
$dir="$base\dist\Studio-5.3.0"
& "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" studio/setup.iss *> studio/setup54.log
if($LASTEXITCODE){Get-Content studio/setup54.log -Tail 5;throw 'Build'}
$exe=(Resolve-Path "$dir\*Setup.exe").Path
$before=(Get-FileHash data/*.tre3).Hash
$inst=Start-Process $exe -ArgumentList '/VERYSILENT /NORESTART /SUPPRESSMSGBOXES' -PassThru -Wait -WindowStyle Hidden
if($inst.ExitCode){throw $inst.ExitCode}
$app="$env:LOCALAPPDATA\Programs\Titik Rancang Studio\5.3.0"
foreach($f in 'tr_studio.exe','tr_estimator.exe','data\ck.tre3','data\referensi.tre3'){
 $source=if($f.StartsWith("data")){Join-Path studio/seed (Split-Path $f -Leaf)}else{"target\release\$f"};if((Get-FileHash "$app\$f").Hash -ne (Get-FileHash $source).Hash){throw $f}
 "OK $f"
}
if(Compare-Object $before (Get-FileHash data/*.tre3).Hash){throw 'db'}
$manifest=([xml](Get-Content "$env:APPDATA\Autodesk\Revit\Addins\2027\TitikRancang.Estimator3.addin" -Raw)).RevitAddIns.AddIn.Assembly
if(!(Test-Path $manifest)){throw 'manifest'}
$manifest
py uji/test54.py "$app\tr_studio.exe" *> studio/installed54.log
Get-Content studio/installed54.log -Tail 7
if($LASTEXITCODE){throw 'test'}
Copy-Item studio/MASTER.md,studio/installed54.log,studio/test52.log,uji/suplemen53.png,uji/search54.png,uji/Padanan-kata.txt $dir


