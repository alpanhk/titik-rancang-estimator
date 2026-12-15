from pyrevit import HOST_APP
import System as S
app=HOST_APP.app
root=r'E:\TITIK RANCANG\Titik Rancang Estimator'
dest=root+r'\dist\Kit-5D-2027'
defs=root+r'\revit\TR-5D-Parameters.txt'
base=r'C:\ProgramData\Autodesk\RVT 2027\Templates\English\Default-Multi-Discipline_Metric.rte'
a=S.Reflection.Assembly.Load(S.IO.File.ReadAllBytes(root+r'\revit\dist\TitikRancang.Revit.dll'))
def ty(n): return a.GetType('TitikRancang.Revit.'+n)
def args(*v): return S.Array[S.Object](v)
def install(d):return ty('Setup5D').GetMethod('Install').Invoke(None,args(d,defs))
old=app.SharedParametersFilename
from System.Collections.Generic import HashSet
def guid(i):return S.Guid('582dbae7-a670-4811-9d2f-5335778151%02d'%i)
scope=S.Activator.CreateInstance(ty('Scope'),args(S.Enum.Parse(ty('Extent'),'Project'),False,'',HashSet[S.String](),'',''))
d=app.NewProjectDocument(dest+r'\TR-5D-Integrated.rte')
try:
 print(('existing',install(d)))
 from System.Collections.Generic import List
 B=DB.BuiltInCategory
 def m(x):return float(x)/0.3048
 def pt(x,y,z):return DB.XYZ(m(x),m(y),m(z))
 def line(a,b):return DB.Line.CreateBound(pt(*a),pt(*b))
 def mark(e,z,code):
  for j,v in [(5,z),(6,'Rumah latihan'),(7,code)]:
   p=e.get_Parameter(guid(j))
   if p and not p.IsReadOnly:p.Set(v)
 t=DB.Transaction(d,'Contoh dua lantai')
 t.Start()
 try:
  wt=next(w for w in DB.FilteredElementCollector(d).OfClass(DB.WallType) if w.Kind==DB.WallKind.Basic and 0.09<w.Width*.3048<.24).Duplicate('TR - Dinding latihan')
  wt.get_Parameter(guid(3)).Set('CAT-01')
  ft=next(x for x in DB.FilteredElementCollector(d).OfClass(DB.FloorType) if not x.IsFoundationSlab)
  pts=[(0,0),(6,0),(6,8),(0,8),(0,0)]
  levels=list(DB.FilteredElementCollector(d).OfClass(DB.Level))
  for k in range(3):
   z=k*3.2
   lv=next((v for v in levels if abs(v.Elevation-m(z))<.001),None)
   if not lv:lv=DB.Level.Create(d,m(z))
   tag='Lt'+str(k+1) if k<2 else 'Dak'
   loop=DB.CurveLoop()
   for (x,y),(xx,yy) in zip(pts,pts[1:]):loop.Append(line((x,y,z),(xx,yy,z)))
   loops=List[DB.CurveLoop]();loops.Add(loop)
   floor=DB.Floor.Create(d,loops,ft.Id,lv.Id);mark(floor,tag,'S01')
   if k==2:break
   for j,((x,y),(xx,yy)) in enumerate(zip(pts+[(0,4)],pts[1:]+[(0,0),(6,4)])):
    if j==4:continue
    wall=DB.Wall.Create(d,line((x,y,z),(xx,yy,z)),wt.Id,lv.Id,m(3.0),0.,False,False)
    mark(wall,tag,'A01')
    if j in [0,2,5]:
     d.Regenerate()
     d.Create.NewOpening(wall,pt(1,y,z+(0 if j==5 or (j==0 and k==0) else 1)),pt(2,y,z+2.1))
   ct=next(iter(DB.FilteredElementCollector(d).OfClass(DB.Electrical.ConduitType)))
   conduit=DB.Electrical.Conduit.Create(d,ct.Id,pt(1,2,z+2.7),pt(5,2,z+2.7),lv.Id)
   mark(conduit,tag,'E01')
   sys=next(iter(DB.FilteredElementCollector(d).OfClass(DB.Plumbing.PipingSystemType)))
   typ=next(iter(DB.FilteredElementCollector(d).OfClass(DB.Plumbing.PipeType)))
   pipe=DB.Plumbing.Pipe.Create(d,sys.Id,typ.Id,lv.Id,pt(.5,.5,z+.45),pt(.5,7.5,z+.45))
   mark(pipe,tag,'P01')
  print(t.Commit())
 finally:
  if d.IsModifiable:t.RollBack()
 dest=root+r'\dist\RC3'
 d.SaveAs(dest+r'\Rumah-Latihan.rvt')
 scan=S.Activator.CreateInstance(ty('ModelScan'),args(d,scope))
 for i in range(100):
  if ty('ModelScan').GetMethod('Advance').Invoke(scan,args(d)):break
 snap=ty('ModelScan').GetMethod('Finish').Invoke(scan,args(d,None))
 exchange=S.Activator.CreateInstance(ty('Exchange'),args(dest))
 ty('Exchange').GetMethod('Publish').Invoke(exchange,args(snap))
 print(list(ty('Snapshot').GetProperty('Warnings').GetValue(snap))[:3])
finally:print(d.Close(False))
