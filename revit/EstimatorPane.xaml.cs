using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;

namespace TitikRancang.Revit;

internal enum Intent { Scan, Sync, Open, Send, Show, Cancel }
internal record Input(Intent Action, int Mode, bool Links, string Parameter, string Value, string? Key);

public partial class EstimatorPane : UserControl
{
    Snapshot? data;
    internal event Action<Input>? Requested;
    internal bool Automatic => AutoSync.IsChecked == true;
    internal Input Capture(Intent action) => new(action, Mode.SelectedIndex, Links.IsChecked == true,
        Field.Text.Trim(), Value.Text.Trim(), (Sources.SelectedItem as Reading)?.Key);

    public EstimatorPane() => InitializeComponent();
    void OnAction(object sender, RoutedEventArgs e) => Requested?.Invoke(Capture(Enum.Parse<Intent>((string)((Button)sender).Tag)));
    void OnShow(object sender, MouseButtonEventArgs e) => Requested?.Invoke(Capture(Intent.Show));
    internal void Message(string text, bool warning = false, bool busy = false)
    {
        Status.Text = text;
        Status.Foreground = warning ? Brushes.Sienna : Brushes.DarkSlateGray;
        Cancel.Visibility = busy ? Visibility.Visible : Visibility.Collapsed;
    }

    internal void Reset(string title)
    {
        Model.Text = title;
        Summary.Text = "Pilih lingkup untuk mulai membaca.";
        Current.Text = Field.Text = Value.Text = Search.Text = "";
        Mode.SelectedIndex = 0;
        Links.IsChecked = false;
        Assistant.Text="";
        data = null;
        Filter();
        Message("Lingkup ditetapkan saat Ambil volume.");
    }
    internal void Display(Snapshot snapshot)
    {
        Assistant.Text="";
        data = snapshot;
        Model.Text = snapshot.Title;
        var elements = snapshot.Rows.Select(r => (r.Link, r.Uid)).Distinct().Count();
        var count = snapshot.Rows.Count(r => r.Quantity == null || r.Stale);
        var stamp = DateTimeOffset.Parse(snapshot.Timestamp, CultureInfo.InvariantCulture).ToLocalTime();
        Summary.Text = $"{elements:N0} elemen  ·  {count:N0} perlu diperiksa  ·  {stamp:HH:mm:ss}";
        Current.Text = snapshot.Scope;
        Message(snapshot.Warnings.Length > 0 ? string.Join(Environment.NewLine, snapshot.Warnings.Take(3))
            : snapshot.Modified || snapshot.Path == "" ? "Hasil model aktif · RVT belum disimpan." : "Hasil model tersimpan.", snapshot.Stale);
        Filter();
    }

    internal void Follow(HashSet<string> selection,bool pending){
        Assistant.Text="";
        if(FollowSelection.IsChecked!=true||selection.Count==0)return;
        if(pending||data==null||data.Stale){Assistant.Text="Ambil volume atau sinkronkan untuk melihat panduan terbaru.";return;}
        if(selection.Count>1){Assistant.Text=selection.Count+" elemen dipilih. Pilih satu untuk meninjau detail.";return;}
        var rows=data.Rows.Where(r=>selection.Contains(r.Link.Length==0?r.Uid:r.Link+"/"+r.Uid)).ToList();
        if(rows.Count==0){Assistant.Text="Elemen di luar hasil. Periksa lingkup, kategori dan TR_Exclude.";return;}
        var first=rows[0];
        if(rows.Any(r=>r.Stale)){Assistant.Text="Data lama. Sinkronkan ulang.";return;}
        var measures=string.Join(" • ",rows.Where(r=>r.Quantity>0 && r.Material.Length==0).Take(5).Select(r=>r.Label+" "+r.Display+" "+r.Unit));
        var hint=first.Category switch{
            "Dinding"=>"Periksa pasangan, plester, acian dan cat per sisi. Jangan kurangi bukaan dua kali.",
            "Lantai"=>"Periksa pelat dan finishing terpisah. Pilih lapisan hanya pada zona yang sesuai.",
            "Kolom struktur" or "Fondasi" or "Rangka struktur"=>"Periksa volume beton, luas cetakan bersih dan pembesian.",
            "Pipa" or "Konduit" or "Ducting"=>"Pisahkan panjang segmen dan jumlah sambungan.",
            _=>"Cocokkan sumber ukur dan satuan dengan AHSP."
        };
        Assistant.Text=first.Category+" • "+first.TypeName+" • "+(first.Zone==""?"tanpa zona":first.Zone)+"\n"+measures+"\n"+hint;
    }
    void Selected(object sender, SelectionChangedEventArgs e) =>
        Basis.Text = Sources.SelectedItem is Reading row ? Advice(row) : "";
    static string Advice(Reading r)
    {
        if(r.Stale || r.Quantity==null)return "Periksa sumber dan baca ulang sebelum digunakan.\n"+r.Basis;
        string guide=r.Category switch{
         "Dinding"=>"Periksa orientasi muka. Hindari pengurangan bukaan dua kali. Pisahkan pasangan, plester, acian dan cat sesuai spesifikasi.",
         "Tulangan"=>"Periksa jumlah, diameter dan panjang di Pembesian. Jangan gandakan dengan input manual.",
         "Rangka struktur" or "Kolom struktur" or "Fondasi"=>"Periksa volume bersih dan bidang bekisting yang tidak dicetak.",
         "Pipa" or "Ducting" or "Konduit"=>"Periksa ukuran dan panjang segmen. Fitting dihitung terpisah.",
         "Lantai" or "Atap" or "Plafon"=>"Pilih sumber luas lapisan atau bidang sesuai spesifikasi.",
         _=>"Cocokkan kategori, satuan dan metode ukur sebelum memilih AHSP."
        };
        return r.Basis+"\n"+guide+"\nZona "+(r.Zone==""?"belum diisi":r.Zone)+" • Level "+(r.Level==""?"periksa":r.Level);
    }
    void OnSearch(object sender, TextChangedEventArgs e) => Filter();
    void Filter()
    {
        var search = Search.Text.Trim();
        var matching = data?.Rows.Where(r => search.Length == 0 ||
            $"{r.Label} {r.Description} {r.Family} {r.Uid} {r.Method} {r.CostCode} {r.Phase} {r.Workset} {r.DesignOption}"
                .Contains(search, StringComparison.OrdinalIgnoreCase)).ToList() ?? [];
        Sources.ItemsSource = matching;
        Count.Text = $"{matching.Count:N0} pengukuran · pilih satu untuk bukti ukur";
    }
}

