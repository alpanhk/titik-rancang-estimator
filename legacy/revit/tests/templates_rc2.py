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
from System.Collections.Generic import List
def guid(i):return S.Guid('582dbae7-a670-4811-9d2f-5335778151%02d'%i)
def make(src,label,cats):
 d=app.NewProjectTemplateDocument(S.IO.Path.Combine(S.IO.Path.GetDirectoryName(base),src+'.rte'))
 try:
  print((label,install(d),install(d),app.SharedParametersFilename==old))
  t=DB.Transaction(d,'Kontrol 5D')
  t.Start()
  try:
   for cat,caption in cats:
    schedule=DB.ViewSchedule.CreateSchedule(d,DB.ElementId(cat))
    schedule.Name='TR 5D - '+caption
    fields=list(schedule.Definition.GetSchedulableFields())
    for field in fields:
     if field.GetName(d).startswith('TR_') or field.GetName(d) in ['Family and Type','Level','Base Constraint','Area','Volume','Length','Count']:
      schedule.Definition.AddField(field)
    print((caption,schedule.Definition.GetFieldCount()))
   vt=next(x for x in DB.FilteredElementCollector(d).OfClass(DB.ViewFamilyType) if x.ViewFamily==DB.ViewFamily.ThreeDimensional)
   view=DB.View3D.CreateIsometric(d,vt.Id)
   view.Name='TR 5D - KONTROL ZONA'
   view.DisplayStyle=DB.DisplayStyle.Shading
   ids=List[DB.ElementId]()
   for cat,cap in cats:ids.Add(DB.ElementId(cat))
   fill=next(x for x in DB.FilteredElementCollector(d).OfClass(DB.FillPatternElement) if x.GetFillPattern().IsSolidFill)
   for i,txt,col in [(8,'Dikecualikan',(145,153,163)),(5,'Zona kosong',(247,162,35))]:
    pid=DB.SharedParameterElement.Lookup(d,guid(i)).Id
    rule=DB.ParameterFilterRuleFactory.CreateEqualsRule(pid,S.Int32(1)) if i==8 else DB.ParameterFilterRuleFactory.CreateHasNoValueParameterRule(pid)
    f=DB.ParameterFilterElement.Create(d,'TR 5D - '+txt,ids,DB.ElementParameterFilter(rule))
    view.AddFilter(f.Id)
    og=DB.OverrideGraphicSettings()
    og.SetSurfaceForegroundPatternId(fill.Id)
    og.SetSurfaceForegroundPatternColor(DB.Color(*col))
    view.SetFilterOverrides(f.Id,og)
   print(t.Commit())
  finally:
   if d.IsModifiable:t.RollBack()
  d.SaveAs(dest+'\\TR-5D-'+label+'.rte')
 finally:d.Close(False)
B=DB.BuiltInCategory
arc=[(B.OST_Walls,'Dinding'),(B.OST_Doors,'Pintu'),(B.OST_Windows,'Jendela'),(B.OST_Floors,'Lantai')]
struc=[(B.OST_StructuralColumns,'Kolom'),(B.OST_StructuralFraming,'Balok'),(B.OST_StructuralFoundation,'Fondasi')]
mep=[(B.OST_PipeCurves,'Pipa'),(B.OST_DuctCurves,'Ducting'),(B.OST_Conduit,'Konduit')]
make("Default-Multi-Discipline_Metric","Integrated",arc+struc+mep)
make("DefaultMetric","Architecture",arc)
make("Structural Analysis-DefaultMetric","Structure",struc)
make("Systems-Default_Metric","MEP",mep)
