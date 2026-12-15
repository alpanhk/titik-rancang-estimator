using System;
using System.Collections.Generic;
using System.Linq;

namespace TitikRancang.Estimator.Core;

public enum VolumeMode { Revit, Manual, Gabungan, GantiTotal }
public sealed record Reading(string Key, string UniqueId, string Label, string Level, string Link, decimal? Area, string Basis, bool Stale = false);
public sealed record Detail(Guid Id, decimal Quantity, string Location, string Evidence, string Actor, DateTime At);
public sealed record Resource(string Code, string Name, string Unit, decimal Price, string Source);
public sealed record Component(string ResourceCode, decimal Coefficient);
public sealed record Analysis(string Code, string Name, string Unit, List<Component> Components);
public sealed record SourceScope(string ModelKey, string ModelName, List<string> SelectedIds, bool IncludeLinks);
public sealed record FixedItem(Guid Id, string Code, string Name, string Unit, decimal Volume, decimal Hsp, decimal Value, List<decimal> Weekly);
public sealed record Baseline(Guid Id, string Label, DateTime At, string Reviewer, List<FixedItem> Items);
public sealed record Actual(Guid BaselineId, Guid ItemId, int Week, decimal Quantity, string Evidence, string Reviewer, DateTime At);
public sealed record WeekRow(int Week, decimal Plan, decimal? Actual, decimal? Deviation, decimal? Earned);
public sealed class WorkItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string Location { get; set; } = "";
    public string Unit { get; set; } = "m²";
    public string? AnalysisCode { get; set; }
    public decimal? DirectPrice { get; set; }
    public string PriceSource { get; set; } = "";
    public List<string> Sources { get; set; } = new();
    public List<Detail> Details { get; set; } = new();
    public decimal? Override { get; set; }
    public string Reason { get; set; } = "";
    public List<decimal> Weekly { get; set; } = new();
}
public sealed record ItemValue(Guid Id, string Code, string Name, string Unit, decimal Model, decimal Add, decimal Deduct, decimal Volume, decimal Hsp, decimal Amount, string Mode, string Status);
public sealed class ProjectData
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = "Proyek baru";
    public string Code { get; set; } = "TR-001";
    public string Location { get; set; } = "";
    public string PricePeriod { get; set; } = "";
    public string Owner { get; set; } = "";
    public string Profile { get; set; } = "Swasta";
    public decimal OverheadPct { get; set; }
    public decimal ProfitPct { get; set; }
    public decimal SmkkPct { get; set; }
    public decimal TaxPct { get; set; }
    public int RoundingStep { get; set; }
    public string CostReference { get; set; } = "";
    public string IncludedInHsp { get; set; } = "";
    public (decimal Direct, decimal Overhead, decimal Profit, decimal Smkk, decimal Subtotal, decimal Tax, decimal Rounding, decimal Total) Budget() => QuantityMath.Recalculate(Items.Sum(i => Value(i).Amount), OverheadPct, ProfitPct, SmkkPct, TaxPct, RoundingStep);
    public bool Simulation { get; set; }
    public int Version { get; set; }
    public SourceScope? Scope { get; set; }
    public DateTime? LastRead { get; set; }
    public bool UnsavedModel { get; set; }
    public List<Reading> Elements { get; set; } = new();
    public List<Resource> Prices { get; set; } = new();
    public List<Analysis> Analyses { get; set; } = new();
    public List<WorkItem> Items { get; set; } = new();
    public List<Baseline> Baselines { get; set; } = new();
    public List<Actual> Progress { get; set; } = new();
    public static decimal Money(decimal n) => decimal.Round(n, 2, MidpointRounding.AwayFromZero);
    public decimal Hsp(WorkItem i) => i.AnalysisCode == null ? Money(i.DirectPrice ?? 0) : Analyses.Single(a => a.Code == i.AnalysisCode).Components.Sum(c => Money(c.Coefficient * Prices.Single(p => p.Code == c.ResourceCode).Price));
    public ItemValue Value(WorkItem i)
    {
        var source = Elements.Where(e => i.Sources.Contains(e.Key)).ToList(); var model = source.Sum(e => e.Area ?? 0); var add = i.Details.Where(d => d.Quantity > 0).Sum(d => d.Quantity); var deduct = -i.Details.Where(d => d.Quantity < 0).Sum(d => d.Quantity);
        var qty = i.Override ?? (model + add - deduct); var price = Hsp(i); var missing = source.Any(e => e.Area == null || e.Stale);
        var mode = i.Override.HasValue ? "Ganti total" : i.Sources.Count == 0 ? "Manual" : i.Details.Count > 0 ? "Gabungan" : "Revit";
        var status = missing ? "Perlu diperiksa" : qty <= 0 ? "Tanpa volume" : price <= 0 ? "Harga belum lengkap" : "Siap";
        return new(i.Id, i.Code, i.Name, i.Unit, model, add, deduct, qty, price, Money(qty * price), mode, status);
    }
    public void Validate()
    {
        var rates = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase) { { "umum", OverheadPct }, { "keuntungan", ProfitPct }, { "smkk", SmkkPct }, { "pajak", TaxPct } };
        if (rates.Values.Any(v => v < 0 || v > 100) || RoundingStep < 0) throw new InvalidOperationException("Persentase harus 0–100 dan pembulatan tidak boleh negatif.");
        if (rates.Values.Any(v => v > 0) && string.IsNullOrWhiteSpace(CostReference)) throw new InvalidOperationException("Acuan persentase biaya wajib diisi.");
        foreach (var included in IncludedInHsp.Split(';', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)) { if (!rates.TryGetValue(included, out var rate)) throw new InvalidOperationException("Komponen termasuk HSP tidak dikenal: " + included); if (rate != 0) throw new InvalidOperationException(included + " sudah termasuk dalam HSP; tarif tambahan harus nol."); }
        if (string.IsNullOrWhiteSpace(Name) || string.IsNullOrWhiteSpace(Code)) throw new InvalidOperationException("Nama dan kode proyek wajib diisi.");
        if (Items.Select(i => i.Code).Distinct(StringComparer.OrdinalIgnoreCase).Count() != Items.Count) throw new InvalidOperationException("Kode WBS sudah digunakan.");
        if (Elements.Select(e => e.Key).Distinct().Count() != Elements.Count) throw new InvalidOperationException("Identitas sumber ganda.");
        if (Prices.GroupBy(p => p.Code, StringComparer.OrdinalIgnoreCase).Any(g => g.Count() > 1) || Prices.Any(p => p.Price < 0 || string.IsNullOrWhiteSpace(p.Source) || string.IsNullOrWhiteSpace(p.Code) || string.IsNullOrWhiteSpace(p.Name) || string.IsNullOrWhiteSpace(p.Unit))) throw new InvalidOperationException("Periksa kode, harga dan sumber HSD.");
        foreach (var i in Items)
        {
            if (string.IsNullOrWhiteSpace(i.Code) || string.IsNullOrWhiteSpace(i.Name) || string.IsNullOrWhiteSpace(i.Unit)) throw new InvalidOperationException("Kode, uraian, dan satuan wajib diisi.");
            if (i.Sources.Distinct().Count() != i.Sources.Count || (i.Sources.Count > 0 && i.Unit != "m²")) throw new InvalidOperationException("Sumber ganda atau satuan tidak cocok.");
            if (i.Override < 0 || i.Override.HasValue && string.IsNullOrWhiteSpace(i.Reason) || i.DirectPrice < 0 || Value(i).Volume < 0) throw new InvalidOperationException("Volume dan harga tidak boleh negatif. Pengganti membutuhkan alasan.");
            if (i.Weekly.Any(q => q < 0)) throw new InvalidOperationException("Target mingguan tidak boleh negatif.");
        }
    }
    public void CaptureBaseline(string reviewer)
    {
        if (string.IsNullOrWhiteSpace(reviewer)) throw new InvalidOperationException("Nama pemeriksa wajib diisi.");
        var rows = Items.Select(i => { var v = Value(i); if (v.Status != "Siap" || i.Weekly.Count == 0 || Math.Abs(i.Weekly.Sum() - v.Volume) > 0.00001m) throw new InvalidOperationException($"{i.Code}: alokasi mingguan harus tepat {v.Volume} {v.Unit}, dengan sumber dan harga lengkap."); return new FixedItem(i.Id, i.Code, i.Name, i.Unit, v.Volume, v.Hsp, v.Amount, i.Weekly.ToList()); }).ToList();
        if (rows.Sum(r => r.Value) <= 0) throw new InvalidOperationException("Dasar bobot tidak boleh nol.");
        Baselines.Add(new(Guid.NewGuid(), $"Baseline {Baselines.Count + 1}", DateTime.UtcNow, reviewer, rows));
    }
    public List<WeekRow> Curve(Baseline? selected = null)
    {
        var b = selected ?? Baselines.LastOrDefault(); if (b == null) return new(); var total = b.Items.Sum(i => i.Value); var progress = Progress.Where(p => p.BaselineId == b.Id).ToList(); var count = Math.Max(b.Items.Max(i => i.Weekly.Count), progress.Select(p => p.Week).DefaultIfEmpty(0).Max()); var rows = new List<WeekRow>();
        for (int w = 1; w <= count; w++) { var plan = Money(b.Items.Sum(i => i.Value * i.Weekly.Take(w).Sum() / i.Volume) * 100 / total); var earned = Money(b.Items.Sum(i => i.Value * progress.Where(p => p.ItemId == i.Id && p.Week <= w).Sum(p => p.Quantity) / i.Volume)); decimal? actual = progress.Any(p => p.Week == w) ? Money(earned * 100 / total) : null; rows.Add(new(w, plan, actual, actual - plan, actual.HasValue ? earned : null)); }
        return rows;
    }
    public void AddProgress(Guid item, int week, decimal qty, string evidence, string reviewer) { var b = Baselines.LastOrDefault() ?? throw new InvalidOperationException("Tetapkan baseline terlebih dahulu."); var i = b.Items.Single(x => x.Id == item); if (week < 1 || week > 520 || qty < 0 || string.IsNullOrWhiteSpace(evidence) || string.IsNullOrWhiteSpace(reviewer)) throw new InvalidOperationException("Periode, bukti ukur dan pemeriksa wajib diisi."); if (Progress.Any(p => p.BaselineId == b.Id && p.ItemId == item && p.Week == week)) throw new InvalidOperationException("Opname item dan minggu ini sudah tercatat. Catatan disetujui tidak ditimpa."); if (Progress.Where(p => p.BaselineId == b.Id && p.ItemId == item).Sum(p => p.Quantity) + qty > i.Volume) throw new InvalidOperationException("Realisasi melebihi volume baseline. Buat perubahan lingkup terpisah."); Progress.Add(new(b.Id, item, week, qty, evidence, reviewer, DateTime.UtcNow)); }
    public static ProjectData Demo() { var p = new ProjectData { Name = "Proyek uji pengecatan", Code = "TR-UJI-01", Location = "Bandung", PricePeriod = "Januari 2026", Simulation = true }; p.Prices.AddRange([new("TK-01", "Pekerja", "OH", 150000, "Simulasi"), new("BH-01", "Cat interior", "liter", 140000, "Simulasi")]); p.Analyses.Add(new("CAT-01", "Cat satu sisi", "m²", [new("TK-01", 0.1m), new("BH-01", 0.25m)])); p.Elements.Add(new("contoh:1", "D-01", "Dinding contoh", "Lantai 1", "Host", 28, "Pembanding simulasi: 10 × 3 − 1 × 2 = 28 m²")); var paint = new WorkItem { Code = "2.1", Name = "Pengecatan dinding", AnalysisCode = "CAT-01", Sources = ["contoh:1"], Details = [new(Guid.NewGuid(), 2, "Koridor", "Lembar ukur simulasi", "Demo", DateTime.UtcNow)], Weekly = [15, 15] }; var mob = new WorkItem { Code = "1.1", Name = "Mobilisasi", Unit = "LS", DirectPrice = 750000, PriceSource = "Penawaran simulasi", Details = [new(Guid.NewGuid(), 1, "Tapak", "Rincian simulasi", "Demo", DateTime.UtcNow)], Weekly = [1, 0] }; p.Items.AddRange([mob, paint]); p.CaptureBaseline("Pemeriksa simulasi"); p.AddProgress(mob.Id, 1, 1, "Contoh opname M1", "Demo"); p.AddProgress(paint.Id, 1, 12, "Contoh opname M1", "Demo"); return p; }
}
