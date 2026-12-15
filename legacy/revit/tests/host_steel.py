import System as S
from pyrevit import HOST_APP
from System.Collections.Generic import HashSet
root=r'E:\TITIK RANCANG\Titik Rancang Estimator'
a=S.Reflection.Assembly.Load(S.IO.File.ReadAllBytes(root+r'\revit\dist\TitikRancang.Revit.dll'))
def ty(n): return a.GetType('TitikRancang.Revit.'+n)
def args(*v): return S.Array[S.Object](v)
scope=S.Activator.CreateInstance(ty('Scope'),args(S.Enum.Parse(ty('Extent'),'Project'),False,'',HashSet[S.String](),'',''))
d=HOST_APP.app.NewProjectDocument(DB.UnitSystem.Metric)
try:
 print((d.Title,d.PathName,d.IsReadOnly,d.IsWorkshared))
 def m(n):return DB.UnitUtils.ConvertToInternalUnits(float(n),DB.UnitTypeId.Meters)
 wt=next(w for w in DB.FilteredElementCollector(d).OfClass(DB.WallType) if w.Kind==DB.WallKind.Basic)
 print(wt.Width*0.3048)
 t=DB.Transaction(d,'Uji volume')
 t.Start()
 try:
  lv=DB.Level.Create(d,0.0)
  wall=DB.Wall.Create(d,DB.Line.CreateBound(DB.XYZ.Zero,DB.XYZ(m(10),0,0)),wt.Id,lv.Id,m(2.8),0.,False,True)
  for off in [4,8]:
   other=DB.Wall.Create(d,DB.Line.CreateBound(DB.XYZ(0,m(off),0),DB.XYZ(m(10),m(off),0)),wt.Id,lv.Id,m(2.8),0.,False,False)
  d.Regenerate()
  d.Create.NewOpening(other,DB.XYZ(m(1),m(8),m(.5)),DB.XYZ(m(3),m(8),m(2)))
  from System.Collections.Generic import List
  st=DB.Structure
  bt=st.RebarBarType.Create(d)
  lines=List[DB.Curve]()
  lines.Add(DB.Line.CreateBound(DB.XYZ(m(.3),0,m(.3)),DB.XYZ(m(4.3),0,m(.3))))
  rb=st.Rebar.CreateFromCurves(d,st.RebarStyle.Standard,bt,wall,DB.XYZ.BasisY,lines,st.BarTerminationsData(d),True,True)
  print(rb.TotalLength)
  t.Commit()
 finally:
  if t.HasStarted() and not t.HasEnded():t.RollBack()
 for h in [2.8]:
  if h>3:
   t=DB.Transaction(d,'Uji tinggi')
   t.Start()
   wall.get_Parameter(DB.BuiltInParameter.WALL_USER_HEIGHT_PARAM).Set(m(h))
   t.Commit()
  scan=S.Activator.CreateInstance(ty('ModelScan'),args(d,scope))
  for i in range(20):
   if ty('ModelScan').GetMethod('Advance').Invoke(scan,args(d)):break
  snap=ty('ModelScan').GetMethod('Finish').Invoke(scan,args(d,None))
  exchange=S.Activator.CreateInstance(ty('Exchange'),args(root+r'\uji\revit-steel'))
  ty('Exchange').GetMethod('Publish').Invoke(exchange,args(snap))
  print([(ty('Reading').GetProperty('Method').GetValue(r),ty('Reading').GetProperty('Quantity').GetValue(r)) for r in ty('Snapshot').GetProperty('Rows').GetValue(snap)])
  print(list(ty('Snapshot').GetProperty('Warnings').GetValue(snap)))
finally:
 if d.IsModifiable:t.RollBack()
 print(d.Close(False))
