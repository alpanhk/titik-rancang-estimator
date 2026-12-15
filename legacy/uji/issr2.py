from pathlib import Path
s=Path('uji/setup400-original.iss').read_text(encoding='utf-8-sig')
s=s.replace('[Setup]\n',r'''#ifdef Evaluasi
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
''').replace('AppName=Titik Rancang Estimator','#endif\nAppName={#Edition}').replace(r'Programs\Titik Rancang Estimator',r'Programs\{#Edition}').replace('DefaultGroupName=Titik Rancang Estimator','DefaultGroupName={#Edition}').replace('OutputDir=dist','OutputDir=dist\\4.0.0-r2').replace(r'\Titik Rancang Estimator"; Filename:',r'\{#Edition}"; Filename:').replace(r'\TitikRancang.Estimator3.addin',r'\{#Manifest}')
s=s.replace('[Code]\n',r'''[Code]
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

''').replace("    folder := ExpandConstant",r"""    if not SaveStringToFile(ExpandConstant('{app}\{#Manifest}.owner'), 'TR', False) then
      RaiseException('Gagal mencatat edisi aplikasi.');
    folder := ExpandConstant""").replace('[UninstallDelete]','[UninstallDelete]\nType: files; Name: "{app}\\{#Manifest}.owner"')
s=s.replace('Source: "PANDUAN-RC3.txt"', '#ifndef Evaluasi\nSource: "PANDUAN-RC3.txt"').replace('Source: "revit\\TR-5D', '#endif\nSource: "revit\\TR-5D').replace('Name: "{group}\\Panduan RC3"', '#ifndef Evaluasi\nName: "{group}\\Panduan RC3"').replace('Name: "{group}\\Panduan Kontrol', '#endif\nName: "{group}\\Panduan Kontrol')
s=s.replace('[Types]', '''#ifdef SignedRelease
SignTool=TRSign
SignedUninstaller=yes
#endif
[Types]''')
Path('setup.iss').write_text(s,encoding='utf-8-sig')
for f in ('PANDUAN.txt','PANDUAN-Evaluasi.txt'):
 p=Path(f);p.write_text(p.read_text(encoding='utf-8-sig').replace('ESTIMATOR 3.0','ESTIMATOR 4.0.0'),encoding='utf-8-sig')

