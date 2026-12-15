from pathlib import Path
import pymupdf as pdf
for file in Path('dist/Studio-5.4.0/Uji-Revit/rapi').glob('*.pdf'):
 d=pdf.open(file)
 print(file.name,len(d))
 for p in d:
  boxes=[i['rect'] for i in p.get_drawings() if i['rect'].width>15]
  if boxes:
   print(p.number+1,round(min(b.x0 for b in boxes)*25.4/72,1),round((p.rect.width-max(b.x1 for b in boxes))*25.4/72,1))
  if p.number==1:p.get_pixmap(matrix=pdf.Matrix(1,1),clip=pdf.Rect(0,40,595,470)).save(str(file.with_suffix('.png')))


