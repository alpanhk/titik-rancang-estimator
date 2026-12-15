from pathlib import Path
import sys,win32com.client as win
root=Path(sys.argv[1])
x=win.DispatchEx('Excel.Application')
x.Visible=False;x.EnableEvents=False;x.DisplayAlerts=False;x.AutomationSecurity=3
try:
 for name,total in [('Rumah',26913000),('Margorejo',519568000)]:
  b=x.Workbooks.Open(str((root/(name+'.xlsx')).resolve()),0,True)
  x.CalculateFullRebuild()
  sh=b.Worksheets
  for s in sh:
   try:errors=s.UsedRange.SpecialCells(-4123,16).Address
   except Exception:continue
   raise AssertionError((s.Name,errors))
  assert abs(sh('Sampul').Range('B16').Value2-total)<0.01
  print(name,sh.Count,total)
  for n in ['REKAP EE','RAB LOG','Backup Volume','Harsat','ANAL PRINT']:
   s=sh(n);s.Activate()
   pa=s.Range(s.PageSetup.PrintArea)
   print(n,s.PageSetup.Zoom,pa.Width,s.VPageBreaks.Count,s.HPageBreaks.Count)
   assert s.VPageBreaks.Count==0 and s.PageSetup.Zoom==68
   if n!='Backup Volume':assert abs(pa.Width-624)<1
  b.Close(False)
finally:x.Quit()
