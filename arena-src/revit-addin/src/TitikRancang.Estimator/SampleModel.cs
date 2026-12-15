using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using Microsoft.Win32;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
using TitikRancang.Estimator.Core;
using TitikRancang.Estimator.Data;
using TitikRancang.Estimator.Export;
namespace TitikRancang.Estimator;
/// Hanya membuat dan menutup dokumen BARU milik alat uji, tidak pernah memodifikasi dokumen aktif.
[Transaction(TransactionMode.Manual)]
public sealed class SampleModel : IExternalCommand
{
    public Result Execute(ExternalCommandData data, ref string message, ElementSet errors)
    {
        Document? test = null; try
        {
            var confirm = new TaskDialog("Buat model uji terpisah") { MainInstruction = "Buat satu RVT dan uji alur pengukuran?", MainContent = "Alat ini membuat folder baru berisi model dinding, proyek .tre, tiga buku draf, dan hasil-uji-host.json. Hanya dokumen uji baru yang akan diubah dan ditutup. Model aktif tidak disentuh.", CommonButtons = TaskDialogCommonButtons.Yes | TaskDialogCommonButtons.Cancel }; if (confirm.Show() != TaskDialogResult.Yes) return Result.Cancelled;
            var to = new OpenFolderDialog { Title = "Folder induk untuk model uji baru" }; if (to.ShowDialog() != true) return Result.Cancelled; var dir = Path.Combine(to.FolderName, "TR-Uji-" + Guid.NewGuid().ToString("N")[..10]); Directory.CreateDirectory(dir); var path = Path.Combine(dir, "Dinding-uji.rvt"); test = data.Application.Application.NewProjectDocument(UnitSystem.Metric); double M(double n) => UnitUtils.ConvertToInternalUnits(n, UnitTypeId.Meters); Wall wall;
            using (var t = new Transaction(test, "Buat dinding dan bukaan — khusus model uji")) { t.Start(); var level = Level.Create(test, 0); var type = new FilteredElementCollector(test).OfClass(typeof(WallType)).Cast<WallType>().First(w => w.Kind == WallKind.Basic); wall = Wall.Create(test, Line.CreateBound(XYZ.Zero, new XYZ(M(10), 0, 0)), type.Id, level.Id, M(3), 0, false, false); test.Create.NewOpening(wall, new XYZ(M(4), 0, 0), new XYZ(M(5), 0, M(2))); if (t.Commit() != TransactionStatus.Committed) throw new InvalidOperationException("Transaksi model uji gagal."); }
            var key = RevitElementReader.Key(test); SourceScope Scope() => new(key, test.Title, ["host::" + wall.UniqueId], false); var read = RevitElementReader.Read(test, Scope()).Values.Single(); if (!read.Area.HasValue || Math.Abs(read.Area.Value - 28m) > .001m) throw new InvalidOperationException("Luas aktual tidak cocok dengan pembanding 28 m²: " + read.Area); decimal? resized; using (var group = new TransactionGroup(test, "Periksa revisi, lalu pulihkan model uji")) { group.Start(); using (var t = new Transaction(test, "Ubah panjang menjadi 12 m")) { t.Start(); ((LocationCurve)wall.Location).Curve = Line.CreateBound(XYZ.Zero, new XYZ(M(12), 0, 0)); t.Commit(); } resized = RevitElementReader.Read(test, Scope()).Values.Single().Area; group.RollBack(); }
            if (resized == null || Math.Abs(resized.Value - 34m) > .001m) throw new InvalidOperationException("Revisi panjang tidak menghasilkan 34 m²: " + resized);
            var uid = wall.UniqueId; test.SaveAs(path, new SaveAsOptions { OverwriteExistingFile = false }); var p = ProjectData.Demo(); p.Name = "Uji penerimaan dari RVT"; p.Scope = new(RevitElementReader.Key(test), test.Title, ["host::" + uid], false); p.Elements = RevitElementReader.Read(test, p.Scope).Values; p.Items.Single(i => i.AnalysisCode != null).Sources = ["host::" + uid]; p.LastRead = DateTime.UtcNow; using var store = new SqliteProjectStore(Path.Combine(dir, "Dinding-uji.tre"), p); var calc = p.Items.Sum(i => p.Value(i).Amount); if (calc != 2250000) throw new InvalidOperationException("Total RAB tidak cocok: " + calc); var output = ExportService.Package(p, dir); File.WriteAllText(Path.Combine(dir, "hasil-uji-host.json"), JsonSerializer.Serialize(new { versiRevit = data.Application.Application.VersionBuild, model = path, luasAwal = read.Area, luasRevisi = resized, total = calc, kurva = p.Curve(), keluaran = output, tanggal = DateTime.UtcNow }, new JsonSerializerOptions { WriteIndented = true })); TaskDialog.Show("Model uji siap", "Buka model dan berkas Dinding-uji.tre dari folder:\n" + dir + "\nLuas awal " + read.Area + " m², revisi " + resized + " m². Model uji disimpan pada panjang awal 10 m."); return Result.Succeeded;
        }
        catch (Exception ex) { message = "Uji host belum lulus: " + ex.Message; return Result.Failed; }
        finally { if (test != null && test.IsValidObject) test.Close(false); }
    }
}
