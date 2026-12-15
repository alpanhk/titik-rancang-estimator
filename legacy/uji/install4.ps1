$ErrorActionPreference='Stop'
$base=(Resolve-Path "$PSScriptRoot\..").Path
Set-Location $base
$app="$env:LOCALAPPDATA\Programs\Titik Rancang Estimator"
if(Get-Process tr_estimator -ErrorAction SilentlyContinue){throw 'Active'}
$prev=(Get-FileHash "$app\data\*.tre3").Hash
$p=Start-Process "$base\dist\Titik-Rancang-Estimator-4.0.0-Setup.exe" -ArgumentList '/VERYSILENT /NORESTART /SUPPRESSMSGBOXES /TYPE=full /TASKS=desktopicon' -WindowStyle Hidden -Wait -PassThru
if($p.ExitCode){throw $p.ExitCode}
$dll=([xml](Get-Content "$env:APPDATA\Autodesk\Revit\Addins\2027\TitikRancang.Estimator3.addin" -Raw)).RevitAddIns.AddIn.Assembly
$dll
foreach($pair in @(@("$app\tr_estimator.exe","target/release/tr_estimator.exe"),@($dll,"revit/dist/TitikRancang.Revit.dll"),@("$app\revit-4.0.0\TR-5D-Parameters.txt","revit/TR-5D-Parameters.txt"))){
 if((Get-FileHash $pair[0]).Hash -ne (Get-FileHash $pair[1]).Hash){throw $pair[0]}
 "OK $($pair[1])"
}
if(Compare-Object $prev (Get-FileHash "$app\data\*.tre3").Hash){throw "db"}
"Data OK"
foreach($cmd in @("--check dist/4.0.0/Rumah-Latihan.tre3 uji/installed4.json","--check data/referensi.tre3 uji/margo4.json")){
 $p=Start-Process "$app\tr_estimator.exe" -ArgumentList $cmd -WindowStyle Hidden -Wait -PassThru
 "Exit $($p.ExitCode)"
}
