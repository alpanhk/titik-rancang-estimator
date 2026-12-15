import pymupdf as pdf,sys,collections,openpyxl
from pathlib import Path
r=Path(sys.argv[1])
for filename in ['Rumah','Margorejo']:
 d=pdf.open(r/(filename+'.pdf'))
 b=openpyxl.load_workbook(r/(filename+'.xlsx'),read_only=True)
 codes=list(dict.fromkeys(x[0] for x in b['RAB'].iter_rows(min_row=7,min_col=8,max_col=8,values_only=True) if x[0]))
 found=[]
 print(filename,len(d),len(codes))
 for p in d:
  words=p.get_text('words');t=p.get_text()
  shapes=[s['rect'] for s in p.get_drawings()]
  if not shapes:print('Empty',p.number+1);continue
  left=min(x.x0 for x in shapes);right=max(x.x1 for x in shapes)
  fonts=collections.Counter(round(s['size'],1) for b1 in p.get_text('dict')['blocks'] for l in b1.get('lines',[]) for s in l['spans'] if s['text'].strip())
  if 'Analisa' in t and 'Koefisien' in t:found.extend(x[4] for x in words if x[4] in codes and x[0]<137)
  print(p.number+1,round(left,1),round(right,1),fonts.most_common(1)[0][0],len(words),t[:13].replace('\n',' '),('###' in t))
  if filename=='Rumah' and p.number in (1,2,3,4,5):p.get_pixmap(matrix=pdf.Matrix(1.1,1.1),clip=pdf.Rect(50,30,p.rect.width-25,485)).save('uji/preview'+str(p.number)+'.png')
 print('codes',len(found),found==codes)

