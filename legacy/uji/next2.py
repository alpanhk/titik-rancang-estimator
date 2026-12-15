from pathlib import Path
p=Path('src/main.rs');s=p.read_text().replace('''                                GREEN
                            }),''','''                                accent(ui)
                            }),''').replace('        ui.add_space(4.);\n        ui.columns(2, |cols| {','''        if let Some((w,c))=self.p.control.cash.iter().rev().find(|(_,c)|c.received.is_some()&&c.spent.is_some()){
        card(ui,|ui|{ui.horizontal_wrapped(|ui|{ui.strong(format!("Kas aktual   /   M{w}"));ui.label(format!("Masuk {}    Keluar {}    Neto {}",rp(c.received.unwrap()),rp(c.spent.unwrap()),rp(c.received.unwrap()-c.spent.unwrap())));});});}
        ui.add_space(4.);
        ui.columns(2, |cols| {''',1)
p.write_text(s)
p=Path('src/workshop.rs');s=p.read_text().replace('            if ui.button("Bersihkan").clicked() {','''            if ui.button("Pustaka pekerjaan").clicked(){mode=5;}
            if ui.button("Bersihkan").clicked() {''',1).replace('                3 => lib.templates,','''                3 => lib.templates,
                5 => mapping::catalog(),''')
p.write_text(s)
p=Path('src/mapping.rs');s=p.read_text();s+="""
pub fn catalog()->Vec<Template>{
 let mut result=Vec::new();
 for (category,method,names) in [
 ("Dinding","area","Pasangan bata merah|Pasangan bata ringan|Pasangan batako|Partisi gypsum|Plesteran dalam|Acian dalam|Cat interior|Keramik dinding"),
 ("Dinding","exterior","Plesteran luar|Acian luar|Cat eksterior"),
 ("Lantai","area","Keramik lantai|Granit lantai|Vinyl lantai|Waterproofing lantai|Paving block"),
 ("Atap","area","Genteng metal|Genteng beton|Atap spandek"),
 ("Plafon","area","Plafon gypsum|Plafon PVC|Plafon GRC|Cat plafon"),
 ("Fondasi","volume","Pasangan batu kali|Beton fondasi"),
 ("Kolom struktur","volume","Beton kolom"),("Rangka struktur","volume","Beton balok"),("Lantai","volume","Beton pelat"),
 ("Pipa","length","Pipa PVC|Pipa PPR|Pipa HDPE"),("Konduit","length","Pipa konduit"),("Tray kabel","length","Tray kabel"),
 ("Saniter","count","Kloset|Wastafel|Floor drain"),("Lampu","count","Lampu"),("Titik listrik","count","Sakelar|Stop kontak"),
 ("Pintu","count","Pintu lengkap"),("Jendela","count","Jendela lengkap")]{
 for name in names.split('|'){result.push(Template{category:category.into(),method:method.into(),name:name.into(),..Default::default()});}
 }
 result
}
"""
p.write_text(s)
p=Path('src/workshop.rs');s=p.read_text().replace('if ui.button("Pustaka pekerjaan").clicked(){mode=5;}','''e::ComboBox::from_id_salt("catalog5").selected_text("Pustaka pekerjaan").show_ui(ui,|ui|{
 for t in mapping::catalog(){if ui.selectable_label(false,format!("{} / {}",t.category,t.name)).clicked(){w.rule=t;}}
 });''').replace('                5 => mapping::catalog(),','').replace('Saran awal menurut kategori dan tipe.','Pilih pustaka lalu buka Aturan kustom dan pustaka. Batasi tipe atau material sebelum Uji aturan.');p.write_text(s)
p=Path('revit/EstimatorPane.xaml.cs');s=p.read_text().replace('Basis.Text = Sources.SelectedItem is Reading row ? row.Basis : "";',r'''Basis.Text = Sources.SelectedItem is Reading row ? Advice(row) : "";
    static string Advice(Reading r)
    {
        if(r.Stale || r.Quantity==null)return "Periksa sumber dan baca ulang sebelum digunakan.\\n"+r.Basis;
        string guide=r.Category switch{
         "Dinding"=>"Periksa orientasi muka. Hindari pengurangan bukaan dua kali. Pisahkan pasangan, plester, acian dan cat sesuai spesifikasi.",
         "Tulangan"=>"Periksa jumlah, diameter dan panjang di Pembesian. Jangan gandakan dengan input manual.",
         "Rangka struktur" or "Kolom struktur" or "Fondasi"=>"Periksa volume bersih dan bidang bekisting yang tidak dicetak.",
         "Pipa" or "Ducting" or "Konduit"=>"Periksa ukuran dan panjang segmen. Fitting dihitung terpisah.",
         "Lantai" or "Atap" or "Plafon"=>"Pilih sumber luas lapisan atau bidang sesuai spesifikasi.",
         _=>"Cocokkan kategori, satuan dan metode ukur sebelum memilih AHSP."
        };
        return r.Basis+"\\n"+guide+"\\nZona "+(r.Zone==""?"belum diisi":r.Zone)+" • Level "+(r.Level==""?"periksa":r.Level);
    }''');p.write_text(s)

