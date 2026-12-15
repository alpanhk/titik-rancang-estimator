; Titik Rancang Studio - installer kandidat R17 R17 (per-user, offline, berdampingan)
; ====================================================================================
; Turunan sadar template R10 (QaMode dipertahankan). Template R9 (TITIK RANCANG Studio R6-R17). Ini BUKAN installer produk final:
; kompilasi produksi hanya pada mandat build/sign beriktnya dengan staging resmi
; P\stage\Studio. Pada mandat ini skrip hanya diuji kompilasi dengan payload
; sintetik di P\kerja\R9-Installer (mode QaMode=1, AppId & folder QA terpisah).
;
; Kontrak staging FINAL (whitelist eksplisit, ditegakkan compile.ps1):
;   wajib : tr_studio.exe, tr_estimator.exe (sebelahan di root staging)
;           NOTICE.txt (root -> {app}\docs)
;           Notices\SBOM.cdx.json, Notices\THIRD-PARTY-LICENSES.txt (-> {app}\docs\Notices)
;   boleh : Panduan.md (root -> {app}\docs, opsional)
; DILARANG ikut: contoh/master/data user (.tre3/.xlsx/.rvt/.sqlite/.json lain),
; seed privat, node_modules, target/obj, hasil uji, symlink/junction apa pun.
; Add-in Revit adalah paket terpisah dan SENGAJA tidak dipasang otomatis.
; Alur upgrade RC aman: AppId sama dengan RC terpasang (Inno mencopot versi
; tercatat itu saat pasang), AppId berbeda dari Studio lama (bersampingan);
; CloseApplications menutup berkas R17 yang dipakai, data .tre3 user berada di
; folder pilihan user (bukan {app}) sehingga tidak ikut terhapus.
;
; Sifat: per-user (lowest), tanpa admin, tanpa unduhan (no auto-start, no [Run]),
; cek prasyarat WebView2 + VC++ v14 secara offline dan berhenti bila absen.
; Uninstall aman: hanya berkas tercatat Inno yang dihapus (default Inno);
; tidak ada [UninstallDelete] rekursif dan tidak ada [Registry] aplikasi.
; Shortcut lama & registri lama tidak disentuh: AppId R17 berbeda dari instalasi
; lama (teramati: key HKCU {...748F45B2...}_is1 di
; %LOCALAPPDATA%\Programs\Titik Rancang Studio) dan folder default berbeda.

#define MyAppName "Titik Rancang Studio"
#define MyAppVersion "5.6.0"
#define R17Label "R17"
#ifndef StageDir
  #define StageDir "..\stage\Studio"
#endif
#ifndef OutputDir
  #define OutputDir "Output"
#endif
#ifndef QaMode
  #define QaMode "0"
#endif
#ifndef QaRoot
  #define QaRoot ""
#endif

[Setup]
#if QaMode == "1"
AppId={{E14B21C7-9D2F-4A83-B5E6-17C0A5E17002}
#else
AppId={{E14B21C7-9D2F-4A83-B5E6-17C0A5E17001}
#endif
AppName={#MyAppName} {#R17Label}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion} {#R17Label} (kandidat R17)
AppPublisher={#MyAppName}
AppComments=Installer kandidat R17 per-user, offline, berdampingan dengan instalasi lama. Add-in Revit tidak termasuk.
DefaultDirName={localappdata}\Programs\Studio R17
DefaultGroupName=Studio R17
DisableProgramGroupPage=yes
DisableDirPage=no
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
#if QaMode == "1"
OutputBaseFilename=TitikRancangStudio-5.6.0-R17-QA-Setup
#else
OutputBaseFilename=TitikRancangStudio-5.6.0-R17-Setup
#endif
OutputDir={#OutputDir}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupLogging=yes
CloseApplications=yes
RestartApplications=no
UsePreviousAppDir=no
UsePreviousGroup=no
UsePreviousTasks=no
AllowNoIcons=yes
AppMutex=TitikRancangStudio.R17
VersionInfoVersion=5.6.0.0
VersionInfoProductVersion=5.6.0.0
VersionInfoCompany={#MyAppName}
VersionInfoDescription=Installer kandidat R17 Titik Rancang Studio {#MyAppVersion} {#R17Label} (per-user, offline)
UninstallDisplayName={#MyAppName} {#MyAppVersion} {#R17Label} (kandidat R17)
UninstallDisplayIcon={app}\tr_studio.exe
UninstallFilesDir={app}
; Tanpa SetupIconFile eksternal: staging resmi hanya berisi dua exe + dokumen.

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Buat pintasan desktop untuk Titik Rancang Studio R17"; GroupDescription: "Pintasan:"; Flags: unchecked
; Sengaja tidak ada task auto-start / run-on-login.

#if QaMode == "0"
[Icons]
Name: "{group}\Titik Rancang Studio R17"; Filename: "{app}\tr_studio.exe"; Comment: "Titik Rancang Studio {#MyAppVersion} {#R17Label} (kandidat R17)"; IconFilename: "{app}\tr_studio.exe"
Name: "{group}\Uninstall Titik Rancang Studio R17"; Filename: "{uninstallexe}"; Comment: "Copot pemasangan Titik Rancang Studio R17"
Name: "{autodesktop}\Titik Rancang Studio R17"; Filename: "{app}\tr_studio.exe"; Comment: "Titik Rancang Studio {#MyAppVersion} {#R17Label} (kandidat R17)"; IconFilename: "{app}\tr_studio.exe"; Tasks: desktopicon
#endif

[Files]
Source: "{#StageDir}\tr_studio.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StageDir}\tr_estimator.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StageDir}\NOTICE.txt"; DestDir: "{app}\docs"; Flags: ignoreversion
Source: "{#StageDir}\Panduan.md"; DestDir: "{app}\docs"; Flags: ignoreversion skipifsourcedoesntexist
Source: "{#StageDir}\Notices\SBOM.cdx.json"; DestDir: "{app}\docs\Notices"; Flags: ignoreversion
Source: "{#StageDir}\Notices\THIRD-PARTY-LICENSES.txt"; DestDir: "{app}\docs\Notices"; Flags: ignoreversion
; Manifest eksplisit final: tanpa wildcard dokumen. Penegakan whitelist akhir
; ada di compile.ps1 (path relatif tak dikenal, symlink/junction, atau staging
; di folder contoh = tolak kompilasi sebelum ISCC dijalankan).

[Code]
function WebView2Installed: Boolean;
var
  Ver: String;
begin
  Result := False;
  if RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Ver) and (Ver <> '') then
    Result := True;
  if not Result then
    if RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Ver) and (Ver <> '') then
      Result := True;
  if not Result then
    if RegQueryStringValue(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', Ver) and (Ver <> '') then
      Result := True;
end;

function VcRuntimeInstalled: Boolean;
var
  Inst: Cardinal;
begin
  Result := RegQueryDWordValue(HKLM, 'SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64', 'Installed', Inst) and (Inst <> 0);
end;

procedure InitializeWizard();
var
  AppDir: String;
  QaRootPath: String;
begin
  { Mode QA: folder pasang WAJIB di bawah QaRoot (folder kerja uji). Beda dari
    mode produksi yang memakai DefaultDirName di LocalAppData\Programs\Studio R17.
    Pemeriksaan di sini (bukan InitializeSetup) karena konstanta app belum
    terinisialisasi pada InitializeSetup; WizardDirValue sudah mencerminkan /DIR. }
#if QaMode == "1"
  QaRootPath := '{#QaRoot}';
  if (Length(QaRootPath) = 0) or (Copy(QaRootPath, Length(QaRootPath), 1) <> '\') then
    QaRootPath := QaRootPath + '\';
  AppDir := WizardDirValue;
  if CompareText(Copy(AppDir, 1, Length(QaRootPath)), QaRootPath) <> 0 then
  begin
    MsgBox('Mode QA menolak folder di luar QaRoot.' + #13#10 + 'Folder pasang ini tidak diubah/dibuat oleh installer.', mbError, MB_OK);
    Abort;
  end;
#endif
end;

function InitializeSetup(): Boolean;
var
  Missing: String;
begin
  Result := True;
  { Prasyarat offline: installer ini tanpa unduhan dan staging resmi tidak
    membawa bootstrapper redistributable pada fase beta ini, jadi berhenti
    dengan pesan jelas bila prasyarat absen. Memasang prasyarat dari sumber
    resmi adalah tanggung jawab distribusi internal, bukan unduhan senyap. }
  Missing := '';
  if not WebView2Installed then
    Missing := Missing + '- Microsoft Edge WebView2 Runtime' + #13#10;
  if not VcRuntimeInstalled then
    Missing := Missing + '- Microsoft Visual C++ Redistributable 2015-2022 (x64 / v14)' + #13#10;
  if Missing <> '' then
  begin
    MsgBox('Installer kandidat R17 ini offline (tanpa unduhan) dan berhenti sebelum mengubah berkas karena prasyarat berikut belum terpasang:' + #13#10 + #13#10 + Missing + #13#10 + 'Pasang prasyarat dari sumber resmi / distribusi internal, lalu jalankan ulang.', mbError, MB_OK);
    Result := False;
  end;
end;

function InitializeUninstall(): Boolean;
begin
  { Sengaja tanpa penghapusan kustom: uninstaller Inno hanya menghapus berkas
    tercatat pemasangan ini (AppId R17). Tidak ada [UninstallDelete] rekursif,
    tidak ada pembersihan registri/shortcut lama. }
  Result := True;
end;
