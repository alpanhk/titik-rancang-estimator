//! QA independen A4 R3 (TR560-R3) — kontrak quick_groups/quick_preview pada
//! modul produksi tr_estimator::quick. Harapan dari Mandat R3 (kontrak beku)
//! dan snapshot fixture, bukan dari keluaran aktual.

use std::collections::HashSet;
use tr_estimator::bridge::{Row, Snapshot};
use tr_estimator::quick::{element_count, groups, preview, Choice};
use tr_estimator::{engine, Project};

fn fixture_path() -> std::path::PathBuf {
    if let Ok(v) = std::env::var("QA560_FIXTURE_DIR") {
        if !v.is_empty() {
            return std::path::PathBuf::from(v).join("snapshot.json");
        }
    }
    std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("fixtures")
        .join("snapshot.json")
}

#[test]
fn r3_grup_fixture_deterministik_dan_primer_lantai_area() {
    let s = Snapshot::load(&fixture_path()).unwrap();
    let p = engine::demo();
    let gs = groups(&p, &s);
    assert!(!gs.is_empty(), "snapshot asli harus menghasilkan kelompok");
    assert!(element_count(&s) >= 884, "elemen unik snapshot");
    // ID unik dan deterministik pada snapshot yang sama.
    let ids: Vec<&str> = gs.iter().map(|g| g.group.id.as_str()).collect();
    let unik: HashSet<&&str> = ids.iter().collect();
    assert_eq!(ids.len(), unik.len(), "id grup harus unik");
    let gs2 = groups(&p, &s);
    assert_eq!(
        gs.iter().map(|g| (&g.group.id, g.group.qty.to_bits())).collect::<Vec<_>>(),
        gs2.iter().map(|g| (&g.group.id, g.group.qty.to_bits())).collect::<Vec<_>>(),
        "pengelompokan deterministik"
    );
    // Lantai: hanya metode area yang primer, mencakup 26 elemen lantai,
    // material_area untuk lantai tidak pernah primer.
    let lantai_primer: Vec<_> = gs
        .iter()
        .filter(|g| g.group.category == "Lantai" && g.group.primary)
        .collect();
    assert!(!lantai_primer.is_empty());
    assert!(
        lantai_primer
            .iter()
            .all(|g| g.group.method != "material_area" && g.group.method != "material_volume"),
        "primer Lantai tidak boleh material; area penutup dan volume beton adalah dasar terpisah yang sah"
    );
    let total_count: usize = lantai_primer
        .iter()
        .filter(|g| g.group.method == "area")
        .map(|g| g.group.count)
        .sum();
    assert_eq!(total_count, 26, "semua elemen lantai area ter-cover tepat sekali oleh primer area");
    // Elemen 891537: grup area primer, grup material_area tidak primer.
    let area_idx = s
        .rows
        .iter()
        .position(|r| r.element_id == "891537" && r.method == "area")
        .expect("baris area 891537");
    let ga = gs
        .iter()
        .find(|g| g.rows.contains(&area_idx))
        .expect("grup berisi area 891537");
    assert_eq!(ga.group.method, "area");
    assert_eq!(ga.group.category, "Lantai");
    assert!(ga.group.primary);
    assert!(ga.group.qty >= 16.7064 - 1e-6);
    let pasir_key = s
        .rows
        .iter()
        .find(|r| r.element_id == "891537" && r.method == "material_area")
        .map(|r| r.key.clone())
        .unwrap();
    let gm = gs
        .iter()
        .find(|g| g.keys.contains(&pasir_key))
        .expect("grup material 891537");
    assert!(!gm.group.primary, "material_area tidak boleh jadi dasar utama");
}

fn pilihan_grup(gs: &[tr_estimator::quick::QuickGroup], pred: impl Fn(&tr_estimator::quick::QuickGroup) -> bool, price: f64, analysis: &str) -> Choice {
    let g = gs.iter().find(|g| pred(g)).expect("grup pilihan");
    Choice {
        id: g.group.id.clone(),
        analysis: analysis.into(),
        price, keys: vec![] }
}

#[test]
fn r3_preview_tunggal_stabil_dan_tidak_menggandakan() {
    let s = Snapshot::load(&fixture_path()).unwrap();
    let p = engine::demo();
    let gs = groups(&p, &s);
    let pilihan = pilihan_grup(
        &gs,
        |g| g.group.category == "Lantai" && g.group.method == "area" && g.group.primary,
        100000.,
        "",
    );
    let grup = gs.iter().find(|g| g.group.id == pilihan.id).unwrap();
    let (qty_grup, count_grup, keys_grup) = (grup.group.qty, grup.group.count, grup.keys.clone());
    let n1 = preview(&p, &s, std::slice::from_ref(&pilihan)).unwrap();
    assert_eq!(n1.items.len(), p.items.len() + 1, "tepat satu pekerjaan baru");
    let baru = n1.items.last().unwrap();
    assert!((baru.qty() - qty_grup).abs() < 1e-6, "qty item preview = qty grup");
    assert_eq!(baru.readings.len(), count_grup);
    assert!(
        baru.readings.iter().all(|r| keys_grup.contains(&r.key)),
        "sumber item harus persis baris grup"
    );
    // Preview kedua dari basis yang sama: kode dan identitas stabil.
    let n2 = preview(&p, &s, std::slice::from_ref(&pilihan)).unwrap();
    let baru2 = n2.items.last().unwrap();
    assert_eq!(baru.code, baru2.code, "kode WBS otomatis stabil");
    assert_eq!(baru.id, baru2.id, "id pekerjaan stabil");
    // Menerapkan pilihan yang sama pada hasil: tidak menggandakan.
    let n3 = preview(&n1, &s, std::slice::from_ref(&pilihan)).unwrap();
    assert_eq!(n3.items.len(), n1.items.len(), "impor ulang tidak menggandakan");
    assert!((n3.items.last().unwrap().qty() - qty_grup).abs() < 1e-6);
}

#[test]
fn r3_preview_massal_kode_unik() {
    let s = Snapshot::load(&fixture_path()).unwrap();
    let p = engine::demo();
    let gs = groups(&p, &s);
    let mut kategori: HashSet<String> = HashSet::new();
    let mut choices: Vec<Choice> = vec![];
    for g in gs.iter().filter(|g| g.group.primary) {
        if kategori.insert(g.group.category.clone()) {
            choices.push(Choice {
                id: g.group.id.clone(),
                analysis: String::new(),
                price: 1000., keys: vec![] });
        }
        if choices.len() >= 3 {
            break;
        }
    }
    assert_eq!(choices.len(), 3);
    let n = preview(&p, &s, &choices).unwrap();
    assert_eq!(n.items.len(), p.items.len() + 3);
    let kode: HashSet<&str> = n.items.iter().map(|i| i.code.as_str()).collect();
    assert_eq!(kode.len(), n.items.len(), "semua kode WBS unik");
}

#[test]
fn r3_preview_input_buruk_ditolak_tanpa_mutasi() {
    let s = Snapshot::load(&fixture_path()).unwrap();
    let p = engine::demo();
    let gs = groups(&p, &s);
    let good = pilihan_grup(&gs, |g| g.group.primary, 1000., "");
    let kasus: Vec<(Project, Snapshot, Vec<Choice>)> = vec![
        (p.clone(), s.clone(), vec![Choice { id: "grup-tidak-ada".into(), analysis: String::new(), price: 1., keys: vec![] }]),
        (p.clone(), s.clone(), vec![good.clone(), good.clone()]),
        (p.clone(), s.clone(), vec![Choice { price: -5., ..good.clone() }]),
        (p.clone(), s.clone(), vec![Choice { price: f64::NAN, ..good.clone() }]),
        (p.clone(), s.clone(), vec![Choice { analysis: "TIDAK-ADA-123".into(), ..good.clone() }]),
    ];
    for (pp, ss, ch) in kasus {
        let sebelum: Project = pp.clone();
        assert!(preview(&pp, &ss, &ch).is_err(), "input buruk harus ditolak: {ch:?}");
        assert_eq!(pp, sebelum, "basis tidak bermutasi saat penolakan");
    }
    // Snapshot usang.
    let mut stale = s.clone();
    stale.stale = true;
    assert!(preview(&p, &stale, std::slice::from_ref(&good)).is_err());
    // Model berbeda tertolak.
    let mut salah_model = p.clone();
    salah_model.model = "model-lain-123".into();
    assert!(preview(&salah_model, &s, std::slice::from_ref(&good)).is_err());
    // Tarif terkunci: jalur cepat tidak boleh mengubah harga diam-diam.
    let mut terkunci = p.clone();
    terkunci.rates_locked = true;
    assert!(preview(&terkunci, &s, std::slice::from_ref(&good)).is_err());
}

#[test]
fn r3_ahsp_salah_satuan_ditolak_dan_harga_nol_tetap_draf() {
    let s = Snapshot::load(&fixture_path()).unwrap();
    let p = engine::demo(); // CAT-01 ber satuan m²
    let gs = groups(&p, &s);
    // Grup volume dinding (m³) dengan AHSP m² harus ditolak.
    if let Some(gvol) = gs.iter().find(|g| g.group.unit == "m³" && g.group.method == "volume") {
        let ch = Choice {
            id: gvol.group.id.clone(),
            analysis: "CAT-01".into(),
            price: 0., keys: vec![] };
        assert!(
            preview(&p, &s, std::slice::from_ref(&ch)).is_err(),
            "AHSP salah satuan harus ditolak"
        );
    }
    // Harga nol: draf volume tetap dibuat, ditandai belum lengkap oleh inspect.
    let ch0 = pilihan_grup(&gs, |g| g.group.primary && g.group.method == "area", 0., "");
    let n = preview(&p, &s, std::slice::from_ref(&ch0)).unwrap();
    let baru = n.items.last().unwrap();
    assert_eq!(baru.price, 0.);
    assert!(baru.qty() > 0.);
    assert!(
        n.inspect().iter().any(|x| x.to_lowercase().contains("harga")),
        "draf harga nol harus terlihat di inspect: {:?}",
        n.inspect()
    );
}

#[test]
fn r3_konflik_internal_grup_ditolak() {
    // Dua baris area berbeda kunci untuk elemen yang sama dalam satu grup:
    // preview tidak boleh menyimpan keduanya.
    let buat = |key: &str| Row {
        key: key.into(),
        uid: "elem-sama-r3".into(),
        element_id: "elem-sama-r3".into(),
        category: "Lantai".into(),
        method: "area".into(),
        unit: "m²".into(),
        quantity: Some(10.),
        ..Default::default()
    };
    let s = Snapshot {
        schema: 1,
        model_id: "model-r3".into(),
        rows: vec![buat("r3-k1"), buat("r3-k2")],
        ..Default::default()
    };
    let p = Project::default();
    let gs = groups(&p, &s);
    assert!(!gs.is_empty());
    let ch = Choice {
        id: gs[0].group.id.clone(),
        analysis: String::new(),
        price: 1000., keys: vec![] };
    assert!(
        preview(&p, &s, std::slice::from_ref(&ch)).is_err(),
        "grup berisi dua dasar ukur elemen sama harus ditolak"
    );
    assert!(p.items.is_empty());
}
