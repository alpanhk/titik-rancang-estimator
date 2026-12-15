<#
.SYNOPSIS
  Runner QA regresi R10 lokal (repeatable, tanpa dependensi baru).
.DESCRIPTION
  Suite: Preflight, Unit, RustCore, Node, Web, Tauri, Revit, ExcelPrivate,
  Gates, Smoke, ReleaseEvidence. Status jujur: PASS / FAIL / SKIP / DRYRUN.
  SKIP tidak pernah ditampilkan sebagai PASS. ExcelPrivate bersifat opt-in
  terpisah dan menolak path dokumen pengguna (Documents/Desktop).
  Tanpa -DryRun, suite yang diminta benar-benar menjalankan perintahnya;
  siapkan folder target sendiri (CARGO_TARGET_DIR) - jangan menimpa target
  bersama tanpa mencatatnya. Lihat README.md di folder ini.
.EXAMPLE
  powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite Unit,Preflight -DryRun
  powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite RustCore,Node
  powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite ExcelPrivate -ExcelPrivateDir $RUN\fixtures-salinan
#>
[CmdletBinding()]
param(
    [string]$RepoRoot = '',
    [string]$OutputDir = '',
    [string[]]$Suite = @('Preflight', 'Unit'),
    [switch]$DryRun,
    [switch]$RequireAll,
    [string]$CargoTargetDir = '',
    [string]$ExcelPrivateDir = '',
    [string]$LampungXlsx = '',
    [string]$EstimatorExe = '',
    [string]$StudioExe = '',
    [string]$InstallerPath = '',
    [string]$RevitApiDir = '',
    [int]$Jobs = 2
)

$script:Results = @()
$script:OutDir = $OutputDir
$script:Dry = [bool]$DryRun

function Add-R10Result([string]$SuiteName, [string]$Name, [string]$Status, [string]$Detail) {
    $script:Results += [pscustomobject]@{ suite = $SuiteName; name = $Name; status = $Status; detail = $Detail }
    Write-Host ("{0} {1}/{2} {3}" -f $Status, $SuiteName, $Name, $Detail)
}

function Resolve-R10CargoTarget([string]$Root, [string]$Explicit) {
    if (-not [string]::IsNullOrWhiteSpace($Explicit)) { return [System.IO.Path]::GetFullPath($Explicit) }
    if (-not [string]::IsNullOrWhiteSpace($env:CARGO_TARGET_DIR)) { return $env:CARGO_TARGET_DIR }
    $parent = Split-Path -Parent $Root
    $grand  = Split-Path -Parent $parent
    if ($grand) {
        $shared = Join-Path $grand 'run\cargo'
        if (Test-Path -LiteralPath $shared) { return $shared }
    }
    return (Join-Path $Root 'target-qa')
}

function Get-R10ScanFiles([string]$Root) {
    $ext = @('.rs', '.ts', '.tsx', '.cs', '.ps1', '.toml', '.json')
    Get-ChildItem -LiteralPath $Root -Recurse -File -ErrorAction SilentlyContinue |
        Where-Object {
            ($ext -contains $_.Extension.ToLowerInvariant()) -and
            ($_.FullName -notmatch '\\(node_modules|obj|dist|\.git|qa-r10)\\') -and
            ($_.FullName -notmatch '\\target[^\\]*\\')
        }
}

function Find-HardcodedPath([string]$Root) {
    # Path absolut drive-letter di kode. Allowlist sempit: font Windows, API Revit
    # default, dan probe toolchain standar (ISCC/signtool di Program Files).
    # Path proyek/data privat TIDAK pernah allowlist.
    $allow = @('C:/Windows/Fonts/', 'C:/Windows"', 'C:\Windows\Fonts', 'C:\Windows"',
               'Program Files\Autodesk\Revit', 'Program Files/Autodesk/Revit',
               'Program Files\Inno Setup 6\ISCC.exe', 'Program Files (x86)\Inno Setup 6\ISCC.exe',
               'Windows Kits\10\bin')
    $hits = @()
    foreach ($f in (Get-R10ScanFiles $Root)) {
        $lines = @(Get-Content -LiteralPath $f.FullName -ErrorAction SilentlyContinue)
        # Literal di dalam modul #[cfg(test)] = data uji sintetis (INFO), bukan default produksi.
        $cfgIdx = -1
        for ($k = 0; $k -lt $lines.Count; $k++) { if ([string]$lines[$k] -match '#\[cfg\(test\)\]') { $cfgIdx = $k; break } }
        for ($i = 0; $i -lt $lines.Count; $i++) {
            $line = [string]$lines[$i]
            if ($line -match '(?<![A-Za-z0-9])[A-Za-z]:[\\/]') {
                $skip = $false
                foreach ($a in $allow) { if ($line.IndexOf($a, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) { $skip = $true } }
                if (-not $skip) {
                    $rel = $f.FullName.Substring($Root.Length).TrimStart('\')
                    $txt = $line.Trim(); if ($txt.Length -gt 120) { $txt = $txt.Substring(0, 120) }
                    $hits += [pscustomobject]@{ file = $rel; line = $i + 1; text = $txt; testOnly = ($cfgIdx -ge 0 -and $i -ge $cfgIdx) }
                }
            }
        }
    }
    return $hits
}

function Find-UserPayload([string]$Root) {
    # Berkas proyek/workbook di repo. Seed internal yang dikenal = INFO (allowlist).
    $allowRel = @('data\ck.tre3', 'data\referensi.tre3', 'studio\seed\ck.tre3', 'studio\seed\referensi.tre3')
    $hits = @()
    Get-ChildItem -LiteralPath $Root -Recurse -File -ErrorAction SilentlyContinue |
        Where-Object {
            ($_.Extension.ToLowerInvariant() -in @('.tre3', '.xlsx', '.xlsm', '.xls')) -and
            ($_.FullName -notmatch '\\(node_modules|obj|dist|\.git|qa-r10)\\') -and
            ($_.FullName -notmatch '\\target[^\\]*\\')
        } | ForEach-Object {
            $rel = $_.FullName.Substring($Root.Length).TrimStart('\')
            if ($allowRel -notcontains $rel) { $hits += $rel }
        }
    return $hits
}

function Find-IgnoredPrivateTests([string]$Root) {
    # Inventaris tes #[ignore] (memerlukan data privat) + nama fungsinya.
    $out = @()
    $files = @()
    $t = Join-Path $Root 'tests'; if (Test-Path -LiteralPath $t) { $files += Get-ChildItem -LiteralPath $t -Filter '*.rs' -File }
    $s = Join-Path $Root 'src';   if (Test-Path -LiteralPath $s) { $files += Get-ChildItem -LiteralPath $s -Recurse -Filter '*.rs' -File }
    foreach ($f in $files) {
        $lines = @(Get-Content -LiteralPath $f.FullName -ErrorAction SilentlyContinue)
        for ($i = 0; $i -lt $lines.Count; $i++) {
            $trimmed = ([string]$lines[$i]).TrimStart()
            if ($trimmed.StartsWith('//')) { continue }
            if ($trimmed -match '#\[ignore') {
                $fn = '?'; $why = ([string]$lines[$i]).Trim()
                for ($j = $i + 1; $j -lt [Math]::Min($i + 7, $lines.Count); $j++) {
                    if ([string]$lines[$j] -match 'fn\s+([A-Za-z0-9_]+)') { $fn = $Matches[1]; break }
                }
                $rel = $f.FullName.Substring($Root.Length).TrimStart('\')
                $out += [pscustomobject]@{ file = $rel; fn = $fn; why = $why }
            }
        }
    }
    return $out
}

function Get-R10Tool([string]$Name) {
    $cmd = Get-Command $Name -ErrorAction SilentlyContinue
    if (-not $cmd) { return [pscustomobject]@{ name = $Name; found = $false; version = '' } }
    $v = ''
    try { $v = ((& $Name --version 2>$null) | Select-Object -First 1) } catch { $v = '' }
    return [pscustomobject]@{ name = $Name; found = $true; version = [string]$v }
}

function Invoke-R10Step([string]$SuiteName, [string]$Name, [string]$Exe, [string[]]$ArgList,
                        [string]$WorkDir, [hashtable]$EnvSet, [string[]]$EnvRemove) {
    $cmdText = "$Exe $($ArgList -join ' ')"
    if ($script:Dry) {
        Add-R10Result $SuiteName $Name 'DRYRUN' "$cmdText (cwd=$WorkDir)"
        return 0
    }
    $logDir = Join-Path $script:OutDir 'logs'
    New-Item -ItemType Directory -Force -Path $logDir | Out-Null
    $log = Join-Path $logDir (($Name -replace '[^A-Za-z0-9_-]', '_') + '.log')
    $saved = @{}
    $touch = @()
    if ($EnvSet) { $touch += @($EnvSet.Keys) }
    if ($EnvRemove) { $touch += @($EnvRemove) }
    foreach ($k in $touch) { $saved[$k] = [Environment]::GetEnvironmentVariable($k) }
    if ($EnvSet) { foreach ($k in @($EnvSet.Keys)) { [Environment]::SetEnvironmentVariable($k, [string]$EnvSet[$k]) } }
    if ($EnvRemove) { foreach ($k in @($EnvRemove)) { [Environment]::SetEnvironmentVariable($k, $null) } }
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    Push-Location -LiteralPath $WorkDir
    $oldPref = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    try { & $Exe @ArgList *> $log; $code = $LASTEXITCODE } catch { Add-Content -LiteralPath $log -Value ($_ | Out-String) -Encoding utf8; $code = 1 }
    $ErrorActionPreference = $oldPref
    Pop-Location
    $sw.Stop()
    foreach ($k in @($saved.Keys)) { [Environment]::SetEnvironmentVariable($k, $saved[$k]) }
    if ($code -eq 0) { Add-R10Result $SuiteName $Name 'PASS' "exit=0 durasi=$([math]::Round($sw.Elapsed.TotalSeconds,1))s log=$log" }
    else { Add-R10Result $SuiteName $Name 'FAIL' "exit=$code log=$log" }
    return $code
}

function Get-R10CargoEnv([string]$Root) {
    return @{ CARGO_TARGET_DIR = (Resolve-R10CargoTarget $Root $CargoTargetDir);
              CARGO_BUILD_JOBS = [string]$Jobs; CARGO_PROFILE_DEV_DEBUG = '0'; CARGO_PROFILE_TEST_DEBUG = '0' }
}

function Suite-Preflight([string]$Root) {
    foreach ($t in @('cargo', 'node', 'dotnet')) {
        $tool = Get-R10Tool $t
        if ($tool.found) { Add-R10Result 'Preflight' "tool-$t" 'PASS' $tool.version }
        else { Add-R10Result 'Preflight' "tool-$t" 'SKIP' "$t tidak ditemukan di PATH" }
    }
    foreach ($req in @('Cargo.toml', 'Cargo.lock', 'studio\package-lock.json', 'studio\src-tauri\Cargo.toml')) {
        if (Test-Path -LiteralPath (Join-Path $Root $req)) { Add-R10Result 'Preflight' "ada-$req" 'PASS' $req }
        else { Add-R10Result 'Preflight' "ada-$req" 'FAIL' "$req tidak ditemukan" }
    }
    $tests = @(Get-ChildItem -LiteralPath (Join-Path $Root 'tests') -Filter '*.rs' -File -ErrorAction SilentlyContinue)
    Add-R10Result 'Preflight' 'inventaris-tests-rs' $(if ($tests.Count -gt 0) { 'PASS' } else { 'FAIL' }) "tests/*.rs = $($tests.Count)"
    $nodeDirs = @(Get-ChildItem -LiteralPath (Join-Path $Root 'uji') -Directory -ErrorAction SilentlyContinue |
        Where-Object { @(Get-ChildItem -LiteralPath $_.FullName -Filter '*.test.mjs' -File -ErrorAction SilentlyContinue).Count -gt 0 })
    Add-R10Result 'Preflight' 'inventaris-node' $(if ($nodeDirs.Count -gt 0) { 'PASS' } else { 'SKIP' }) "folder uji/*.test.mjs = $($nodeDirs.Count)"
    Add-R10Result 'Preflight' 'cargo-target' 'PASS' (Resolve-R10CargoTarget $Root $CargoTargetDir)
}

function Suite-Unit([string]$Root) {
    $fx = Join-Path $script:OutDir 'work\unit-repo'
    New-Item -ItemType Directory -Force -Path (Join-Path $fx 'tests') | Out-Null
    Set-Content -LiteralPath (Join-Path $fx 'tests\bad.rs') -Value 'let p = r"D:\Referensi\CONTOH-SINTETIS.xlsx";' -Encoding utf8
    Set-Content -LiteralPath (Join-Path $fx 'tests\good.rs') -Value 'let q = "relatif/aman.txt"; let f = "C:/Windows/Fonts/segoeui.ttf";' -Encoding utf8
    Set-Content -LiteralPath (Join-Path $fx 'tests\cfgtest.rs') -Value "#[cfg(test)]`nmod tests { fn x() { let p = r`"C:\QA\SINTETIS.tre3`"; } }" -Encoding utf8
    Set-Content -LiteralPath (Join-Path $fx 'tests\ignored.rs') -Value "#[ignore = `"Requires private Excel references`"]`nfn contoh_privat() {}`n" -Encoding utf8
    Set-Content -LiteralPath (Join-Path $fx 'payload-sintetis.xlsx') -Value 'SINTETIS-BUKAN-DATA-PENGGUNA' -Encoding utf8
    $hard = @(Find-HardcodedPath $fx)
    $hardProd = @($hard | Where-Object { -not $_.testOnly })
    Add-R10Result 'Unit' 'hardcoded-terdeteksi' $(if ($hardProd.Count -ge 1) { 'PASS' } else { 'FAIL' }) "hits=$($hardProd.Count) files=$(($hardProd | ForEach-Object { $_.file }) -join ',')"
    Add-R10Result 'Unit' 'path-relatif-dan-allowlist-bersih' $(if ($hardProd.Count -eq 1) { 'PASS' } else { 'FAIL' }) 'good.rs + font allowlist tidak boleh kena'
    Add-R10Result 'Unit' 'hardcoded-cfgtest-info' $(if (@($hard | Where-Object { $_.testOnly }).Count -eq 1) { 'PASS' } else { 'FAIL' }) 'literal absolut dalam #[cfg(test)] terklasifikasi INFO'
    $pay = @(Find-UserPayload $fx)
    Add-R10Result 'Unit' 'payload-terdeteksi' $(if ($pay.Count -ge 1) { 'PASS' } else { 'FAIL' }) "hits=$($pay.Count) $($pay -join ',')"
    $ign = @(Find-IgnoredPrivateTests $fx)
    Add-R10Result 'Unit' 'ignored-privat-terdeteksi' $(if ($ign.Count -eq 1 -and $ign[0].fn -eq 'contoh_privat') { 'PASS' } else { 'FAIL' }) "hits=$($ign.Count)"
    $expl = Join-Path $script:OutDir 'work\target-eksplisit'
    Add-R10Result 'Unit' 'cargo-target-eksplisit' $(if ((Resolve-R10CargoTarget $fx $expl) -eq $expl) { 'PASS' } else { 'FAIL' }) $expl
}

function Suite-RustCore([string]$Root) {
    $tool = Get-R10Tool 'cargo'
    if (-not $tool.found) { Add-R10Result 'RustCore' 'cargo' 'SKIP' 'cargo tidak ditemukan'; return }
    $envSet = Get-R10CargoEnv $Root
    $rm = @('ESTIMATOR_REFERENCE_DIR', 'LAMPUNG_XLSX')
    # Opt-in LAMPUNG_XLSX: hanya salinan read-only di folder kerja. Path
    # Documents/Desktop ditolak; tanpa opt-in tes lampung (#[ignore]) tidak
    # dijalankan dan dicatat SKIP jujur.
    $lampFull = ''; $lampOk = $false
    if (-not [string]::IsNullOrWhiteSpace($LampungXlsx)) {
        $lampFull = [System.IO.Path]::GetFullPath($LampungXlsx)
        if ($lampFull -match '\\(Documents|Desktop)\\') {
            Add-R10Result 'RustCore' 'lampung-opt-in' 'FAIL' 'tolak: path menyerupai Documents/Desktop; tunjukkan salinan read-only di folder kerja'
        } elseif (-not (Test-Path -LiteralPath $lampFull)) {
            Add-R10Result 'RustCore' 'lampung-opt-in' 'FAIL' "tolak: berkas opt-in tidak ditemukan ($lampFull)"
        } else { $lampOk = $true }
    }
    Invoke-R10Step 'RustCore' 'cargo-lib' 'cargo' @('test', '--offline', '--locked', '--lib') $Root $envSet $rm | Out-Null
    foreach ($t in (Get-ChildItem -LiteralPath (Join-Path $Root 'tests') -Filter '*.rs' -File -ErrorAction SilentlyContinue)) {
        if ($t.BaseName -eq 'lampung') {
            if ($lampOk) {
                $envLamp = @{}; foreach ($k in @($envSet.Keys)) { $envLamp[$k] = $envSet[$k] }
                $envLamp['LAMPUNG_XLSX'] = $lampFull
                Invoke-R10Step 'RustCore' 'cargo-test-lampung' 'cargo' @('test', '--offline', '--locked', '--test', 'lampung', '--', '--ignored') $Root $envLamp @('ESTIMATOR_REFERENCE_DIR') | Out-Null
            } else {
                Invoke-R10Step 'RustCore' 'cargo-test-lampung' 'cargo' @('test', '--offline', '--locked', '--test', 'lampung') $Root $envSet $rm | Out-Null
                Add-R10Result 'RustCore' 'lampung-opt-in' 'SKIP' 'tes lampung #[ignore] tidak dijalankan; opt-in: -LampungXlsx <salinan.xlsx>'
            }
        } else {
            Invoke-R10Step 'RustCore' "cargo-test-$($t.BaseName)" 'cargo' @('test', '--offline', '--locked', '--test', $t.BaseName) $Root $envSet $rm | Out-Null
        }
    }
    Add-R10Result 'RustCore' 'catatan-privat' 'SKIP' 'tanpa --include-ignored; tes #[ignore] privat tidak dijalankan di suite ini'
}

function Suite-Node([string]$Root) {
    $tool = Get-R10Tool 'node'
    if (-not $tool.found) { Add-R10Result 'Node' 'node' 'SKIP' 'node tidak ditemukan'; return }
    $dirs = Get-ChildItem -LiteralPath (Join-Path $Root 'uji') -Directory -ErrorAction SilentlyContinue | Sort-Object Name
    foreach ($d in $dirs) {
        $files = @(Get-ChildItem -LiteralPath $d.FullName -Filter '*.test.mjs' -File -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
        if ($files.Count -gt 0) {
            Invoke-R10Step 'Node' "node-$($d.Name)" 'node' (@('--experimental-strip-types', '--test') + $files) $Root @{} @() | Out-Null
        }
    }
}

function Suite-Web([string]$Root) {
    $out = Join-Path $script:OutDir 'web-dist'
    $vite = Join-Path $Root 'studio\node_modules\vite\bin\vite.js'
    if (Get-Command 'npm' -ErrorAction SilentlyContinue) {
        Invoke-R10Step 'Web' 'web-build' 'npm' @('--prefix', 'studio', 'run', 'build', '--', '--outDir', $out) $Root @{} @() | Out-Null
    } elseif (Test-Path -LiteralPath $vite) {
        Invoke-R10Step 'Web' 'web-build-vite-langsung' 'node' @($vite, 'build', '--outDir', $out) (Join-Path $Root 'studio') @{} @() | Out-Null
    } else { Add-R10Result 'Web' 'web-build' 'SKIP' 'npm dan vite lokal tidak ditemukan' }
}

function Suite-Tauri([string]$Root) {
    $tool = Get-R10Tool 'cargo'
    $manifest = Join-Path $Root 'studio\src-tauri\Cargo.toml'
    if (-not $tool.found) { Add-R10Result 'Tauri' 'cargo' 'SKIP' 'cargo tidak ditemukan'; return }
    if (-not (Test-Path -LiteralPath $manifest)) { Add-R10Result 'Tauri' 'manifest' 'SKIP' 'studio/src-tauri/Cargo.toml tidak ada'; return }
    Invoke-R10Step 'Tauri' 'cargo-tauri-test' 'cargo' @('test', '--offline', '--locked', '--manifest-path', $manifest) $Root (Get-R10CargoEnv $Root) @('ESTIMATOR_REFERENCE_DIR') | Out-Null
}

function Suite-Revit([string]$Root) {
    $tool = Get-R10Tool 'dotnet'
    if (-not $tool.found) { Add-R10Result 'Revit' 'dotnet' 'SKIP' 'dotnet SDK tidak ditemukan'; return }
    $apiDir = $RevitApiDir; if ([string]::IsNullOrWhiteSpace($apiDir)) { $apiDir = 'C:\Program Files\Autodesk\Revit 2027' }
    if (-not (Test-Path -LiteralPath $apiDir)) { Add-R10Result 'Revit' 'revit-api' 'SKIP' "API Revit tidak ditemukan: $apiDir"; return }
    $proj = Join-Path $Root 'revit\TitikRancang.Revit.csproj'
    $args = @('build', $proj, '-c', 'Release')
    if (-not [string]::IsNullOrWhiteSpace($RevitApiDir)) { $args += "-p:RevitApiDir=$RevitApiDir" }
    Invoke-R10Step 'Revit' 'dotnet-build' 'dotnet' $args $Root @{} @() | Out-Null
    $verify = Join-Path $Root 'revit\tests\Verify.csproj'
    if (Test-Path -LiteralPath $verify) {
        Invoke-R10Step 'Revit' 'dotnet-verify' 'dotnet' @('run', '--project', $verify, '-c', 'Release') $Root @{} @() | Out-Null
    } else { Add-R10Result 'Revit' 'dotnet-verify' 'SKIP' 'revit/tests/Verify.csproj tidak ada di salinan ini' }
}

function Suite-ExcelPrivate([string]$Root) {
    if ([string]::IsNullOrWhiteSpace($ExcelPrivateDir)) {
        Add-R10Result 'ExcelPrivate' 'opt-in' 'SKIP' 'belum diberikan -ExcelPrivateDir (opt-in; jangan arahkan ke dokumen asli pengguna)'
        return
    }
    $full = [System.IO.Path]::GetFullPath($ExcelPrivateDir)
    if ($full -match '\\(Documents|Desktop)\\') {
        Add-R10Result 'ExcelPrivate' 'tolak-path-pengguna' 'FAIL' 'path menyerupai folder pengguna; tunjukkan salinan/sintetis di folder kerja'
        return
    }
    if (-not (Test-Path -LiteralPath $full)) { Add-R10Result 'ExcelPrivate' 'direktori' 'FAIL' "tidak ditemukan: $full"; return }
    $xlsx = @(Get-ChildItem -LiteralPath $full -Filter '*.xlsx' -File -ErrorAction SilentlyContinue)
    if ($xlsx.Count -eq 0) { Add-R10Result 'ExcelPrivate' 'direktori' 'FAIL' 'tidak ada .xlsx salinan di direktori'; return }
    $envSet = Get-R10CargoEnv $Root; $envSet['ESTIMATOR_REFERENCE_DIR'] = $full
    Invoke-R10Step 'ExcelPrivate' 'cargo-lib-include-ignored' 'cargo' @('test', '--offline', '--locked', '--lib', '--', '--include-ignored') $Root $envSet @() | Out-Null
}

function Suite-Gates([string]$Root) {
    $hard = @(Find-HardcodedPath $Root)
    $hardProd = @($hard | Where-Object { -not $_.testOnly })
    $hardInfo = @($hard | Where-Object { $_.testOnly })
    if ($hardProd.Count -eq 0) { Add-R10Result 'Gates' 'hardcoded-path' 'PASS' "tidak ada path absolut produksi non-allowlist (info cfg(test)=$($hardInfo.Count))" }
    else { Add-R10Result 'Gates' 'hardcoded-path' 'FAIL' "$(($hardProd | ForEach-Object { "$($_.file):$($_.line)" }) -join '; ') (info cfg(test)=$($hardInfo.Count))" }
    $pay = @(Find-UserPayload $Root)
    if ($pay.Count -eq 0) { Add-R10Result 'Gates' 'payload-pengguna' 'PASS' 'tidak ada payload di luar allowlist seed internal' }
    else { Add-R10Result 'Gates' 'payload-pengguna' 'FAIL' ($pay -join '; ') }
    # Red flag data pemilik: semantik SALIN/SUMBER 'contoh' di skrip installer
    # (Copy-Item / Source: sebaris), atau folder contoh/ berisi berkas di repo.
    # Penyebutan protektif ("dilarang", "WHITELIST_FAIL") bukan temuan.
    $packDir = Join-Path $Root 'packaging'; $packHits = @()
    if (Test-Path -LiteralPath $packDir) {
        foreach ($pf in (Get-ChildItem -LiteralPath $packDir -File -ErrorAction SilentlyContinue)) {
            $ln = 0
            foreach ($pl in @(Get-Content -LiteralPath $pf.FullName -ErrorAction SilentlyContinue)) {
                $ln++
                $t = [string]$pl
                if (($t -match 'contoh') -and ($t -match '(?i)copy-item|source\s*:')) { $packHits += "$($pf.Name):$ln" }
            }
        }
    }
    if ($packHits.Count -eq 0) { Add-R10Result 'Gates' 'contoh-di-skrip-installer' 'PASS' 'tidak ada salin/sumber contoh di packaging/ (penyebutan protektif diabaikan)' }
    else { Add-R10Result 'Gates' 'contoh-di-skrip-installer' 'FAIL' "salin/sumber contoh di: $($packHits -join ', ')" }
    $contohDir = Join-Path $Root 'contoh'
    $nContoh = 0
    if (Test-Path -LiteralPath $contohDir) { $nContoh = @(Get-ChildItem -LiteralPath $contohDir -Recurse -File -ErrorAction SilentlyContinue).Count }
    if ($nContoh -eq 0) { Add-R10Result 'Gates' 'folder-contoh-di-repo' 'PASS' 'tidak ada folder contoh/ berisi berkas di repo' }
    else { Add-R10Result 'Gates' 'folder-contoh-di-repo' 'FAIL' "folder contoh/ di repo berisi $nContoh berkas (data pemilik dilarang masuk repo/installer)" }
    $ign = @(Find-IgnoredPrivateTests $Root)
    Add-R10Result 'Gates' 'ignored-privat-terinventaris' 'PASS' "jumlah=$($ign.Count) $(($ign | ForEach-Object { $_.fn }) -join ',')"
    foreach ($req in @('Cargo.lock', 'studio\package-lock.json')) {
        Add-R10Result 'Gates' "lock-$req" $(if (Test-Path -LiteralPath (Join-Path $Root $req)) { 'PASS' } else { 'FAIL' }) $req
    }
    if (-not [string]::IsNullOrWhiteSpace($env:ESTIMATOR_REFERENCE_DIR)) {
        Add-R10Result 'Gates' 'env-privat-di-proses' 'SKIP' 'ESTIMATOR_REFERENCE_DIR ter-set di proses pemanggil; suite default melepasnya untuk anak proses'
    }
}

function Find-R10Exe([string]$Root, [string]$Explicit, [string[]]$Candidates) {
    if (-not [string]::IsNullOrWhiteSpace($Explicit)) { if (Test-Path -LiteralPath $Explicit) { return $Explicit } else { return $null } }
    foreach ($c in $Candidates) { if (Test-Path -LiteralPath $c) { return $c } }
    return $null
}

function Suite-Smoke([string]$Root) {
    $target = Resolve-R10CargoTarget $Root $CargoTargetDir
    $exe = Find-R10Exe $Root $EstimatorExe @((Join-Path $target 'release\tr_estimator.exe'), (Join-Path $target 'debug\tr_estimator.exe'))
    if ($null -eq $exe) { Add-R10Result 'Smoke' 'tr_estimator' 'SKIP' 'biner belum dibangun/ditemukan (tidak dibuat oleh suite ini)' }
    else {
        $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
        $outX = Join-Path $script:OutDir "work\smoke-demo-$stamp.xlsx"
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $outX) | Out-Null
        $envSet = @{ LOCALAPPDATA = (Join-Path $script:OutDir 'profile-smoke') }
        $code = Invoke-R10Step 'Smoke' 'estimator-demo' $exe @('--demo', 'input-diabaikan', $outX) $Root $envSet @()
        $ok = ($code -eq 0) -and (Test-Path -LiteralPath $outX) -and ((Get-Item -LiteralPath $outX).Length -gt 0)
        if (-not $script:Dry) {
            if ($ok) { Add-R10Result 'Smoke' 'estimator-demo-hasil' 'PASS' "demo xlsx terbentuk: $outX" }
            else { Add-R10Result 'Smoke' 'estimator-demo-hasil' 'FAIL' 'demo tidak menghasilkan berkas' }
        }
    }
    $sexe = Find-R10Exe $Root $StudioExe @((Join-Path $target 'release\tr_studio.exe'), (Join-Path $target 'debug\tr_studio.exe'))
    if ($null -eq $sexe) { Add-R10Result 'Smoke' 'tr_studio' 'SKIP' 'biner Studio belum dibangun/ditemukan; GUI tidak diluncurkan oleh smoke' }
    else {
        $vi = (Get-Item -LiteralPath $sexe).VersionInfo
        Add-R10Result 'Smoke' 'tr_studio' 'PASS' "size=$((Get-Item -LiteralPath $sexe).Length) version=$($vi.ProductVersion)"
    }
}

function Suite-ReleaseEvidence([string]$Root) {
    $target = Resolve-R10CargoTarget $Root $CargoTargetDir
    $targets = @()
    foreach ($e in @($EstimatorExe, $StudioExe, $InstallerPath)) { if (-not [string]::IsNullOrWhiteSpace($e)) { $targets += $e } }
    if ($targets.Count -eq 0) {
        foreach ($c in @((Join-Path $target 'release\tr_estimator.exe'), (Join-Path $target 'release\tr_studio.exe'))) {
            if (Test-Path -LiteralPath $c) { $targets += $c }
        }
    }
    if ($targets.Count -eq 0) { Add-R10Result 'ReleaseEvidence' 'artefak' 'SKIP' 'tidak ada artefak rilis untuk diperiksa sertifikatnya' }
    foreach ($t in $targets) {
        if (-not (Test-Path -LiteralPath $t)) { Add-R10Result 'ReleaseEvidence' "sig-$t" 'FAIL' 'artefak tidak ditemukan'; continue }
        $sig = Get-AuthenticodeSignature -LiteralPath $t -ErrorAction SilentlyContinue
        $st = if ($sig) { [string]$sig.Status } else { 'TidakDiperiksa' }
        if ($st -eq 'Valid') { Add-R10Result 'ReleaseEvidence' "sig-$t" 'PASS' "signature Valid ($t)" }
        else { Add-R10Result 'ReleaseEvidence' "sig-$t" 'FAIL' "signature=$st ($t) - blocker rilis publik" }
    }
    $iss = @(Join-Path $Root 'setup.iss'; Join-Path $Root 'studio\setup.iss'; Join-Path $Root 'packaging\studio-r10.iss') | Where-Object { Test-Path -LiteralPath $_ }
    if ($iss.Count -gt 0) { Add-R10Result 'ReleaseEvidence' 'installer-script' 'PASS' ($iss[0]) }
    else { Add-R10Result 'ReleaseEvidence' 'installer-script' 'SKIP' 'setup.iss tidak ditemukan di repo (installer belum terbukti)' }
}

function Invoke-R10Main {
    $ErrorActionPreference = 'Continue'
    if (Get-Variable -Name PSNativeCommandUseErrorActionPreference -ErrorAction SilentlyContinue) {
        $PSNativeCommandUseErrorActionPreference = $false
    }
    $root = $RepoRoot
    if ([string]::IsNullOrWhiteSpace($root)) { $root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path }
    else { $root = (Resolve-Path -LiteralPath $root).Path }
    if ([string]::IsNullOrWhiteSpace($script:OutDir)) {
        $script:OutDir = Join-Path $root ('qa-r10\output\' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
    } else { $script:OutDir = [System.IO.Path]::GetFullPath($script:OutDir) }
    New-Item -ItemType Directory -Force -Path $script:OutDir | Out-Null
    $wanted = @()
    foreach ($s in $Suite) { $wanted += ($s -split ',') }
    $map = @{
        'Preflight' = { Suite-Preflight $root }; 'Unit' = { Suite-Unit $root }
        'RustCore' = { Suite-RustCore $root }; 'Node' = { Suite-Node $root }
        'Web' = { Suite-Web $root }; 'Tauri' = { Suite-Tauri $root }
        'Revit' = { Suite-Revit $root }; 'ExcelPrivate' = { Suite-ExcelPrivate $root }
        'Gates' = { Suite-Gates $root }; 'Smoke' = { Suite-Smoke $root }
        'ReleaseEvidence' = { Suite-ReleaseEvidence $root }
    }
    foreach ($name in $wanted) {
        $key = ($name.Trim())
        if ($map.ContainsKey($key)) { & $map[$key] }
        else { Add-R10Result $key 'tidak-dikenal' 'FAIL' "suite tidak dikenal: $key" }
    }
    $summary = [pscustomobject]@{
        repo = $root; output = $script:OutDir; dryRun = $script:Dry; requireAll = [bool]$RequireAll
        generated = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'); hasil = $script:Results
    }
    $summary | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $script:OutDir 'hasil.json') -Encoding utf8
    $lines = @($script:Results | ForEach-Object { "{0} {1}/{2} {3}" -f $_.status, $_.suite, $_.name, $_.detail })
    Set-Content -LiteralPath (Join-Path $script:OutDir 'ringkasan.txt') -Value $lines -Encoding utf8
    $nFail = @($script:Results | Where-Object { $_.status -eq 'FAIL' }).Count
    $nSkip = @($script:Results | Where-Object { $_.status -eq 'SKIP' }).Count
    $nPass = @($script:Results | Where-Object { $_.status -eq 'PASS' }).Count
    Write-Host "RINGKASAN pass=$nPass fail=$nFail skip=$nSkip dry=$script:Dry output=$script:OutDir"
    if ($nFail -gt 0) { return 1 }
    if ($RequireAll -and $nSkip -gt 0) { Write-Host 'SKIP ada dan -RequireAll: exit 2'; return 2 }
    return 0
}

if ($MyInvocation.InvocationName -ne '.') {
    $exitCode = Invoke-R10Main
    exit $exitCode
}
