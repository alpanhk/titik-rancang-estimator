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
 t=DB.Transaction(d,'Latihan')
 t.Start()
 try:
  def m(n):return DB.UnitUtils.ConvertToInternalUnits(float(n),DB.UnitTypeId.Meters)
  wt=next(w for w in DB.FilteredElementCollector(d).OfClass(DB.WallType) if w.Kind==DB.WallKind.Basic)
  wt=wt.Duplicate('TR-LATIHAN-DINDING-01')
  for j,val in enumerate(['DND01','Dinding standar','Simulasi','CAT-01','CAT-02']):wt.get_Parameter(guid(j)).Set(val)
  lv=min(DB.FilteredElementCollector(d).OfClass(DB.Level),key=lambda l:abs(l.Elevation))
  for k in range(3):
   wall=DB.Wall.Create(d,DB.Line.CreateBound(DB.XYZ(0,m(k*4),0),DB.XYZ(m(10),m(k*4),0)),wt.Id,lv.Id,m(3),0.,False,False)
   if k==0:
    for j,val in [(5,'Z01'),(6,'Gedung A'),(7,'A01'),(9,'Latihan')]:wall.get_Parameter(guid(j)).Set(val)
    d.Regenerate()
    d.Create.NewOpening(wall,DB.XYZ(m(2),0,0),DB.XYZ(m(3),0,m(2)))
   if k==2:wall.get_Parameter(guid(8)).Set(1)
  print(t.Commit())
 finally:
  if d.IsModifiable:t.RollBack()
 d.SaveAs(dest+r'\Latihan-5D.rvt')
 scan=S.Activator.CreateInstance(ty('ModelScan'),args(d,scope))
 for i in range(100):
  if ty('ModelScan').GetMethod('Advance').Invoke(scan,args(d)):break
 snap=ty('ModelScan').GetMethod('Finish').Invoke(scan,args(d,None))
 exchange=S.Activator.CreateInstance(ty('Exchange'),args(dest))
 ty('Exchange').GetMethod('Publish').Invoke(exchange,args(snap))
 print(list(ty('Snapshot').GetProperty('Warnings').GetValue(snap))[:3])
finally:print(d.Close(False))
