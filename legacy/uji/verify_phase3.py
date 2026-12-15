import win32com.client as win,pymupdf as pdf,math
from pathlib import Path
out=Path("dist/Tahap-3");out.mkdir(exist_ok=True)
x=win.DispatchEx('Excel.Application');x.DisplayAlerts=False;x.AutomationSecurity=3;x.EnableEvents=False
try:
 b=x.Workbooks.Open(str(Path('uji/phase3.xlsx').resolve()),UpdateLinks=0,ReadOnly=True)
 x.CalculateFullRebuild()
 sh=b.Worksheets
 for s in sh:
  try:err=s.UsedRange.SpecialCells(-4123,16).Address
  except Exception:continue
  raise AssertionError((s.Name,err))
 get=lambda name,cell:sh(name).Range(cell).Value2
 print(sh.Count,get('Sampul','B16'),get('RAB','G7:G10'),get('Rekap Besi','I7:L7'),flush=True)
 for k,n in enumerate([81,168,math.pi*.0127**2*7850,6*math.pi*.01**2*7850]):
  assert abs(get('RAB','G'+str(7+k))-n)<1e-6
 assert abs(get('Sampul','B16')-21116821.42524144)<.01
 assert abs(get('Bekisting','H7')-168)<1e-6
 assert get('Rekap Besi','I7')==2 and get('Rekap Besi','L7')==3
 for name in ['RAB LOG','Backup Volume','Bekisting','BBS','Rekap Besi','Gambar Ukur','Validasi Volume']:
  s=sh(name)
  s.ExportAsFixedFormat(0,str(Path('uji',name+'-31.pdf').resolve()))
  d=pdf.open('uji/'+name+'-31.pdf')
  for p in d:
   print(name,p.rect,len(p.get_text()),p.get_text()[:40],flush=True)
 b.Close(False)
finally:x.Quit()

book=pdf.open();toc=[]
for name in ['RAB LOG','Backup Volume','Bekisting','BBS','Rekap Besi','Gambar Ukur','Validasi Volume']:
 d=pdf.open('uji/'+name+'-31.pdf')
 toc.append([1,name,len(book)+1])
 for p in d:
  w,h=(841.89,595.28) if p.rect.width>p.rect.height else (595.28,841.89)
  q=book.new_page(width=w,height=h)
  rects=[a['rect'] for a in p.get_drawings()]
  words=[a for a in p.get_text('words') if a[1]<p.rect.height-40]
  x1=min(min(a.x0 for a in rects),min(a[0] for a in words))
  x2=max(max(a.x1 for a in rects),max(a[2] for a in words))
  y2=max(max(a.y1 for a in rects),max(a[3] for a in words))
  box=pdf.Rect(x1-1,35,x2+1,y2+3)
  scale=min((w-126)/box.width,(h-96)/box.height)
  q.show_pdf_page(pdf.Rect(84,35,84+scale*box.width,35+scale*box.height),d,p.number,clip=box)
  assert '###' not in q.get_text()
  assert all(a[4] in q.get_text() for a in words),name
  q.draw_line((85,h-46),(w-42,h-46),color=(.65,.72,.74),width=.6)
  q.insert_text((85,h-30),'SIMULASI    /    '+name.upper(),fontname='hebo',fontsize=8,color=(.14,.28,.32))
  q.insert_text((w-54,h-30),str(len(book)),fontname='hebo',fontsize=10)
  print(name,round(min(a['rect'].x0 for a in q.get_drawings()[:-1]),2))
  q.get_pixmap(matrix=pdf.Matrix(1.25,1.25),clip=(0,0,w,215)).save('uji/'+name+'-final.png')
book.set_toc(toc);book.save(out/'Contoh-Pengukuran-BBS.pdf',garbage=4,deflate=True)

