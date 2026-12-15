//! Uji ekspor R5 A4: Rekap WBS multi tingkat, register audit harga, dan
//! pengecualian [NONPPN] dari dasar pajak pada rumus Rekap. Data sintetis.

use std::io::Read;
use tr_estimator::export::export;
use tr_estimator::{Detail, Item, Project};

fn sheet_xml(zip: &mut zip::ZipArchive<std::io::Cursor<Vec<u8>>>, nama: &str) -> String {
    let mut wb = String::new();
    zip.by_name("xl/workbook.xml").unwrap().read_to_string(&mut wb).unwrap();
    let pos = wb.find(&format!("name=\"{nama}\"")).expect("lembar ada di workbook");
    let rid = wb[pos..]
        .split("r:id=\"")
        .nth(1)
        .map(|s| s.split('"').next().unwrap_or_default().to_string())
        .unwrap_or_default();
    let mut rels = String::new();
    zip.by_name("xl/_rels/workbook.xml.rels").unwrap().read_to_string(&mut rels).unwrap();
    let target = rels
        .split(&format!("Id=\"{rid}\""))
        .nth(1)
        .and_then(|s| s.split("Target=\"").nth(1))
        .map(|s| s.split('"').next().unwrap_or_default().to_string())
        .expect("target lembar");
    let target = if let Some(rest) = target.strip_prefix("worksheets/") {
        format!("xl/worksheets/{rest}")
    } else if target.starts_with('/') {
        target.trim_start_matches('/').to_string()
    } else {
        format!("xl/{target}")
    };
    let mut xml = String::new();
    zip.by_name(&target).unwrap().read_to_string(&mut xml).unwrap();
    xml
}

fn shared_strings(zip: &mut zip::ZipArchive<std::io::Cursor<Vec<u8>>>) -> Vec<String> {
    let mut shared = String::new();
    match zip.by_name("xl/sharedStrings.xml") {
        Ok(mut f) => {
            if f.read_to_string(&mut shared).is_err() {
                return vec![];
            }
        }
        Err(_) => return vec![],
    }
    shared
        .split("<si>")
        .skip(1)
        .map(|si| {
            si.split("</si>")
                .next()
                .unwrap_or_default()
                .split("<t")
                .skip(1)
                .map(|t| t.split('>').nth(1).map(|x| x.split('<').next().unwrap_or_default()).unwrap_or_default())
                .collect::<String>()
        })
        .collect()
}

fn item(code: &str, name: &str, group: &str, unit: &str, qty: f64, price: f64, source: &str) -> Item {
    Item {
        id: format!("id-{code}"),
        code: code.into(),
        name: name.into(),
        group: group.into(),
        location: "Lt 1".into(),
        unit: unit.into(),
        price,
        source: source.into(),
        details: vec![Detail { qty, ..Default::default() }],
        ..Default::default()
    }
}

#[test]
fn r5_rekap_wbs_register_audit_dan_pajak_nonppn() {
    let mut p = Project::default();
    p.name = "Uji R5".into();
    p.code = "UJI-R5".into();
    p.address = "Uji".into();
    p.tax = 11.;
    p.items = vec![
        item("L1.1", "Pasangan dinding bata", "Lampung Selatan > Serbaguna > Arsitektur > Dinding", "m²", 10., 100000., "REF!D14 AHSP-ASLI-1"),
        item("L1.2", "Plesteran dinding", "Lampung Selatan > Serbaguna > Arsitektur > Dinding", "m²", 5., 100000., "REF!D15"),
        item("L2.1", "Penutup lantai keramik", "Lampung Utara > Asrama 1 > Arsitektur > Lantai", "m²", 3., 200000., "REF!D20"),
        item("PLN.1", "Sambungan listrik PLN", "Lampung Selatan > Serbaguna > MEP > Elektrikal", "LS", 1., 5000000., "PLN!B3 [NONPPN]"),
    ];
    let dir = std::env::temp_dir().join(format!("r5-export-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("r5.xlsx");
    export(&p, &path).unwrap();
    let data = std::fs::read(&path).unwrap();
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(data)).unwrap();
    let strings = shared_strings(&mut zip);
    let teks = |s: &str| strings.iter().any(|t| t.contains(s));

    // Workbook lama dipertahankan, lembar baru hadir.
    for lama in ["RAB", "Rekap", "Sampul"] {
        let _ = sheet_xml(&mut zip, lama);
    }
    let rekap_wbs = sheet_xml(&mut zip, "Rekap WBS");
    let register = sheet_xml(&mut zip, "Register Audit Harga");
    let rekap = sheet_xml(&mut zip, "Rekap");

    assert!(teks("Subtotal Dinding"), "subtotal daun Dinding ada");
    assert!(teks("Subtotal Lampung Selatan"), "subtotal tingkat lokasi ada");
    assert!(teks("TOTAL"), "baris TOTAL ada");
    assert!(
        rekap_wbs.contains("SUBTOTAL(109,F7:F8)"),
        "subtotal daun menjumlahkan baris rincian F7:F8 via SUBTOTAL"
    );
    assert!(rekap_wbs.contains("SUMPRODUCT(RAB!N"), "rekap WBS mengurangi flag NONPPN kolom N");
    assert!(
        rekap_wbs.contains("SUMPRODUCT"),
        "pengurang NONPPN rekap WBS berbasis SUMPRODUCT atas RAB"
    );
    assert!(
        rekap.contains("SUMPRODUCT(RAB!N"),
        "dasar pengenaan pajak Rekap mengecualikan flag [NONPPN] kolom N"
    );

    for kode in ["L1.1", "L1.2", "L2.1", "PLN.1"] {
        assert!(teks(kode), "register memuat kode {kode}");
    }
    assert!(teks("belum diverifikasi"), "status TKDN belum diverifikasi hadir");
    assert!(teks("REF!D14"), "sel asal L1.1 tercatat");
    assert!(teks("PLN!B3"), "sel asal PLN tercatat");
    let _ = register;
    std::fs::remove_dir_all(&dir).ok();
}

#[test]
fn r5_sebelum_pembulatan_mengembalikan_nonppn_tepat_sekali() {
    // Regresi PLN: [NONPPN] keluar dari DASAR pajak saja, tetapi tetap di
    // dalam total sebelum pembulatan (dihitung sekali lewat Jumlah pekerjaan).
    // Semua angka dihitung ulang di sini dari data sintetis.
    let mut p = Project::default();
    p.name = "Uji PLN".into();
    p.code = "UJI-PLN".into();
    p.address = "Uji".into();
    p.overhead = 10.;
    p.profit = 5.;
    p.smkk = 50000.;
    p.tax = 11.;
    p.rounding = 1000.;
    p.items = vec![
        item("S.1", "Pekerjaan selatan", "Lampung Selatan > Serbaguna > Arsitektur > Dinding", "m²", 10., 100000., "REF!D14"),
        item("S.PLN", "Sambungan PLN", "Lampung Selatan > Serbaguna > MEP > Elektrikal", "LS", 1., 500000., "PLN!B3 [NONPPN]"),
        item("T.1", "Pekerjaan tengah", "Lampung Tengah > Asrama 1 > Arsitektur > Lantai", "m²", 5., 200000., "REF!D20"),
    ];
    // direct = 1.000.000 + 500.000 + 1.000.000 = 2.500.000
    // subtotal = 2.500.000*1,15 + 50.000 = 2.925.000; dasar = sub - 500.000
    // pajak = 2.425.000*11% = 266.750; sebelum = sub + pajak = 3.191.750
    // nilai akhir (bulat 1000) = 3.192.000. Bug lama: sebelum = dasar+pajak
    // = 2.691.750 (PLN hilang dari total) — tes ini gagal pada bug itu.
    let dir = std::env::temp_dir().join(format!("r5-pln-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("r5-pln.xlsx");
    export(&p, &path).unwrap();
    let data = std::fs::read(&path).unwrap();
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(data)).unwrap();
    let rekap_xml = sheet_xml(&mut zip, "Rekap");
    let shared = shared_strings(&mut zip);
    // Petakan label kolom B -> baris Excel dari XML (sel shared-string),
    // lalu ambil formula+cache kolom E pada baris label itu.
    let mut baris_label: std::collections::HashMap<String, u32> = Default::default();
    let mut cursor = 0usize;
    while let Some(pos) = rekap_xml[cursor..].find("r=\"B") {
        let start = cursor + pos;
        let rest = &rekap_xml[start + 4..];
        let endq = rest.find('"').unwrap_or(0);
        let rnum: u32 = rest[..endq].parse().unwrap_or(0);
        let seg_end = rekap_xml[start..]
            .find("</c>")
            .map(|x| start + x)
            .unwrap_or(rekap_xml.len());
        let seg = &rekap_xml[start..seg_end];
        if seg.contains("t=\"s\"") {
            if let Some(vs) = seg.find("<v>") {
                if let Some(ve) = seg[vs + 3..].find("</v>") {
                    if let Ok(idx) = seg[vs + 3..vs + 3 + ve].parse::<usize>() {
                        if let Some(teks) = shared.get(idx) {
                            baris_label.insert(teks.clone(), rnum);
                        }
                    }
                }
            }
        }
        cursor = seg_end;
    }
    let sel_e = |label: &str| -> (String, f64) {
        let rnum = *baris_label.get(label).unwrap_or_else(|| panic!("label {label} tidak ditemukan"));
        let needle = format!("r=\"E{rnum}\"");
        let pos = rekap_xml.find(&needle).unwrap_or_else(|| panic!("sel E{rnum} {label} tidak ditemukan"));
        let seg = &rekap_xml[pos..(pos + 500).min(rekap_xml.len())];
        let formula = seg
            .split("<f>")
            .nth(1)
            .and_then(|s| s.split("</f>").next())
            .unwrap_or_default()
            .to_string();
        let cache: f64 = seg
            .split("<v>")
            .nth(1)
            .and_then(|s| s.split("</v>").next())
            .and_then(|s| s.parse().ok())
            .unwrap_or_else(|| panic!("cache {label} bukan angka"));
        (formula, cache)
    };
    let t = *baris_label.get("Jumlah pekerjaan").expect("label Jumlah pekerjaan");
    let (f_sebelum, cache_sebelum) = sel_e("Sebelum pembulatan");
    assert_eq!(
        f_sebelum,
        format!("SUM(E{t}:E{})+E{}", t + 3, t + 5),
        "formula Sebelum pembulatan harus Jumlah..SMKK + Pajak (PLN tetap sekali)"
    );
    assert!((sel_e("Dasar pengenaan pajak").1 - 2425000.).abs() < 0.5);
    assert!((sel_e("Pajak").1 - 266750.).abs() < 0.5);
    assert!((cache_sebelum - 3191750.).abs() < 0.5, "sebelum cache {cache_sebelum}");
    assert!((sel_e("Nilai akhir").1 - 3192000.).abs() < 0.5);
    assert!((cache_sebelum - (p.tax_base() + p.ppn_excluded() + p.tax_base() * p.tax / 100.)).abs() < 0.5, "sebelum vs mesin");
    std::fs::remove_dir_all(&dir).ok();
}

#[test]
fn r5_rekap_wbs_item_induk_langsung_dan_anak_tepat_sekali() {
    // Item langsung pada jalur X > Y sekaligus anak X > Y > Z: subtotal
    // X dan X > Y harus mencakup keduanya tepat sekali (SUBTOTAL rentang
    // tunggal, bukan daftar argumen), TOTAL dari RAB langsung.
    let mut p = Project::default();
    p.name = "Uji R5 induk".into();
    p.code = "UJI-R5-P".into();
    p.address = "Uji".into();
    p.tax = 11.;
    p.items = vec![
        item("P.1", "Induk langsung", "X > Y", "m²", 2., 100., "REF!D1"),
        item("C.1", "Anak Z", "X > Y > Z", "m²", 3., 100., "REF!D2"),
        item("PLN.1", "PLN induk", "X > Y", "LS", 1., 1000., "PLN!B3 [NONPPN]"),
    ];
    let dir = std::env::temp_dir().join(format!("r5-induk-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("r5-induk.xlsx");
    export(&p, &path).unwrap();
    let data = std::fs::read(&path).unwrap();
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(data)).unwrap();
    let strings = shared_strings(&mut zip);
    let rekap_wbs = sheet_xml(&mut zip, "Rekap WBS");
    assert!(
        rekap_wbs.contains("SUBTOTAL(109,F7:F8)"),
        "subtotal daun X > Y atas item langsungnya"
    );
    assert!(
        rekap_wbs.contains("SUBTOTAL(109,F7:F10)"),
        "subtotal induk X dan X > Y mencakup langsung+anak dalam satu rentang"
    );
    assert!(
        rekap_wbs.contains("SUM(RAB!J7:J9)"),
        "TOTAL satu rentang RAB tanpa batas argumen"
    );
    assert!(strings.iter().any(|t| t.contains("Subtotal X")));
    std::fs::remove_dir_all(&dir).ok();
}
