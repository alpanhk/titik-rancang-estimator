from pathlib import Path
import win32com.client as win,pymupdf as pdf
out=Path('dist/BIM-5D-RC1')
out.mkdir(exist_ok=True)
x=win.DispatchEx("Excel.Application");x.DisplayAlerts=False;x.EnableEvents=False;x.AutomationSecurity=3
try:
 b=x.Workbooks.Open(str(Path("uji/Kontrol-5D.xlsx").resolve()),UpdateLinks=0,ReadOnly=True)
 x.CalculateFullRebuild()
 sh=b.Worksheets
 print("Sheets",sh.Count,flush=True)
 for s in sh:
  try:err=s.UsedRange.SpecialCells(-4123,16).Address
  except Exception:continue
  raise AssertionError((s.Name,err))
 def check(n,c,v):
  a=sh(n).Range(c).Value2
  print(n,c,a,flush=True)
  assert a==v if v==None or type(v)==str else abs(a-v)<1e-5,(n,c,a,v)
 check('Sampul','B16',21197821.42524144)
 check('Kontrol 5D','F11',81000)
 check('Pengadaan','E7',20.25)
 check('Pengadaan','H7',13.25)
 check('Pengadaan','J7',3)
 check('Pengadaan','M7',46394)
 check('Arus Kas','D7',21197821.42524144*.8/3)
 check('Arus Kas','I7',1750000)
 check('Arus Kas','I8','')
 check('Termin','J7',6000000)
 check('Mingguan','F7',.25)
 check('Perubahan','F7',81000)
 check('Perubahan','H7','Usulan')
 check('Harian','F7','Persiapan aula')
 docs=['Kontrol 5D','Kurva S','Mingguan','Pengadaan','Arus Kas','Termin','Harian','Perubahan']
 for n in docs:
  sh(n).ExportAsFixedFormat(0,str(Path('uji',n+'-4.pdf').resolve()))
 sh('Jadwal').Range('K7').Value2=0
 x.CalculateFullRebuild()
 check('Arus Kas','D7','')
 b.Close(False)
finally:x.Quit()
book=pdf.open();toc=[]
for n in docs:
 d=pdf.open('uji/'+n+'-4.pdf')
 toc.append([1,n,len(book)+1])
 for p in d:
  assert '###' not in p.get_text()
  words=[a for a in p.get_text('words') if a[1]<p.rect.height-40]
  assert len(words)>10,(n,len(words))
  rects=[a['rect'] for a in p.get_drawings()]
  x1=min(min(a.x0 for a in rects),min(a[0] for a in words))
  x2=max(max(a.x1 for a in rects),max(a[2] for a in words))
  y2=max(max(a.y1 for a in rects),max(a[3] for a in words))
  box=pdf.Rect(x1-1,34,x2+1,y2+3)
  q=book.new_page(width=841.89,height=595.28)
  scale=min(715/box.width,499/box.height)
  q.show_pdf_page(pdf.Rect(84,35,84+scale*box.width,35+scale*box.height),d,p.number,clip=box)
  assert all(a[4] in q.get_text() for a in words),n
  q.draw_line((85,549),(800,549),color=(.65,.72,.74),width=.6)
  q.insert_text((85,566),'SIMULASI BIM 5D    /    '+n.upper(),fontname='hebo',fontsize=8,color=(.14,.28,.32))
  q.insert_text((788,566),str(len(book)),fontname='hebo',fontsize=10)
  print(n,round(min(a['rect'].x0 for a in q.get_drawings()[:-1]),2))
  q.get_pixmap(clip=(0,0,842,270)).save('uji/'+n+'-4.png')
book.set_toc(toc);book.save(out/'Contoh-Kontrol-5D.pdf',garbage=4,deflate=True)
