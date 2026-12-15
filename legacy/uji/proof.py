from pathlib import Path
import win32com.client as win,pymupdf as pdf,sys
from PIL import Image
f=Path(sys.argv[1]).resolve(); folder=Path('uji')/f.stem;folder.mkdir(exist_ok=True)
x=win.DispatchEx('Excel.Application');x.DisplayAlerts=False;x.AutomationSecurity=3;x.EnableEvents=False
try:
 b=x.Workbooks.Open(str(f),UpdateLinks=0,ReadOnly=True)
 x.CalculateFullRebuild()
 print(b.Worksheets('Sampul').Range('B16').Value2,flush=True)
 for i,name in enumerate(['COVER EE','REKAP EE','RAB LOG','ANAL PRINT','Harsat','Backup Volume','RAB','AHSP','HSD','Jadwal','Kurva S']):
  s=b.Worksheets(name)
  print(name,s.PageSetup.PrintTitleRows,flush=True)
  if i>4 and len(sys.argv)<3:continue
  dest=folder/(str(i)+'.pdf')
  s.ExportAsFixedFormat(0,str(dest.resolve()),0,True,False,1,3 if i>4 else 100)
  with pdf.open(dest) as d:
   print(len(d),[p.get_text().count('Harga Satuan Pekerjaan (D+E)') if i==3 else len(p.get_text()) for p in d])
   for j,p in enumerate(d):
    if j<2 or j==len(d)-1 or i==2:
     p.get_pixmap(matrix=pdf.Matrix(.68,.68)).save(folder/('%s-%s.png'%(i,j)))
    if any(v in p.get_text() for v in ['###','#REF!','#DIV/0!','#VALUE!','#N/A']): print('ERROR',i,j)
 b.Close(False)
finally:x.Quit()
