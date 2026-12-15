using System;
using System.Collections.Generic;
using System.Linq;
using Autodesk.Revit.DB;
namespace TitikRancang.Revit;

internal sealed record MeasureData(string ElementId,string Zone,double[] Dimensions,double[][] Edges)
{
 public static MeasureData Capture(Element e, Transform transform)
 {
  var lines=new List<double[]>();
  var dims=Array.Empty<double>();
  var zone="";
  static double M(double v)=>Math.Round(UnitUtils.ConvertFromInternalUnits(v,UnitTypeId.Meters),8);
  try {
   zone=e.LookupParameter("Zona")?.AsString()??e.LookupParameter("Zone")?.AsString()??"";
   var solids=new List<Solid>();
   void Collect(GeometryElement? geo){
    if(geo==null)return;
    foreach(GeometryObject obj in geo){
     if(obj is GeometryInstance gi)Collect(gi.GetInstanceGeometry());
     if(obj is Solid s && s.Edges.Size>0 && s.Volume>0)solids.Add(s);
    }
   }
   Collect(e.get_Geometry(new Options{DetailLevel=ViewDetailLevel.Medium}));
   foreach(var s in solids){
    foreach(Edge edge in s.Edges){
     var pts=edge.Tessellate();
     for(int k=1;k<pts.Count;k++){
      var a=transform.OfPoint(pts[k-1]);var b=transform.OfPoint(pts[k]);
      lines.Add([M(a.X),M(a.Y),M(a.Z),M(b.X),M(b.Y),M(b.Z)]);
      if(lines.Count>256)break;
     }
     if(lines.Count>256)break;
    }
    if(lines.Count>256)break;
   }
   if(lines.Count>256)lines.Clear();
   if(e is Wall wall && wall.Location is LocationCurve lc && lc.Curve is Line line && Math.Abs(line.Direction.Z)<1e-7 && wall.CrossSection==WallCrossSection.Vertical && wall.WallType.Kind==WallKind.Basic){
    var height=wall.get_Parameter(BuiltInParameter.WALL_USER_HEIGHT_PARAM)?.AsDouble()??0;
    if(height>0)dims=[M(line.Length),M(wall.Width),M(height)];
   }
   else if(solids.Count==1 && solids[0].Faces.Size==6 && solids[0].Edges.Size==12){
    var s=solids[0];
    var face=s.Faces.Cast<Face>().OfType<PlanarFace>().FirstOrDefault(f=>f.FaceNormal.Z>0.9999999);
    if(face!=null && face.EdgeLoops.Size==1 && face.EdgeLoops.get_Item(0).Size==4){
     var edges=face.EdgeLoops.get_Item(0).Cast<Edge>().Select(x=>x.AsCurve()).OfType<Line>().ToArray();
     if(edges.Length==4 && Math.Abs(edges[0].Direction.DotProduct(edges[1].Direction))<1e-8){
      double l=edges[0].Length,w=edges[1].Length;
      var corners=s.Edges.Cast<Edge>().SelectMany(x=>x.Tessellate()).ToArray();
      var h=corners.Max(q=>q.Z)-corners.Min(q=>q.Z);
      if(h>0 && Math.Abs(l*w*h-s.Volume)<1e-7*s.Volume)
       dims=[M(Math.Max(l,w)),M(Math.Min(l,w)),M(h)];
     }
    }
   }
  } catch(Exception){lines.Clear();dims=[];}
  return new(e.Id.Value.ToString(),zone,dims,lines.ToArray());
 }
}
