import win32com.client as com
from pathlib import Path
import pymupdf as pdf
x=com.DispatchEx('Excel.Application')
x.DisplayAlerts=False
root=Path('dist/Studio-5.4.0/Uji-Revit/cetak').resolve()
try:
 w=x.Workbooks.Open(str(root/'RAB-A.xlsx'),0,True)
 for n in ['REKAP EE','RAB LOG','Backup Volume','Harsat','ANAL PRINT']:
  s=w.Worksheets(n)
  ps=s.PageSetup
  print(n,ps.Zoom,s.Range(ps.PrintArea).Width,flush=True)
  ps.PaperSize=9
  ps.Zoom=False
  ps.FitToPagesWide=1
  ps.FitToPagesTall=False
  f=str(root/(n+'.pdf'))
  s.ExportAsFixedFormat(0,f)
  d=pdf.open(f)
  b=[i['rect'] for i in d[0].get_drawings() if i['rect'].width>15]
  print(len(d),d[0].rect, min(r.x0 for r in b), max(r.x1 for r in b),flush=True)
finally:
 x.Workbooks.Close()
 x.Quit()


