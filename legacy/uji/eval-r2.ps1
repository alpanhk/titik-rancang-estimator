$ErrorActionPreference='Stop'
Set-Location (Resolve-Path "$PSScriptRoot\..")
$root="$env:LOCALAPPDATA\Programs\Titik Rancang Estimator"
$eval="$root Evaluasi"
$manifest="$env:APPDATA\Autodesk\Revit\Addins\2027\TitikRancang.Estimator3.addin"
$paths=@($manifest,"$root\tr_estimator.exe","$root\data\*.tre3","$root\revit-4.0.0\TitikRancang.Revit.dll")
$before=(Get-FileHash $paths).Hash
if(Test-Path $eval){throw "Previous eval"}
$exe=(Resolve-Path dist/4.0.0-r2/*R2-Evaluasi.exe).Path
function Test-SetupProcess($file,$params) {
 (Start-Process -FilePath $file -ArgumentList $params -PassThru -Wait -WindowStyle Hidden).ExitCode
}
$opt='/VERYSILENT /NORESTART /SUPPRESSMSGBOXES /TASKS="!desktopicon"'
$code=Test-SetupProcess $exe "$opt /TYPE=full /LOG=uji\blocked-r2.log"
if($code -eq 0 -or (Test-Path "$eval\tr_estimator.exe") -or !(Select-String 'Konektor Revit edisi lain' uji/blocked-r2.log -Quiet)){throw "conflict $code"}
"Conflict blocked $code"
if((Test-SetupProcess $exe "$opt /TYPE=desktop /LOG=uji\desktop-r2.log") -ne 0){throw 'desktop'}
if((Get-FileHash "$eval\tr_estimator.exe").Hash -ne (Get-FileHash 'target/release/tr_estimator.exe').Hash){throw "hash"}
if(Get-ChildItem $eval -Recurse -File -Include *.tre3,*.dll){throw "unexpected payload"}
if((Get-FileHash "$eval\THIRD-PARTY.zip").Hash -ne (Get-FileHash THIRD-PARTY.zip).Hash){throw "notice"}
"Desktop isolated" 
$out="uji/eval-$([Guid]::NewGuid().ToString('N')).xlsx"
if((Test-SetupProcess "$eval\tr_estimator.exe" "--demo demo $out") -ne 0){throw "demo"}
py -c "import openpyxl as x; b=x.load_workbook('$out',read_only=True);print(len(b.sheetnames));assert {'RAB','Sampul','ANAL PRINT','AHSP'}.issubset(b.sheetnames)"
if($LASTEXITCODE){throw "workbook"}
if((Test-SetupProcess "$eval\unins000.exe" '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART') -ne 0){throw "uninstall"}
if(Test-Path "$eval\tr_estimator.exe"){throw "remains"}
if(Compare-Object $before (Get-FileHash $paths).Hash){throw "integrity"}
"Uninstall OK. Main installation unchanged"
