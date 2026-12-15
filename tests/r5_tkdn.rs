use calamine::{open_workbook, Data, Range, Reader, Xlsx};
use std::path::PathBuf;
use tr_estimator::{Item, Project};

fn proyek() -> Project {
    let item = |id: &str, code: &str, name: &str, group: &str, price: f64, qty: f64, source: &str| Item {
        id: id.into(),
        code: code.into(),
        name: name.into(),
        unit: "m²".into(),
        group: group.into(),
        location: "Lantai 2".into(),
        price,
        source: source.into(),
        override_qty: Some(qty),
        ..Default::default()
    };
    Project {
        name: "Uji TKDN".into(),
        code: "UJI-TKDN".into(),
        address: "Lampung Selatan".into(),
        tax: 11.,
        items: vec![
            item("1", "1.1", "Pekerjaan umum", "Lampung Selatan > Serbaguna > Arsitektur > Dinding", 100_000., 2., "RAB ref"),
            item("2", "1.2", "Daya listrik PLN", "Lampung Selatan > Serbaguna > MEP > Tau", 364_330_000., 1., "PLN [NONPPN]"),
        ],
        ..Default::default()
    }
}

fn ekspor(p: &Project, tag: &str) -> PathBuf {
    let path = std::env::temp_dir().join(format!("tr560-r5tkdn-{}-{}.xlsx", std::process::id(), tag));
    let _ = std::fs::remove_file(&path);
    tr_estimator::export::export(p, &path).expect("ekspor workbook");
    path
}

fn teks(s: &Range<Data>, r: usize, c: usize) -> String {
    match s.get((r, c)) {
        Some(Data::String(x)) => x.clone(),
        _ => String::new(),
    }
}

fn angka(s: &Range<Data>, r: usize, c: usize) -> Option<f64> {
    match s.get((r, c)) {
        Some(Data::Float(f)) => Some(*f),
        Some(Data::Int(i)) => Some(*i as f64),
        _ => None,
    }
}

fn kosong(s: &Range<Data>, r: usize, c: usize) -> bool {
    match s.get((r, c)) {
        None | Some(Data::Empty) => true,
        Some(Data::String(x)) => x.is_empty(),
        _ => false,
    }
}

fn cari(s: &Range<Data>, apa: &str) -> Option<(usize, usize)> {
    for r in 0..s.height() {
        for c in 0..s.width() {
            if teks(s, r, c) == apa {
                return Some((r, c));
            }
        }
    }
    None
}

#[test]
fn tkdn_lembar_kerja_manual_blank_bukan_nol_dan_status_belum() {
    let p = proyek();
    let path = ekspor(&p, "tkdn");
    let mut wb: Xlsx<_> = open_workbook(&path).expect("baca workbook");
    let s = wb.worksheet_range("TKDN").expect("lembar TKDN ada").clone();
    let (hr, hc) = cari(&s, "Kode WBS").expect("header Kode WBS ada");
    assert!(teks(&s, hr, hc + 6).contains("KDN"), "header %KDN: {}", teks(&s, hr, hc + 6));
    // Baris data pertama dicari dari kode WBS 1.1 pada kolom yang sama.
    let mut dr = None;
    for r in 0..s.height() {
        if teks(&s, r, hc) == "1.1" {
            dr = Some(r);
        }
    }
    let dr = dr.expect("baris data 1.1 ada");
    assert_eq!(angka(&s, dr, hc + 4), Some(200_000.));
    assert!(kosong(&s, dr, hc + 6), "input %KDN harus kosong, bukan nol");
    assert!(kosong(&s, dr, hc + 7), "bukti asal harus kosong");
    assert!(kosong(&s, dr, hc + 8), "input %KLN harus kosong");
    for off in [9usize, 10] {
        assert!(kosong(&s, dr, hc + off), "kolom nilai +{off} harus kosong saat input kosong, dapat: {:?}", s.get((dr, hc + off)));
    }
    let bobot = angka(&s, dr, hc + 5).expect("bobot ter-cache");
    assert!((bobot - 200_000. / 364_530_000.).abs() < 1e-9, "bobot {bobot}");
    assert!(teks(&s, dr, hc + 11).contains("Belum"), "status: {}", teks(&s, dr, hc + 11));
    let mut ketemu = false;
    for r in 0..s.height() {
        for c in 0..s.width() {
            let t = teks(&s, r, c);
            if t.contains("Belum ada data") || t.contains("belum terverifikasi") || t.contains("Belum diverifikasi") {
                ketemu = true;
            }
        }
    }
    assert!(ketemu, "ringkasan peringatan belum lengkap harus ada di lembar TKDN");
    let _ = std::fs::remove_file(&path);
}

#[test]
fn pajak_rekap_cache_dasar_dan_wbs_subtotal_terisi() {
    let p = proyek();
    let path = ekspor(&p, "pajak");
    let mut wb: Xlsx<_> = open_workbook(&path).expect("baca workbook");
    let rekap = wb.worksheet_range("Rekap").expect("lembar Rekap ada").clone();
    let (rr, _) = cari(&rekap, "Dasar pengenaan pajak").expect("label dasar pajak ada");
    let mut dasar = None;
    for c in 0..rekap.width() {
        if let Some(v) = angka(&rekap, rr, c) {
            dasar = Some(v);
        }
    }
    assert_eq!(dasar, Some(200_000.), "cache dasar pengenaan pajak Rekap");
    let wbs = wb.worksheet_range("Rekap WBS").expect("lembar Rekap WBS ada").clone();
    let (rw, _) = cari(&wbs, "TOTAL").expect("label TOTAL ada");
    let mut total_wbs = None;
    for c in 0..wbs.width() {
        if let Some(v) = angka(&wbs, rw, c) {
            total_wbs = Some(v);
        }
    }
    assert_eq!(total_wbs, Some(364_530_000.), "cache TOTAL Rekap WBS");
    let _ = std::fs::remove_file(&path);
}
