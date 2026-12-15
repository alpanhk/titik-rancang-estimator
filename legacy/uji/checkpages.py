from pathlib import Path
import win32com.client as win,pymupdf as pdf,re
x=win.DispatchEx('Excel.Application');x.DisplayAlerts=False;x.AutomationSecurity=3;x.EnableEvents=False
root=Path('uji/bind2')
try:
 b=x.Workbooks.Open(str(Path('uji/bind2.xlsx').resolve()),UpdateLinks=0,ReadOnly=True)
 x.CalculateFullRebuild()
 for s in b.Worksheets:
  try:err=s.UsedRange.SpecialCells(-4123,16).Address;print('FORMULA ERROR',s.Name,err)
  except:pass
  dest=(root/f'proof{s.Index}.pdf').resolve()
  s.ExportAsFixedFormat(0,str(dest),0,True,False,1,2)
  with pdf.open(dest) as d:
   rep=s.PageSetup.PrintTitleRows
   print(s.Name,rep,len(d),flush=True)
   if len(d)==2:
    t=d[1].get_text()
    if any(k in t for k in ['MARGOREJO','KOTA METRO','TAHUN ANGGARAN','PERIODE :','SUB KEGIATAN']):print('REPEAT',s.Name)
    if '###' in t:print('OVERFLOW',s.Name)
 b.Close(False)
finally:x.Quit()
