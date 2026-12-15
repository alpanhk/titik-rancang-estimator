"""Pemeriksaan independen hasil native, tanpa memakai generator dokumen .NET."""
import os, json, zipfile, re
from pathlib import Path
from decimal import Decimal
import openpyxl, pymupdf
root=Path(os.environ.get('TR_EXAMPLES','/tmp/tr-final-fixtures'));stress=Path(os.environ.get('TR_STRESS','/tmp/tr-stress'));evidence=Path('revit-addin/docs/bukti');evidence.mkdir(exist_ok=True,parents=True)
report={}
for file in [*root.rglob('*.xlsx'),*stress.glob('*.xlsx')]:
 b=openpyxl.load_workbook(file,data_only=True); f=openpyxl.load_workbook(file,data_only=False)
 if file.name=='BOQ.xlsx':
  assert b.sheetnames==['BOQ'];sh=b.active; assert sh.sheet_state=='visible'; assert not sh._charts; assert sh.max_column==4
  assert all(c.data_type!='f' for r in f.active for c in r)
  with zipfile.ZipFile(file) as z: assert not any('externalLinks' in k or 'charts/' in k for k in z.namelist());allxml=''.join(z.read(k).decode(errors='ignore') for k in z.namelist() if k.endswith('.xml'));assert not re.search(r'>(50000|55000|140000|150000|750000|1500000|2250000)(\.0+)?<',allxml)
  report[file.name]={'lembar':b.sheetnames,'jumlah_kolom':sh.max_column,'tanpa_formula_biaya':True};continue
 sh=b['RAB'];total=sum(Decimal(str(sh.cell(n,4).value))*Decimal(str(sh.cell(n,5).value)) for n in range(5,sh.max_row));expected=1300000000 if file.name.startswith('Uji') else 2250000;assert total==sh.cell(sh.max_row,6).value==expected
 chart=b['Kurva S']._charts;assert len(chart)==1;assert all('Kurva S' in s.val.numRef.f for s in chart[0].series)
 report[file.name]={'jumlah_item':sh.max_row-5,'total_hitung_independen':str(total),'total_cache':sh.cell(sh.max_row,6).value,'seri_grafik':[s.val.numRef.f for s in chart[0].series]}
for file in [*root.rglob('*.pdf'),*stress.glob('*.pdf')]:
 doc=pymupdf.open(file);blank=[];out=[]
 for i,p in enumerate(doc):
  text=p.get_text();
  if len(text.strip())<25:blank.append(i+1)
  for box in p.get_text('blocks'):
   if box[0]<0 or box[1]<0 or box[2]>p.rect.width+1 or box[3]>p.rect.height+1:out.append(i+1)
  if file.name=='BOQ.pdf':assert 'Rp' not in text and 'HSP' not in text
 assert not blank and not out; report[file.name]={'halaman':len(doc),'halaman_kosong':blank,'teks_di_luar_batas':out}
 if file.name.startswith('Uji-500'):
  for label,i in [('awal',0),('tengah',len(doc)//2),('akhir',len(doc)-1)]:doc[i].get_pixmap().save(evidence/('cetak-'+label+'.png'))
for file in root.rglob('*.docx'):
 with zipfile.ZipFile(file) as z:assert z.testzip() is None;assert 'FORMULIR OPNAME' in z.read('word/document.xml').decode();report[file.name]={'struktur_wordprocessingml':'terbaca'}
(evidence/'validasi-berkas.json').write_text(json.dumps(report,indent=2,ensure_ascii=False));print(json.dumps(report,indent=2))
