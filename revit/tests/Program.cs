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
        if (Directory.Exists(root)) Directory.Delete(root, true);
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
        File.WriteAllText(Path.Combine(root, "highlight.json"), JsonSerializer.Serialize(new { model_id = model, key = host.Key, stamp = batch.Timestamp }));
        Check(exchange.Take(true, model, batch.Timestamp)?.Key == host.Key && exchange.Take(true, model, batch.Timestamp) == null, "Permintaan sorot dibaca sekali");
        File.WriteAllText(Path.Combine(root, "highlight.json"), JsonSerializer.Serialize(new { model_id = model, key = host.Key }));
        Reject(() => exchange.Take(true, model, batch.Timestamp), "Permintaan sorot tanpa stamp ditolak");
        File.WriteAllText(Path.Combine(root, "highlight.json"), JsonSerializer.Serialize(new { model_id = model, key = host.Key, stamp = "stamp-lama" }));
        Reject(() => exchange.Take(true, model, batch.Timestamp), "Permintaan sorot dengan stamp lama ditolak");
        File.WriteAllText(Path.Combine(root, "refresh.json"), JsonSerializer.Serialize(new { model_id = "B", stamp = batch.Timestamp }));
        Reject(() => exchange.Take(false, model, batch.Timestamp), "Permintaan dokumen lain ditolak");
        File.WriteAllText(Path.Combine(root, "refresh.json"), JsonSerializer.Serialize(new { model_id = model, stamp = batch.Timestamp }));
        Check(exchange.Take(false, model, batch.Timestamp) != null, "Permintaan refresh dengan stamp cocok diterima");
        exchange.PublishSelection(model, batch.Timestamp,
            [new SelectionToken("", host.Uid), new SelectionToken("link-A", host.Uid), new SelectionToken("", host.Uid)]);
        var pilihan = JsonSerializer.Deserialize<SelectionNotice>(File.ReadAllBytes(exchange.SelectionFileName), Exchange.Json)!;
        Check(pilihan.ModelId == model && pilihan.Stamp == batch.Timestamp
            && pilihan.Tokens.SequenceEqual([new SelectionToken("", host.Uid), new SelectionToken("link-A", host.Uid)]),
            "Pilihan Revit diterbitkan terikat model/stamp dan tanpa ganda");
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
        Reject(() => (seed with { Schema = 2 }).Complete(null, []), "Skema asing ditolak");
        Reject(() => (seed with { Rows = [host with { Key = Reading.Id(model, "", model, "uid-lain", host.Method, "") }] }).Complete(null, []), "Segmen UID kunci tidak cocok ditolak");
        Reject(() => (seed with { Rows = [host with { Key = Reading.Id(model, "", model, host.Uid, "volume", "") }] }).Complete(null, []), "Segmen metode kunci tidak cocok ditolak");
        var studioRoot = Path.Combine("tests", "obj", "studiopath");
        string MkExe(string dir, string name) { Directory.CreateDirectory(dir); var p = Path.Combine(dir, name); File.WriteAllBytes(p, []); return p; }
        var asmSub = Path.Combine(studioRoot, "sub", "revit", "TitikRancang.Revit.dll");
        var studioSub = MkExe(Path.Combine(studioRoot, "sub"), "tr_studio.exe");
        Check(StudioPath.Resolve(asmSub) == studioSub, "Studio ditemukan di folder induk (layout subfolder)");
        var asmFlat = Path.Combine(studioRoot, "flat", "TitikRancang.Revit.dll");
        var studioFlat = MkExe(Path.Combine(studioRoot, "flat"), "tr_studio.exe");
        Check(StudioPath.Resolve(asmFlat) == studioFlat, "Studio ditemukan sefolder dengan DLL (layout portable datar)");
        var asmEst = Path.Combine(studioRoot, "est", "revit", "TitikRancang.Revit.dll");
        var estimatorOnly = MkExe(Path.Combine(studioRoot, "est"), "tr_estimator.exe");
        Check(StudioPath.Resolve(asmEst) == estimatorOnly, "Estimator dipakai bila studio tidak ada di induk");
        var asmNone = Path.Combine(studioRoot, "none", "revit", "TitikRancang.Revit.dll");
        var weight = host with { Method = "weight", Unit = "kg", Quantity = 12.5, Material = "Beton", Key = Reading.Id(model, "", model, host.Uid, "weight", "material-uji-123") };
        bool weightOk = false;
        try { weightOk = (seed with { Rows = [weight] }).Complete(null, []).Rows.Length == 1; } catch (InvalidDataException) { }
        Check(weightOk, "Baris weight bermaterial lolos Complete (CON-3W)");
        Check(StudioPath.Resolve(asmNone) == null && StudioPath.Candidates(asmNone).Length == 6, "Tidak ada kandidat luput dari pesan galat");
        Reject(() => (seed with { Rows = [host with { Method = "material_area", Material = "Pasir", Key = Reading.Id(model, "", model, host.Uid, "material_area", "") }] }).Complete(null, []), "Baris material tanpa segmen material ditolak");
        Reject(() => (seed with { Rows = [host with { Key = Reading.Id(model, "", model, host.Uid, host.Method, "material-uji-123") }] }).Complete(null, []), "Baris host dengan segmen material ditolak");
        var pkgRoot = Path.Combine(studioRoot, "pkg");
        var asmStage = Path.Combine(pkgRoot, "Revit2027", "TitikRancang.Revit.dll");
        var studioStage = MkExe(Path.Combine(pkgRoot, "Studio"), "tr_studio.exe");
        MkExe(pkgRoot, "tr_studio.exe");
        MkExe(Path.Combine(pkgRoot, "Revit2027"), "tr_studio.exe");
        Check(StudioPath.Resolve(asmStage) == studioStage, "Preferensi paket: Studio bersaudara didahulukan atas sefolder dan induk");
        Console.WriteLine($"{passed} pemeriksaan lulus.");
    }
}

