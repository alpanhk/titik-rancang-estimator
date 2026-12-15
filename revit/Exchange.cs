using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace TitikRancang.Revit;

internal sealed record Reading(
    string Key, string Uid, string Link, string Category, string Family, string TypeName, string Level,
    string Material, string Method, string Unit, double? Quantity, string Basis, bool Stale,
    string Phase = "", string Workset = "", string DesignOption = "", string CostCode = "", string LinkName = "", string ElementId = "", string Zone = "", double[]? Dimensions = null, double[][]? Edges = null, BarData? Bar = null, Dictionary<string,string>? Tags=null)
{
    public static string Id(string model, string link, string source, string uid, string method, string material) =>
        string.Join("/", model, link == "" ? "host" : link, source, uid, method, material);

    [JsonIgnore] public string Label => Method switch
    {
        "area" => Category == "Dinding" ? "Luas dalam" : "Luas",
        "exterior" => "Luas luar",
        "length" => "Panjang",
        "volume" => "Volume",
        "count" => "Jumlah",
        "material_area" => "Luas bahan",
        "material_volume" => "Vol. bahan",
        "weight" => "Berat",
        _ => Method
    };
    [JsonIgnore] public string Display => Quantity is double q
        ? q.ToString("#,0.######", CultureInfo.GetCultureInfo("id-ID")) + " " + Unit : "Periksa";
    [JsonIgnore] public string Description => string.Join(" · ", new[] { Category, TypeName, Material, Level, LinkName }
        .Where(v => v.Length != 0));
}

internal sealed record Snapshot(int Schema, string ModelId, string Title, string Path, string Scope,
    bool Modified, bool Stale, string Timestamp, string[] Warnings, Reading[] Rows)
{
    // A missing link is not proof of deletion. Carry its last values only within this document and scope.
    public Snapshot Complete(Snapshot? previous, HashSet<string> unloaded)
    {
        if (Schema != 1) throw new InvalidDataException("Versi data Revit tidak dikenal.");
        var all = Rows.AsEnumerable();
        if (previous?.ModelId == ModelId && previous.Scope == Scope)
            all = all.Concat(previous.Rows.Where(r => unloaded.Contains(r.Link)).Select(r => r with { Stale = true }));
        var ordered = all.OrderBy(r => r.Key, StringComparer.Ordinal).ToArray();
        for (var i = 0; i < ordered.Length; i++)
        {
            var row = ordered[i];
            if ((i > 0 && row.Key == ordered[i - 1].Key) || !row.Key.StartsWith(ModelId + "/", StringComparison.Ordinal))
                throw new InvalidDataException("Kunci sumber ganda atau milik dokumen berbeda.");
            if (row.Quantity is double q && (!double.IsFinite(q) || q < 0))
                throw new InvalidDataException("Kuantitas tidak sah.");
            var parts = row.Key.Split('/');
            // Metode bermaterial (material_area, material_volume, weight) wajib
            // bersegmen material; metode host lain wajib kosong. Selaras ModelScan.Add.
            bool materialMethod = row.Method.StartsWith("material_") || row.Method == "weight";
            if (parts.Length != 6 || parts[3] != row.Uid || parts[4] != row.Method
                || materialMethod == string.IsNullOrEmpty(parts[5]))
                throw new InvalidDataException("Kunci sumber tidak cocok dengan barisnya.");
        }
        return this with { Rows = ordered, Stale = Stale || unloaded.Count > 0 || ordered.Any(r => r.Stale) };
    }

    public Snapshot Outdated(string reason) => this with
    {
        Stale = true, Timestamp = DateTimeOffset.Now.ToString("O"), Warnings = [reason, .. Warnings],
        Rows = Rows.Select(r => r with { Stale = true }).ToArray()
    };
}

internal sealed record Request(string ModelId, string? Key, string Stamp = "");

internal sealed record SelectionToken(string Link, string Uid);

internal sealed record SelectionNotice(string ModelId, string Stamp, SelectionToken[] Tokens);

// Lokasi aplikasi estimator hanya relatif terhadap folder DLL (tidak pernah
// mencari di PATH/registri/lokasi global). Urutan deterministik:
// 1) folder Studio bersaudara (layout paket stage: DLL di <root>\Revit2027,
//    exe di <root>\Studio) — preferensi paket;
// 2) folder induk (layout terpasang: DLL di subfolder revit, exe di induk,
//    termasuk instalasi per-user Inno Setup);
// 3) sefolder dengan DLL (portable datar).
// Di tiap lokasi tr_studio didahulukan atas tr_estimator.
internal static class StudioPath
{
    public static string[] Candidates(string assemblyLocation)
    {
        var dir = Path.GetDirectoryName(assemblyLocation) ?? "";
        var parent = Path.GetDirectoryName(dir) ?? "";
        return
        [
            Path.Combine(parent, "Studio", "tr_studio.exe"),
            Path.Combine(parent, "Studio", "tr_estimator.exe"),
            Path.Combine(parent, "tr_studio.exe"),
            Path.Combine(parent, "tr_estimator.exe"),
            Path.Combine(dir, "tr_studio.exe"),
            Path.Combine(dir, "tr_estimator.exe"),
        ];
    }

    public static string? Resolve(string assemblyLocation) =>
        Candidates(assemblyLocation).FirstOrDefault(File.Exists);
}

internal sealed class Exchange(string directory)
{
    public static readonly JsonSerializerOptions Json = new() { PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower };
    public string FileName => Path.Combine(directory, "snapshot.json");
    public static Exchange Create() => new(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "TitikRancang", "Estimator", "Revit", Guid.NewGuid().ToString("N")));

    public void Publish(Snapshot data)
    {
        Directory.CreateDirectory(directory);
        var temp = FileName + "." + Guid.NewGuid().ToString("N");
        try
        {
            using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                JsonSerializer.Serialize(stream, data, Json);
                stream.Flush(true);
            }
            File.Move(temp, FileName, true);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }

    public Request? Take(bool highlight, string model, string stamp)
    {
        var file = Path.Combine(directory, highlight ? "highlight.json" : "refresh.json");
        if (!File.Exists(file)) return null;
        using var stream = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.None, 4096, FileOptions.DeleteOnClose);
        if (stream.Length > 8192) throw new InvalidDataException("Permintaan terlalu panjang.");
        var request = JsonSerializer.Deserialize<Request>(stream, Json);
        // Stamp terikat: permintaan lama (ditulis terhadap snapshot sebelumnya)
        // atau tanpa stamp dari Studio lama ditolak — bukan diproses diam-diam.
        if (request?.ModelId != model || string.IsNullOrWhiteSpace(request.Stamp) || request.Stamp != stamp
            || (highlight && string.IsNullOrWhiteSpace(request.Key)))
            throw new InvalidDataException("Permintaan tidak sesuai dengan dokumen aktif (model/stamp berbeda).");
        return request;
    }

    public string SelectionFileName => Path.Combine(directory, "selection.json");

    /// Terbitkan pilihan elemen Revit saat ini untuk dibaca Studio. Token
    /// didedup; penulisan atomik seperti Publish snapshot.
    public void PublishSelection(string model, string stamp, IEnumerable<SelectionToken> tokens)
    {
        var notice = new SelectionNotice(model, stamp, tokens.Distinct().ToArray());
        Directory.CreateDirectory(directory);
        var temp = SelectionFileName + "." + Guid.NewGuid().ToString("N");
        try
        {
            using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                JsonSerializer.Serialize(stream, notice, Json);
                stream.Flush(true);
            }
            File.Move(temp, SelectionFileName, true);
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }
}
