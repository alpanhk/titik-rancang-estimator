from pathlib import Path
import hashlib,shutil
from zipfile import ZipFile, ZIP_DEFLATED
r=Path('dist/Studio5')
log=Path('studio/installed.log').read_text()
assert 'tool 12 Kontrol 5D' in log and 'ERROR' not in log and '519568000' in log and '26913000' in log
for f in ['studio/README.md','studio/installed.log','uji/works.png','uji/tool7.png','uji/tool5.png','studio/engine.log','studio/connector.log']:shutil.copy(f,r)
with ZipFile(r/'Sumber-Studio-5.0.0.zip','w',ZIP_DEFLATED) as z:
 for d in ['src','studio','revit','examples']:
  for f in Path(d).rglob('*'):
   if f.is_file() and not set(f.parts)&{'target','node_modules','gen','dist','bin','obj'} and f.suffix not in ('.log','.png') and f.name!='assemble.py':z.write(f)
 for f in ['Cargo.lock','Cargo.toml','THIRD-PARTY.zip','uji/test6.py','dist/Panduan-Model-5D/Panduan-Model-Revit.pdf','uji/revit-steel/snapshot.json','dist/4.0.0/snapshot.json','dist/4.0.0/Rumah-Latihan.tre3','data/referensi.tre3']:z.write(f)
with ZipFile(r/'Sumber-Studio-5.0.0.zip') as z:assert z.testzip() is None
files=[f for f in r.iterdir() if f.name not in ['Titik-Rancang-Studio-5-Preview.exe','Sumber-Studio-5.zip','test.log','5.sha256']]
(r/'5.sha256').write_text(''.join(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+f.name+'\n' for f in files))
print([f.name for f in files])
