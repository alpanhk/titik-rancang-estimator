from pathlib import Path
import pymupdf as pdf,win32com.client as win
root=Path('dist/4.0.0')
x=win.DispatchEx('Excel.Application')
x.Visible=False;x.EnableEvents=False;x.DisplayAlerts=False;x.AutomationSecurity=3
try:
 b=x.Workbooks.Open(str((root/'Rumah-Latihan.xlsx').resolve()),UpdateLinks=0,ReadOnly=True)
 x.CalculateFullRebuild()
 sh=b.Worksheets
 for s in sh:
  try:err=s.UsedRange.SpecialCells(-4123,16).Address
  except Exception:continue
  raise AssertionError((s.Name,err))
 print(sh.Count,sh('Sampul').Range('B16').Value2)
 assert abs(sh('Sampul').Range('B16').Value2-26913000)<0.01
 for k,q in enumerate([14.4,193.5,14,8]):assert abs(sh('RAB').Range('G'+str(k+7)).Value2-q)<1e-6
 assert abs(sh('Pengadaan').Range('E7').Value2-48.375)<1e-5
 b.Close(False)
finally:x.Quit()
d=pdf.open(root/'Rumah-Latihan.pdf')
assert len(d)==9
for p in d:
 assert abs(min(p.rect.width,p.rect.height)-595.28)<.1
 x=min(a['rect'].x0 for a in p.get_drawings())
 assert abs(x-85.04)<.5
 assert '###' not in p.get_text()
 print(p.number+1,round(x,2))
print("OK")

