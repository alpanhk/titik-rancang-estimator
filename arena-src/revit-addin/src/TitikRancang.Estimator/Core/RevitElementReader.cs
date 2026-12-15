using System;
using System.Collections.Generic;
using System.Linq;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
namespace TitikRancang.Estimator.Core;
/// Panggil hanya di ExternalEvent. Pembacaan penuh menangkap perubahan host, bukaan, tipe dan Undo/Redo.
public static class RevitElementReader
{
    public static string Key(Document d) => d.ProjectInformation.UniqueId + "|" + (string.IsNullOrEmpty(d.PathName) ? "sesi:" + d.GetHashCode() : d.PathName);
    public static (List<Reading> Values, List<string> Unloaded) Read(Document d, SourceScope scope)
    {
        if (Key(d) != scope.ModelKey) throw new InvalidOperationException("Dokumen aktif berbeda. Buka proyek estimasi yang terikat pada model ini.");
        var rows = new List<Reading>(); var un = new List<string>();
        void Scan(Document source, string link, string prefix)
        {
            foreach (Wall w in new FilteredElementCollector(source).OfClass(typeof(Wall)).WhereElementIsNotElementType())
            {
                var key = prefix + "::" + w.UniqueId; if (scope.SelectedIds.Count > 0 && !scope.SelectedIds.Contains(key)) continue;
                decimal? area = null; string basis;
                try { var faces = HostObjectUtils.GetSideFaces(w, ShellLayerType.Interior).Select(r => w.GetGeometryObjectFromReference(r) as Face).ToList(); if (faces.Count == 0 || faces.Any(f => f == null)) throw new InvalidOperationException("Bidang interior tidak tersedia"); var sqft = faces.Sum(f => f!.Area); area = decimal.Round((decimal)UnitUtils.ConvertFromInternalUnits(sqft, UnitTypeId.SquareMeters), 4); basis = $"Σ Face.Area sisi interior ({faces.Count} bidang): {sqft:0.######} ft² → {area:0.####} m²; bukaan tidak dikurangi lagi."; } catch (Exception ex) { basis = "Perlu diperiksa: " + ex.Message; }
                rows.Add(new(key, w.UniqueId, w.Name, source.GetElement(w.LevelId)?.Name ?? "—", link, area, basis));
            }
        }
        Scan(d, "Host", "host"); if (scope.IncludeLinks) { foreach (RevitLinkInstance li in new FilteredElementCollector(d).OfClass(typeof(RevitLinkInstance))) { var ld = li.GetLinkDocument(); if (ld == null) { un.Add(li.UniqueId + "::"); continue; } Scan(ld, li.Name, li.UniqueId); } }
        return (rows, un);
    }
    public static void Highlight(UIDocument ui, Reading s)
    {
        if (s.Stale) throw new InvalidOperationException("Link belum termuat."); var doc = ui.Document;
        if (s.Key.StartsWith("host::")) { var element = doc.GetElement(s.UniqueId) ?? throw new InvalidOperationException("Elemen sumber sudah tidak tersedia."); ui.Selection.SetElementIds([element.Id]); ui.ShowElements(element.Id); return; }
        var link = doc.GetElement(s.Key.Split("::")[0]) as RevitLinkInstance ?? throw new InvalidOperationException("Instance link tidak tersedia."); var linked = link.GetLinkDocument()?.GetElement(s.UniqueId) ?? throw new InvalidOperationException("Elemen tertaut tidak tersedia."); ui.Selection.SetReferences([new Reference(linked).CreateLinkReference(link)]); var box = linked.get_BoundingBox(null); var view = ui.GetOpenUIViews().FirstOrDefault(v => v.ViewId == ui.ActiveView.Id); if (box == null || view == null) return;
        var transform = link.GetTotalTransform().Multiply(box.Transform); var pts = (from x in new[] { box.Min.X, box.Max.X } from y in new[] { box.Min.Y, box.Max.Y } from z in new[] { box.Min.Z, box.Max.Z } select transform.OfPoint(new XYZ(x, y, z))).ToList(); view.ZoomAndCenterRectangle(new XYZ(pts.Min(v => v.X), pts.Min(v => v.Y), pts.Min(v => v.Z)), new XYZ(pts.Max(v => v.X), pts.Max(v => v.Y), pts.Max(v => v.Z)));
    }
}
