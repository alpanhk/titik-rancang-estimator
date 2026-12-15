import win32com.client as com
from pathlib import Path
x=com.DispatchEx('Excel.Application')
x.DisplayAlerts=False
try:
 w=x.Workbooks.Open(str(Path('uji/cost-proof/test.xlsx').resolve()),0,True)
 def run(a,b,c):
  for sh,addr,n in [('AHSP','H7',a),('Proyek','C20',b),('Proyek','C21',c)]:
   w.Worksheets(sh).Range(addr).Value=n
  x.CalculateFull()
  vals=[w.Worksheets(sh).Range(addr).Value for sh,addr in [('HSP','H7'),('HSP','I7'),('Rekap','E17')]]
  print(a,b,c,vals)
  return vals
 base=run(0,0,0)
 a=run(15,0,0)
 b=run(15,10,5)
 assert a[0]==15 and b[0]==0 and round(b[2])==round(float(base[2])*1.15) and a==run(15,0,0)
 print('PASS')
finally:
 x.Workbooks.Close()
 x.Quit()

