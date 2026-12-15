from pathlib import Path
p=Path('studio/setup.iss')
s=p.read_text().replace('5.0.0-preview','5.0.0').replace('5-Preview','5-Setup').replace('[Icons]',r'''Source: "..\revit\dist\TitikRancang.Revit.dll"; DestDir: "{app}\revit-5.0.0"; Flags: ignoreversion
Source: "..\revit\TR-5D-Parameters.txt"; DestDir: "{app}\revit-5.0.0"; Flags: ignoreversion
Source: "..\dist\Panduan-Model-5D\Panduan-Model-Revit.pdf"; DestDir: "{app}"
[Icons]''')
s+=r'''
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
   if Pos('revit-5.0.0',String(old))=0 then
    if not FileCopy(Manifest,Previous,False) then RaiseException('Gagal mencadangkan manifest.');
  end;
  dll:=ExpandConstant('{app}\revit-5.0.0\TitikRancang.Revit.dll');
  StringChangeEx(dll,'&','&amp;',True);
  xml:='<?xml version="1.0" encoding="UTF-8"?><RevitAddIns><AddIn Type="Application"><Name>Titik Rancang Estimator</Name><Assembly>'+dll+'</Assembly><AddInId>0CBFF810-794F-4440-BF3E-48A6DC75845F</AddInId><FullClassName>TitikRancang.Revit.App</FullClassName><VendorId>TRST</VendorId><VendorDescription>Titik Rancang Studio</VendorDescription></AddIn></RevitAddIns>';
  if not SaveStringToFile(Manifest,Utf8Encode(xml),False) then RaiseException('Gagal menulis manifest.');
 end;
end;
procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var old:AnsiString;
begin
 if CurUninstallStep=usUninstall then begin
  if LoadStringFromFile(Manifest,old) and (Pos('revit-5.0.0',String(old))>0) then begin
   if FileExists(Previous) then begin
    if FileCopy(Previous,Manifest,False) then DeleteFile(Previous);
   end else DeleteFile(Manifest);
  end;
 end;
end;
'''
p.write_text(s,encoding='utf-8-sig')
