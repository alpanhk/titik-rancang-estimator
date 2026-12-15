using System;
using System.Collections.Generic;
using System.Linq;

namespace TitikRancang.Estimator.Core;

/// <summary>
/// Logika kuantitas dan biaya murni (tanpa Revit API) sehingga dapat diuji otomatis.
/// Uang dihitung pada tingkat sen menggunakan integer agar tidak ada galat pembulatan mengambang.
/// </summary>
public static class QuantityMath
{
    public static long ToCents(decimal rupiah) => (long)Math.Round(rupiah * 100m, MidpointRounding.AwayFromZero);
    public static decimal FromCents(long cents) => cents / 100m;

    /// <summary>Volume dipakai menurut mode volume.</summary>
    public static double Combine(VolumeMode mode, double revit, double additions, double deductions, double? overrideVolume)
    {
        var source = revit + additions - deductions;
        var value = mode switch
        {
            VolumeMode.Revit => revit,
            VolumeMode.Manual => additions - deductions,
            VolumeMode.Gabungan => source,
            VolumeMode.GantiTotal => overrideVolume ?? 0,
            _ => source,
        };
        return Math.Round(Math.Max(0, value), 4);
    }

    /// <summary>HSP = Σ (koefisien × HSD), dibulatkan per komponen ke sen.</summary>
    public static decimal Hsp(IEnumerable<(decimal Coefficient, decimal UnitPrice)> components)
    {
        long total = 0;
        foreach (var (coefficient, unitPrice) in components)
        {
            total += ToCents(coefficient * unitPrice);
        }
        return FromCents(total);
    }

    public static decimal ItemAmount(double volume, decimal hsp) =>
        FromCents(ToCents((decimal)volume * hsp));

    public static double WeightPercent(decimal value, decimal total) =>
        total <= 0 ? 0 : Math.Round((double)(value / total) * 100, 4);

    /// <summary>Aktual kumulatif = Σ bobot item × (volume kumulatif ÷ volume acuan).</summary>
    public static double ActualCumulative(IEnumerable<(double Weight, double Cumulative, double Reference)> rows) =>
        Math.Round(rows.Sum(r => r.Reference <= 0 ? 0 : r.Weight * (r.Cumulative / r.Reference)), 4);

    public static double Deviation(double actualCumulative, double planCumulative) =>
        Math.Round(actualCumulative - planCumulative, 4);

    /// <summary>Total RAB dengan komponen profil, pajak, dan pembulatan terbuka.</summary>
    public static (decimal Direct, decimal Overhead, decimal Profit, decimal Smkk, decimal Subtotal, decimal Tax, decimal Rounding, decimal Total) Recalculate(
        decimal direct, decimal overheadPct, decimal profitPct, decimal smkkPct, decimal taxPct, int roundingStep)
    {
        var overhead = Math.Round(direct * overheadPct / 100m, 2, MidpointRounding.AwayFromZero);
        var profit = Math.Round(direct * profitPct / 100m, 2, MidpointRounding.AwayFromZero);
        var smkk = Math.Round(direct * smkkPct / 100m, 2, MidpointRounding.AwayFromZero);
        var subtotal = direct + overhead + profit + smkk;
        var tax = Math.Round(subtotal * taxPct / 100m, 2, MidpointRounding.AwayFromZero);
        var raw = subtotal + tax;
        var step = Math.Max(1, roundingStep);
        var total = roundingStep <= 0 ? raw : Math.Round(raw / step, MidpointRounding.AwayFromZero) * step;
        return (direct, overhead, profit, smkk, subtotal, tax, total - raw, total);
    }

    /// <summary>Distribusi volume rencana per periode (pola rata/depan/belakang).</summary>
    public static IReadOnlyList<double> Distribute(double plannedVolume, int periods, string pattern)
    {
        if (periods <= 0) return Array.Empty<double>();
        var weights = pattern switch
        {
            "depan" => Enumerable.Range(0, periods).Select(i => (double)(periods - i)).ToArray(),
            "belakang" => Enumerable.Range(0, periods).Select(i => (double)(i + 1)).ToArray(),
            _ => Enumerable.Repeat(1d, periods).ToArray(),
        };
        var sum = weights.Sum();
        var result = weights.Select(w => Math.Round(plannedVolume * w / sum, 4)).ToList();
        // Pastikan jumlah persis sama dengan volume rencana (selisih pembulatan ke periode terakhir).
        var diff = Math.Round(plannedVolume - result.Sum(), 4);
        result[^1] = Math.Round(result[^1] + diff, 4);
        return result;
    }
}
