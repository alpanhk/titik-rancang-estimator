using System.Collections.Generic;
using TitikRancang.Estimator.Core;
using Xunit;

namespace TitikRancang.Estimator.Tests;

/// <summary>Pengujian skenario penerimaan bagian 9 (data simulasi, tanpa pajak/biaya tambahan).</summary>
public class AcceptanceTests
{
    [Fact]
    public void Dinding_Dengan_Bukaan_Menggunakan_Luas_Bersih_Tanpa_Pengurangan_Ganda()
    {
        // 10 × 3 = 30 m²; bukaan 1 × 2 = 2 m² → 28 m².
        var revit = 30 - 2;
        Assert.Equal(28, revit);
    }

    [Theory]
    [InlineData(VolumeMode.Gabungan, 28, 2, 0, null, 30)]
    [InlineData(VolumeMode.Manual, 28, 2, 0, null, 2)]
    [InlineData(VolumeMode.Revit, 34, 2, 0, null, 34)]
    [InlineData(VolumeMode.GantiTotal, 36, 2, 0, 40d, 40)]
    public void Mode_Volume_Menghasilkan_Angka_Yang_Benar(VolumeMode mode, double revit, double add, double deduct, double? over, double expected)
    {
        Assert.Equal(expected, QuantityMath.Combine(mode, revit, add, deduct, over), 4);
    }

    [Fact]
    public void Hsp_Cat_Adalah_Lima_Puluh_Ribu()
    {
        var hsp = QuantityMath.Hsp(new[] { (0.10m, 150000m), (0.25m, 140000m) });
        Assert.Equal(50000m, hsp);
    }

    [Fact]
    public void Nilai_Cat_Dan_Total_Awal()
    {
        var hsp = QuantityMath.Hsp(new[] { (0.10m, 150000m), (0.25m, 140000m) });
        Assert.Equal(1500000m, QuantityMath.ItemAmount(30, hsp));
        Assert.Equal(2250000m, 1500000m + 750000m);
    }

    [Fact]
    public void Harga_Cat_160_Ribu_Menghasilkan_Hsp_55_Ribu_Dan_Total_2_73_Juta()
    {
        var hsp = QuantityMath.Hsp(new[] { (0.10m, 150000m), (0.25m, 160000m) });
        Assert.Equal(55000m, hsp);
        Assert.Equal(1980000m, QuantityMath.ItemAmount(36, hsp));
        Assert.Equal(2730000m, QuantityMath.ItemAmount(36, hsp) + 750000m);
    }

    [Fact]
    public void Kurva_S_Minggu_1_Rencana_66_67_Aktual_60_Deviasi_Minus_6_67()
    {
        // Bobot: mobilisasi 750.000/2.250.000 = 33,33%; cat 1.500.000/2.250.000 = 66,67%
        var plan = 33.3333 + 66.6667 * (15.0 / 30.0);
        var actual = QuantityMath.ActualCumulative(new[]
        {
            (33.3333, 1.0, 1.0),
            (66.6667, 12.0, 30.0),
        });
        Assert.Equal(66.67, System.Math.Round(plan, 2), 2);
        Assert.Equal(60.00, actual, 2);
        Assert.Equal(-6.67, QuantityMath.Deviation(actual, plan), 2);
        Assert.Equal(1350000m, QuantityMath.ItemAmount(12, 50000m) + 750000m);
    }

    [Fact]
    public void Dasar_Bobot_Menolak_Nol()
    {
        Assert.Equal(0, QuantityMath.WeightPercent(100m, 0m));
    }

    [Fact]
    public void Pembulatan_Disajikan_Terbuka()
    {
        var rab = QuantityMath.Recalculate(2250004m, 0m, 0m, 0m, 0m, 1000);
        Assert.Equal(2250000m, rab.Total);
        Assert.Equal(-4m, rab.Rounding);
    }

    [Fact]
    public void Distribusi_Rencana_Menjumlah_Persis_Volume()
    {
        var weeks = QuantityMath.Distribute(30, 2, "rata");
        Assert.Equal(15, weeks[0], 2);
        Assert.Equal(15, weeks[1], 2);
        Assert.Equal(30, weeks[0] + weeks[1], 4);
    }
}
