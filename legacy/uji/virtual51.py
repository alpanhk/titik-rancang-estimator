import win32com.client as w,sys,pathlib
x=w.DispatchEx('Excel.Application');x.Visible=False;x.DisplayAlerts=False;x.EnableEvents=False
try:
 import winreg
 with winreg.OpenKey(winreg.HKEY_CURRENT_USER,r'Software\Microsoft\Windows NT\CurrentVersion\Devices') as key:x.ActivePrinter='Microsoft Print to PDF on '+winreg.QueryValueEx(key,'Microsoft Print to PDF')[0].split(',')[-1]
 print(x.ActivePrinter)
 b=x.Workbooks.Open(str(pathlib.Path(sys.argv[1]).resolve()),0,True)
 for name in ['REKAP EE','RAB LOG','Harsat','ANAL PRINT','Backup Volume']:
  s=b.Worksheets(name);s.Activate()
  s.PageSetup.Zoom=int(sys.argv[2])
  print(name,s.VPageBreaks.Count,s.HPageBreaks.Count)
  if name=='RAB LOG':s.ExportAsFixedFormat(0,str(pathlib.Path('uji/rab-check.pdf').resolve()))
 b.Close(False)
finally:x.Quit()

