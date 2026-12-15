[CmdletBinding()]
param([ValidatePattern('^[a-fA-F0-9]{40}$')][string]$Thumbprint,[uri]$TimestampUrl,[switch]$Machine,[switch]$CheckOnly)
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
 $tool=(Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\signtool.exe"|Sort-Object FullName -Descending|Select-Object -First 1).FullName
 $cc="$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
 foreach($file in @($tool,$cc,'setup.iss','target\release\tr_estimator.exe','revit\dist\TitikRancang.Revit.dll','THIRD-PARTY.zip')){
   if(!$file -or !(Test-Path -LiteralPath $file)){throw "Berkas tidak ditemukan $file"}
 }
 $store=if($Machine){'LocalMachine'}else{'CurrentUser'}
 $certs=@(Get-ChildItem "Cert:\$store\My" -CodeSigningCert | Where-Object {$_.HasPrivateKey -and $_.NotAfter -gt (Get-Date) -and $_.NotBefore -le (Get-Date)})
 if($CheckOnly){"SignTool $tool";"Sertifikat aktif di $store = $($certs.Count)";return}
 if(!$Thumbprint -or !($certs.Thumbprint -contains $Thumbprint)){throw 'Sertifikat penandatanganan tidak tersedia.'}
 if(!$TimestampUrl -or $TimestampUrl.Scheme -ne 'https' -or $TimestampUrl.UserInfo -or $TimestampUrl.AbsoluteUri -notmatch '^https://[a-zA-Z0-9./:_-]+$'){throw 'Gunakan URL HTTPS layanan timestamp RFC 3161.'}
 $stage=(New-Item -ItemType Directory -Path "dist\signed-$([guid]::NewGuid().ToString('N'))").FullName
 $flags=@('sign','/fd','SHA256','/sha1',$Thumbprint,'/tr',$TimestampUrl.AbsoluteUri,'/td','SHA256')
 if($Machine){$flags+='/sm'}
 function Confirm-ReleaseFile($file){
   & $tool verify /pa /tw $file
   if($LASTEXITCODE -ne 0){throw "Verifikasi gagal $file"}
   $sig=Get-AuthenticodeSignature -FilePath $file
   if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Thumbprint -ne $Thumbprint -or !$sig.TimeStamperCertificate){throw "Tanda tangan tidak cocok $file"}
 }
 foreach($source in 'target\release\tr_estimator.exe','revit\dist\TitikRancang.Revit.dll'){
   $f=(Copy-Item -LiteralPath $source -Destination $stage -PassThru).FullName
   & $tool @flags $f
   if($LASTEXITCODE -ne 0){throw 'Penandatanganan gagal'}
   Confirm-ReleaseFile $f
 }
 $sign='/STRSign=$q'+$tool+'$q '+($flags -join ' ')+' $f'
 foreach($type in 'Evaluasi','Internal'){
   & $cc "/D$type" '/DSignedRelease' "/DSignedDir=$stage" "/O$stage" $sign 'setup.iss'
   if($LASTEXITCODE -ne 0){throw "Gagal mengemas $type"}
 }
 $packages=@(Get-ChildItem $stage -Filter 'Titik-Rancang-*.exe')
 if($packages.Count -ne 2){throw 'Paket belum lengkap'}
 foreach($pkg in $packages){Confirm-ReleaseFile $pkg.FullName}
 "Terverifikasi $stage"
}finally{Pop-Location}
