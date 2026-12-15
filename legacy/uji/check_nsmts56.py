import json,sqlite3,win32com.client as com
from pathlib import Path
root=Path('dist/Studio-5.6.0/NSMTS').resolve()
items=json.loads(sqlite3.connect(root/'NSMTS-Volume.tre3').execute('select body from versions').fetchone()[0])['items']
x=com.DispatchEx('Excel.Application')
x.DisplayAlerts=False
try:
 w=x.Workbooks.Open(str(root/'NSMTS-Volume.xlsx'),0,True)
 x.CalculateFull()
 data=w.Worksheets('RAB').Range('B7:G93').Value2
 chk=w.Worksheets('Backup Volume').UsedRange
 vals=w.Worksheets('Backup Volume').Range('A1:Q'+str(chk.Rows.Count+chk.Row)).Value2
 src=[r['uid'] for i in items for r in i['readings']]
 assert len(set(src))==len(src)==524
 for i,row in zip(items,data):
  val=sum(r['qty'] for r in i['readings'])
  assert row[0]==i['code'] and abs(row[5]-val)<1e-6,(row,i['code'],val)
  line=next(n for n,r in enumerate(vals) if r[0]==i['code'])
  total=next(r[15] for r in vals[line:] if type(r[15]) in (int,float))
  assert abs(total-val)<1e-6,(i['code'],total,val)
 print('PASS',len(items),'RAB + Backup Volume',len(src),'UID')
finally:
 x.Workbooks.Close()
 x.Quit()
