from pathlib import Path
import pymupdf as pdf
dst=Path("dist/Backup-Volume")
out=pdf.open();toc=[]
paths=sorted(Path('dist/Jilid-Lurus').glob('0*.pdf'));paths.insert(3,Path('uji/Margorejo-Volume0.pdf'))
for i,path in enumerate(paths):
 d=pdf.open(path)
 toc.append([1,'Backup Volume' if i==3 else path.stem[5:],len(out)+1])
 for j,p in enumerate(d):
  n=len(out)
  if not n:
   out.insert_pdf(d)
   continue
  q=out.new_page(width=595.276,height=841.89)
  if i==3:
   box=pdf.Rect(86.825,37,565.605,743)
   q.show_pdf_page(pdf.Rect(84.16,43,536.3,43+box.height*452.14/box.width),d,j,clip=box)
  else:
   box=pdf.Rect(0,0,595.276,782)
   q.show_pdf_page(box,d,j,clip=box)
  assert q.get_text().split()==p.get_text(clip=box).split()
  q.draw_line((85.1,785),(535.36,785),color=(.38,.45,.49),width=.55)
  q.insert_text((85.1,802),'D R A F     /     P E M E R I K S A A N',fontsize=7,fontname='hebo',color=(.28,.35,.39))
  seq=f'{n:02}'
  q.insert_text((535.36-pdf.get_text_length(seq,fontname='hebo',fontsize=10),802),seq,fontsize=10,fontname='hebo',color=(.1,.18,.23))
out.set_toc(toc)
file=dst/'Margorejo-Jilid-Volume.pdf'
out.save(file,garbage=4,deflate=True)
with pdf.open(file) as d:
 print(len(d),d.get_toc())
 for j,p in enumerate(d):
  rects=[a['rect'] for a in p.get_drawings() if a['rect'].y0<780]
  assert abs(min(r.x0 for r in rects)-85.1)<0.12 and abs(max(r.x1 for r in rects)-535.36)<0.12,j
 assert len(d)==27 and sum(p.get_text().count('Harga Satuan Pekerjaan (D+E)') for p in d)==41
