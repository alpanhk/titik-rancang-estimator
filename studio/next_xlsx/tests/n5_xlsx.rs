//! Uji N5-T08/T09 lot L61 pada salinan sintetis (demo R17, tmp unik).
use next_xlsx::{next_export_gate, next_export_xlsx, next_import_xlsx_preview};
use std::path::{Path, PathBuf};
use tr_estimator::{engine, Project};

fn tmpdir(tag: &str) -> PathBuf {
    let d = std::env::temp_dir().join(format!("next-xlsx-l61-{}-{tag}-{}", std::process::id(), {
        static N: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
        N.fetch_add(1, std::sync::atomic::Ordering::SeqCst)
    }));
    std::fs::create_dir_all(&d).unwrap();
    d
}

fn demo_bermasalah() -> Project {
    let mut p = engine::demo();
    p.warnings.push("Baris 12 dilewati saat impor".into());
    p
}

// ---------- N5-T09: gerbang ekspor ----------

#[test]
fn t09_kosong_ditolak_semua_format() {
    let p = Project::default();
    for kind in ["xlsx", "pdf", "ahsp", "print"] {
        let e = next_export_gate(&p, kind, Some(true)).unwrap_err();
        assert!(e.contains("belum memiliki pekerjaan"), "{kind}: {e}");
    }
}

#[test]
fn t09_kosong_tidak_menulis_berkas_xlsx() {
    let dir = tmpdir("kosong");
    let dest = dir.join("kosong.xlsx");
    let e = next_export_xlsx(&Project::default(), &dest, Some(true)).unwrap_err();
    assert!(e.contains("belum memiliki pekerjaan"), "{e}");
    assert!(!dest.exists(), "proyek kosong tidak boleh menulis berkas");
}

#[test]
fn t09_jenis_tak_dikenal_ditolak() {
    let p = engine::demo();
    let e = next_export_gate(&p, "docx", Some(true)).unwrap_err();
    assert!(e.contains("tidak dikenal"), "{e}");
}

#[test]
fn t09_sehat_bersih_lolos_tanpa_draf_xlsx() {
    let p = engine::demo();
    assert!(p.inspect().is_empty(), "demo harus bersih: {:?}", p.inspect());
    assert!(next_export_gate(&p, "xlsx", None).is_ok());
}

#[test]
fn t09_peringatan_perlu_konfirmasi_draf_sadar() {
    let p = demo_bermasalah();
    let e = next_export_gate(&p, "xlsx", None).unwrap_err();
    assert!(e.contains("konfirmasi sadar"), "{e}");
    let e = next_export_gate(&p, "xlsx", Some(false)).unwrap_err();
    assert!(e.contains("konfirmasi sadar"), "{e}");
    assert!(next_export_gate(&p, "xlsx", Some(true)).is_ok());
    assert!(next_export_gate(&p, "pdf", Some(true)).is_ok());
}

#[test]
fn t09_format_tanpa_tanda_draf_diblokir_saat_bermasalah() {
    let p = demo_bermasalah();
    let e = next_export_gate(&p, "ahsp", Some(true)).unwrap_err();
    assert!(e.contains("DRAF"), "{e}");
    let e = next_export_gate(&p, "print", Some(true)).unwrap_err();
    assert!(e.contains("Cetak jilid"), "{e}");
    assert!(e.contains("DRAF"), "{e}");
}

#[test]
fn t09_ekspor_bermasalah_tanpa_konfirmasi_tidak_menulis() {
    let dir = tmpdir("draf-tolak");
    let dest = dir.join("draf.xlsx");
    let e = next_export_xlsx(&demo_bermasalah(), &dest, None).unwrap_err();
    assert!(e.contains("konfirmasi sadar"), "{e}");
    assert!(!dest.exists());
}

#[test]
fn t09_ahsp_tanpa_terpakai_diblokir() {
    let mut p = engine::demo();
    for i in &mut p.items {
        i.analysis = String::new();
    }
    let e = next_export_gate(&p, "ahsp", Some(true)).unwrap_err();
    assert!(e.contains("AHSP terpakai"), "{e}");
}

// ---------- N5-T08: ekspor .xlsx salinan -> impor ulang pratinjau ----------

#[test]
fn t08_total_demo_adalah_2250000() {
    assert_eq!(engine::demo().total(), 2_250_000.);
}

#[test]
fn t08_ekspor_impor_pratinjau_total_pulih() {
    let dir = tmpdir("t08");
    let dest = dir.join("demo-salinan.xlsx");
    let asal = engine::demo();
    let total_asal = asal.total();
    let lap = next_export_xlsx(&asal, &dest, None).expect("ekspor demo bersih");
    assert_eq!(lap.total, total_asal);
    assert_eq!(lap.item_count, asal.items.len());
    assert!(!lap.draft);
    assert_eq!(lap.problem_count, 0);
    assert!(lap.bytes > 0);
    let mentah = std::fs::read(&dest).unwrap();
    assert_eq!(&mentah[..2], b"PK", ".xlsx adalah arsip ZIP");
    for lembar in ["Sampul", "Proyek", "HSD", "AHSP", "RAB"] {
        assert!(lap.sheets.iter().any(|s| s == lembar), "lembar {lembar} hilang: {:?}", lap.sheets);
    }

    let sebelum = std::fs::read(&dest).unwrap();
    let prev = next_import_xlsx_preview(&dest).expect("impor pratinjau ekspor sendiri");
    assert_eq!(prev.total, 2_250_000., "total pulih harus Rp2.250.000");
    assert_eq!(prev.item_count, asal.items.len());
    assert!(prev.values_only);
    assert!(prev.formula_policy.contains("nilai tersimpan"), "{}", prev.formula_policy);
    assert_eq!(prev.items.len(), prev.item_count);
    let amount: f64 = prev.items.iter().map(|i| i.amount).sum();
    assert!((amount - 2_250_000.).abs() < 0.01, "jumlah amount pratinjau {amount}");
    // Pratinjau tidak pernah menulis/ menimpa sumber.
    assert_eq!(std::fs::read(&dest).unwrap(), sebelum);
}

#[test]
fn t08_ekspor_draf_sadar_ditandai_draft() {
    let dir = tmpdir("t08-draf");
    let dest = dir.join("draf.xlsx");
    let lap = next_export_xlsx(&demo_bermasalah(), &dest, Some(true)).expect("draf sadar boleh");
    assert!(lap.draft, "proyek bermasalah harus ditandai draft");
    assert_eq!(lap.problem_count, 1);
    assert!(dest.exists());
}

#[test]
fn t08_tujuan_sudah_ada_ditolak_tidak_ditimpa() {
    let dir = tmpdir("t08-ada");
    let dest = dir.join("sudah-ada.xlsx");
    std::fs::write(&dest, b"BERISI").unwrap();
    let e = next_export_xlsx(&engine::demo(), &dest, None).unwrap_err();
    assert!(e.contains("nama baru"), "{e}");
    assert_eq!(std::fs::read(&dest).unwrap(), b"BERISI");
}

#[test]
fn t08_tujuan_bukan_xlsx_ditolak() {
    let dir = tmpdir("t08-ext");
    let dest = dir.join("salah.xls");
    let e = next_export_xlsx(&engine::demo(), &dest, None).unwrap_err();
    assert!(e.contains(".xlsx"), "{e}");
    assert!(!dest.exists());
}

/// Rumus pada sumber hanya dibaca nilainya (tersimpan), tidak dijalankan:
/// sel harga berisi formula "=999*999" dengan hasil tersimpan 42000 →
/// pratinjau wajib membaca 42000, bukan 997001.
#[test]
fn t08_formula_sumber_hanya_dibaca_nilai_tersimpan() {
    use rust_xlsxwriter::{Formula, Workbook};
    let dir = tmpdir("t08-formula");
    let path = dir.join("harga-formula.xlsx");
    let mut wb = Workbook::new();
    let ws = wb.add_worksheet();
    ws.write_string(0, 0, "Kode").unwrap();
    ws.write_string(0, 1, "Nama").unwrap();
    ws.write_string(0, 2, "Satuan").unwrap();
    ws.write_string(0, 3, "Harga").unwrap();
    ws.write_string(1, 0, "BH-99").unwrap();
    ws.write_string(1, 1, "Bahan uji formula").unwrap();
    ws.write_string(1, 2, "m2").unwrap();
    ws.write_formula(1, 3, Formula::new("=999*999").set_result("42000")).unwrap();
    wb.save(&path).unwrap();

    let prev = next_import_xlsx_preview(&path).expect("pratinjau workbook formula");
    assert_eq!(prev.resources.len(), 1);
    assert_eq!(prev.resources[0].code, "BH-99");
    assert_eq!(prev.resources[0].price, 42_000., "harga wajib nilai tersimpan, rumus tidak dijalankan");
    assert!(prev.values_only);
}

#[test]
fn t08_pratinjau_menolak_ekstensi_selain_xlsx_dan_berkas_hilang() {
    let dir = tmpdir("t08-tolak");
    let csv = dir.join("tabel.csv");
    std::fs::write(&csv, "Kode,Harga\nA,1\n").unwrap();
    let e = next_import_xlsx_preview(&csv).unwrap_err();
    assert!(e.contains(".xlsx"), "{e}");
    let hilang = dir.join("hilang.xlsx");
    let e = next_import_xlsx_preview(&hilang).unwrap_err();
    assert!(e.contains("tidak ditemukan"), "{e}");
    let _ = Path::new(&csv);
}
