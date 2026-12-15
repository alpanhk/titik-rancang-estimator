import pymupdf as pdf,sys,collections
for f in sys.argv[1:]:
 d=pdf.open(f)
 for i,p in enumerate(d):
  spans=[s for b in p.get_text('dict')['blocks'] for l in b.get('lines',[]) for s in l['spans'] if s['text'].strip()]
  edges=[a['rect'] for a in p.get_drawings()]
  print(i+1,round(min(e.x0 for e in edges),1),round(max(e.x1 for e in edges),1),collections.Counter((s['font'],round(s['size'],1)) for s in spans).most_common(3),'###' in p.get_text())

