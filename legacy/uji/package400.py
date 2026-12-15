from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from hashlib import sha256
dist=Path('dist')
r=dist/'4.0.0'
def archive(name,files,flat=False):
 p=dist/(name+'.zip')
 with ZipFile(p,'w',ZIP_DEFLATED,compresslevel=5) as z:
  for f in sorted(set(files)):
   assert f.is_file(),f
   z.write(f,f.name if flat else f.as_posix())
 with ZipFile(p) as z:
  assert z.testzip() is None
  print(name,len(z.namelist()))
 return p
training=archive('Latihan-4.0.0',[*r.glob('Rumah-Latihan.*'),r/'snapshot.json',r/'PANDUAN-4.txt',r/'Urutan-A3.pdf'],True)
files=[f for root in ('src','revit','examples') for f in Path(root).rglob('*') if f.is_file() and not set(f.parts)&{'bin','dist','obj','__pycache__','.vs'} and f.suffix!='.png']
files+=list(Path('.').glob('PANDUAN*.txt'))+list(Path('.').glob('v4*.log'))
files+=[Path(f) for f in '''Cargo.lock Cargo.toml BUILD.md setup.iss verify.py verify_reference.py uji/revit-steel/snapshot.json uji/revit-bim/snapshot.json uji/phase3.tre3 uji/verify_print4.py uji/v4qa.py uji/v4margo.py uji/v4audit.py uji/host400/snapshot.json uji/margo4.json uji/installed4.json dist/RC3/Rumah-Latihan.xlsx dist/Kit-5D-2027/snapshot.json dist/Panduan-Model-5D/Panduan-Model-Revit.pdf data/ck.tre3 data/referensi.tre3'''.split()]
files+=[f for f in r.iterdir() if f.suffix not in ('.exe','.sha256')]
internal=archive('Sumber-Internal-4.0.0',files)
targets=[training,internal,dist/'Kit-5D-2027.zip',*dist.glob('*4.0.0-*.exe'),*[f for f in r.iterdir() if f.suffix!='.sha256']]
out=dist/'4.0.0.sha256'
out.write_text(''.join(sha256(f.read_bytes()).hexdigest()+'  '+f.relative_to(dist).as_posix()+'\n' for f in sorted(targets)),encoding='utf8')
print(len(targets),'SHA256')
