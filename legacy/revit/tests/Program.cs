using System.IO;
using System.Text.Json;
using System.Xml.Linq;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using TitikRancang.Revit;

class Verify
{
    static int passed;
    static void Check(bool condition, string desc)
    {
        if (!condition) throw new Exception("GAGAL · " + desc);
        Console.WriteLine("Lulus · " + desc);
        passed++;
    }
    static void Reject(Action call, string desc)
    {
        try { call(); }
        catch (InvalidDataException) { Check(true, desc); return; }
        throw new Exception("GAGAL · " + desc);
    }

    [STAThread]
    static void Main()
    {
        var manifest = XDocument.Load("dist/TitikRancang.Revit.addin").Root!.Element("AddIn")!;
        var app = manifest.Element("FullClassName")!.Value;
        using var binary = File.OpenRead("dist/TitikRancang.Revit.dll");
        using var pe = new PEReader(binary);
        var reader = pe.GetMetadataReader();
        var types = reader.TypeDefinitions.Select(id => reader.GetTypeDefinition(id)).ToArray();
        Check(types.Any(t => reader.GetString(t.Namespace) + "." + reader.GetString(t.Name) == app)
            && manifest.Element("Assembly")!.Value == "@ASSEMBLY@" && Guid.TryParse(manifest.Element("AddInId")!.Value, out _), "Manifest dan nama kelas cocok");
        Check(pe.PEHeaders.CoffHeader.Machine == Machine.Amd64, "Assembly x64");
        var deps = reader.AssemblyReferences.Select(id => reader.GetAssemblyReference(id)).Where(a => reader.GetString(a.Name).StartsWith("RevitAPI")).ToList();
        Check(deps.Count == 2 && deps.All(a => a.Version.Major == 27) && Directory.GetFiles("dist").Select(Path.GetFileName).ToHashSet().SetEquals(["TitikRancang.Revit.dll","TitikRancang.Revit.addin","TR-5D-Parameters.txt"]), "Dua referensi Revit 27 tanpa redistribusi DLL Autodesk");
        Check(types.Count(t => new[]{"Setup5D","Fill5D"}.Contains(reader.GetString(t.Name)))==2,"Perintah parameter dan isian tersedia");
        Check(File.ReadAllLines("dist/TR-5D-Parameters.txt").Count(s=>s.StartsWith("PARAM\t582dbae7-",StringComparison.OrdinalIgnoreCase))==10,"Sepuluh definisi parameter 5D");
        var members = reader.MemberReferences.Select(id => reader.GetString(reader.GetMemberReference(id).Name)).ToHashSet();
        Check(!members.Overlaps(["SaveAs", "Save", "SynchronizeWithCentral", "NewProjectDocument", "SetParameter", "DeleteElement"]), "Tidak ada pemanggilan simpan, sinkron pusat atau hapus elemen");
        var root = Path.Combine("tests", "obj", "ipc");
        var exchange = new Exchange(root);
        var seed = JsonSerializer.Deserialize<Snapshot>(File.ReadAllBytes("sample.json"), Exchange.Json)!;
        var host = seed.Rows.Single();
        var model = seed.ModelId;
        Reading Link(string link) => host with { Link = link, Key = Reading.Id(model, link, "source", host.Uid, "area", "") };
        var a = Link("link-A");
        var b = Link("link-B");
        var batch = (seed with { Rows = [a, b, host] }).Complete(null, []);
        Check(batch.Rows.Select(r => r.Key).Distinct().Count() == 3, "Host dan dua penempatan terpisah");
        var partial = (seed with { Rows = [host, b] }).Complete(batch, ["link-A"]);
        Check(partial.Stale && partial.Rows.Single(r => r.Stale) == (a with { Stale = true }), "Tautan yang tidak termuat mempertahankan nilai terakhir");
        var loaded = batch.Complete(partial, []);
        Check(!loaded.Stale && loaded.Rows.SequenceEqual(batch.Rows), "Pemuatan ulang tautan bebas duplikasi");
        Check(!seed.Complete(batch, []).Stale && seed.Complete(batch, []).Rows.Length == 1, "Sumber hilang tidak dikirim sebagai pengukuran aktif");
        Check((seed with { Scope = "Baru" }).Complete(batch, ["link-A"]).Rows.Length == 1, "Lingkup baru tidak mencampur data lama");
        Check((seed with { Path = "salinan.rvt" }).Complete(null, []).Rows[0].Key == host.Key, "Jalur tidak menjadi bagian identitas");
        Reject(() => (seed with { Rows = [host, host] }).Complete(null, []), "Duplikasi ditolak");
        Reject(() => (seed with { Rows = [host with { Quantity = -2 }] }).Complete(null, []), "Nilai negatif ditolak");
        Reject(() => (seed with { Rows = [host with { Quantity = double.NaN }] }).Complete(null, []), "NaN ditolak");
        var noValue = host with { Key = Reading.Id(model, "", model, host.Uid, "volume", ""), Method = "volume", Unit = "m³", Quantity = null };
        var nullable = (batch with { Rows = [host, noValue] }).Complete(null, []);
        exchange.Publish(nullable);
        using var json = JsonDocument.Parse(File.ReadAllBytes(exchange.FileName));
        Check(json.RootElement.GetProperty("model_id").GetString() == model
            && json.RootElement.GetProperty("rows")[0].GetProperty("type_name").GetString() == host.TypeName
            && json.RootElement.GetProperty("rows")[1].GetProperty("quantity").ValueKind == JsonValueKind.Null, "JSON snake_case, kosong dipertahankan sebagai null");
        using (var handle = File.Open(exchange.FileName, FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            bool failed = false;
            try { exchange.Publish(batch); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { failed = true; }
            Check(failed && JsonSerializer.Deserialize<Snapshot>(handle, Exchange.Json)!.Rows.Length == 2,
                "Kunci berkas mempertahankan lingkup dan pengukuran sebelumnya");
        }
        exchange.Publish(batch);
        Check(Directory.GetFiles(root).All(path => Path.GetFileName(path) == "snapshot.json"), "Tidak ada sisa berkas atomik");
        File.WriteAllText(Path.Combine(root, "highlight.json"), JsonSerializer.Serialize(new { model_id = model, key = host.Key }));
        Check(exchange.Take(true, model)?.Key == host.Key && exchange.Take(true, model) == null, "Permintaan sorot dibaca sekali");
        File.WriteAllText(Path.Combine(root, "refresh.json"), JsonSerializer.Serialize(new { model_id = "B" }));
        Reject(() => exchange.Take(false, model), "Permintaan dokumen lain ditolak");
        Check(batch.Outdated("Ditutup").Rows.All(r => r.Stale), "Penutupan menandai seluruh sumber lama");

        var pane = new EstimatorPane();
        pane.Mode.SelectedIndex = 1;
        pane.Display(nullable);
        pane.Sources.SelectedIndex = 0;
        var intent = pane.Capture(Intent.Show);
        pane.Sources.SelectedIndex = 1;
        Check(intent.Key == host.Key, "Permintaan menyimpan sumber saat diklik");
        pane.Search.Text = "volume";
        Check(pane.Sources.Items.Count == 1, "Pencarian panel WPF");
        pane.Search.Text = "";
        pane.Sources.SelectedIndex = 0;
        pane.Display(batch);
        pane.Follow(new HashSet<string>{host.Uid},false);
        Check(pane.Assistant.Text.Contains(host.TypeName),"Panduan mengikuti elemen model");
        pane.Follow(new HashSet<string>{"link-A/"+host.Uid},true);
        Check(pane.Assistant.Text.Contains("sinkronkan"),"Panduan menahan data lama");
        pane.Follow(new HashSet<string>{"di-luar"},false);
        Check(pane.Assistant.Text.Contains("lingkup"),"Panduan lingkup salah");
        pane.Follow(new HashSet<string>{host.Uid},false);
        var size = new Size(350, 720);
        pane.Measure(size);
        pane.Arrange(new Rect(size));
        pane.UpdateLayout();
        var bitmap = new RenderTargetBitmap(350, 720, 96, 96, PixelFormats.Pbgra32);
        bitmap.Render(pane);
        var encoder = new PngBitmapEncoder();
        encoder.Frames.Add(BitmapFrame.Create(bitmap));
        using var image = File.Create("tests/panel.png");
        encoder.Save(image);
        Check(image.Length > 5000, "Panel WPF dirender di luar Revit");
        Console.WriteLine($"{passed} pemeriksaan lulus.");
    }
}

