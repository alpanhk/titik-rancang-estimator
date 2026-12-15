import win32com.client as w,os,sys,pymupdf,json
x=w.DispatchEx('Excel.Application');x.DisplayAlerts=False;x.AutomationSecurity=3;x.EnableEvents=False
try:
 f=os.path.abspath(sys.argv[1])
 b=x.Workbooks.Open(f,UpdateLinks=0,ReadOnly=True)
 x.CalculateFullRebuild()
 sh=b.Worksheets
 print(sh.Count,sh('Sampul').Range('B16').Value2,flush=True)
 for s in sh:
  try: print('GALAT',s.Name,s.UsedRange.SpecialCells(-4123,16).Address[:100])
  except:pass
 s=sh('ANAL PRINT')
 rab=sh('RAB').UsedRange.Value2
 codes=list(dict.fromkeys(i[6] for i in rab[5:] if i[6]))
 data=s.Range(s.PageSetup.PrintArea).Value2
 blocks=[r[0] for r in data[9:] if r[0] and r[0] not in 'ABCDEF']
 totals=[r[-1] for r in data[9:] if r[0]=='F']
 print('kode',len(codes),len(blocks),blocks==codes,'harga',len(totals),data[2],data[9],flush=True)
 assert blocks==codes and len(blocks)==len(totals)
 for k,t in zip(blocks,totals):
  assert all(abs(i[7]-t)<0.0001 for i in rab[5:] if i[6]==k),(k,t)
 path=f[:-5]+'-AHSP.pdf'
 s.ExportAsFixedFormat(0,path)
 d=pymupdf.open(path)
 print('pages',len(d),[(i+1,'###' in page.get_text(),page.get_text().strip().splitlines()[-2:]) for i,page in enumerate(d)],flush=True)
 d[0].get_pixmap(matrix=pymupdf.Matrix(.84,.84)).save('uji/preview.png')
 for n in ['COVER EE','REKAP EE','RAB LOG','Backup Volume','Harsat']:
  if n in [t.Name for t in sh]:
   q=sh(n); out=os.path.abspath('uji/'+n+'.pdf');q.ExportAsFixedFormat(0,out,0,True,False,1,1)
   tmp=pymupdf.open(out);tmp[0].get_pixmap(matrix=pymupdf.Matrix(.52,.52)).save('uji/'+n+'.png')
 b.Close(False)
finally:x.Quit()
