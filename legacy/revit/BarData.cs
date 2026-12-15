using System;
using System.Collections.Generic;
using System.Linq;
using Autodesk.Revit.DB;
using Autodesk.Revit.DB.Structure;
namespace TitikRancang.Revit;
internal sealed record BarData(double Diameter,string Shape,string Mark,double[][] Cuts,string Error)
{
 public static BarData Capture(Rebar bar,ElementType? type){
  try{
   if(type is not RebarBarType bt)throw new InvalidOperationException("Tipe tulangan tidak terbaca");
   var d=UnitUtils.ConvertFromInternalUnits(bt.BarNominalDiameter,UnitTypeId.Millimeters);
   var shape=bar.Document.GetElement(bar.GetShapeId())?.Name??"";
   var mark=bar.get_Parameter(BuiltInParameter.ALL_MODEL_MARK)?.AsString()??"";
   var cuts=new List<double[]>();
   for(int j=0;j<bar.NumberOfBarPositions;j++){
    if(!bar.DoesBarExistAtPosition(j))continue;
    var segments=bar.GetCenterlineCurves(false,false,false,MultiplanarOption.IncludeAllMultiplanarCurves,j)
     .Select(c=>UnitUtils.ConvertFromInternalUnits(c.Length,UnitTypeId.Meters)).ToArray();
    if(segments.Length==0)throw new InvalidOperationException("Garis tengah kosong");
    cuts.Add(segments);
   }
   var total=UnitUtils.ConvertFromInternalUnits(bar.TotalLength,UnitTypeId.Meters);
   if(cuts.Count!=bar.Quantity||Math.Abs(cuts.Sum(a=>a.Sum())-total)>Math.Max(.001,total*.0001))
    throw new InvalidOperationException("Jumlah atau panjang garis tengah berbeda dari Revit. Periksa set tulangan.");
   return new(Math.Round(d,5),shape,mark,cuts.ToArray(),"");
  }catch(Exception ex){return new(0,"","",[],ex.Message);}
 }
}
