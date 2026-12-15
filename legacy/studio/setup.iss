[Setup]
AppId={{748F45B2-61A4-4BA6-BE64-136F74F9E001}
AppName=Titik Rancang Studio
AppVersion=5.6.0
DefaultDirName={localappdata}\Programs\Titik Rancang Studio
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist\Studio-5.6.0
OutputBaseFilename=Titik-Rancang-Studio-5.6.0-Setup
Compression=lzma2
CloseApplications=no
[Files]
Source: "MASTER.md"; DestDir: "{app}"
Source: "seed\*.tre3"; DestDir: "{app}\5.6.0\data"; Flags: onlyifdoesntexist uninsneveruninstall
Source: "README.md"; DestDir: "{app}"
Source: "..\target\release\tr_studio.exe"; DestDir: "{app}\5.6.0"; Flags: ignoreversion
Source: "..\target\release\tr_estimator.exe"; DestDir: "{app}\5.6.0"; Flags: ignoreversion
Source: "public\fonts\OFL.txt"; DestDir: "{app}"
Source: "..\THIRD-PARTY.zip"; DestDir: "{app}"
Source: "..\revit\dist\TitikRancang.Revit.dll"; DestDir: "{app}\5.6.0\revit-5.6.0"; Flags: ignoreversion
Source: "..\revit\TR-5D-Parameters.txt"; DestDir: "{app}\5.6.0\revit-5.6.0"; Flags: ignoreversion
Source: "..\dist\Panduan-Model-5D\Panduan-Model-Revit.pdf"; DestDir: "{app}"
[Icons]
Name: "{userprograms}\Titik Rancang Studio"; Filename: "{app}\5.6.0\tr_studio.exe"
Name: "{userdesktop}\Titik Rancang Studio"; Filename: "{app}\5.6.0\tr_studio.exe"



[Code]
function Manifest: String;
begin
 Result := ExpandConstant('{userappdata}\Autodesk\Revit\Addins\2027\TitikRancang.Estimator3.addin');
end;
function Previous: String;
begin
 Result := ExpandConstant('{app}\manifest-sebelumnya.xml');
end;
function PrepareToInstall(var NeedsRestart: Boolean): String;
var old: AnsiString;
begin
 Result := '';
 if FileExists(ExtractFilePath(Manifest)+'TitikRancang.Estimator.Evaluasi.addin') then
  Result := 'Nonaktifkan konektor evaluasi terlebih dahulu.'
 else if FileExists(Manifest) then begin
  if not LoadStringFromFile(Manifest, old) then Result := 'Manifest Revit tidak dapat dibaca.'
  else if Pos('0CBFF810-794F-4440-BF3E-48A6DC75845F', String(old)) = 0 then Result := 'Manifest yang ada tidak dikenali.';
 end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var dll,xml:String;
    old:AnsiString;
begin
 if CurStep=ssPostInstall then begin
  ForceDirectories(ExtractFilePath(Manifest));
  if FileExists(Manifest) then begin
   if not LoadStringFromFile(Manifest,old) then RaiseException('Manifest tidak terbaca.');
   if Pos('Titik Rancang Studio',String(old))=0 then
    if not CopyFile(Manifest,Previous,False) then RaiseException('Gagal mencadangkan manifest.');
  end;
  dll:=ExpandConstant('{app}\5.6.0\revit-5.6.0\TitikRancang.Revit.dll');
  StringChangeEx(dll,'&','&amp;',True);
  xml:='<?xml version="1.0" encoding="UTF-8"?><RevitAddIns><AddIn Type="Application"><Name>Titik Rancang Estimator</Name><Assembly>'+dll+'</Assembly><AddInId>0CBFF810-794F-4440-BF3E-48A6DC75845F</AddInId><FullClassName>TitikRancang.Revit.App</FullClassName><VendorId>TRST</VendorId><VendorDescription>Titik Rancang Studio</VendorDescription></AddIn></RevitAddIns>';
  if not SaveStringToFile(Manifest,Utf8Encode(xml),False) then RaiseException('Gagal menulis manifest.');
 end;
end;
procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var old:AnsiString;
begin
 if CurUninstallStep=usUninstall then begin
  if LoadStringFromFile(Manifest,old) and (Pos('revit-5.6.0',String(old))>0) then begin
   if FileExists(Previous) then begin
    if CopyFile(Previous,Manifest,False) then DeleteFile(Previous);
   end else DeleteFile(Manifest);
  end;
 end;
end;



