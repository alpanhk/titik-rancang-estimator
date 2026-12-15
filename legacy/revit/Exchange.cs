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
        }
        return this with { Rows = ordered, Stale = Stale || unloaded.Count > 0 || ordered.Any(r => r.Stale) };
    }

    public Snapshot Outdated(string reason) => this with
    {
        Stale = true, Timestamp = DateTimeOffset.Now.ToString("O"), Warnings = [reason, .. Warnings],
        Rows = Rows.Select(r => r with { Stale = true }).ToArray()
    };
}

internal sealed record Request(string ModelId, string? Key);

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

    public Request? Take(bool highlight, string model)
    {
        var file = Path.Combine(directory, highlight ? "highlight.json" : "refresh.json");
        if (!File.Exists(file)) return null;
        using var stream = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.None, 4096, FileOptions.DeleteOnClose);
        if (stream.Length > 8192) throw new InvalidDataException("Permintaan terlalu panjang.");
        var request = JsonSerializer.Deserialize<Request>(stream, Json);
        if (request?.ModelId != model || (highlight && string.IsNullOrWhiteSpace(request.Key)))
            throw new InvalidDataException("Permintaan tidak sesuai dengan dokumen aktif.");
        return request;
    }
}
