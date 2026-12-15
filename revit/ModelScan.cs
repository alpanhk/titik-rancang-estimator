using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using Autodesk.Revit.DB;
using Autodesk.Revit.DB.Structure;
using Autodesk.Revit.UI;
using B = Autodesk.Revit.DB.BuiltInCategory;
using P = Autodesk.Revit.DB.BuiltInParameter;

namespace TitikRancang.Revit;

internal enum Extent { Project, Selection, View }
internal record Scope(Extent Extent, bool Links, string ViewId, HashSet<string> Picked, string Parameter, string Value)
{
    public string Label
    {
        get
        {
            var label = Extent switch
            {
                Extent.View => "Tampilan tetap " + ViewId,
                Extent.Selection => $"Pilihan tetap · {Picked.Count} elemen · " +
                    Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(string.Join("|", Picked.Order(StringComparer.Ordinal)))))[..12],
                _ => "Seluruh proyek"
            };
            return label + (Links ? " + tautan" : " · host") + (Parameter.Length == 0 ? "" : $" · {Parameter} = {Value}");
        }
    }

    public static HashSet<string> Selection(Document host, IEnumerable<Reference> references)
    {
        var ids = new HashSet<string>(StringComparer.Ordinal);
        foreach (var reference in references)
        {
            var target = host.GetElement(reference.ElementId);
            if (target is RevitLinkInstance link && reference.LinkedElementId != ElementId.InvalidElementId)
            {
                if (link.GetLinkDocument()?.GetElement(reference.LinkedElementId) is Element child)
                    ids.Add(link.UniqueId + "/" + child.UniqueId);
            }
            else if (target != null) ids.Add(target.UniqueId);
        }
        return ids;
    }
}

internal sealed class ModelScan
{
    // Categories included in takeoff. Parts and stacked wall containers are deliberately excluded.
    internal static readonly Dictionary<B, string> Categories = new()
    {
        [B.OST_Walls] = "Dinding", [B.OST_Floors] = "Lantai", [B.OST_Roofs] = "Atap", [B.OST_Ceilings] = "Plafon",
        [B.OST_Doors] = "Pintu", [B.OST_Windows] = "Jendela", [B.OST_Stairs] = "Tangga", [B.OST_Ramps] = "Ramp",
        [B.OST_StairsRailing] = "Pagar tangga", [B.OST_CurtainWallPanels] = "Panel fasad", [B.OST_CurtainWallMullions] = "Profil fasad",
        [B.OST_Columns] = "Kolom arsitektur", [B.OST_StructuralColumns] = "Kolom struktur",
        [B.OST_StructuralFoundation] = "Fondasi", [B.OST_StructuralFraming] = "Rangka struktur",
        [B.OST_Rebar] = "Tulangan", [B.OST_StructuralStiffener] = "Pengaku", [B.OST_Furniture] = "Furnitur",
        [B.OST_PipeCurves] = "Pipa", [B.OST_FlexPipeCurves] = "Pipa fleksibel", [B.OST_PipeFitting] = "Sambungan pipa",
        [B.OST_PipeAccessory] = "Aksesori pipa", [B.OST_PlumbingFixtures] = "Saniter", [B.OST_Sprinklers] = "Sprinkler",
        [B.OST_DuctCurves] = "Ducting", [B.OST_FlexDuctCurves] = "Ducting fleksibel", [B.OST_DuctTerminal] = "Terminal udara",
        [B.OST_DuctFitting] = "Sambungan ducting", [B.OST_DuctAccessory] = "Aksesori ducting",
        [B.OST_MechanicalEquipment] = "Peralatan mekanis", [B.OST_ElectricalFixtures] = "Titik listrik",
        [B.OST_ElectricalEquipment] = "Peralatan listrik", [B.OST_LightingFixtures] = "Lampu", [B.OST_Conduit] = "Konduit",
        [B.OST_CableTray] = "Tray kabel", [B.OST_ConduitFitting] = "Sambungan konduit", [B.OST_CableTrayFitting] = "Sambungan tray kabel",
        [B.OST_Toposolid] = "Topografi", [B.OST_Site] = "Tapak", [B.OST_Planting] = "Tanaman",
        [B.OST_Parking] = "Parkir", [B.OST_GenericModel] = "Model generik", [B.OST_Casework] = "Kabinet"
    };
    static readonly CultureInfo Id = CultureInfo.GetCultureInfo("id-ID");
    readonly List<Reading> rows = [];
    readonly HashSet<string> unloaded = [];
    readonly List<string> warnings = [];
    readonly Queue<Batch> pending = [];
    readonly string model;
    int done, total;
    sealed record Batch(string Link, string Source, string Name, Queue<long> Elements);
    public Scope Scope { get; }
    public string Progress => $"Membaca {done:N0} dari {total:N0} elemen…";
    public static string Key(Document doc) => doc.CreationGUID.ToString("D");

    public ModelScan(Document host, Scope scope)
    {
        model = Key(host);
        Scope = scope;
        if (scope.Extent == Extent.Selection && scope.Picked.Count == 0)
            throw new InvalidOperationException("Pilih elemen pada model terlebih dahulu.");
        ElementId? viewId = null;
        if (scope.Extent == Extent.View)
        {
            viewId = host.GetElement(scope.ViewId)?.Id;
            if (viewId == null || !FilteredElementCollector.IsViewValidForElementIteration(host, viewId))
                throw new InvalidOperationException("Tampilan pilihan tidak dapat dibaca. Pilih ulang lingkup.");
        }
        using var categories = new ElementMulticategoryFilter(Categories.Keys.ToArray());
        void Collect(Document source, RevitLinkInstance? link)
        {
            var linkUid = link?.UniqueId ?? "";
            using var collector = viewId == null ? new FilteredElementCollector(source)
                : link == null ? new FilteredElementCollector(host, viewId)
                : new FilteredElementCollector(host, viewId, link.Id);
            var ids = collector.WhereElementIsNotElementType().WherePasses(categories).ToElementIds();
            if (scope.Extent == Extent.Selection && !scope.Picked.Contains(linkUid))
            {
                var selected = new HashSet<long>();
                foreach (var key in scope.Picked)
                {
                    var parts = key.Split('/');
                    if (parts.Length == 1 ? link != null : parts[0] != linkUid) continue;
                    if (source.GetElement(parts[^1]) is Element target) selected.Add(target.Id.Value);
                }
                ids = ids.Where(i => selected.Contains(i.Value)).ToArray();
            }
            total += ids.Count;
            if (ids.Count > 0)
                pending.Enqueue(new(linkUid, Key(source), link?.Name ?? "", new(ids.Select(i => i.Value))));
        }
        Collect(host, null);
        if (!scope.Links) return;
        using var links = new FilteredElementCollector(host);
        foreach (RevitLinkInstance instance in links.OfClass(typeof(RevitLinkInstance)))
        {
            if (scope.Extent == Extent.Selection && !scope.Picked.Contains(instance.UniqueId)
                && !scope.Picked.Any(s => s.StartsWith(instance.UniqueId + "/", StringComparison.Ordinal))) continue;
            if (instance.GetLinkDocument() is Document doc) Collect(doc, instance);
            else
            {
                unloaded.Add(instance.UniqueId);
                warnings.Add($"Tautan tidak termuat · {instance.Name} · {instance.UniqueId}. Periksa nilai lama.");
            }
        }
    }

    // Called only in a Revit API context. Keep plain IDs and DTOs between slices.
    public bool Advance(Document host)
    {
        if (model != Key(host)) throw new InvalidOperationException("Dokumen aktif berubah.");
        var timer = Stopwatch.StartNew();
        while (pending.TryPeek(out var batch))
        {
            var doc = batch.Link.Length == 0 ? host : (host.GetElement(batch.Link) as RevitLinkInstance)?.GetLinkDocument();
            if (doc == null || Key(doc) != batch.Source) throw new InvalidOperationException("Tautan berubah saat pembacaan.");
            while (batch.Elements.TryDequeue(out var id))
            {
                var e = doc.GetElement(new ElementId(id)) ?? throw new InvalidOperationException("Elemen berubah saat pembacaan.");
                if (!e.IsTransient && !e.ViewSpecific && e is not Wall { IsStackedWall: true }
                    && e is not FamilyInstance { SuperComponent: not null }) Read(doc, e, batch, batch.Link==""?Transform.Identity:((RevitLinkInstance)host.GetElement(batch.Link)).GetTotalTransform());
                done++;
                if (timer.ElapsedMilliseconds >= 40) return false;
            }
            pending.Dequeue();
        }
        return true;
    }

    public Snapshot Finish(Document doc, Snapshot? previous)
    {
        if (pending.Count != 0) throw new InvalidOperationException("Pembacaan belum selesai.");
        if (rows.Count == 0) warnings.Add("Tidak ada elemen dalam kategori dan lingkup terpilih.");
        return new Snapshot(1, model, doc.Title, doc.PathName, Scope.Label, doc.IsModified, false,
            DateTimeOffset.Now.ToString("O"), warnings.ToArray(), rows.ToArray()).Complete(previous, unloaded);
    }

    static string ParameterText(Element e, ElementType? type, string name)
    {
        var choices = e.GetParameters(name);
        if (choices.Count == 0 && type != null) choices = type.GetParameters(name);
        if (choices.Count > 1) throw new InvalidOperationException($"Nama parameter ganda · {name}.");
        var value = choices.FirstOrDefault();
        return value?.AsString() ?? value?.AsValueString() ?? "";
    }

    void Read(Document doc, Element e, Batch batch, Transform transform)
    {
        string Name(ElementId id) => id == ElementId.InvalidElementId ? "" : doc.GetElement(id)?.Name ?? "";
        var category = Categories[e.Category.BuiltInCategory];
        var type = doc.GetElement(e.GetTypeId()) as ElementType;
        var level = Name(e.LevelId);
        if (level.Length == 0)
            foreach (var param in new[] { P.INSTANCE_REFERENCE_LEVEL_PARAM, P.RBS_START_LEVEL_PARAM, P.FAMILY_LEVEL_PARAM, P.FAMILY_BASE_LEVEL_PARAM })
                if (e.get_Parameter(param)?.AsElementId() is ElementId id && (level = Name(id)).Length != 0) break;
        var phase = e.HasPhases() ? Name(e.CreatedPhaseId) : "";
        var option = e.DesignOption?.Name ?? "";
        var workset = doc.GetWorksetTable().GetWorkset(e.WorksetId)?.Name ?? "";
        var code = type?.get_Parameter(P.ASSEMBLY_CODE)?.AsString() ?? "";
        if (Scope.Parameter.Length != 0)
        {
            var actual = Scope.Parameter.ToLowerInvariant() switch
            {
                "level" => level, "fase" => phase, "workset" => workset, "opsi" => option, "kategori" => category,
                "kode" => code, "family" => type?.FamilyName ?? "", "tipe" => type?.Name ?? "",
                _ => ParameterText(e, type, Scope.Parameter)
            };
            if (!actual.Equals(Scope.Value, StringComparison.OrdinalIgnoreCase)) return;
        }
        if(e.get_Parameter(Setup5D.Id(8))?.AsInteger()==1){warnings.Add("TR_Exclude • "+batch.Name+" / "+e.Id);return;}
        var tags=new Dictionary<string,string>();
        for(int i=0;i<Setup5D.Names.Length;i++){
            if(i==8)continue;
            var v=Setup5D.Read(i<5?type:e,i);
            if(v.Length!=0)tags[Setup5D.Names[i]]=v;
        }
        var uid = e.UniqueId;
        var geometry=MeasureData.Capture(e,transform);
        void Add(string method, string unit, double? value, string basis, Material? material = null, bool paint = false)
        {
            var key = Reading.Id(model, batch.Link, batch.Source, uid, method, (material?.UniqueId ?? "") + (paint ? ":paint" : ""));
            rows.Add(new(key, uid, batch.Link, category, type?.FamilyName ?? "", type?.Name ?? e.Name, level,
                (paint ? "Cat · " : "") + (material?.Name ?? ""), method, unit, value, basis, false,
                phase, workset, option, code, batch.Name,geometry.ElementId,tags.GetValueOrDefault("TR_Zone",geometry.Zone),
                geometry.Dimensions.Length==3 ? method switch {
                    "area" or "exterior" when e is Wall => [geometry.Dimensions[0],0,geometry.Dimensions[2]],
                    "area" when e is Floor => [geometry.Dimensions[0],geometry.Dimensions[1],0],
                    "volume" => geometry.Dimensions,
                    _ => null
                }:null, method=="count"?geometry.Edges:null, method=="length" && e is Rebar rb ? BarData.Capture(rb,type):null,tags));
        }
        void Measure(string method, string basis, Func<double> raw, Material? material = null, bool paint = false)
        {
            var (from, unit, target) = method switch
            {
                "length" => ("ft", "m", UnitTypeId.Meters),
                "volume" or "material_volume" => ("ft³", "m³", UnitTypeId.CubicMeters),
                _ => ("ft²", "m²", UnitTypeId.SquareMeters)
            };
            try
            {
                var original = raw();
                if (!double.IsFinite(original) || original <= 0) throw new InvalidOperationException("Nilai tidak positif.");
                var result = UnitUtils.ConvertFromInternalUnits(original, target);
                Add(method, unit, result, $"{basis} · {original.ToString("G12", Id)} {from} → {result.ToString("G12", Id)} {unit}", material, paint);
            }
            catch (Exception error)
            {
                Add(method, unit, null, $"Perlu diperiksa · {basis} · {error.Message}", material, paint);
            }
        }
        bool Parameter(string method, P parameter)
        {
            if (e.get_Parameter(parameter) is not { HasValue: true, StorageType: StorageType.Double } p) return false;
            Measure(method, parameter.ToString(), p.AsDouble);
            return true;
        }
        if (e is Rebar bar)
        {
            Add("count", "bh", bar.Quantity, "Rebar.Quantity · batang termodelkan");
            Measure("length", "Rebar.TotalLength", () => bar.TotalLength);
            Measure("volume", "Rebar.Volume", () => bar.Volume);
        }
        else
        {
            Add("count", "bh", 1, "Satu instance Revit");
            if (e is Wall wall)
            {
                double FaceArea(ShellLayerType side) => HostObjectUtils.GetSideFaces(wall, side)
                    .Sum(r => (wall.GetGeometryObjectFromReference(r) as Face)?.Area ??
                        throw new InvalidOperationException("Bidang tidak tersedia."));
                Measure("area", "Σ Face.Area interior bersih, bukaan tidak dikurangi lagi", () => FaceArea(ShellLayerType.Interior));
                Measure("exterior", "Σ Face.Area eksterior bersih, bukaan tidak dikurangi lagi", () => FaceArea(ShellLayerType.Exterior));
            }
            else if (!Parameter("area", P.HOST_AREA_COMPUTED)) Parameter("area", P.RBS_CURVE_SURFACE_AREA);
            Parameter("volume", P.HOST_VOLUME_COMPUTED);
            if (!Parameter("length", P.CURVE_ELEM_LENGTH) && !Parameter("length", P.INSTANCE_LENGTH_PARAM)
                && e.Location is LocationCurve location) Measure("length", "LocationCurve.Curve.Length", () => location.Curve.Length);
        }
        foreach (var paint in new[] { false, true })
        foreach (var id in e.GetMaterialIds(paint))
        {
            if (doc.GetElement(id) is not Material mat) continue;
            Measure("material_area", paint ? "GetMaterialArea · cat" : "GetMaterialArea · lapisan", () => e.GetMaterialArea(id, paint), mat, paint);
            if (paint) continue;
            Measure("material_volume", "GetMaterialVolume", () => e.GetMaterialVolume(id), mat);
            if (rows[^1].Quantity is not double volume) continue;
            if (doc.GetElement(mat.StructuralAssetId) is PropertySetElement asset)
            {
                using var structural = asset.GetStructuralAsset();
                var density = UnitUtils.ConvertFromInternalUnits(structural.Density, UnitTypeId.KilogramsPerCubicMeter);
                if (density > 0 && double.IsFinite(density))
                {
                    Add("weight", "kg", volume * density, $"GetMaterialVolume {volume.ToString("G12", Id)} m³ × StructuralAsset.Density {density.ToString("G12", Id)} kg/m³", mat);
                    continue;
                }
            }
            if (e is Rebar || e.Category.BuiltInCategory is B.OST_StructuralFraming or B.OST_StructuralColumns)
                Add("weight", "kg", null, "Perlu diperiksa · massa jenis material tidak tersedia.", mat);
        }
    }
}
