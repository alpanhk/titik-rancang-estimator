//! Uji ekspor R6: teks data pengguna tidak pernah menjadi rumus,
//! semantik flag [NONPPN] kolom bantu menyamai mesin (batas token, peka
//! kapital), dan cache ringkasan/REKAP EE/RAB LOG benar sebelum kalkulasi.

use std::collections::HashMap;
use std::io::Read;
use tr_estimator::export::export;
use tr_estimator::{Analysis, Component, Detail, Item, Project, Resource};

fn sheet_xml(zip: &mut zip::ZipArchive<std::io::Cursor<Vec<u8>>>, nama: &str) -> String {
    let mut wb = String::new();
    zip.by_name("xl/workbook.xml").unwrap().read_to_string(&mut wb).unwrap();
    let pos = wb.find(&format!("name=\"{nama}\"")).expect("lembar ada");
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
                .map(|t| {
                    t.split('>')
                        .nth(1)
                        .map(|x| x.split('<').next().unwrap_or_default())
                        .unwrap_or_default()
                })
                .collect::<String>()
        })
        .collect()
}

/// (formula, cache) sel pada baris excel `rnum` kolom `kol` (mis. "E").
fn sel(xml: &str, kol: &str, rnum: u32) -> (String, Option<f64>) {
    let needle = format!("r=\"{kol}{rnum}\"");
    let pos = xml.find(&needle).unwrap_or_else(|| panic!("sel {kol}{rnum} tidak ditemukan"));
    let seg = &xml[pos..(pos + 600).min(xml.len())];
    let formula = seg
        .split("<f>")
        .nth(1)
        .and_then(|s| s.split("</f>").next())
        .unwrap_or_default()
        .to_string();
    let cache = seg
        .split("<v>")
        .nth(1)
        .and_then(|s| s.split("</v>").next())
        .and_then(|s| s.parse().ok());
    (formula, cache)
}

/// Peta teks label sel string -> (baris, kolom) dari XML lembar.
fn peta_label(xml: &str, shared: &[String]) -> HashMap<String, (u32, String)> {
    let mut out: HashMap<String, (u32, String)> = HashMap::new();
    let mut cursor = 0usize;
    while let Some(pos) = xml[cursor..].find("<c r=\"") {
        let start = cursor + pos;
        let rest = &xml[start + 6..];
        let endq = rest.find('"').unwrap_or(0);
        let reftext = &rest[..endq];
        let kol: String = reftext.chars().take_while(|c| c.is_ascii_alphabetic()).collect();
        let rnum: u32 = reftext[kol.len()..].parse().unwrap_or(0);
        let seg_end = xml[start..].find("</c>").map(|x| start + x).unwrap_or(xml.len());
        let seg = &xml[start..seg_end];
        if seg.contains("t=\"s\"") {
            if let Some(vs) = seg.find("<v>") {
                if let Some(ve) = seg[vs + 3..].find("</v>") {
                    if let Ok(idx) = seg[vs + 3..vs + 3 + ve].parse::<usize>() {
                        if let Some(teks) = shared.get(idx) {
                            out.entry(teks.clone()).or_insert((rnum, kol.clone()));
                        }
                    }
                }
            }
        }
        cursor = seg_end;
    }
    out
}

fn item(code: &str, name: &str, group: &str, unit: &str, qty: f64, price: f64, source: &str, analysis: &str) -> Item {
    Item {
        id: format!("id-{code}"),
        code: code.into(),
        name: name.into(),
        group: group.into(),
        location: "Lt 1".into(),
        unit: unit.into(),
        analysis: analysis.into(),
        price,
        source: source.into(),
        details: vec![Detail { qty, ..Default::default() }],
        ..Default::default()
    }
}

fn ekspor(p: &Project, tag: &str) -> (Vec<u8>, String) {
    let dir = std::env::temp_dir().join(format!("r6-{tag}-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("uji.xlsx");
    export(p, &path).unwrap();
    let data = std::fs::read(&path).unwrap();
    std::fs::remove_dir_all(&dir).ok();
    (data, String::new())
}

#[test]
fn r6_teks_pengguna_tidak_pernah_menjadi_rumus() {
    let mut p = Project::default();
    p.name = "Uji R6".into();
    p.code = "UJI-R6".into();
    p.address = "Uji".into();
    p.resources = vec![Resource {
        code: "=CMD".into(),
        name: "@PAYLOAD_AT".into(),
        unit: "unit".into(),
        kind: "Bahan".into(),
        price: 1000.,
        source: "Uji".into(),
        ..Default::default()
    }];
    p.analyses = vec![Analysis {
        code: "=SUM(A1:A9)".into(),
        name: "=2+2".into(),
        unit: "m²".into(),
        group: "Uji".into(),
        components: vec![Component { code: "=CMD".into(), coef: 1., divisor: 1. }],
        source: "Uji".into(),
        ..Default::default()
    }];
    p.items = vec![item(
        "U.1",
        "=PAYLOAD_EQ(A1:A9)",
        "=GRP+1",
        "m²",
        2.,
        0.,
        "=SRC!A1",
        "=SUM(A1:A9)",
    )];
    let (data, _) = ekspor(&p, "literal");
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(data)).unwrap();
    let strings = shared_strings(&mut zip);
    for muatan in ["=SUM(A1:A9)", "=2+2", "=PAYLOAD_EQ(A1:A9)", "@PAYLOAD_AT", "=GRP+1", "=CMD", "=SRC!A1"] {
        assert!(
            strings.iter().any(|t| t == muatan),
            "teks literal harus tersimpan apa adanya: {muatan}"
        );
    }
    // Tidak satu pun muatan menjadi unsur formula pada lembar mana pun.
    let nama_lembar: Vec<String> = {
        let mut wb = String::new();
        zip.by_name("xl/workbook.xml").unwrap().read_to_string(&mut wb).unwrap();
        wb.split("<sheet ")
            .skip(1)
            .filter_map(|s| s.split("name=\"").nth(1))
            .map(|s| s.split('"').next().unwrap_or_default().to_string())
            .collect()
    };
    for nama in &nama_lembar {
        if nama.contains("defined") || nama.is_empty() {
            continue;
        }
        let xml = sheet_xml(&mut zip, nama);
        for muatan in ["<f>SUM(A1", "<f>PAYLOAD_EQ", "<f>2+2", "<f>CMD", "<f>SRC", "<f>GRP"] {
            assert!(
                !xml.contains(muatan),
                "muatan {muatan} menjadi rumus di lembar {nama}"
            );
        }
    }
}

#[test]
fn r6_flag_nonppn_semantik_batas_dan_dasar_pajak() {
    let mut p = Project::default();
    p.name = "Uji R6 token".into();
    p.code = "UJI-R6T".into();
    p.address = "Uji".into();
    p.tax = 10.;
    // Jumlah varian token dengan harga berurutan 100,200,400,800,1600:
    // hanya baris 1 ([NONPPN] berbatas) dan baris 4 ([NONPPN].) yang flag=1.
    p.items = vec![
        item("A.1", "Satu", "Lokasi > Bangunan > Disiplin > Kelompok", "unit", 1., 100., "REF [NONPPN]", ""),
        item("A.2", "Dua", "Lokasi > Bangunan > Disiplin > Kelompok", "unit", 1., 200., "X[NONPPN]Y", ""),
        item("A.3", "Tiga", "Lokasi > Bangunan > Disiplin > Kelompok", "unit", 1., 400., "[nonppn] REF", ""),
        item("A.4", "Empat", "Lokasi > Bangunan > Disiplin > Kelompok", "unit", 1., 800., "REF [NONPPN].", ""),
        item("A.5", "Lima", "Lokasi > Bangunan > Disiplin > Kelompok", "unit", 1., 1600., "REF [NONPPN]X", ""),
    ];
    let (data, _) = ekspor(&p, "token");
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(data)).unwrap();
    let rab = sheet_xml(&mut zip, "RAB");
    let shared = shared_strings(&mut zip);
    let mut flags = vec![];
    for r in 7..=11u32 {
        let (_, cache) = sel(&rab, "N", r);
        flags.push(cache.unwrap_or(-1.));
    }
    assert_eq!(flags, vec![1., 0., 0., 1., 0.], "flag NONPPN kolom N per baris RAB");
    let rekap = sheet_xml(&mut zip, "Rekap");
    let peta = peta_label(&rekap, &shared);
    let (r_dasar, _) = *peta.get("Dasar pengenaan pajak").expect("label dasar");
    let (f_dasar, cache_dasar) = sel(&rekap, "E", r_dasar);
    assert!(
        f_dasar.contains("SUMPRODUCT(RAB!N7:N11,RAB!J7:J11)"),
        "dasar memakai flag kolom N: {f_dasar}"
    );
    assert!(!f_dasar.contains("SEARCH"), "tidak ada lagi SEARCH substring: {f_dasar}");
    // direct 3100; dikecualikan 100+800=900; dasar 2200; pajak 220; sebelum 3320.
    assert!((cache_dasar.unwrap() - 2200.).abs() < 0.5, "dasar cache {cache_dasar:?}");
    let (r_sebelum, _) = *peta.get("Sebelum pembulatan").expect("label sebelum");
    let (f_sebelum, cache_sebelum) = sel(&rekap, "E", r_sebelum);
    let t = peta.get("Jumlah pekerjaan").expect("label jumlah").0;
    assert_eq!(f_sebelum, format!("SUM(E{t}:E{})+E{}", t + 3, t + 5));
    assert!((cache_sebelum.unwrap() - 3320.).abs() < 0.5, "sebelum cache {cache_sebelum:?}");
    // Pajak nol: total tetap direct+markup+SMKK apa adanya (di sini = direct).
    let mut p0 = p.clone();
    p0.tax = 0.;
    let (data0, _) = ekspor(&p0, "token0");
    let mut zip0 = zip::ZipArchive::new(std::io::Cursor::new(data0)).unwrap();
    let rekap0 = sheet_xml(&mut zip0, "Rekap");
    let shared0 = shared_strings(&mut zip0);
    let peta0 = peta_label(&rekap0, &shared0);
    let (r0, _) = *peta0.get("Pajak").expect("label pajak nol");
    let (_, cache_pajak0) = sel(&rekap0, "E", r0);
    assert!((cache_pajak0.unwrap() - 0.).abs() < 0.5);
}

#[test]
fn r6_cache_tarif_porsi_dan_detail_benar() {
    // AKU-05: sel tarif Rekap (kolom D) dan baris detail baru harus membawa
    // cache benar untuk pembaca tanpa kalkulasi — bukan placeholder 0/nol.
    let mut p = Project::default();
    p.name = "Uji cache tarif".into();
    p.code = "UJI-CACHE".into();
    p.address = "Alamat uji cache".into();
    p.overhead = 10.;
    p.profit = 5.;
    p.smkk = 50000.;
    p.tax = 11.;
    p.rounding = 1000.;
    p.items = vec![
        item("C.1", "Pekerjaan satu", "Lokasi > Bangunan > Disiplin > Kelompok", "m²", 10., 100000., "REF!D14", ""),
        item("C.2", "Pekerjaan dua", "Lokasi > Bangunan > Disiplin > Kelompok", "m²", 5., 200000., "REF!D15", ""),
    ];
    let (data, _) = ekspor(&p, "cachetarif");
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(data)).unwrap();
    let shared = shared_strings(&mut zip);
    let rekap = sheet_xml(&mut zip, "Rekap");
    let peta = peta_label(&rekap, &shared);
    for (label, harap) in [("Biaya umum", 10.), ("Keuntungan", 5.), ("Pajak", 11.)] {
        let (r, _) = *peta.get(label).unwrap_or_else(|| panic!("label {label}"));
        let (_, cache) = sel(&rekap, "D", r);
        assert!(
            cache.is_some_and(|v| (v - harap).abs() < 0.5),
            "cache tarif {label} = {cache:?}, harap {harap}"
        );
    }
    // Porsi kelompok pada baris kelompok pertama juga ber-cache benar.
    let (r_group, _) = peta
        .iter()
        .find(|(teks, _)| teks.contains("Lokasi") && teks.contains("Bangunan"))
        .expect("baris kelompok")
        .1
        .clone();
    let (_, cache_porsi) = sel(&rekap, "D", r_group);
    assert!(
        cache_porsi.is_some_and(|v| (v - 1.).abs() < 0.01),
        "cache porsi kelompok = {cache_porsi:?}, harap 1.0 (100% sebagai pecahan)"
    );
    // Sampul B9/B10: formula teks tautan harus ber-cache nama/alamat proyek.
    let sampul = sheet_xml(&mut zip, "Sampul");
    for (referensi, harap) in [("B9", "Uji cache tarif"), ("B10", "Alamat uji cache")] {
        let pos = sampul
            .find(&format!("r=\"{referensi}\""))
            .unwrap_or_else(|| panic!("sel {referensi} tidak ditemukan"));
        let seg = &sampul[pos..(pos + 400).min(sampul.len())];
        let v = seg
            .split("<v>")
            .nth(1)
            .and_then(|s| s.split("</v>").next())
            .unwrap_or_default();
        assert!(
            v.contains(harap),
            "cache Sampul {referensi} harus memuat {harap:?}, isi: {v}"
        );
    }
}

#[test]
fn r6_cache_rekap_ee_dan_rab_log_benar() {
    let mut p = Project::default();
    p.name = "Uji R6 cache".into();
    p.code = "UJI-R6C".into();
    p.address = "Uji".into();
    p.tax = 11.;
    p.items = vec![
        item("C.1", "Pekerjaan satu", "Lokasi > Bangunan > Disiplin > Kelompok", "m²", 10., 100000., "REF!D14", ""),
        item("C.2", "Pekerjaan dua", "Lokasi > Bangunan > Disiplin > Kelompok", "m²", 5., 200000., "REF!D15", ""),
    ];
    let (data, _) = ekspor(&p, "cache");
    let dir = std::env::temp_dir().join(format!("r6-cache2-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let pth = dir.join("cache.xlsx");
    std::fs::write(&pth, &data).unwrap();
    use calamine::{DataType, Reader, Xlsx, open_workbook};
    let mut f: Xlsx<_> = open_workbook(&pth).unwrap();
    let sebelum = p.direct() + p.tax_base() * p.tax / 100.;
    let rg = f.worksheet_range("REKAP EE").unwrap().clone();
    let frm = f.worksheet_formula("REKAP EE").unwrap().clone();
    for (label, harap) in [("JUMLAH TOTAL", sebelum), ("DIBULATKAN", p.total())] {
        let mut ketemu = false;
        for (i, row) in rg.rows().enumerate() {
            if row.get(0).and_then(|d| d.as_string()).as_deref() == Some(label) {
                let cache = row
                    .get(10)
                    .and_then(DataType::as_f64)
                    .unwrap_or_else(|| panic!("cache REKAP EE {label} kosong"));
                assert!(
                    (cache - harap).abs() < 0.5,
                    "cache REKAP EE {label} = {cache}, harap {harap}"
                );
                let formula = frm.get_value((i as u32, 10)).cloned().unwrap_or_default();
                assert!(
                    formula.starts_with("Rekap!E"),
                    "formula REKAP EE {label} harus menaut ke Rekap: {formula}"
                );
                ketemu = true;
            }
        }
        assert!(ketemu, "label {label} tidak ditemukan di REKAP EE");
    }
    // RAB LOG: baris JUMLAH PEKERJAAN ber-cache direct ( Nilai Rekap Jumlah).
    let rg2 = f.worksheet_range("RAB LOG").unwrap().clone();
    let frm2 = f.worksheet_formula("RAB LOG").unwrap().clone();
    let mut ketemu2 = false;
    for (i, row) in rg2.rows().enumerate() {
        if row.get(0).and_then(|d| d.as_string()).as_deref() == Some("JUMLAH PEKERJAAN") {
            let cache = row
                .get(11)
                .and_then(DataType::as_f64)
                .unwrap_or_else(|| panic!("cache RAB LOG kosong"));
            assert!((cache - p.direct()).abs() < 0.5, "cache RAB LOG = {cache}");
            let formula = frm2.get_value((i as u32, 11)).cloned().unwrap_or_default();
            assert!(formula.starts_with("Rekap!E"), "formula RAB LOG: {formula}");
            ketemu2 = true;
        }
    }
    assert!(ketemu2, "label JUMLAH PEKERJAAN tidak ditemukan di RAB LOG");
    drop(f);
    std::fs::remove_dir_all(&dir).ok();
}

#[test]
fn r6_cache_ahsp_hsd_setara_rumus() {
    // Cache13C: cache detail AHSP (L Jenis, M Komponen, N HSD, O Jumlah,
    // P Sat. HSD) dan HSD Pemeriksaan harus setara hasil rumus dengan tipe
    // benar — bukan placeholder 0 dari formula polos tanpa hasil.
    fn seg<'a>(xml: &'a str, referensi: &str) -> &'a str {
        let pos = xml
            .find(&format!("r=\"{referensi}\""))
            .unwrap_or_else(|| panic!("sel {referensi} tidak ditemukan"));
        let end = xml[pos..].find("</c>").map(|x| pos + x + 4).unwrap_or(xml.len());
        &xml[pos..end]
    }
    let mut p = Project::default();
    p.name = "Uji cache AHSP".into();
    p.code = "UJI-CACHE-AHSP".into();
    p.address = "Alamat uji".into();
    p.resources = vec![
        Resource { code: "BETON".into(), name: "Beton uji".into(), unit: "m3".into(), kind: "Bahan".into(), price: 1200000., source: "Uji".into(), ..Default::default() },
        Resource { code: "UPAH".into(), name: "Pekerja uji".into(), unit: "OH".into(), kind: "Upah".into(), price: 100000., source: "Uji".into(), ..Default::default() },
        Resource { code: "GRATIS".into(), name: "Gratis uji".into(), unit: "kg".into(), kind: "Bahan".into(), price: 0., source: "".into(), ..Default::default() },
    ];
    p.analyses = vec![Analysis {
        code: "U.1".into(),
        name: "Pekerjaan uji".into(),
        unit: "m3".into(),
        group: "Uji".into(),
        // Baris kedua: 0,5 * 100.000 / 4 = 12.500 (pembagi ikut rumus Jumlah).
        components: vec![
            Component { code: "BETON".into(), coef: 1., divisor: 1. },
            Component { code: "UPAH".into(), coef: 0.5, divisor: 4. },
        ],
        source: "Uji".into(),
        ..Default::default()
    }];
    p.items = vec![item("U.1.1", "Item uji", "G > A", "m3", 2., 0., "Uji", "U.1")];
    let (data, _) = ekspor(&p, "cacheahsp");
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(data)).unwrap();
    let ahsp = sheet_xml(&mut zip, "AHSP");
    for (referensi, formula, nilai) in [
        ("L7", "<f>HSD!E7</f>", "<v>Bahan</v>"),
        ("M7", "<f>HSD!C7</f>", "<v>Beton uji</v>"),
        ("P7", "<f>HSD!D7</f>", "<v>m3</v>"),
        ("L8", "<f>HSD!E8</f>", "<v>Upah</v>"),
        ("M8", "<f>HSD!C8</f>", "<v>Pekerja uji</v>"),
        ("P8", "<f>HSD!D8</f>", "<v>OH</v>"),
    ] {
        let s = seg(&ahsp, referensi);
        assert!(s.contains("t=\"str\""), "cache {referensi} harus bertipe teks: {s}");
        assert!(s.contains(formula), "formula {referensi} berubah: {s}");
        assert!(s.contains(nilai), "cache {referensi} harus {nilai}: {s}");
    }
    for (referensi, nilai) in [
        ("N7", "<v>1200000</v>"),
        ("O7", "<v>1200000</v>"),
        ("N8", "<v>100000</v>"),
        ("O8", "<v>12500</v>"),
    ] {
        let s = seg(&ahsp, referensi);
        assert!(!s.contains("t=\"str\""), "cache {referensi} harus numerik: {s}");
        assert!(s.contains(nilai), "cache {referensi} harus {nilai}: {s}");
    }
    let o7 = seg(&ahsp, "O7");
    assert!(
        o7.contains("<f>IF(K7=1,ROUND(G7*N7/IF(J7&gt;0,J7,1),2),G7*N7/IF(J7&gt;0,J7,1))</f>"),
        "formula Jumlah O7 harus utuh: {o7}"
    );
    let hsd = sheet_xml(&mut zip, "HSD");
    // Harga > 0 dan sumber terisi: hasil rumus "" — cache teks kosong, bukan 0.
    let h7 = seg(&hsd, "H7");
    assert!(h7.contains("t=\"str\""), "cache HSD H7 harus teks: {h7}");
    assert!(!h7.contains("<v>0</v>"), "cache HSD H7 tidak boleh placeholder 0: {h7}");
    assert!(h7.contains("Cek harga"), "formula HSD H7 harus utuh: {h7}");
    // Harga 0: hasil "Cek harga" sebagai teks.
    let h9 = seg(&hsd, "H9");
    assert!(h9.contains("t=\"str\""), "cache HSD H9 harus teks: {h9}");
    assert!(h9.contains("<v>Cek harga</v>"), "cache HSD H9 harus Cek harga: {h9}");
}
