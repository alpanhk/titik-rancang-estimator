"""Rakit paket native per pengguna; tidak memasukkan SDK atau DLL Autodesk."""
import sys, os, json, shutil, hashlib, zipfile, xml.etree.ElementTree as ET
from pathlib import Path
root=Path('revit-addin');src=Path(os.environ.get('TR_RELEASE','/tmp/tr-release'));fixtures=Path(os.environ.get('TR_EXAMPLES','/tmp/tr-final-fixtures'));dest=Path('public/unduh');dest.mkdir(parents=True,exist_ok=True)
assert (src/'TitikRancang.Estimator.dll').is_file() and (src/'e_sqlite3.dll').is_file();assert not list(src.rglob('RevitAPI*.dll'))
release=root/'Release';release.mkdir(exist_ok=True);checks={}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest().upper()
for p in src.iterdir():
 if p.is_file() and p.suffix in ['.dll','.json']:
  shutil.copy2(p,release/p.name);checks[p.name]=sha(p)
(root/'sha256-release.json').write_text(json.dumps(checks,indent=2));examples=root/'contoh';examples.mkdir(exist_ok=True);shutil.copy2(fixtures/'Contoh-penerimaan.tre',examples);shutil.copy2(fixtures/'Contoh-penerimaan.tre',dest)
for f in fixtures.rglob('indeks.json'):
 group='penawaran' if (f.parent/'BOQ.xlsx').exists() else 'internal';out=examples/'dokumen'/group;out.mkdir(parents=True,exist_ok=True)
 for a in f.parent.iterdir():
  if a.is_file():shutil.copy2(a,out)
(examples/'Template-HSD.csv').write_text('Kode;Uraian;Satuan;Harga;Sumber\r\nTK-01;Pekerja;OH;150000;Simulasi penerimaan\r\nBH-01;Cat interior;liter;140000;Simulasi penerimaan\r\n',encoding='utf-8-sig');shutil.copy2(examples/'Template-HSD.csv',dest)
lic=root/'lisensi';lic.mkdir(exist_ok=True);info=['# Dependensi distribusi dan sumber lisensi','', 'Daftar di bawah diambil dari .deps.json hasil Release dan metadata NuGet. Hak penggunaan mengikuti perjanjian setiap pustaka. Tidak ada DLL Autodesk dalam distribusi.','','| Pustaka | Versi | Lisensi pada metadata NuGet |','|---|---|---|'];libraries=json.loads((src/'TitikRancang.Estimator.deps.json').read_text())['libraries']
for key,data in libraries.items():
 if data.get('type')!='package':continue
 name,ver=key.split('/');pkg=Path.home()/'.nuget/packages'/name.lower()/ver;spec=next(pkg.glob('*.nuspec'),None);license='Periksa lisensi paket NuGet';
 if spec:
  doc=ET.parse(spec).getroot();node=next((n for n in doc.iter() if n.tag.split('}')[-1]=='license'),None)
  if node is not None:license=node.text or license
  for f in pkg.iterdir():
   if f.is_file() and (f.name.lower().startswith(('license','licence','notice','third-party','thirdparty')) and f.stat().st_size<200000):shutil.copy2(f,lic/(name+'-'+f.name))
 info.append('| '+name+' | '+ver+' | '+license+' |')
info+=['','- DM Sans: SIL Open Font License 1.1 (`lisensi/DM-Sans-OFL.txt`).','- PostgreSQL dan dependensi Next.js tidak dipakai add-in native.','- RevitAPI / RevitAPIUI: API Autodesk, hanya referensi kompilasi, Copy Local nonaktif.','- xUnit dan Microsoft.NET.Test.Sdk: hanya alat pengujian (lihat proyek tests).'];shutil.copy2('public/fonts/OFL.txt',lic/'DM-Sans-OFL.txt');(root/'DEPENDENSI.md').write_text('\n'.join(info)+'\n')
with zipfile.ZipFile(dest/'Contoh-dokumen.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in (examples/'dokumen').rglob('*'):
  if f.is_file():z.write(f,f.relative_to(examples))
exclude={'bin','obj','.vs','TestResults','.git'}
for source,name in [(False,'TitikRancang-Estimator-2027-x64.zip'),(True,'TitikRancang-Estimator-Sumber.zip')]:
 with zipfile.ZipFile(dest/name,'w',zipfile.ZIP_DEFLATED,compresslevel=8) as z:
  for f in root.rglob('*'):
   rel=f.relative_to(root)
   if not f.is_file() or exclude.intersection(rel.parts) or f.suffix=='.lock':continue
   if source and rel.parts[0]=='Release':continue
   if not source and (rel.parts[0] in ['src','tests'] or f.suffix=='.sln'):continue
   assert not(f.name.lower().startswith('revitapi') and f.suffix=='.dll');z.write(f,Path('TitikRancang-Estimator')/rel)
  if source:
   for f in Path('tools').glob('*.py'):z.write(f,Path('TitikRancang-Estimator/tools')/f.name)
 print(name,round((dest/name).stat().st_size/1024),'KB',sha(dest/name))
(dest/'SHA256.txt').write_text('\n'.join(sha(f)+'  '+f.name for f in sorted(dest.iterdir()) if f.is_file() and f.name!='SHA256.txt')+'\n');print('Release DLL:',checks['TitikRancang.Estimator.dll'])
