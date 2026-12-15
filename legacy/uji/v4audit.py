import openpyxl as xl,pymupdf as pdf,json
from pathlib import Path
r=Path('dist/4.0.0')
b=xl.load_workbook(r/'Margorejo.xlsx',read_only=True)
t=list(dict.fromkeys(row[0] for row in b['RAB'].iter_rows(min_row=7,min_col=8,max_col=8,values_only=True) if row[0]))
d=pdf.open(r/'Margorejo-Cetak.pdf')
c=[s[4] for p in list(d)[12:27] for s in p.get_text('words') if s[4] in t and s[0]<135]
assert len(t)==41 and c==t
print('41 AHSP in sequence')
for name,size,count in [('Margorejo-Cetak',595.28,30),('Rumah-Latihan',595.28,9),('Urutan-A3',841.89,3)]:
 doc=pdf.open(r/(name+'.pdf'))
 assert len(doc)==count
 for p in doc:
  assert abs(min(p.rect.width,p.rect.height)-size)<.1
  assert abs(min(o['rect'].x0 for o in p.get_drawings())-85.04)<.5
  assert '###' not in p.get_text()
 print(name,count,'OK')
a,b=[json.load(open(p,encoding='utf-8-sig')) for p in [r/'snapshot.json',Path('uji/host400/snapshot.json')]]
for x in a,b:x.pop('timestamp')
assert a==b and len(a['rows'])==104 and len(set(x['uid'] for x in a['rows']))==17
print('Revit 17 elements 104 rows OK')
for file,total,n in [('installed4',26913000,0),('margo4',519568000,21)]:
 d=json.load(open('uji/'+file+'.json',encoding='utf-8'))
 assert d['total']==total and len(d['issues'])==n
 print(file,total,n)
