$ErrorActionPreference='Stop'
$root='C:\Users\REIN\AppData\Local\Programs\Titik Rancang Studio'
$old=Join-Path $root '5.4.0'
$archive='C:\Users\REIN\AppData\Local\TitikRancang\Migrasi-550\Nonaktif\5.4.0'
foreach($id in 21340,14104){
 $proc=Get-Process -Id $id -ErrorAction SilentlyContinue
 if($proc -and ($proc.Path -in @("$old\tr_studio.exe","C:\Program Files\Autodesk\Revit 2027\Revit.exe"))){$proc.WaitForExit()}
}
if(!(Test-Path -LiteralPath "$root\5.5.0\tr_studio.exe") -or (Test-Path -LiteralPath $archive)){exit}
if((Get-Item -LiteralPath $old).LinkType -or (Resolve-Path -LiteralPath $old).Path -ne 'C:\Users\REIN\AppData\Local\Programs\Titik Rancang Studio\5.4.0'){exit}
if(Get-Process tr_studio,tr_estimator -ErrorAction SilentlyContinue|Where-Object {$_.Path -like "$old\*"}){exit}
Move-Item -LiteralPath $old -Destination $archive
