$ErrorActionPreference='Stop'
try {
 $exe=(Get-ChildItem "$PSScriptRoot\*R2-Evaluasi.exe").FullName
 if((Get-FileHash $exe).Hash -ne (Get-Content "$PSScriptRoot\expected.sha256" -First 1)){throw 'Hash installer salah'}
 $dir="$env:LOCALAPPDATA\Programs\Titik Rancang Estimator Evaluasi"
 $manifest="$env:APPDATA\Autodesk\Revit\Addins\2027\TitikRancang.Estimator.Evaluasi.addin"
 if((Test-Path $dir) -or (Test-Path $manifest)){throw 'Lingkungan tidak bersih'}
 function Run-TestFile($f,$a) {
   $p=Start-Process $f -ArgumentList $a -PassThru -WindowStyle Hidden -Wait
   if($p.ExitCode -ne 0){throw "Gagal $f $($p.ExitCode)"}
 }
 foreach($type in 'desktop','full'){
  Run-TestFile $exe "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /TYPE=$type"
  if((Test-Path $manifest) -ne ($type -eq 'full')){throw 'Komponen salah'}
  if($type -eq 'full'){
   $dll=([xml](Get-Content $manifest -Raw)).RevitAddIns.AddIn.Assembly
   if(!(Test-Path -LiteralPath $dll)){throw 'DLL tidak tersedia'}
  }
  if(Get-ChildItem $dir -Filter *.tre3 -Recurse){throw 'Database internal terdeteksi'}
  $out="$env:TEMP\demo-$type.xlsx"
  Run-TestFile "$dir\tr_estimator.exe" ('--demo demo "'+$out+'"')
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $z=[IO.Compression.ZipFile]::OpenRead($out)
  try{if(!$z.GetEntry('xl/workbook.xml')){throw 'Ekspor Excel gagal'}}finally{$z.Dispose()}
  Run-TestFile "$dir\unins000.exe" '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART'
  if((Test-Path "$dir\tr_estimator.exe") -or (Test-Path $manifest)){throw 'Pencopotan gagal'}
  Write-Host "LULUS $type" -ForegroundColor Green
 }
} catch {Write-Host $_ -ForegroundColor Red}
Read-Host 'Tekan Enter untuk selesai'
