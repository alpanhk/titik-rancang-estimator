from pathlib import Path
p=Path('setup.iss')
s=p.read_text(encoding='utf-8-sig')
s=s.replace('[Files]',r'''[Files]
Source: "THIRD-PARTY.zip"; DestDir: "{app}"; Flags: ignoreversion''')
for src in [r'target\release\tr_estimator.exe',r'revit\dist\TitikRancang.Revit.dll']:
 line=next(l for l in s.splitlines() if l.startswith('Source: "'+src+'"'))
 s=s.replace(line,'#ifdef SignedRelease\n'+line.replace(src,r'{#SignedDir}'+'\\'+src.split('\\')[-1])+'\n#else\n'+line+'\n#endif')
s=s.replace('4.0.0-Evaluasi','4.0.0-R2-Evaluasi').replace('4.0.0-Setup','4.0.0-R2-Setup')
p.write_text(s,encoding='utf-8-sig')
p=Path('uji/eval-r2.ps1')
p.write_text(p.read_text().replace('*Evaluasi.exe','*R2-Evaluasi.exe').replace('"Desktop isolated"',"""if((Get-FileHash "$eval\\THIRD-PARTY.zip").Hash -ne (Get-FileHash THIRD-PARTY.zip).Hash){throw "notice"}
"Desktop isolated" """))
p=Path('uji/notices.py')
s=p.read_text().replace("with ZipFile('THIRD-PARTY.zip','w'","with ZipFile('THIRD-PARTY.zip','w'").replace("  if not docs:", """  if not docs:
   if item['license']=='BSL-1.0':std='ryu-1.0.23/LICENSE-BOOST'
   elif 'Apache-2.0' in item['license']:std='adler2-2.0.1/LICENSE-APACHE'
   else:raise ValueError(name)
   z.writestr(name+'/LICENSE-STANDARD.txt',z.read(std) if std in z.namelist() else (path.parent/std).read_bytes())
   z.write(path/'Cargo.toml',name+'/Cargo.toml')
   index.append('Teks standar lisensi sesuai metadata untuk '+name+'. Periksa atribusi upstream sebelum distribusi.')""")
p.write_text(s)
p=Path('PANDUAN-Evaluasi.txt')
p.write_text(p.read_text(encoding='utf-8-sig').replace('Pemasangan\n','Pemasangan\nJika konektor edisi internal sudah ada, pilih Estimator Windows saja. Kedua edisi memakai pengaturan tampilan pengguna yang sama. Buka salinan saat menguji proyek. Paket THIRD-PARTY.zip berisi inventaris komponen Rust.\n'),encoding='utf-8-sig')
