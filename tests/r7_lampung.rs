//! Uji R7 impor Lampung: residual aman/tidak aman, gerbang Rp0,50 absolut,
//! 54 kelompok vs sumber, dan workbook sintetis kasus ambigu (selain Lampung).
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};

fn path_actual() -> PathBuf {
    std::env::var_os("LAMPUNG_XLSX").map(PathBuf::from).unwrap_or_else(|| {
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../fixtures/lampung.xlsx")
    })
}

/// Replikasi nama_bangunan produksi untuk pemetaan kelompok sumber -> impor.
fn gedung_dari(c: &str) -> String {
    let atas = c.trim().to_uppercase();
    let bersih = atas
        .strip_prefix("PEKERJAAN BANGUNAN ")
        .or_else(|| atas.strip_prefix("PEKERJAAN "))
        .unwrap_or(&atas)
        .trim();
    let mut hasil = String::new();
    let mut baru = true;
    for ch in bersih.chars() {
        if ch.is_alphabetic() {
            if baru { hasil.extend(ch.to_uppercase()); } else { hasil.extend(ch.to_lowercase()); }
            baru = false;
        } else {
            hasil.push(ch);
            baru = true;
        }
    }
    hasil
}

fn kelompok_sumber(path: &Path) -> HashMap<(String, String), f64> {
    use calamine::{Data, Reader};
    let mut book = calamine::open_workbook_auto(path).expect("sumber Lampung terbaca");
    let mut map = HashMap::new();
    for (sheet, lokasi) in [("RKP SELATAN", "Lampung Selatan"), ("RKP TENGAH", "Lampung Tengah")] {
        let ws = book.worksheet_range(sheet).expect("lembar RKP terbaca");
        for row in 14..=40u32 {
            let c = ws.get_value((row - 1, 2)).map_or_else(String::new, |v| v.to_string());
            // Data::to_string untuk string mengembalikan teks; numerik tak dipakai di C.
            let d = match ws.get_value((row - 1, 3)) {
                Some(Data::Float(x)) => *x,
                Some(Data::Int(x)) => *x as f64,
                _ => continue,
            };
            if c.trim().is_empty() { continue; }
            map.insert((lokasi.to_string(), gedung_dari(&c)), d);
        }
    }
    map
}

#[test]
#[ignore = "Requires private Lampung reference; set LAMPUNG_XLSX"]
fn r7_residual_dan_54_kelompok() {
    let path = path_actual();
    assert!(
        path.is_file(),
        "Berkas Lampung tidak ditemukan di {} — set LAMPUNG_XLSX ke salinan read-only",
        path.display()
    );
    let p = tr_estimator::import::load(&path).expect("impor Lampung harus berhasil");
    eprintln!("r7 items={} warnings={}", p.items.len(), p.warnings.len());
    for w in &p.warnings {
        eprintln!("r7 warning: {w}");
    }

    // SMKK Tengah aman persis: 46 baris terukur, subtotal cocok dalam Rp0,50.
    let smkk_t: Vec<_> = p.items.iter()
        .filter(|i| i.group.starts_with("Lampung Tengah > Smkk >") && i.unit != "LS")
        .collect();
    assert_eq!(smkk_t.len(), 46, "SMKK Tengah harus terukur 46 baris: {:?}", smkk_t.iter().map(|i| &i.code).collect::<Vec<_>>());
    let smkk_t_total: f64 = smkk_t.iter().map(|i| i.price * i.qty()).sum();
    assert!((smkk_t_total - 1_163_281_435.0).abs() <= 0.5, "subtotal SMKK Tengah {smkk_t_total:.2}");
    assert!(smkk_t.iter().all(|i| i.qty() > 0.0 && !i.unit.trim().is_empty()));

    // Judul panjang tak aman (>60) tidak mewariskan subkelompok lama yang salah.
    let rambu: Vec<_> = p.items.iter().filter(|i| i.name == "Rambu Petunjuk").collect();
    assert_eq!(rambu.len(), 1, "baris Rambu Petunjuk SMKK Tengah harus ada");
    assert!(
        !rambu[0].group.contains("Fasilitas Sarana"),
        "Rambu tak boleh berkelompok Fasilitas Sarana: {}",
        rambu[0].group
    );

    // SMKK Selatan tak aman (Rp1.500.000 selisih manual baris 56): tetap 1 LS + peringatan.
    let smkk_s: Vec<_> = p.items.iter()
        .filter(|i| i.group.starts_with("Lampung Selatan > Smkk >"))
        .collect();
    assert_eq!(smkk_s.len(), 1, "SMKK Selatan harus tetap agregat LS tunggal");
    assert_eq!(smkk_s[0].unit, "LS");
    assert_eq!(smkk_s[0].qty(), 1.0);
    assert!((smkk_s[0].price - 1_178_281_435.0).abs() <= 0.5);
    assert!(
        p.warnings.iter().any(|w| w.contains("SMKK") && w.contains("Rp1500000.00") && w.contains("Rp1178281435.00")),
        "peringatan SMKK Selatan (selisih+nominal) tidak ditemukan: {:?}",
        p.warnings
    );

    // Land Development komposit: tetap Paket LS per lokasi + peringatan nominal/komposit.
    let landdev: Vec<_> = p.items.iter()
        .filter(|i| i.group.contains("Land Development Kawasan Full > Paket"))
        .collect();
    assert_eq!(landdev.len(), 2, "Land Development harus tetap 2 paket");
    assert!(landdev.iter().all(|i| i.unit == "LS" && i.qty() == 1.0));
    assert!(landdev.iter().any(|i| (i.price - 25_763_716_976.04).abs() <= 0.5), "nilai LandDev Selatan");
    assert!(landdev.iter().any(|i| (i.price - 22_663_092_013.27).abs() <= 0.5), "nilai LandDev Tengah");
    for nominal in ["25763716976.04", "22663092013.27"] {
        assert!(
            p.warnings.iter().any(|w| w.contains("LAND DEVELOPMENT") && w.contains("komposit") && w.contains(nominal)),
            "peringatan komposit LandDev {nominal} tidak ditemukan: {:?}",
            p.warnings
        );
    }

    // PLN tidak dipecah: tepat 2 [NONPPN] LS paket + peringatan nominal.
    let pln: Vec<_> = p.items.iter().filter(|i| i.source.contains("[NONPPN]")).collect();
    assert_eq!(pln.len(), 2);
    assert!(pln.iter().all(|i| i.unit == "LS" && i.qty() == 1.0 && i.group.ends_with("> Paket")));
    assert!(
        p.warnings.iter().any(|w| w.contains("PLN") && w.contains("Rp364330000.00") && w.contains("disimpan sebagai paket LS")),
        "peringatan paket PLN nominal tidak ditemukan: {:?}",
        p.warnings
    );

    // Kantin STR Selatan tetap LS (selisih Rp89.960.156,86) + peringatan nominal.
    let kantin: Vec<_> = p.items.iter()
        .filter(|i| i.group == "Lampung Selatan > Kantin > Struktur")
        .collect();
    assert_eq!(kantin.len(), 1);
    assert_eq!(kantin[0].unit, "LS");
    assert!(
        p.warnings.iter().any(|w| w.contains("KANTIN") && w.contains("17016266089.61")),
        "peringatan Kantin tidak ditemukan: {:?}",
        p.warnings
    );

    // Sisa LS kini 6 (7 baseline R5 dikurangi SMKK Tengah terukur).
    let ls: Vec<_> = p.items.iter().filter(|i| i.unit == "LS").collect();
    assert_eq!(ls.len(), 6, "sisa LS harus 6: {:?}", ls.iter().map(|i| (&i.code, &i.group)).collect::<Vec<_>>());
    assert_eq!(p.items.len(), 25_785, "total item 25740 -1 SMKK LS +46 terukur");

    // Source unik (tanpa dobel koordinat).
    let mut sumber = HashSet::new();
    for i in &p.items {
        assert!(sumber.insert(i.source.clone()), "source ganda: {}", i.source);
    }

    // 54 kelompok (27 x 2) cocok sumber D14:D40 dalam Rp0,50 absolut.
    let sumber_map = kelompok_sumber(&path);
    assert_eq!(sumber_map.len(), 54, "sumber harus 54 kelompok, dapat {}", sumber_map.len());
    let mut impor_map: HashMap<(String, String), f64> = HashMap::new();
    for i in &p.items {
        let seg: Vec<&str> = i.group.split(" > ").collect();
        assert!(seg.len() >= 3, "jalur kelompok tak lengkap: {}", i.group);
        *impor_map.entry((seg[0].to_string(), seg[1].to_string())).or_insert(0.0) += i.price * i.qty();
    }
    assert_eq!(impor_map.len(), 54, "impor harus 54 kelompok, dapat {}", impor_map.len());
    for (kunci, nilai_sumber) in &sumber_map {
        let nilai_impor = impor_map.get(kunci).unwrap_or_else(|| panic!("kelompok impor hilang {kunci:?}"));
        assert!(
            (nilai_impor - nilai_sumber).abs() <= 0.5,
            "kelompok {kunci:?} impor {nilai_impor:.2} vs sumber {nilai_sumber:.2}"
        );
    }
}

// ---------------- Workbook sintetis (kasus ambigu selain Lampung) ----------------

fn tulis_lembar<'a>(wb: &'a mut rust_xlsxwriter::Workbook, nama: &str) -> &'a mut rust_xlsxwriter::Worksheet {
    let ws = wb.add_worksheet();
    ws.set_name(nama).expect("nama lembar sintetis");
    ws
}

fn koordinat(sel: &str) -> (u32, u16) {
    let huruf: String = sel.chars().take_while(|c| c.is_ascii_alphabetic()).collect();
    let baris: u32 = sel[huruf.len()..].parse().expect("baris sel sintetis");
    let mut col: u32 = 0;
    for ch in huruf.chars() {
        col = col * 26 + (ch as u32 - 'A' as u32 + 1);
    }
    (baris - 1, (col - 1) as u16)
}

fn angka(ws: &mut rust_xlsxwriter::Worksheet, sel: &str, v: f64) {
    let (r, c) = koordinat(sel);
    ws.write_number(r, c, v).expect("tulis angka");
}
fn teks(ws: &mut rust_xlsxwriter::Worksheet, sel: &str, v: &str) {
    let (r, c) = koordinat(sel);
    ws.write_string(r, c, v).expect("tulis teks");
}
fn rumus(ws: &mut rust_xlsxwriter::Worksheet, sel: &str, f: &str, nilai: f64) {
    let (r, c) = koordinat(sel);
    let formula = rust_xlsxwriter::Formula::new(f).set_result(nilai.to_string());
    ws.write_formula(r, c, formula).expect("tulis rumus");
}

/// Bangun workbook sintetis berpenanda Lampung dengan kasus ambigu terkendali.
/// sufiks S: SMKK inconsistent (tetap LS); sufiks T: SMKK konsisten (terukur).
fn buat_sintetis(path: &Path) {
    use rust_xlsxwriter::Workbook;
    let mut wb = Workbook::new();

    { // REKAP penanda + total dari hitungan sintetis (9798*1.11 + 1400 -> 12276)
        let mut ws = tulis_lembar(&mut wb, "REKAP");
        angka(&mut ws, "E14", 5326.89);
        angka(&mut ws, "E15", 5548.89);
        angka(&mut ws, "E16", 1400.0);
        rumus(&mut ws, "E17", "ROUND(SUM(E14:E16),0)", 12276.0);
    }
    { let ws = tulis_lembar(&mut wb, "SE47"); let _ = ws; }

    for (suf, smkk_total, smkk_b_jum) in [("S", 300.0_f64, 100.0_f64), ("T", 500.0_f64, 300.0_f64)] {
        let selatan = suf == "S";
        // Rekap SMKK: E15 -> detail I28
        {
            let mut ws = tulis_lembar(&mut wb, &format!("SYN SMKK REKAP {suf}"));
            teks(&mut ws, "D15", "SISTEM MANAJEMEN KESELAMATAN KONSTRUKSI");
            rumus(&mut ws, "E15", &format!("'SYN SMKK DETAIL {suf}'!$I$28"), smkk_total);
            angka(&mut ws, "F19", smkk_total);
        }
        // Detail SMKK layout B berheader baris 10
        {
            let mut ws = tulis_lembar(&mut wb, &format!("SYN SMKK DETAIL {suf}"));
            teks(&mut ws, "C10", "URAIAN PEKERJAAN");
            teks(&mut ws, "F10", "VOLUME");
            teks(&mut ws, "G10", "HARGA SATUAN");
            teks(&mut ws, "C11", "Penyiapan Dokumen RKK");
            teks(&mut ws, "C12", "Dokumen A");
            teks(&mut ws, "E12", "Set");
            angka(&mut ws, "F12", 2.0); angka(&mut ws, "G12", 100.0); angka(&mut ws, "H12", 200.0);
            teks(&mut ws, "C13", "Dokumen B");
            teks(&mut ws, "E13", "bh");
            angka(&mut ws, "F13", 3.0); angka(&mut ws, "G13", 100.0); angka(&mut ws, "H13", smkk_b_jum);
            angka(&mut ws, "I28", smkk_total);
        }
        // Rekap Persiapan: E15 -> detail I28, detail TANPA header (ambigu)
        {
            let mut ws = tulis_lembar(&mut wb, &format!("SYN PER REKAP {suf}"));
            teks(&mut ws, "D15", "PEKERJAAN PERSIAPAN KAWASAN");
            rumus(&mut ws, "E15", &format!("'SYN PER DETAIL {suf}'!$I$28"), 500.0);
        }
        {
            let mut ws = tulis_lembar(&mut wb, &format!("SYN PER DETAIL {suf}"));
            teks(&mut ws, "C11", "Galian tanah");
            teks(&mut ws, "E11", "m3"); angka(&mut ws, "F11", 2.0); angka(&mut ws, "G11", 100.0); angka(&mut ws, "H11", 200.0);
            teks(&mut ws, "C12", "Urukan kembali");
            teks(&mut ws, "E12", "m3"); angka(&mut ws, "F12", 3.0); angka(&mut ws, "G12", 100.0); angka(&mut ws, "H12", 300.0);
            angka(&mut ws, "I28", 500.0);
        }
        // Komponen komposit LandDev + UTILITAS (PLN H18 alias $I$99)
        {
            let mut ws = tulis_lembar(&mut wb, &format!("SYN INFRA {suf}"));
            angka(&mut ws, "I22", 1000.0);
            rumus(&mut ws, "J22", "I22", 1000.0);
        }
        {
            let mut ws = tulis_lembar(&mut wb, &format!("SYN UTIL {suf}"));
            rumus(&mut ws, "I10", "SUM(H11:H17)", 2000.0);
            rumus(&mut ws, "H18", "$I$99", 700.0);
            angka(&mut ws, "I99", 700.0);
        }
        // RKP per lokasi
        let rkp = if selatan { "RKP SELATAN" } else { "RKP TENGAH" };
        let mut ws = tulis_lembar(&mut wb, rkp);
        // baris 14 Persiapan (bobot .2)
        teks(&mut ws, "C14", "PEKERJAAN PERSIAPAN");
        rumus(&mut ws, "D14", &format!("'SYN PER REKAP {suf}'!$F$19"), 500.0);
        angka(&mut ws, "F14", 0.2);
        // baris 15 SMKK
        teks(&mut ws, "C15", "PEKERJAAN SMKK");
        rumus(&mut ws, "D15", &format!("'SYN SMKK REKAP {suf}'!$F$19"), smkk_total);
        angka(&mut ws, "F15", 0.2);
        // baris 36 Klinik formula eksternal
        teks(&mut ws, "C36", "PEKERJAAN GEDUNG KLINIK");
        rumus(&mut ws, "D36", "'[BerkasLain.xlsx]Lembar'!A1", 999.0);
        angka(&mut ws, "F36", 0.2);
        // baris 38 LandDev komposit 2 referensi
        teks(&mut ws, "C38", "LAND DEVELOPMENT KAWASAN FULL");
        rumus(&mut ws, "D38", &format!("'SYN INFRA {suf}'!$J$22+'SYN UTIL {suf}'!$I$10"), 3000.0);
        angka(&mut ws, "F38", 0.2);
        // baris 40 PLN
        teks(&mut ws, "C40", "PEKERJAAN PENYAMBUNGAN DAYA PLN & PERIJINAN");
        rumus(&mut ws, "D40", &format!("'SYN UTIL {suf}'!$H$18"), 700.0);
        angka(&mut ws, "F40", 0.2);
    }

    wb.save(path).expect("simpan workbook sintetis");
}

#[test]
fn r7_sintetis_kasus_ambigu() {
    let path = std::env::temp_dir().join("tr_r7_sintetis.xlsx");
    buat_sintetis(&path);
    let p = tr_estimator::import::load(&path).expect("impor sintetis harus berhasil");

    // Total: S 5 item (PER LS, SMKK LS, Klinik paket, LandDev paket, PLN paket)
    //        T 6 item (PER LS, SMKK 2 terukur, Klinik, LandDev, PLN)
    assert_eq!(p.items.len(), 11, "item sintetis: {:?}", p.items.iter().map(|i| (&i.code, &i.group, &i.name)).collect::<Vec<_>>());

    // Komposit dipertahankan utuh 1 LS per lokasi + peringatan komposit nominal.
    let landdev: Vec<_> = p.items.iter().filter(|i| i.group.contains("Land Development Kawasan Full > Paket")).collect();
    assert_eq!(landdev.len(), 2);
    assert!(landdev.iter().all(|i| i.unit == "LS" && i.price == 3000.0 && i.qty() == 1.0));
    assert_eq!(
        p.warnings.iter().filter(|w| w.contains("LAND DEVELOPMENT") && w.contains("komposit") && w.contains("Rp3000.00")).count(),
        2,
        "peringatan komposit sintetis: {:?}",
        p.warnings
    );

    // SMKK S inconsistent: tetap LS, peringatan selisih Rp100.00 dari Rp300.00.
    let smkk_s: Vec<_> = p.items.iter().filter(|i| i.group.starts_with("Lampung Selatan > Smkk >")).collect();
    assert_eq!(smkk_s.len(), 1);
    assert_eq!(smkk_s[0].unit, "LS");
    assert_eq!(smkk_s[0].price, 300.0);
    assert!(
        p.warnings.iter().any(|w| w.contains("SMKK") && w.contains("Rp100.00") && w.contains("Rp300.00")),
        "peringatan SMKK sintetis S: {:?}",
        p.warnings
    );

    // SMKK T konsisten: terukur 2 baris tanpa asumsi satuan.
    let smkk_t: Vec<_> = p.items.iter().filter(|i| i.group.starts_with("Lampung Tengah > Smkk >") && i.unit != "LS").collect();
    assert_eq!(smkk_t.len(), 2, "SMKK T sintetis harus terukur");
    let smkk_t_total: f64 = smkk_t.iter().map(|i| i.price * i.qty()).sum();
    assert!((smkk_t_total - 500.0).abs() <= 0.5);
    assert!(smkk_t.iter().any(|i| i.name == "Dokumen A" && i.unit == "Set"));
    assert!(smkk_t.iter().any(|i| i.name == "Dokumen B" && i.unit == "bh"));

    // Formula eksternal: tetap paket, tidak diekspansi, peringatan eksternal nominal.
    let klinik: Vec<_> = p.items.iter().filter(|i| i.group.contains("Klinik") && i.unit == "LS").collect();
    assert_eq!(klinik.len(), 2);
    assert!(klinik.iter().all(|i| i.price == 999.0));
    assert_eq!(
        p.warnings.iter().filter(|w| w.contains("KLINIK") && w.contains("eksternal") && w.contains("Rp999.00")).count(),
        2,
        "peringatan eksternal sintetis: {:?}",
        p.warnings
    );

    // PLN sintetis tidak dipecah.
    let pln: Vec<_> = p.items.iter().filter(|i| i.source.contains("[NONPPN]")).collect();
    assert_eq!(pln.len(), 2);
    assert!(pln.iter().all(|i| i.unit == "LS" && i.price == 700.0));

    // Detail tanpa header: disiplin Persiapan tetap LS dengan peringatan header.
    let per: Vec<_> = p.items.iter().filter(|i| i.group.contains("> Persiapan > Persiapan") && i.unit == "LS").collect();
    assert_eq!(per.len(), 2);
    assert!(per.iter().all(|i| i.price == 500.0));
    assert_eq!(
        p.warnings.iter().filter(|w| w.contains("PERSIAPAN") && w.contains("header")).count(),
        2,
        "peringatan header sintetis: {:?}",
        p.warnings
    );

    let _ = std::fs::remove_file(&path);
}
