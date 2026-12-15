from pathlib import Path
import win32com.client as com,pymupdf
root=Path('dist/Studio-5.4.0/Uji-Revit/final').resolve()
x=com.DispatchEx('Excel.Application')
x.DisplayAlerts=False
try:
 for m,total in [('A',12620000),('B',12650000)]:
  w=x.Workbooks.Open(str(root/('RAB-'+m+'.xlsx')),0,True)
  x.CalculateFull()
  def v(s,c):return float(w.Worksheets(s).Range(c).Value2)
  for s,cells in [('RAB',['G7','G8','G9']),('RAB LOG',['J18','J19']),('Backup Volume',['P16','P17']),('Backup Volume',['O16','O17'])]:
   vals=[round(v(s,c),5) for c in cells]
   print(m,s,cells,vals)
   assert vals==[36,7.2,1][:len(vals)]
  print('Excel',v('Rekap','E17'))
  assert round(v('Rekap','E17'))==total
  assert [round(v('HSP',c)) for c in ['H7','H8']]==([15,15] if m=='A' else [0,0])
  w.Close(False)
  d=pymupdf.open(root/('Jilid-'+m+'.pdf'))
  pages=[' '.join(p.get_text().split()) for p in d]
  assert len(d)==7 and format(total,',.2f') in pages[1]
  assert 'D01 m² 36 ' in pages[2] and 'D02 m³ 7.2 ' in pages[2] and 'ls 1 200,000.00' in pages[2]
  assert '36.00 36.00' in pages[3] and '7.20 7.20' in pages[3]
  assert pages[5].count(('15.00' if m=='A' else '0.00')+' % x D')==2
  print('PDF',m,total,'PASS')
finally:
 x.Workbooks.Close()
 x.Quit()
