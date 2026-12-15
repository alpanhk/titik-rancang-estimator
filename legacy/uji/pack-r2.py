from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import pymupdf as pdf,hashlib
r=Path('dist/4.0.0-r2')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
src=pdf.open('dist/4.0.0/Margorejo-Cetak.pdf')
out=pdf.open()
for a,b in [(2,3),(10,13)]:out.insert_pdf(src,from_page=a,to_page=b)
out.save(r/'Uji-Cetak-A4.pdf',garbage=4,deflate=True)
d=pdf.open(r/'Uji-Cetak-A4.pdf')
for p,i in zip(d,[2,3,10,11,12,13],strict=True):
 assert p.get_text()==src[i].get_text()
 assert abs(min(o['rect'].x0 for o in p.get_drawings())-85.04)<.5
print('A4',len(d))
exe=next(r.glob('*R2-Evaluasi.exe'))
with ZipFile(r/'Uji-Sandbox.zip','w',ZIP_DEFLATED) as z:
 z.write('uji/Launch-Sandbox.ps1','Launch-Sandbox.ps1')
 z.write('uji/Sandbox-Test.ps1','Payload/Sandbox-Test.ps1')
 z.write(exe,'Payload/'+exe.name)
 z.writestr('Payload/expected.sha256',sha(exe).upper())
with ZipFile('dist/Sumber-Internal-4.0.0.zip') as old,ZipFile(r/'Sumber-Internal-R2.zip','w',ZIP_DEFLATED) as z:
 for name in old.namelist():z.write(name)
 for name in ['THIRD-PARTY.zip','Sign-Release.ps1','uji/notices.py','uji/eval-r2.ps1','uji/Sandbox-Test.ps1','uji/Launch-Sandbox.ps1','uji/ribbon4.json',r/'Verifikasi-R2.md']:z.write(name)
for f in r.glob('*.zip'):
 with ZipFile(f) as z:assert z.testzip() is None
 print(f.name,'OK')
files=[p for p in sorted(r.iterdir()) if p.suffix!='.sha256']
(r/'R2.sha256').write_text(''.join(sha(f)+'  '+f.name+'\n' for f in files))
print(len(files),'files')
