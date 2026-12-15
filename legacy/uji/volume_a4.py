from pathlib import Path
import pymupdf as pdf
dst=Path('dist/Backup-Volume')
for stem in ['Uji-Dinding','Margorejo-Volume']:
 d=pdf.open(dst/(stem+'.pdf'));book=pdf.open()
 for j,pg in enumerate(d):
  wide=pg.rect.width>pg.rect.height
  w,h=(841.89,595.28) if wide else (595.28,841.89)
  q=book.new_page(width=w,height=h)
  box=pdf.Rect(82,30,570,774) if not wide else pdf.Rect(81,30,pg.rect.width-34,pg.rect.height-9)
  q.show_pdf_page(pdf.Rect(79,38,w-38,h-35),d,j,clip=box)
  assert pg.get_text().split()==q.get_text().split(),(stem,j)
 book.set_toc(d.get_toc())
 book.save(dst/(stem+'-A4.pdf'),garbage=4,deflate=True)
 if stem=='Margorejo-Volume':
  grids=[sorted(set(round(v['rect'].x0,2) for v in pg.get_drawings() if v['rect'].width<1.5 and v['rect'].height>6)) for pg in book]
  print('grids',grids)
  assert all(g==grids[0] for g in grids)
 else:
  book[0].get_pixmap(matrix=pdf.Matrix(1.7,1.7),clip=pdf.Rect(75,40,568,340)).save('uji/preview-bim.png')

