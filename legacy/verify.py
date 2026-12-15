import win32com.client as win,json,sys,pathlib
xl=win.DispatchEx('Excel.Application')
xl.Visible=False
xl.DisplayAlerts=False
xl.AutomationSecurity=3
xl.EnableEvents=False
out={}
try:
 for f in sys.argv[1:]:
  path=pathlib.Path(f).resolve()
  b=None
  try:
   b=xl.Workbooks.Open(str(path),UpdateLinks=0,ReadOnly=True,AddToMru=False)
   xl.CalculateFullRebuild()
   d={'sheets':b.Worksheets.Count}
   for s in b.Worksheets:
    try: d[s.Name]=s.UsedRange.SpecialCells(-4123,16).Address[:150]
    except Exception: pass
   if d['sheets']>1:
    s=b.Worksheets('Kurva S')
    d['print']=s.PageSetup.PrintArea
    d['chart']=s.ChartObjects().Count
    d['total']=b.Worksheets('Sampul').Range('B16').Value2
    b.Worksheets('Proyek').Range('C9').Value2='Alamat uji 123'
    xl.CalculateFullRebuild()
    d['alamat_ok']=sum('Alamat uji 123' in str(sh.Range('B10' if sh.Name=='Sampul' else 'C3').Value2) for sh in b.Worksheets)
    if f in ['uji/test.xlsx','uji/demo-v3.xlsx']:
     b.Worksheets('HSD').Range('F8').Value2=160000
     xl.CalculateFullRebuild()
     d['updated']=b.Worksheets('Sampul').Range('B16').Value2
     s.ExportAsFixedFormat(0,str(path.with_suffix('.pdf')))
   print(f,d,flush=True)
   out[f]=d
  except Exception as ex:out[f]=str(ex);print(f,ex,flush=True)
  finally:
   if b is not None:b.Close(False)
  pathlib.Path('excel-final.json').write_text(json.dumps(out,indent=2))
finally:xl.Quit()
