from pathlib import Path
import win32com.client as win,pymupdf as pdf,zipfile
root=Path('dist');folder=root/'Cetak-EE';folder.mkdir(exist_ok=True)
sections=[('COVER EE','Sampul EE'),('REKAP EE','Rekapitulasi RAB'),('RAB LOG','RAB Detail'),('ANAL PRINT','AHSP Terpakai'),('Harsat','Harga Satuan Upah dan Bahan')]
x=win.DispatchEx('Excel.Application');x.DisplayAlerts=False;x.AutomationSecurity=3;x.EnableEvents=False
out=pdf.open();toc=[];files=[]
try:
 b=x.Workbooks.Open(str((root/'RAB-Margorejo-Referensi.xlsx').resolve()),UpdateLinks=0,ReadOnly=True)
 x.CalculateFullRebuild()
 assert b.Worksheets('Sampul').Range('B16').Value2==519568000
 for i,(sheet,title) in enumerate(sections,1):
  s=b.Worksheets(sheet);f=folder/(f'{i:02} - {title}.pdf')
  s.ExportAsFixedFormat(0,str(f.resolve()),0,True,False)
  files.append(f)
  with pdf.open(f) as d:
   toc.append([1,title,len(out)+1]);print(sheet,len(d),len(out)+1,flush=True)
   for j,p in enumerate(d):
    t=p.get_text()
    assert len(t)>30 and all(v not in t for v in ['###','#REF!','#DIV/0!','#VALUE!','#N/A']), (sheet,j)
    if i==4:assert t.count('Harga Satuan Pekerjaan (D+E)')==t.count('Tenaga Kerja\n')
   if i==4:assert sum(p.get_text().count('Harga Satuan Pekerjaan (D+E)') for p in d)==41
   out.insert_pdf(d)
 b.Close(False)
finally:x.Quit()
out.set_toc(toc);out.set_metadata({'title':'RAB Aula Margorejo 2026 | Lima dokumen EE','subject':'Draf untuk pemeriksaan','author':'Titik Rancang'})
f=root/'Margorejo-5-Dokumen-EE.pdf';out.save(f,garbage=4,deflate=True);out.close()
with zipfile.ZipFile(root/'Margorejo-5-PDF-Terpisah.zip','w',zipfile.ZIP_DEFLATED) as z:
 for v in files:z.write(v,v.name)
from PIL import Image
with pdf.open(f) as d:
 print(len(d),d.get_toc(),set((round(p.rect.width),round(p.rect.height)) for p in d))
 m=Image.new('RGB',(800,215*((len(d)+4)//5)),'#bbbbbb')
 for i,p in enumerate(d):
  q=p.get_pixmap(matrix=pdf.Matrix(.24,.24))
  m.paste(Image.frombytes('RGB',(q.width,q.height),q.samples),((i%5)*160,(i//5)*215))
 m.save('uji/5preview.png')
