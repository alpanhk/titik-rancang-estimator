from pathlib import Path
import pymupdf as pdf,win32com.client as win
path=Path('dist/4.0.0')
d=pdf.open(path/'Margorejo-Cetak.pdf')
print('pages',len(d))
left=[]
for p in d:
 assert abs(min(p.rect.width,p.rect.height)-595.28)<.1
 a=min((o['rect'].x0 for o in p.get_drawings()),default=0)
 left.append(a)
 print(p.number+1,round(a,2),len(p.get_text()),'###' in p.get_text(),p.get_text()[:18].replace('\n',' '))
assert max(left)-min(left)<1.5
print('alignment',min(left),max(left))
x=win.DispatchEx('Excel.Application')
x.Visible=False;x.EnableEvents=False;x.DisplayAlerts=False;x.AutomationSecurity=3
try:
 b=x.Workbooks.Open(str((path/'Margorejo.xlsx').resolve()),UpdateLinks=0,ReadOnly=True)
 x.CalculateFullRebuild()
 sh=b.Worksheets
 for s in sh:
  try:err=s.UsedRange.SpecialCells(-4123,16).Address
  except Exception:continue
  raise AssertionError((s.Name,err))
 print('sheets',sh.Count,'amount',sh('Sampul').Range('B16').Value2,'procurement last row',sh('Pengadaan').UsedRange.Rows.Count)
 print('used',len(set(v[0] for v in sh('RAB').Range('H7:H500').Value2 if v[0])))
 b.Close(False)
finally:x.Quit()
print('OK')

