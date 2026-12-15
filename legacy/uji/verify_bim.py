import win32com.client as win,pymupdf as pdf,sys
from pathlib import Path
root=Path('dist/Backup-Volume');root.mkdir(exist_ok=True)
x=win.DispatchEx('Excel.Application');x.DisplayAlerts=False;x.AutomationSecurity=3;x.EnableEvents=False
try:
 for file in ['Uji-Dinding','Margorejo-Volume']:
  b=x.Workbooks.Open(str(Path('uji',file+'.xlsx').resolve()),UpdateLinks=0,ReadOnly=True)
  x.CalculateFullRebuild()
  sh=b.Worksheets;print(file,sh.Count,sh('Sampul').Range('B16').Value2,flush=True)
  for s in sh:
   try:err=s.UsedRange.SpecialCells(-4123,16).Address;print('ERROR',s.Name,err)
   except:pass
  names=['Backup Volume']
  if file.startswith('Uji'):
   names+=['Gambar Ukur','Validasi Volume','Register BIM','Rincian']
   for row in sh(names[0]).Range('A15:Q22').Value2:print(row[:2],row[7:])
   assert abs(sh('RAB').Range('G7').Value2-83)<1e-6
   assert abs(sh('RAB').Range('G8').Value2-56)<1e-6
  else:assert sh('Sampul').Range('B16').Value2==519568000
  book=pdf.open();toc=[]
  for i,n in enumerate(names):
   path=Path('uji',file+str(i)+'.pdf')
   sh(n).ExportAsFixedFormat(0,str(path.resolve()))
   d=pdf.open(path);print(n,len(d),flush=True)
   toc.append([1,n,len(book)+1])
   for j,pg in enumerate(d):
    if j and 'TAHUN ANGGARAN' in pg.get_text(): print('REPEAT')
    if '###' in pg.get_text():print('OVERFLOW')
    if j==0: pg.get_pixmap(matrix=pdf.Matrix(.82,.82)).save(path.with_suffix('.png'))
   book.insert_pdf(d)
  book.set_toc(toc);book.save(root/(file+'.pdf'),garbage=4,deflate=True)
  if file.startswith('Uji'):
   sh('Backup Volume').Range('I19').Value2=5
   x.CalculateFullRebuild()
   print('edit manual',sh('RAB').Range('G7').Value2)
   assert abs(sh('RAB').Range('G7').Value2-86)<1e-6
  b.Close(False)
finally:x.Quit()
