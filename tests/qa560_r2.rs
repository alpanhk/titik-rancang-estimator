//! QA independen A4 putaran R2 (TR560-R2) — regresi P0#5 (konflik yang baru
//! timbul setelah sinkronisasi, termasuk nol→positif) dan sisi Rust P0#4
//! (attach_to_id stabil). Memanggil fungsi produksi; harapan dari
//! Hasil-review.md syarat lulus #5/#4, bukan dari keluaran aktual.

use std::io::Read;
use tr_estimator::bridge::{Row, Snapshot};
use tr_estimator::mapping::{Candidate, Template};
use tr_estimator::{engine, Item, Project, Rule};

fn workdir_r2(tag: &str) -> std::path::PathBuf {
    let base = std::env::var("QA560_WORKDIR")
        .ok()
        .filter(|v| !v.is_empty())
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| std::env::temp_dir().join("qa560-a4-r2"));
    let dir = base.join(format!("{tag}-{}", engine::id()));
    std::fs::create_dir_all(&dir).expect("folder kerja R2");
    dir
}

/// Isi sel A12 pada lembar COVER EE dari workbook hasil ekspor produksi.
fn cover_a12(path: &std::path::Path) -> (String, Vec<String>) {
    let data = std::fs::read(path).unwrap();
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(data)).unwrap();
    let mut workbook = String::new();
    zip.by_name("xl/workbook.xml")
        .unwrap()
        .read_to_string(&mut workbook)
        .unwrap();
    // Peta r:id lembar dari rels workbook.
    let mut rels = String::new();
    zip.by_name("xl/_rels/workbook.xml.rels")
        .unwrap()
        .read_to_string(&mut rels)
        .unwrap();
    let pos = workbook.find("COVER EE").unwrap_or_default();
    let rid = workbook[pos..]
        .split("r:id=\"")
        .nth(1)
        .map(|s| s.split('"').next().unwrap_or_default().to_string())
        .unwrap_or_default();
    assert!(!rid.is_empty(), "r:id COVER EE tidak ditemukan");
    let target = rels
        .split(&format!("Id=\"{rid}\""))
        .nth(1)
        .and_then(|s| s.split("Target=\"").nth(1))
        .map(|s| s.split('"').next().unwrap_or_default().to_string())
        .expect("target lembar COVER EE");
    let target = if target.starts_with('/') {
        target.trim_start_matches('/').to_string()
    } else if let Some(rest) = target.strip_prefix("worksheets/") {
        format!("xl/worksheets/{rest}")
    } else {
        format!("xl/{target}")
    };
    let mut lembar = String::new();
    zip.by_name(&target)
        .unwrap_or_else(|e| panic!("lembar {target}: {e}"))
        .read_to_string(&mut lembar)
        .unwrap();
    let segmen_a12 = lembar
        .split("r=\"A12\"")
        .nth(1)
        .map(|s| s.chars().take(300).collect::<String>())
        .unwrap_or_default();
    let mut shared = String::new();
    if let Ok(mut f) = zip.by_name("xl/sharedStrings.xml") {
        f.read_to_string(&mut shared).unwrap();
    }
    let teks = shared
        .split("<si>")
        .skip(1)
        .map(|si| {
            si.split("</si>").next().unwrap_or_default()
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
        .collect::<Vec<_>>();
    (segmen_a12, teks)
}

fn baris(key: &str, method: &str, material: &str, unit: &str, qty: f64) -> Row {
    Row {
        key: key.into(),
        uid: "uid-r2-891537".into(),
        element_id: "891537".into(),
        category: "Lantai".into(),
        method: method.into(),
        material: material.into(),
        level: "F.F.L.2".into(),
        unit: unit.into(),
        quantity: Some(qty),
        ..Default::default()
    }
}
fn proyek(unit: &str) -> Project {
    let mut p = Project::default();
    p.name = "Uji R2 A4".into();
    p.address = "Uji R2 A4".into();
    p.reviewer = "A4".into();
    p.items = vec![Item {
        id: "item-r2".into(),
        code: "R2UJI".into(),
        name: "Lantai R2".into(),
        unit: unit.into(),
        price: 100000.,
        source: "Uji fiktif A4 R2".into(),
        ..Default::default()
    }];
    p
}
fn snap(rows: Vec<Row>) -> Snapshot {
    Snapshot {
        schema: 1,
        model_id: "model-r2-a4".into(),
        path: "model-r2.rvt".into(),
        rows,
        ..Default::default()
    }
}
fn ada_tumpang(issues: &[String]) -> bool {
    issues
        .iter()
        .any(|x| x.contains("891537") && x.to_lowercase().contains("tumpang"))
}

#[test]
fn r2_nol_positif_attach_ditolak_dan_rollback_persis() {
    // Keadaan awal review: bacaan area lama bernilai nol (belum terhitung),
    // sumber baru positif. Pemeriksaan awal melihat nol; pemeriksaan akhir
    // sesudah sync harus menolak seluruh operasi tanpa mutasi.
    let mut p = proyek("m²");
    let nol = baris("r2-area", "area", "", "m²", 0.0);
    p.items[0].readings.push(nol.reading());
    p.model = "model-r2-a4".into();
    p.model_path = "model-r2.rvt".into();
    let s = snap(vec![
        baris("r2-area", "area", "", "m²", 16.7064),
        baris("r2-pasir", "material_area", "01. Pasir", "m²", 16.7064),
    ]);
    let sebelum = p.clone();
    let hasil = s.attach(&mut p, 0, &[1]);
    let err = hasil.expect_err("attach lapisan di atas area nol→positif harus ditolak");
    assert!(
        err.to_string().contains("891537"),
        "pesan penolakan menyebut ID: {err}"
    );
    assert_eq!(p, sebelum, "proyek harus persis seperti sebelum percobaan");
    assert!(
        !ada_tumpang(&p.inspect()),
        "sesudah rollback tidak ada temuan tumpang: {:?}",
        p.inspect()
    );
}

#[test]
fn r2_nol_positif_sync_aturan_otomatis_ditolak_rollback() {
    let mut p = proyek("m²");
    let area_nol = baris("r2-area", "area", "", "m²", 0.0);
    let pasir = baris("r2-pasir", "material_area", "01. Pasir", "m²", 16.7064);
    p.items[0].readings.push(area_nol.reading());
    p.items[0].rules = vec![Rule::from(&area_nol), Rule::from(&pasir)];
    p.model = "model-r2-a4".into();
    p.model_path = "model-r2.rvt".into();
    let s = snap(vec![
        baris("r2-area", "area", "", "m²", 16.7064),
        pasir,
    ]);
    let sebelum = p.clone();
    let hasil = s.sync(&mut p);
    let err = hasil.expect_err("sync yang menimbulkan pasangan baru harus ditolak");
    assert!(err.to_string().contains("891537"), "menyebut ID: {err}");
    assert_eq!(p, sebelum, "sync tertolak tidak boleh bermutasi");
}

#[test]
fn r2_nol_positif_satu_dasar_tetap_lolos() {
    // Nol→positif untuk satu dasar ukur saja adalah pembaruan sah.
    let mut p = proyek("m²");
    let nol = baris("r2-area", "area", "", "m²", 0.0);
    p.items[0].readings.push(nol.reading());
    p.model = "model-r2-a4".into();
    p.model_path = "model-r2.rvt".into();
    let s = snap(vec![
        baris("r2-area", "area", "", "m²", 16.7064),
        baris("r2-pasir", "material_area", "01. Pasir", "m²", 16.7064),
    ]);
    let berubah = s.sync(&mut p).expect("satu dasar ukur nol→positif harus lolos");
    assert!(berubah >= 1);
    assert!((p.items[0].qty() - 16.7064).abs() < 1e-9);
    assert!(!ada_tumpang(&p.inspect()), "{:?}", p.inspect());
}

#[test]
fn r2_pasangan_volume_nol_positif_attach_ditolak() {
    let mut p = proyek("m³");
    let nol = baris("r2-vol", "volume", "", "m³", 0.0);
    p.items[0].readings.push(nol.reading());
    p.model = "model-r2-a4".into();
    p.model_path = "model-r2.rvt".into();
    let s = snap(vec![
        baris("r2-vol", "volume", "", "m³", 1.420044),
        baris("r2-mvol", "material_volume", "01. Pasir", "m³", 0.83532),
    ]);
    let sebelum = p.clone();
    let hasil = s.attach(&mut p, 0, &[1]);
    assert!(hasil.is_err(), "pasangan volume baru sesudah sync harus ditolak");
    assert_eq!(p, sebelum);
}

#[test]
fn r2_attach_to_id_stabil_dan_target_hilang_gagal_jelas() {
    let mut p = proyek("m²");
    p.items[0].id = "id-satu".into();
    p.items[0].code = "1.1".into();
    p.items.push(Item {
        id: "id-dua".into(),
        code: "2.1".into(),
        name: "Pengecatan dinding".into(),
        unit: "m²".into(),
        price: 50000.,
        source: "Uji fiktif A4 R2".into(),
        ..Default::default()
    });
    let s = snap(vec![
        baris("r2-area", "area", "", "m²", 16.7064),
        baris("r2-pasir", "material_area", "01. Pasir", "m²", 16.7064),
    ]);
    // Target eksplisit id-satu (1.1) menerima tautan, 2.1 tidak berubah.
    s.attach_to_id(&mut p, "id-satu", &[0]).unwrap();
    let satu = p.items.iter().find(|i| i.id == "id-satu").unwrap();
    let dua = p.items.iter().find(|i| i.id == "id-dua").unwrap();
    assert_eq!(satu.readings.len(), 1);
    assert!((satu.qty() - 16.7064).abs() < 1e-9);
    assert_eq!(dua.readings.len(), 0, "hanya ID tujuan yang menerima sumber");
    // Urutan tampil berubah: ID tetap menemukan pekerjaan yang benar.
    p.items.reverse();
    s.attach_to_id(&mut p, "id-dua", &[1]).unwrap();
    let satu = p.items.iter().find(|i| i.id == "id-satu").unwrap();
    let dua = p.items.iter().find(|i| i.id == "id-dua").unwrap();
    assert_eq!(satu.readings.len(), 1, "1.1 tidak bertambah setelah urutan dibalik");
    assert_eq!(dua.readings.len(), 1);
    // Target hilang/kosong gagal jelas tanpa mutasi.
    let sebelum = p.clone();
    let err = s
        .attach_to_id(&mut p, "id-tidak-ada", &[0])
        .expect_err("target hilang harus gagal");
    assert!(
        err.to_string().contains("tidak ditemukan"),
        "pesan target hilang jelas: {err}"
    );
    assert_eq!(p, sebelum);
    assert!(s.attach_to_id(&mut p, "  ", &[0]).is_err());
    assert_eq!(p, sebelum);
}

#[test]
fn r2_legacy_pasangan_lama_tetap_disinkron_dan_bisa_dilepas() {
    // Berkas lama dengan pasangan positif tetap terbuka dan dapat disinkron
    // (pasangan itu bukan kondisi baru); melepas satu sumber membersihkannya.
    let mut p = proyek("m²");
    p.items[0].readings.push(baris("r2-area", "area", "", "m²", 16.7064).reading());
    p.items[0]
        .readings
        .push(baris("r2-pasir", "material_area", "01. Pasir", "m²", 16.7064).reading());
    p.model = "model-r2-a4".into();
    p.model_path = "model-r2.rvt".into();
    assert!(ada_tumpang(&p.inspect()), "legacy tetap dilaporkan: {:?}", p.inspect());
    let s = snap(vec![
        baris("r2-area", "area", "", "m²", 17.0),
        baris("r2-pasir", "material_area", "01. Pasir", "m²", 17.0),
    ]);
    s.sync(&mut p).expect("pasangan lama bukan konflik baru saat sync");
    assert!((p.items[0].qty() - 34.0).abs() < 1e-9);
    // Lepas satu sumber secara terarah, lalu sync bersih.
    p.items[0].readings.retain(|r| r.method != "material_area");
    s.sync(&mut p).unwrap();
    assert!(!ada_tumpang(&p.inspect()), "{:?}", p.inspect());
    assert!((p.items[0].qty() - 17.0).abs() < 1e-9);
}

#[test]
fn r2_apply_menolak_campuran_dua_dasar_dan_menerima_satu_dasar() {
    let mut p = proyek("m²");
    p.items.clear();
    let s = snap(vec![
        baris("r2-area", "area", "", "m²", 16.7064),
        baris("r2-pasir", "material_area", "01. Pasir", "m²", 16.7064),
    ]);
    let kandidat = |ids: Vec<usize>| Candidate {
        template: Template {
            name: "Lantai R2".into(),
            category: "Lantai".into(),
            method: "area".into(),
            ..Default::default()
        },
        ids,
        quantity: 16.7064,
        unit: "m²".into(),
        selected: true,
        price: 100000.,
        search: String::new(),
    };
    // Satu kandidat berisi dua dasar ukur untuk elemen yang sama: ditolak.
    let hasil = tr_estimator::mapping::apply(&p, &s, &[kandidat(vec![0, 1])]);
    assert!(hasil.is_err(), "apply tidak boleh menyimpan dua dasar ukur satu elemen");
    assert!(p.items.is_empty(), "proyek asal tidak berubah oleh apply yang ditolak");
    // Satu dasar ukur: diterima sebagai satu pekerjaan baru.
    let q = tr_estimator::mapping::apply(&p, &s, &[kandidat(vec![0])])
        .expect("satu dasar ukur lewat apply harus diterima");
    assert_eq!(q.items.len(), 1);
    assert!((q.items[0].qty() - 16.7064).abs() < 1e-9);
    let _ = engine::demo; // jaga koneksi modul engine tetap terlihat pada semua cfg
}

#[test]
fn r2_cover_ee_draf_terjamin_saat_bermasalah_dan_formula_saat_bersih() {
    // P1 review: COVER EE!A12 tidak boleh kehilangan penanda DRAF hanya
    // karena konsultan terisi. Bermasalah -> teks statis DRAF + identitas;
    // bersih -> formula lama persis (bukan teks statis).
    let dir = workdir_r2("cover");
    let mut bermasalah = engine::demo();
    bermasalah.consultant = "Konsultan Uji A4 R2".into();
    bermasalah.warnings = vec!["UJI PERINGATAN R2".into()];
    let xlsx = dir.join("bermasalah.xlsx");
    tr_estimator::export::export(&bermasalah, &xlsx).unwrap();
    let (segmen, teks) = cover_a12(&xlsx);
    let idx = teks
        .iter()
        .position(|t| t.contains("DRAF UNTUK PEMERIKSAAN"))
        .expect("shared strings memuat penanda DRAF");
    assert!(
        teks[idx].contains("KONSULTAN UJI A4 R2"),
        "identitas konsultan tetap tampil bersama DRAF: {}",
        teks[idx]
    );
    assert!(
        !segmen.contains("<f>") && segmen.contains(&format!("<v>{idx}</v>")),
        "A12 bermasalah harus teks statis, bukan formula: {segmen:.120}"
    );

    let mut bersih = engine::demo();
    bersih.consultant = "Konsultan Uji A4 R2".into();
    let xlsx2 = dir.join("bersih.xlsx");
    tr_estimator::export::export(&bersih, &xlsx2).unwrap();
    let (segmen2, _) = cover_a12(&xlsx2);
    assert!(
        segmen2.contains("<f>"),
        "A12 bersih harus mempertahankan formula lama: {segmen2:.120}"
    );
}
