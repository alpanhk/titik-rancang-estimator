$ErrorActionPreference='Stop'
$exe="$env:WINDIR\System32\WindowsSandbox.exe"
if(!(Test-Path $exe)){throw 'Windows Sandbox tidak tersedia'}
$src=[Security.SecurityElement]::Escape((Resolve-Path "$PSScriptRoot\Payload").Path)
$config=Join-Path $PSScriptRoot ("TR-"+[guid]::NewGuid().ToString('N')+".wsb")
@"
<Configuration>
<Networking>Disable</Networking>
<ClipboardRedirection>Disable</ClipboardRedirection>
<MappedFolders><MappedFolder><HostFolder>$src</HostFolder><SandboxFolder>C:\TR</SandboxFolder><ReadOnly>true</ReadOnly></MappedFolder></MappedFolders>
<LogonCommand><Command>powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File C:\TR\Sandbox-Test.ps1</Command></LogonCommand>
</Configuration>
"@ | Set-Content $config -Encoding UTF8
Write-Host "Buka berkas $config"
