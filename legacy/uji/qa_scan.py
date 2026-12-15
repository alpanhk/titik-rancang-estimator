import System
from System import Array,Object,Activator
from System.Collections.Generic import HashSet
from System.IO import File,Path
base=r'E:\TITIK RANCANG\Titik Rancang Estimator\dist\Studio-5.4.0\Uji-Revit'
asm=next(a for a in System.AppDomain.CurrentDomain.GetAssemblies() if a.GetName().Name=='TitikRancang.Revit' and '5.4.0' in a.Location)
print(asm.Location)
def typ(n):
 return asm.GetType('TitikRancang.Revit.'+n,True)
def new(n,*args):
 return Activator.CreateInstance(typ(n),Array[Object](args))
def call(obj,n,*args):
 return obj.GetType().GetMethod(n).Invoke(obj,Array[Object](args))
app=__import__('pyrevit').HOST_APP.app
print(app.VersionNumber)
d=app.NewProjectDocument(r'C:\ProgramData\Autodesk\RVT 2027\Templates\Default_M_ENU.rte')
try:
 level=next(iter(DB.FilteredElementCollector(d).OfClass(DB.Level)))
 wt=next(w for w in DB.FilteredElementCollector(d).OfClass(DB.WallType) if w.Kind==DB.WallKind.Basic and abs(w.Width*0.3048-.2)<.000001)
 def line(y,l):
  return DB.Line.CreateBound(DB.XYZ(0,y,level.Elevation),DB.XYZ(l/.3048,y,level.Elevation))
 tx=DB.Transaction(d,'QA walls')
 tx.Start()
 walls=[DB.Wall.Create(d,line(y,l),wt.Id,level.Id,3/.3048,0,False,False) for y,l in [(0,6),(20,4)]]
 assert tx.Commit()==DB.TransactionStatus.Committed
 d.SaveAs(Path.Combine(base,'QA-'+System.Guid.NewGuid().ToString('N')[:7]+'.rvt'))
 scope=new('Scope',System.Enum.Parse(typ('Extent'),'Project'),False,'',HashSet[System.String](),'','')
 prev=None
 for name in ['awal','ubah']:
  if name=='ubah':
   tx=DB.Transaction(d,'QA update length')
   tx.Start()
   walls[1].Location.Curve=line(20,6)
   assert tx.Commit()==DB.TransactionStatus.Committed
   d.Save()
  print([(w.Id.Value,w.get_Parameter(DB.BuiltInParameter.HOST_AREA_COMPUTED).AsDouble()*.3048**2,w.get_Parameter(DB.BuiltInParameter.HOST_VOLUME_COMPUTED).AsDouble()*.3048**3) for w in walls])
  scan=new('ModelScan',d,scope)
  while not call(scan,'Advance',d): pass
  prev=call(scan,'Finish',d,prev)
  ex=new('Exchange',Path.Combine(base,name))
  call(ex,'Publish',prev)
  path=typ('Exchange').GetProperty('FileName').GetValue(ex,None)
  File.Copy(path,Path.Combine(base,name+'.json'),True)
  print(path)
  System.IO.DirectoryInfo(Path.GetDirectoryName(path)).GetFiles()
finally:
 if d.IsModifiable: tx.RollBack()
 d.Close(False)

