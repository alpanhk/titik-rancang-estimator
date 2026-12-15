#ifdef Evaluasi
#define Edition "Titik Rancang Estimator Evaluasi"
#define OtherEdition "Titik Rancang Estimator"
#define Manifest "TitikRancang.Estimator.Evaluasi.addin"
#define OtherManifest "TitikRancang.Estimator3.addin"
#else
#define Edition "Titik Rancang Estimator"
#define OtherEdition "Titik Rancang Estimator Evaluasi"
#define Manifest "TitikRancang.Estimator3.addin"
#define OtherManifest "TitikRancang.Estimator.Evaluasi.addin"
#endif
[Setup]
#ifdef Evaluasi
AppId={{12CA447E-364F-4752-8AFE-80FEA4E78AD2}
#else
AppId={{957B223A-7FF6-431A-970C-07A01F724B03}
#endif
AppName={#Edition}
AppVersion=4.0.0
AppPublisher=Titik Rancang Studio
DefaultDirName={localappdata}\Programs\{#Edition}
DefaultGroupName={#Edition}
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=dist\4.0.0-r2
#ifdef Evaluasi
OutputBaseFilename=Titik-Rancang-Estimator-4.0.0-R2-Evaluasi
#else
OutputBaseFilename=Titik-Rancang-Estimator-4.0.0-R2-Setup
#endif
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\tr_estimator.exe
CloseApplications=no
#ifdef SignedRelease
SignTool=TRSign
SignedUninstaller=yes
#endif
[Types]
Name: "full"; Description: "Estimator Windows dan konektor Revit 2027"
Name: "desktop"; Description: "Estimator Windows saja"
Name: "custom"; Description: "Pilih komponen"; Flags: iscustom
[Components]
Name: "desktop"; Description: "Titik Rancang Estimator offline"; Types: full desktop custom; Flags: fixed
Name: "revit"; Description: "Konektor native Revit 2027"; Types: full
[Tasks]
Name: "desktopicon"; Description: "Buat pintasan desktop"
[Files]
Source: "THIRD-PARTY.zip"; DestDir: "{app}"; Flags: ignoreversion
Source: "PANDUAN-4.txt"; DestDir: "{app}"; Flags: ignoreversion
#ifndef Evaluasi
Source: "PANDUAN-RC3.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "PANDUAN-RC2.txt"; DestDir: "{app}"; Flags: ignoreversion
#endif
Source: "revit\TR-5D-Parameters.txt"; DestDir: "{app}\revit-4.0.0"; Components: revit; Flags: ignoreversion
Source: "dist\Panduan-Model-5D\Panduan-Model-Revit.pdf"; DestDir: "{app}"; Flags: ignoreversion
Source: "PANDUAN-5D.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "PANDUAN-31.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "PANDUAN-VOLUME.txt"; DestDir: "{app}"; Flags: ignoreversion
#ifdef SignedRelease
Source: "{#SignedDir}\tr_estimator.exe"; DestDir: "{app}"; Flags: ignoreversion
#else
Source: "target\release\tr_estimator.exe"; DestDir: "{app}"; Flags: ignoreversion
#endif
#ifndef Evaluasi
Source: "data\referensi.tre3"; DestDir: "{app}\data"; DestName: "margorejo.tre3"; Flags: onlyifdoesntexist uninsneveruninstall
Source: "data\ck.tre3"; DestDir: "{app}\data"; Flags: onlyifdoesntexist uninsneveruninstall
Source: "PANDUAN.txt"; DestDir: "{app}"; Flags: ignoreversion
#else
Source: "PANDUAN-Evaluasi.txt"; DestDir: "{app}"; DestName: "PANDUAN.txt"; Flags: ignoreversion
#endif
#ifdef SignedRelease
Source: "{#SignedDir}\TitikRancang.Revit.dll"; DestDir: "{app}\revit-4.0.0"; Components: revit; Flags: ignoreversion
#else
Source: "revit\dist\TitikRancang.Revit.dll"; DestDir: "{app}\revit-4.0.0"; Components: revit; Flags: ignoreversion
#endif
Source: "revit\README.md"; DestDir: "{app}\revit-4.0.0"; Components: revit; Flags: ignoreversion
[Icons]
Name: "{group}\Panduan 4.0"; Filename: "{app}\PANDUAN-4.txt"
#ifndef Evaluasi
Name: "{group}\Panduan RC3"; Filename: "{app}\PANDUAN-RC3.txt"
Name: "{group}\Panduan Revit RC2"; Filename: "{app}\PANDUAN-RC2.txt"
#endif
Name: "{group}\Panduan Kontrol 5D"; Filename: "{app}\PANDUAN-5D.txt"
Name: "{group}\Panduan pembesian"; Filename: "{app}\PANDUAN-31.txt"
Name: "{group}\Panduan volume"; Filename: "{app}\PANDUAN-VOLUME.txt"
Name: "{group}\{#Edition}"; Filename: "{app}\tr_estimator.exe"
Name: "{group}\Panduan"; Filename: "{app}\PANDUAN.txt"
Name: "{autodesktop}\{#Edition}"; Filename: "{app}\tr_estimator.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\tr_estimator.exe"; Description: "Buka Estimator"; Flags: postinstall nowait skipifsilent
[UninstallDelete]
Type: files; Name: "{app}\{#Manifest}.owner"
Type: files; Name: "{userappdata}\Autodesk\Revit\Addins\2027\{#Manifest}"
[Code]
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Target, Other, ForeignManifest: String;
begin
  Result := '';
  Target := RemoveBackslash(ExpandFileName(ExpandConstant('{app}')));
  Other := ExpandConstant('{localappdata}\Programs\{#OtherEdition}');
  ForeignManifest := ExpandConstant('{userappdata}\Autodesk\Revit\Addins\2027\{#OtherManifest}');
  if (CompareText(Target, Other) = 0) or FileExists(Target + '\{#OtherManifest}.owner') then
    Result := 'Folder ini digunakan edisi lain. Pilih folder kosong yang berbeda.'
  else if WizardIsComponentSelected('revit') and FileExists(ForeignManifest) then
    Result := 'Konektor Revit edisi lain sudah terpasang. Kembali dan pilih Estimator Windows saja agar konektor aktif tetap tersedia.';
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  folder, dll, xml, fileName: String;
begin
  if CurStep = ssPostInstall then begin
    if not SaveStringToFile(ExpandConstant('{app}\{#Manifest}.owner'), 'TR', False) then
      RaiseException('Gagal mencatat edisi aplikasi.');
    folder := ExpandConstant('{userappdata}\Autodesk\Revit\Addins\2027');
    fileName := folder + '\{#Manifest}';
    if WizardIsComponentSelected('revit') then begin
      ForceDirectories(folder);
      dll := ExpandConstant('{app}\revit-4.0.0\TitikRancang.Revit.dll');
      StringChangeEx(dll, '&', '&amp;', True);
      xml := '<?xml version="1.0" encoding="UTF-8"?><RevitAddIns><AddIn Type="Application"><Name>Titik Rancang Estimator</Name><Assembly>' + dll + '</Assembly><AddInId>0CBFF810-794F-4440-BF3E-48A6DC75845F</AddInId><FullClassName>TitikRancang.Revit.App</FullClassName><VendorId>TRST</VendorId><VendorDescription>Titik Rancang Studio</VendorDescription></AddIn></RevitAddIns>';
      if not SaveStringToFile(fileName, Utf8Encode(xml), False) then RaiseException('Gagal membuat manifest Revit.');
    end else if FileExists(fileName) then DeleteFile(fileName);
  end;
end;

