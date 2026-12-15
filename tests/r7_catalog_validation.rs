//! Uji integrasi R7: validasi AHSP/harga katalog atas fixture sintetis.
//! Modul produksi yang diuji adalah berkas yang sama dengan yang dipakai
//! `studio/src-tauri/src/catalog.rs` (`pub mod validation`), di-include
//! langsung agar teruji tanpa membangun Tauri dan tanpa mengubah `lib.rs`.
#[path = "../studio/src-tauri/src/catalog/validation.rs"]
mod catalog_validation;

use catalog_validation::{
    hitung_harga_nol, validate_master, validate_master_revision, validate_project,
    validate_project_rates,
};
use tr_estimator::{engine, Analysis, Component, Item, Project, Resource};

fn sumber(code: &str, price: f64) -> Resource {
    Resource {
        code: code.into(),
        name: format!("Sumber {code}"),
        unit: "liter".into(),
        kind: "Bahan".into(),
        price,
        source: "Uji sintetis R7".into(),
    }
}

/// Proyek fixture valid: 2 sumber daya, 1 AHSP (overhead 10%), 1 pekerjaan
/// terhubung ber-satuan sama. Nilai AHSP = 0,1*150000 + 0,25*140000 = 50000;
/// dengan overhead AHSP 10% menjadi 55000.
fn proyek_valid() -> Project {
    let mut p = Project::default();
    p.name = "Uji R7".into();
    p.resources = vec![sumber("TK-01", 150000.), sumber("BH-01", 140000.)];
    p.analyses = vec![Analysis {
        code: "CAT-01".into(),
        name: "Cat interior".into(),
        unit: "m²".into(),
        components: vec![
            Component { code: "TK-01".into(), coef: 0.1, divisor: 1. },
            Component { code: "BH-01".into(), coef: 0.25, divisor: 1. },
        ],
        overhead: 10.,
        source: "Uji sintetis R7".into(),
        ..Default::default()
    }];
    p.items = vec![Item {
        id: "uji-1".into(),
        code: "2.1".into(),
        name: "Pengecatan".into(),
        unit: "m²".into(),
        analysis: "CAT-01".into(),
        override_qty: Some(1.),
        ..Default::default()
    }];
    p
}

fn err(v: &catalog_validation::Validation) -> String {
    v.errors.join(" • ")
}

#[test]
fn master_valid_lolos_tanpa_temuan() {
    let p = proyek_valid();
    let v = validate_master(&p);
    assert!(v.is_ok(), "errors: {}", err(&v));
    assert!(v.warnings.is_empty(), "warnings: {:?}", v.warnings);
    let vp = validate_project(&p);
    assert!(vp.is_ok(), "project errors: {}", err(&vp));
    assert!(vp.warnings.is_empty(), "project warnings: {:?}", vp.warnings);
}

#[test]
fn tarif_nol_ditandai_di_master_dan_error_saat_terpakai() {
    let mut p = proyek_valid();
    p.resources[1].price = 0.;
    let v = validate_master(&p);
    assert!(v.warnings.iter().any(|w| w.contains("harga nol") && w.contains("BH-01")), "{:?}", v.warnings);
    assert_eq!(hitung_harga_nol(&p), 1);
    // Saat AHSP-nya terpakai pekerjaan, harga nol tidak boleh diam-diam
    // mengurangi HSP: ini error proyek.
    let vp = validate_project(&p);
    assert!(!vp.is_ok(), "proyek terpakai berharga nol harus error");
    assert!(err(&vp).contains("nol"), "{}", err(&vp));
}

#[test]
fn kode_komponen_tak_ditemukan_ditolak() {
    let mut p = proyek_valid();
    p.analyses[0].components[0].code = "TIDAK-ADA".into();
    let v = validate_master(&p);
    assert!(err(&v).contains("tidak ditemukan"), "{}", err(&v));
    // Kode beda huruf saja juga tidak ditemukan persis: analysis_price
    // mesin mencari kode persis, jadi ini akan terhitung nol diam-diam.
    let mut q = proyek_valid();
    q.analyses[0].components[0].code = "tk-01".into();
    assert!(err(&validate_master(&q)).contains("tidak ditemukan"));
}

#[test]
fn kode_ganda_dan_kosong_ditolak() {
    let mut p = proyek_valid();
    p.resources.push(sumber("bh-01", 1000.)); // ganda ternormalisasi
    assert!(err(&validate_master(&p)).contains("ganda"), "{}", err(&validate_master(&p)));
    let mut q = proyek_valid();
    q.resources[0].code = "  ".into();
    q.analyses[0].components[0].code = "  ".into();
    let e = err(&validate_master(&q));
    assert!(e.contains("kosong"), "{e}");
    let mut r = proyek_valid();
    r.analyses.push(r.analyses[0].clone());
    assert!(err(&validate_master(&r)).contains("ganda"), "{}", err(&validate_master(&r)));
}

#[test]
fn overhead_ahsp_200_persen_ditolak() {
    let mut p = proyek_valid();
    p.analyses[0].overhead = 200.;
    let v = validate_master(&p);
    assert!(err(&v).contains("0–100"), "{}", err(&v));
    let mut q = proyek_valid();
    q.analyses[0].overhead = f64::NAN;
    assert!(err(&validate_master(&q)).contains("0–100"));
}

#[test]
fn koefisien_dan_pembagi_rusak_ditolak() {
    for (coef, divisor) in [(-1., 1.), (f64::NAN, 1.), (f64::INFINITY, 1.), (0.1, -2.), (0.1, f64::NAN)] {
        let mut p = proyek_valid();
        p.analyses[0].components[0].coef = coef;
        p.analyses[0].components[0].divisor = divisor;
        let v = validate_master(&p);
        assert!(!v.is_ok(), "coef={coef} divisor={divisor} harus error");
        let e = err(&v);
        assert!(e.contains("koefisien") || e.contains("pembagi"), "{e}");
    }
}

#[test]
fn koefisien_nol_placeholder_hanya_peringatan() {
    let mut p = proyek_valid();
    p.analyses[0].components[0].coef = 0.;
    let v = validate_master(&p);
    assert!(v.is_ok(), "errors: {}", err(&v));
    assert!(v.warnings.iter().any(|w| w.contains("koefisien nol")), "{:?}", v.warnings);
}

#[test]
fn harga_negatif_dan_nonfinite_ditolak_di_master() {
    for harga in [-5., f64::NAN, f64::INFINITY] {
        let mut p = proyek_valid();
        p.resources[0].price = harga;
        let v = validate_master(&p);
        assert!(!v.is_ok(), "harga {harga} harus error");
        assert!(err(&v).contains("TK-01"), "{}", err(&v));
    }
}

#[test]
fn analisis_tanpa_komponen_ditolak() {
    let mut p = proyek_valid();
    p.analyses[0].components.clear();
    assert!(err(&validate_master(&p)).contains("tidak ada komponen"), "{}", err(&validate_master(&p)));
}

#[test]
fn satuan_item_harus_cocok_dengan_ahsp() {
    let mut p = proyek_valid();
    p.items[0].unit = "m3".into();
    let vp = validate_project(&p);
    assert!(err(&vp).contains("satuan"), "{}", err(&vp));
    // Kanonik satuan mesin: "m2" sama dengan "m²".
    let mut q = proyek_valid();
    q.items[0].unit = "m2".into();
    assert!(!err(&validate_project(&q)).contains("satuan"), "{}", err(&validate_project(&q)));
}

#[test]
fn harga_langsung_wajib_bersumber_dan_bukan_ahsp_tervalidasi() {
    let mut p = proyek_valid();
    p.items[0].analysis = String::new();
    p.items[0].price = 750000.;
    p.items[0].source = String::new();
    let vp = validate_project(&p);
    assert!(err(&vp).contains("bukan AHSP"), "{}", err(&vp));
    p.items[0].source = "Penawaran sintetis R7".into();
    assert!(validate_project(&p).is_ok(), "{}", err(&validate_project(&p)));
    p.items[0].price = 0.;
    assert!(!validate_project(&p).is_ok());
}

#[test]
fn biaya_umum_ganda_diperingatkan_dan_tidak_terhitung_ganda() {
    let mut p = proyek_valid();
    p.overhead = 10.; // tarif rekap proyek aktif...
    // ...dan AHSP tetap membawa overhead 10%: metode eksklusif mesin
    // menonaktifkan overhead AHSP, jadi total hanya menanggung satu kali.
    let vp = validate_project(&p);
    assert!(vp.is_ok(), "{}", err(&vp));
    assert!(vp.warnings.iter().any(|w| w.contains("ganda")), "{:?}", vp.warnings);
    // analysis_price tanpa overhead AHSP: 50000; total 1 x 50000 x 1,10.
    assert_eq!(p.analysis_price(&p.analyses[0].clone()), 50000.);
    assert!((p.total() - 55000.).abs() < 1e-6, "total={}", p.total());
}

#[test]
fn overhead_proyek_200_persen_ditolak() {
    let mut p = proyek_valid();
    p.overhead = 200.;
    assert!(validate_project_rates(&p).iter().any(|e| e.contains("0–100")));
    assert!(!validate_project(&p).is_ok());
    let mut q = proyek_valid();
    q.tax = f64::INFINITY;
    assert!(!validate_project(&q).is_ok());
}

#[test]
fn kode_ahsp_item_tak_ditemukan_ditolak() {
    let mut p = proyek_valid();
    p.items[0].analysis = "TIDAK-ADA".into();
    assert!(err(&validate_project(&p)).contains("tidak ditemukan"), "{}", err(&validate_project(&p)));
}

#[test]
fn sumber_kosong_diperingatkan_di_master_error_saat_terpakai() {
    let mut p = proyek_valid();
    p.resources[0].source = String::new();
    let v = validate_master(&p);
    assert!(v.warnings.iter().any(|w| w.contains("sumber") && w.contains("TK-01")), "{:?}", v.warnings);
    let vp = validate_project(&p);
    assert!(err(&vp).contains("sumber"), "{}", err(&vp));
}

#[test]
fn revisi_master_legacy_dimaafkan_hanya_bila_tak_berubah() {
    let mut lama = proyek_valid();
    lama.resources[1].price = 0.;
    lama.resources[1].unit = String::new();
    // Ubah harga sumber lain saja: baris legacy identik dibiarkan (draf),
    // sesuai perilaku save_library lama.
    let mut baru = lama.clone();
    baru.resources[0].price = 160000.;
    let v = validate_master_revision(&baru, &lama);
    assert!(v.is_ok(), "errors: {}", err(&v));
    // Sentuh baris legacy (ganti nama, harga tetap nol): kini diperiksa;
    // harga negatif pada baris yang diubah adalah error.
    let mut disentuh = lama.clone();
    disentuh.resources[1].name = "Nama baru".into();
    let v2 = validate_master_revision(&disentuh, &lama);
    assert!(v2.warnings.iter().any(|w| w.contains("harga nol")), "{:?}", v2.warnings);
    let mut negatif = lama.clone();
    negatif.resources[1].price = -1.;
    assert!(!validate_master_revision(&negatif, &lama).is_ok());
    // Hapus sumber yang masih dipakai komponen: selalu ditolak.
    let mut terhapus = lama.clone();
    terhapus.resources.retain(|r| r.code != "BH-01");
    let v3 = validate_master_revision(&terhapus, &lama);
    assert!(err(&v3).contains("tidak ditemukan") && err(&v3).contains("BH-01"), "{}", err(&v3));
}

#[test]
fn validasi_tidak_mengubah_data() {
    let mut p = proyek_valid();
    p.resources[1].price = 0.;
    p.analyses[0].overhead = 200.;
    let sebelum = p.clone();
    let total_sebelum = p.total();
    let _ = validate_master(&p);
    let _ = validate_master_revision(&p, &sebelum);
    let _ = validate_project(&p);
    assert_eq!(p, sebelum);
    assert_eq!(p.total(), total_sebelum);
}

#[test]
fn demo_bersih_lolos_validasi() {
    let p = engine::demo();
    let v = validate_master(&p);
    assert!(v.is_ok() && v.warnings.is_empty(), "{:?}", v);
    let vp = validate_project(&p);
    assert!(vp.is_ok() && vp.warnings.is_empty(), "{:?}", vp);
}

#[test]
fn master_bawaan_draf_terbaca_tanpa_error_struktural() {
    // Data nyata repo: CK dan Margorejo memuat harga nol/satuan kosong
    // (draf), tetapi tidak boleh gagal struktural pada mode revisi
    // tak-berubah — inilah yang menjaga alur edit pustaka bawaan tetap jalan.
    for file in ["data/ck.tre3", "data/referensi.tre3"] {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(file);
        let p = engine::read(&path, None).unwrap_or_else(|e| panic!("baca {file}: {e:#}"));
        let v = validate_master_revision(&p, &p);
        assert!(v.is_ok(), "{file}: {}", err(&v));
        assert!(hitung_harga_nol(&p) > 0, "{file}: diperkirakan memuat harga nol");
    }
}
