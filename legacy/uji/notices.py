import json,subprocess
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
p=json.loads(subprocess.check_output(['cargo','metadata','--format-version','1','--filter-platform','x86_64-pc-windows-msvc','--locked','--offline']))
missing=[]
with ZipFile('THIRD-PARTY.zip','w',ZIP_DEFLATED,strict_timestamps=False) as z:
 index=['Komponen Rust untuk Windows x64, termasuk dependensi build. Lihat berkas asli setiap paket.','']
 for item in sorted(p['packages'],key=lambda i:i['name']):
  if not item['source']: continue
  path=Path(item['manifest_path']).parent
  name=item['name']+'-'+item['version']
  docs=[f for f in path.rglob('*') if f.is_file() and f.name.lower().startswith(('licen','notice','copying','copyright','unlicense','ofl','authors')) and f.suffix.lower() not in ('.rs','.h','.c')]
  if not docs:
   if item['license']=='BSL-1.0':std='ryu-1.0.23/LICENSE-BOOST'
   elif 'Apache-2.0' in item['license']:std='adler2-2.0.1/LICENSE-APACHE'
   else:raise ValueError(name)
   z.writestr(name+'/LICENSE-STANDARD.txt',(path.parent/std).read_bytes())
   z.write(path/'Cargo.toml',name+'/Cargo.toml')
   index.append('Teks standar lisensi sesuai metadata untuk '+name+'. Periksa atribusi upstream sebelum distribusi.')
   missing.append(name)
   docs=[f for f in path.glob('README*') if f.is_file()]
  index.append(name+'   |   '+str(item['license'])+'   |   https://crates.io/crates/'+item['name']+'/'+item['version'])
  for f in docs:z.write(f,name+'/'+f.relative_to(path).as_posix())
 z.writestr('INDEX.txt','\n'.join(index))
print(len(index)-2-len(missing),missing)
with ZipFile('THIRD-PARTY.zip') as z:assert z.testzip() is None



