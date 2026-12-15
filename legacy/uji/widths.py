import win32com.client as w,sys,pathlib
x=w.DispatchEx('Excel.Application');x.Visible=False;x.DisplayAlerts=False;x.EnableEvents=False
try:
 b=x.Workbooks.Open(str(pathlib.Path(sys.argv[1]).resolve()),0,True)
 for name in ['REKAP EE','RAB LOG','Harsat','ANAL PRINT','Backup Volume','Pengadaan','Arus Kas','Kurva S']:
  s=b.Worksheets(name);r=s.Range(s.PageSetup.PrintArea)
  print(name,s.PageSetup.Zoom,r.Width,[round(a.Width) for a in r.Columns][:18])
 b.Close(False)
finally:x.Quit()
