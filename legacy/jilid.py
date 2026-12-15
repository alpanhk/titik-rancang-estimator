"""Finishing A4 cetak satu sisi dari lima tab EE. Gunakan hasil uji/proof.py."""
import sys,zipfile,re
from pathlib import Path
import pymupdf as pdf
from PIL import Image
src=Path(sys.argv[1])
dst=Path('dist/Jilid-Lurus');dst.mkdir(exist_ok=True)
book=pdf.open();toc=[];files=[]
headers=['Sampul EE','Rekapitulasi RAB','RAB Detail','Analisis Harga Satuan Pekerjaan','Harga Satuan Upah dan Bahan']
# Use the same left/right edges throughout the volume. Never fit individual pages.
L=85.1
frames=[]
width=467.5
for idx in range(len(headers)):
 with pdf.open(src/f'{idx}.pdf') as raw:
  bounds=[]
  for pg in raw:
   rects=[a["rect"] for a in pg.get_drawings()]
   lines=[v for v in pg.get_text("blocks") if v[1]<740]
   top=min(min(r.y0 for r in rects),min(v[1] for v in lines))
   bottom=max(max(r.y1 for r in rects),max(v[3] for v in lines))
   bounds.append((min(r.x0 for r in rects),max(r.x1 for r in rects),bottom-top+2))
  span=bounds[0][1]-bounds[0][0]
  assert all(abs(b-a-span)<0.1 for a,b,h in bounds), (idx,bounds)
  frames.append(span)
  width=min(width,732*span/max(h for a,b,h in bounds))
R=L+width
for i,name in enumerate(headers):
 d=pdf.open(src/f'{i}.pdf')
 toc.append([1,name,len(book)+1])
 section=pdf.open()
 for j,page in enumerate(d):
  drawing=page.get_drawings()
  left=min(a['rect'].x0 for a in drawing)
  right=max(a['rect'].x1 for a in drawing)
  bottom=max(a['rect'].y1 for a in drawing)
  blocks=[a for a in page.get_text('blocks') if a[1]<740]
  assert not any('###' in v[4] or '#REF!' in v[4] for v in blocks)
  top=min(min(a['rect'].y0 for a in drawing),min(a[1] for a in blocks))
  bottom=max(bottom,max(a[3] for a in blocks))
  if i==3:
   assert page.get_text().count('Tenaga Kerja\n')==page.get_text().count('Harga Satuan Pekerjaan (D+E)')
  if j:assert not any(k in page.get_text() for k in ['KOTA METRO','TAHUN ANGGARAN','MARGOREJO','PERIODE :','RENCANA ANGGARAN BIAYA','HARGA SATUAN POKOK PEKERJAAN'])
  crop=pdf.Rect(left-1,top-1,right+1,bottom+1)
  scale=width/frames[i]
  x=L-scale
  y=44 if i else (842-crop.height*scale)/2
  out=section.new_page(width=595.276,height=841.89)
  out.show_pdf_page(pdf.Rect(x,y,x+scale*crop.width,y+scale*crop.height),d,j,clip=crop)
  if i:
   out.draw_line((L,785),(R,785),color=(.38,.45,.49),width=.55)
   out.insert_text((L,802),'D R A F     /     P E M E R I K S A A N',fontsize=7,fontname='hebo',color=(.28,.35,.39))
   seq=f'{len(book)+j:02}'
   out.insert_text((R-pdf.get_text_length(seq,fontname='hebo',fontsize=10),802),seq,fontsize=10,fontname='hebo',color=(.1,.18,.23))
  # All visible text inside the printing frame must survive placement.
  norm=lambda s:''.join(s.split())
  orig=norm(page.get_text(clip=crop))
  check=norm(out.get_text(clip=pdf.Rect(0,0,595,780)))
  assert orig==check,(i,j,len(orig),len(check))
 f=dst/(f'{i+1:02} - {name}.pdf')
 section.save(f,garbage=4,deflate=True);files.append(f)
 book.insert_pdf(section)
book.set_toc(toc)
book.set_metadata({'title':'RAB Aula Margorejo 2026 | Edisi jilid','subject':'Draf pemeriksaan • A4 satu sisi','author':'Titik Rancang'})
file=dst/'RAB-Margorejo-Jilid-Lurus-A4.pdf'
book.save(file,garbage=4,deflate=True)
with zipfile.ZipFile(dst/'Dokumen-Jilid-Terpisah.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in files:z.write(f,f.name)
with pdf.open(file) as d:
 print(len(d),d.get_toc())
 print('AHSP',sum(p.get_text().count('Harga Satuan Pekerjaan (D+E)') for p in d))
 for i in [0,1,2,3,7,len(d)-1]:
  d[i].get_pixmap(matrix=pdf.Matrix(.78,.78)).save(src/f'final{i}.png')
 print('left',min(round(w[0],2) for p in d for w in p.get_text('words')),'right',max(round(w[2],2) for p in d for w in p.get_text('words')))

 for k,(level,label,start) in enumerate(toc):
  end=toc[k+1][2]-1 if k+1<len(toc) else len(d)
  grids=[]
  for j in range(start-1,end):
   rects=[a['rect'] for a in d[j].get_drawings() if a['rect'].y0<780]
   assert abs(min(r.x0 for r in rects)-L)<0.05 and abs(max(r.x1 for r in rects)-R)<0.05
   grids.append(sorted({round(r.x0,2) for r in rects if r.width<2 and r.height>5}))
  if len(grids)>1:
   assert all(len(g)==len(grids[0]) for g in grids)
   delta=max(abs(a-b) for g in grids for a,b in zip(g,grids[0]))
   assert delta<0.05,(label,delta)
   print(label,'mm', [round(v*25.4/72,2) for v in grids[0]],'max delta pt',delta)
 for j,box in [(21,(70,689,550,792)),(22,(70,37,550,140))]:
  d[j].get_pixmap(matrix=pdf.Matrix(1.8,1.8),clip=pdf.Rect(box)).save(src/f'garis{j}.png')
