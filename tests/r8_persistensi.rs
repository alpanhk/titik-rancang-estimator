//! Uji R8 lanjutan (R8-Persistensi): persistensi workset/design_option
//! sampai save/reopen dengan kompatibilitas proyek lama, kasus CON-3W
//! (baris weight bermaterial dari ModelScan), dan tanda tangan kunci lama.
//! Snapshot live B dibaca READ ONLY; contoh tre3 tidak diubah/ditambah harga.

use std::path::PathBuf;
use tr_estimator::bridge::{Row, Snapshot};
use tr_estimator::engine;
use tr_estimator::quick::{Choice, groups, preview};
use tr_estimator::{Item, Project, Rule};

fn live_path(rel: &str) -> PathBuf {
    let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    for anc in manifest.ancestors() {
        let cand = anc.join("R5").join(rel);
        if cand.exists() {
            return cand;
        }
    }
    panic!("snapshot live {rel} tidak ditemukan dari {}", manifest.display());
}

fn proyek(unit: &str) -> Project {
    let mut p = Project::default();
    p.name = "Uji R8P".into();
    p.address = "Uji".into();
    p.reviewer = "Uji".into();
    p.items = vec![Item {
        id: "id-uji".into(),
        code: "UJI".into(),
        name: "Uji".into(),
        unit: unit.into(),
        price: 100000.,
        source: "Uji fiktif".into(),
        ..Default::default()
    }];
    p
}

fn baris(key: &str, method: &str, unit: &str, qty: f64) -> Row {
    Row {
        key: key.into(),
        uid: "u-e1".into(),
        element_id: "891537".into(),
        category: "Lantai".into(),
        family: "Floor".into(),
        type_name: "Keramik Kamar".into(),
        level: "F.F.L.2".into(),
        method: method.into(),
        unit: unit.into(),
        quantity: Some(qty),
        ..Default::default()
    }
}

fn snap(rows: Vec<Row>) -> Snapshot {
    Snapshot {
        schema: 1,
        model_id: "model-uji".into(),
        timestamp: "t1".into(),
        rows,
        ..Default::default()
    }
}

fn simpan_buka(p: &Project) -> Project {
    let path = std::env::temp_dir().join(format!(
        "r8-persistensi-{}-{}.tre3",
        std::process::id(),
        p.items.len()
    ));
    let _ = std::fs::remove_file(&path);
    let mut salinan = p.clone();
    engine::save(&path, &mut salinan, "uji r8 persistensi", true).unwrap();
    let kembali = engine::read(&path, None).unwrap();
    let _ = std::fs::remove_file(&path);
    kembali
}

#[test]
fn r8p_reading_persist_workset_design_option_sampai_reopen() {
    let mut row = baris("model-uji/host/u-e1/area/", "area", "m²", 16.7064);
    row.workset = "WS-A".into();
    row.design_option = "Opsi 1".into();
    let s = snap(vec![row]);
    let mut p = proyek("m²");
    s.attach(&mut p, 0, &[0]).unwrap();
    let r = &p.items[0].readings[0];
    assert_eq!(r.workset, "WS-A", "reading harus membawa workset baris");
    assert_eq!(r.design_option, "Opsi 1");
    let rule = r.rule.as_ref().expect("reading dari snapshot membawa rule");
    assert_eq!(rule.workset.as_deref(), Some("WS-A"));
    assert_eq!(rule.design_option.as_deref(), Some("Opsi 1"));
    // Round-trip JSON proyek.
    let json = serde_json::to_vec(&p).unwrap();
    let via_json: Project = serde_json::from_slice(&json).unwrap();
    assert_eq!(via_json.items[0].readings[0].workset, "WS-A");
    assert_eq!(via_json.items[0].readings[0].design_option, "Opsi 1");
    assert!((via_json.total() - p.total()).abs() < 1e-9);
    // Save/reopen nyata (.tre3 SQLite engine).
    let kembali = simpan_buka(&p);
    assert_eq!(kembali.items[0].readings[0].workset, "WS-A");
    assert_eq!(kembali.items[0].readings[0].design_option, "Opsi 1");
    assert!((kembali.total() - p.total()).abs() < 1e-9);
    assert!((kembali.items[0].qty() - 16.7064).abs() < 1e-9);
}

#[test]
fn r8p_proyek_legacy_tanpa_field_default_dan_rule_none() {
    // JSON proyek lama: Reading dan Rule tanpa workset/design_option.
    let legacy = serde_json::json!({
        "name": "Legacy", "address": "Uji", "reviewer": "Uji",
        "items": [{
            "id": "id-lama", "code": "LAMA", "name": "Lantai lama",
            "unit": "m²", "price": 100000.0, "source": "Uji",
            "readings": [{
                "key": "model-uji/host/u-e1/area/", "uid": "u-e1",
                "element_id": "891537", "method": "area", "unit": "m²",
                "qty": 16.7064, "level": "F.F.L.2", "family": "Floor",
                "label": "Lantai Luas",
                "rule": {
                    "category": "Lantai", "family": "Floor",
                    "type_name": "Keramik Kamar", "method": "area",
                    "unit": "m²", "material": "", "link": "",
                    "level": "F.F.L.2", "zone": ""
                }
            }]
        }]
    });
    let p: Project = serde_json::from_value(legacy).unwrap();
    let r = &p.items[0].readings[0];
    assert_eq!(r.workset, "", "field absen pada proyek lama = default kosong");
    assert_eq!(r.design_option, "");
    let rule = r.rule.as_ref().expect("rule legacy");
    assert_eq!(rule.workset, None, "rule legacy tanpa field = None (nonaktif)");
    assert_eq!(rule.design_option, None);
    assert!((p.items[0].qty() - 16.7064).abs() < 1e-9);
    // Serialisasi ulang menulis field baru (kosong), kompatibel dua arah.
    let teks = serde_json::to_string(&p).unwrap();
    assert!(teks.contains("\"workset\""), "serialisasi baru menulis workset");
    // Rule legacy (None) tetap menerima baris workset apa pun: perilaku lama.
    let mut row_baru = baris("model-uji/host/u-e1/area/", "area", "m²", 20.);
    row_baru.workset = "WS-B".into();
    assert!(rule.accepts(&row_baru), "rule legacy None tidak boleh menolak workset baru");
    // Rule baru (Some) menolak workset/option berbeda.
    let mut row_a = baris("k", "area", "m²", 1.);
    row_a.workset = "WS-A".into();
    row_a.design_option = "Opsi 1".into();
    let rule_baru = Rule::from(&row_a);
    assert!(rule_baru.accepts(&row_a));
    let mut row_b = row_a.clone();
    row_b.workset = "WS-B".into();
    assert!(!rule_baru.accepts(&row_b), "pindah workset harus terlihat, bukan melebur");
    let mut row_c = row_a.clone();
    row_c.design_option = "".into();
    assert!(!rule_baru.accepts(&row_c), "pindah design_option harus terlihat");
}

#[test]
fn r8p_sync_pindah_workset_ditandai_stale_tanpa_mengubah_nilai() {
    let mut row = baris("model-uji/host/u-e1/area/", "area", "m²", 10.);
    row.workset = "WS-A".into();
    let mut s = snap(vec![row]);
    let mut p = proyek("m²");
    s.attach(&mut p, 0, &[0]).unwrap();
    // Baris yang sama berpindah workset dengan qty baru: rule menolak,
    // bacaan dipertahankan tertandai stale (bukan diperbarui diam-diam).
    s.rows[0].workset = "WS-B".into();
    s.rows[0].quantity = Some(99.);
    s.sync(&mut p).unwrap();
    let r = &p.items[0].readings[0];
    assert!(r.stale, "pindah workset harus stale untuk ditinjau");
    assert!((r.qty - 10.).abs() < 1e-9, "nilai lama dipertahankan: {}", r.qty);
    assert_eq!(r.workset, "WS-A", "identitas lama tidak ditimpa diam-diam");
}

#[test]
fn r8p_live_workset_persist_dan_weight_diterima() {
    let s = Snapshot::load(&live_path("live-Project/snapshot.json")).unwrap();
    // Tanda tangan kunci lama: 6 segmen, seg3=uid, seg4=method (baris non-derive).
    for r in s.rows.iter().filter(|r| !r.key.contains("/derived/")) {
        let parts: Vec<&str> = r.key.split('/').collect();
        assert_eq!(parts.len(), 6, "kunci lama 6 segmen: {}", r.key);
        assert_eq!(parts[0], s.model_id, "prefix model: {}", r.key);
        assert_eq!(parts[3], r.uid, "segmen uid: {}", r.key);
        assert_eq!(parts[4], r.method, "segmen method: {}", r.key);
    }
    // Weight bermaterial (CON-3W) hadir pada data live dan lolos load Rust.
    let w = s
        .rows
        .iter()
        .find(|r| r.method == "weight" && r.quantity.is_some_and(|q| q > 0.))
        .expect("baris weight live");
    assert!(!w.key.split('/').nth(5).unwrap_or("").is_empty());
    let mut p = proyek("m²");
    let idx = s.rows.iter().position(|r| r.element_id == "891537" && r.method == "area").unwrap();
    s.attach(&mut p, 0, &[idx]).unwrap();
    assert_eq!(p.items[0].readings[0].workset, "Workset1");
    assert_eq!(p.items[0].readings[0].design_option, "");
    let kembali = simpan_buka(&p);
    assert_eq!(kembali.items[0].readings[0].workset, "Workset1");
    assert!((kembali.items[0].qty() - 16.7064).abs() < 1e-6);
    // Grup weight live terpisah dan dapat dipreview sebagai subset kg.
    let gs = groups(&Project::default(), &s);
    let gw = gs.iter().find(|g| g.keys.contains(&w.key)).expect("grup weight live");
    assert_eq!(gw.group.method, "weight");
    assert_eq!(gw.group.unit, "kg");
    let ch = Choice {
        id: gw.group.id.clone(),
        analysis: String::new(),
        price: 0.,
        keys: vec![w.key.clone()],
    };
    let n = preview(&Project::default(), &s, std::slice::from_ref(&ch)).unwrap();
    assert!((n.items[0].qty() - w.quantity.unwrap()).abs() < 1e-9);
    assert_eq!(n.items[0].unit, "kg");
    assert_eq!(n.items[0].readings[0].workset, w.workset);
}

fn tulis_snapshot(rows: serde_json::Value, nama: &str) -> PathBuf {
    let path = std::env::temp_dir().join(format!("r8p-{}-{nama}.json", std::process::id()));
    let doc = serde_json::json!({
        "schema": 1, "model_id": "model-uji", "title": "Uji CON-3W",
        "path": "uji.rvt", "scope": "Uji", "modified": false, "stale": false,
        "timestamp": "t1", "warnings": [], "rows": rows,
    });
    std::fs::write(&path, serde_json::to_vec(&doc).unwrap()).unwrap();
    path
}

fn baris3w(key: &str, method: &str, material: &str, unit: &str, qty: Option<f64>) -> serde_json::Value {
    serde_json::json!({
        "key": key, "uid": "u-e1", "link": "", "category": "Lantai",
        "family": "Floor", "type_name": "Keramik Kamar", "level": "F.F.L.2",
        "material": material, "method": method, "unit": unit,
        "quantity": qty, "basis": "uji", "stale": false,
        "element_id": "891537", "workset": "Workset1", "design_option": "",
    })
}

#[test]
fn r8p_con3w_weight_bermaterial_diterima_tidak_menggabung_ganda() {
    // Bentuk persis ModelScan.Add("weight","kg",volume*density,basis,mat):
    // segmen material kunci terisi UniqueId material (bukan material_*).
    let mv_pasir = baris3w(
        "model-uji/host/u-e1/material_volume/mat-pasir-uid",
        "material_volume", "01. Pasir", "m³", Some(0.83532),
    );
    let w_pasir = baris3w(
        "model-uji/host/u-e1/weight/mat-pasir-uid",
        "weight", "01. Pasir", "kg", Some(1336.512),
    );
    let w_beton = baris3w(
        "model-uji/host/u-e1/weight/mat-beton-uid",
        "weight", "01. Beton Tumbuk (1-6)", "kg", Some(1202.8608),
    );
    let w_null = baris3w(
        "model-uji/host/u-e1/weight/mat-null-uid",
        "weight", "Tanpa Massa Jenis", "kg", None,
    );
    let f = tulis_snapshot(
        serde_json::json!([mv_pasir, w_pasir, w_beton, w_null]),
        "con3w",
    );
    let s = Snapshot::load(&f).expect("Rust harus menerima baris weight CON-3W valid");
    let p = Project::default();
    let gs = groups(&p, &s);
    let berat: Vec<_> = gs.iter().filter(|g| g.group.method == "weight").collect();
    assert_eq!(berat.len(), 2, "pasir dan beton dipisah material, null dikecualikan: {:?}", berat.iter().map(|g| g.group.material.as_str()).collect::<Vec<_>>());
    let satu = |mat: &str| {
        preview(
            &p,
            &s,
            std::slice::from_ref(&Choice {
                id: berat.iter().find(|g| g.group.material == mat).unwrap().group.id.clone(),
                analysis: String::new(),
                price: 0.,
                keys: vec![],
            }),
        )
        .unwrap()
    };
    let np = satu("01. Pasir");
    assert!((np.items[0].qty() - 1336.512).abs() < 1e-6, "weight pasir utuh: {}", np.items[0].qty());
    assert_eq!(np.items[0].unit, "kg");
    let nb = satu("01. Beton Tumbuk (1-6)");
    assert!((nb.items[0].qty() - 1202.8608).abs() < 1e-6);
    // material_volume pasir tetap pekerjaan m³ tersendiri: tidak melebur dengan weight.
    let gm = gs.iter().find(|g| g.group.method == "material_volume").expect("grup mv");
    let nm = preview(
        &p,
        &s,
        std::slice::from_ref(&Choice {
            id: gm.group.id.clone(),
            analysis: String::new(),
            price: 0.,
            keys: vec![],
        }),
    )
    .unwrap();
    assert!((nm.items[0].qty() - 0.83532).abs() < 1e-9);
    assert_eq!(nm.items[0].unit, "m³");
    assert_eq!(nm.items[0].readings[0].workset, "Workset1");
    // Dua material weight dalam SATU pekerjaan kg: ditolak overlap, atomik.
    let idx_pasir = s.rows.iter().position(|r| r.method == "weight" && r.material.contains("Pasir")).unwrap();
    let idx_beton = s.rows.iter().position(|r| r.method == "weight" && r.material.contains("Beton")).unwrap();
    let mut q = proyek("kg");
    let before = q.clone();
    assert!(
        s.attach(&mut q, 0, &[idx_pasir, idx_beton]).is_err(),
        "dua dasar weight elemen sama dalam satu pekerjaan harus ditolak"
    );
    assert_eq!(q, before);
    // Kunci baris weight null (tanpa nilai) tidak dapat dipilih diam-diam.
    let gw = berat[0];
    let ch = Choice {
        id: gw.group.id.clone(),
        analysis: String::new(),
        price: 0.,
        keys: vec!["model-uji/host/u-e1/weight/mat-null-uid".into()],
    };
    assert!(preview(&p, &s, std::slice::from_ref(&ch)).is_err());
}
