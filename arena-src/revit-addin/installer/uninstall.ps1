#requires -Version 5.1
$ErrorActionPreference='Stop'
if(Get-Process -Name Revit -ErrorAction SilentlyContinue){throw 'Tutup Revit sebelum mencopot add-in.'}
$manifest=Join-Path $env:APPDATA 'Autodesk\Revit\Addins\2027\TitikRancang.Estimator.addin'
if(Test-Path -LiteralPath $manifest){Remove-Item -LiteralPath $manifest -Force}
$base=Join-Path $env:LOCALAPPDATA 'TitikRancang\Estimator\2027'
if(Test-Path -LiteralPath $base){
 foreach($version in (Get-ChildItem -LiteralPath $base -Directory -Filter '2.0.0-*')){
  $inventory=Join-Path $version.FullName 'installed-files.json'
  if(-not(Test-Path -LiteralPath $inventory)){continue}
  $entries=Get-Content -Raw $inventory|ConvertFrom-Json
  foreach($entry in $entries.PSObject.Properties){
   if($entry.Name -ne [IO.Path]::GetFileName($entry.Name) -or $entry.Name -notmatch '\.(dll|json)$'){continue}
   $file=Join-Path $version.FullName $entry.Name
   if(Test-Path -LiteralPath $file){Remove-Item -LiteralPath $file -Force}
  }
  Remove-Item -LiteralPath $inventory -Force
  if(@(Get-ChildItem -LiteralPath $version.FullName -Force).Count -eq 0){Remove-Item -LiteralPath $version.FullName}
 }
}
Write-Host 'Add-in dicopot. Berkas .tre, RVT, cadangan, dan laporan tidak dihapus.'
