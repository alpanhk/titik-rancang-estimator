//! Uji R8 sisi Rust (mandat R8-Rust): kehilangan workset/design_option
//! saat load, prefix kunci model_id, guard subset, re-sync.
//! Snapshot live B\live-Project dan B\live-Selection dibaca READ ONLY;
//! tidak ada AHSP otomatis (analysis kosong, price 0 pada preview uji).

use std::path::{Path, PathBuf};
use tr_estimator::bridge::{Row, Snapshot};
use tr_estimator::quick::{Choice, groups, preview};
use tr_estimator::{Item, Project};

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

fn proyek() -> Project {
    let mut p = Project::default();
    p.name = "Uji R8".into();
    p.address = "Uji".into();
    p.reviewer = "Uji".into();
    p.items = vec![Item {
        id: "id-uji".into(),
        code: "UJI".into(),
        name: "Lantai".into(),
        unit: "m²".into(),
        price: 100000.,
        source: "Uji fiktif".into(),
        ..Default::default()
    }];
    p
}

fn tulis_snapshot(rows: serde_json::Value, nama: &str) -> PathBuf {
    let path = std::env::temp_dir().join(format!(
        "r8-rust-{}-{nama}.json",
        std::process::id()
    ));
    let doc = serde_json::json!({
        "schema": 1,
        "model_id": "model-uji",
        "title": "Uji R8",
        "path": "uji.rvt",
        "scope": "Uji",
        "modified": false,
        "stale": false,
        "timestamp": "t1",
        "warnings": [],
        "rows": rows,
    });
    std::fs::write(&path, serde_json::to_vec(&doc).unwrap()).unwrap();
    path
}

fn baris_json(key: &str, uid: &str) -> serde_json::Value {
    serde_json::json!({
        "key": key,
        "uid": uid,
        "link": "",
        "category": "Lantai",
        "family": "Floor",
        "type_name": "Keramik Kamar",
        "level": "F.F.L.2",
        "material": "",
        "method": "area",
        "unit": "m²",
        "quantity": 10.0,
        "basis": "uji",
        "stale": false,
        "element_id": "1",
    })
}

#[test]
fn r8_load_menolak_kunci_tanpa_prefix_model_id() {
    // Kunci sah berprefix model_id + "/" (pola Exchange.cs Complete).
    let sah = tulis_snapshot(
        serde_json::json!([baris_json("model-uji/host/u1/area/", "u1")]),
        "sah",
    );
    assert!(Snapshot::load(&sah).is_ok(), "kunci berprefix sah harus diterima");
    // Asing, tanpa garis batas, dan model_id polos: semua ditolak load.
    for (nama, key) in [
        ("asing", "model-lain/host/u1/area/"),
        ("batas", "model-uji2/host/u1/area/"),
        ("polos", "model-uji"),
        ("kosong", ""),
    ] {
        let f = tulis_snapshot(serde_json::json!([baris_json(key, "u1")]), nama);
        assert!(
            Snapshot::load(&f).is_err(),
            "kunci {key:?} tanpa prefix model_id/ harus ditolak load"
        );
    }
}

#[test]
fn r8_load_menolak_kunci_ganda() {
    let f = tulis_snapshot(
        serde_json::json!([
            baris_json("model-uji/host/u1/area/", "u1"),
            baris_json("model-uji/host/u1/area/", "u1"),
        ]),
        "ganda",
    );
    assert!(Snapshot::load(&f).is_err(), "kunci ganda harus ditolak load");
}

#[test]
fn r8_grup_pisah_workset_dan_design_option() {
    // Tiga baris identik selain workset/design_option: tidak boleh melebur
    // diam-diam menjadi satu kelompok.
    let mut a = baris_json("model-uji/host/u1/area/", "u1");
    a["workset"] = serde_json::json!("WS-A");
    let mut b = baris_json("model-uji/host/u2/area/", "u2");
    b["workset"] = serde_json::json!("WS-B");
    let mut c = baris_json("model-uji/host/u3/area/", "u3");
    c["workset"] = serde_json::json!("WS-A");
    c["design_option"] = serde_json::json!("Opsi 1");
    let f = tulis_snapshot(serde_json::json!([a, b, c]), "grup");
    let s = Snapshot::load(&f).unwrap();
    let gs = groups(&proyek(), &s);
    let area: Vec<_> = gs.iter().filter(|g| g.group.method == "area").collect();
    assert_eq!(
        area.len(),
        3,
        "workset/design_option berbeda harus memisah kelompok: {:?}",
        area.iter().map(|g| g.group.id.clone()).collect::<Vec<_>>()
    );
    assert!(area.iter().all(|g| g.group.count == 1));
    // Field dipertahankan end-to-end pada Row dan terekspos pada Group.
    for (key, ws, do_) in [
        ("model-uji/host/u1/area/", "WS-A", ""),
        ("model-uji/host/u2/area/", "WS-B", ""),
        ("model-uji/host/u3/area/", "WS-A", "Opsi 1"),
    ] {
        let r = s.rows.iter().find(|r| r.key == key).expect("baris uji");
        assert_eq!(r.workset, ws, "workset {key}");
        assert_eq!(r.design_option, do_, "design_option {key}");
        let g = area.iter().find(|g| g.keys.contains(&key.to_string())).expect("grup baris");
        assert_eq!(g.group.workset, ws, "group.workset {key}");
        assert_eq!(g.group.design_option, do_, "group.design_option {key}");
    }
}

fn pilihan(grup_id: &str, keys: Vec<String>) -> Choice {
    Choice {
        id: grup_id.into(),
        analysis: String::new(),
        price: 0.,
        keys,
    }
}

#[test]
fn r8_live_project_891537_subset_vs_grup_penuh() {
    let path = live_path("live-Project/snapshot.json");
    let s = Snapshot::load(&path).unwrap();
    let (el, key) = {
        let r = s
            .rows
            .iter()
            .find(|r| r.element_id == "891537" && r.method == "area")
            .expect("area 891537 di live-Project");
        assert_eq!(r.workset, "Workset1", "workset live 891537 tidak boleh hilang saat load");
        assert_eq!(r.design_option, "", "design_option live 891537");
        (r.element_id.clone(), r.key.clone())
    };
    assert_eq!(el, "891537");
    let p = proyek();
    let gs = groups(&p, &s);
    let grup = gs
        .iter()
        .find(|g| g.keys.contains(&key))
        .expect("kelompok area 891537");
    assert!(
        (grup.group.qty - 47.8424225).abs() < 1e-4,
        "grup penuh 4 lantai: {}",
        grup.group.qty
    );
    assert!(grup.keys.len() > 1);
    // Subset satu kunci: tepat elemen itu, bukan grup penuh.
    let sub = pilihan(&grup.group.id, vec![key.clone()]);
    let n1 = preview(&p, &s, std::slice::from_ref(&sub)).unwrap();
    assert_eq!(n1.items.len(), 2, "1 item uji + 1 item subset");
    let item = &n1.items[1];
    assert!((item.qty() - 16.7064).abs() < 1e-6, "qty subset: {}", item.qty());
    assert_eq!(item.readings.len(), 1);
    assert_eq!(item.readings[0].element_id, "891537");
    assert_eq!(item.price, 0.);
    assert!(item.analysis.is_empty(), "tanpa auto-AHSP");
    // Ulangi pilihan sama: idempotent, tidak menggandakan.
    let n2 = preview(&n1, &s, std::slice::from_ref(&sub)).unwrap();
    assert_eq!(n2.items.len(), n1.items.len());
    // Kelompok penuh (keys kosong = absen di JSON lama): total penuh.
    let penuh = pilihan(&grup.group.id, vec![]);
    let np = preview(&p, &s, std::slice::from_ref(&penuh)).unwrap();
    assert!((np.items[1].qty() - 47.8424225).abs() < 1e-4);
}

#[test]
fn r8_live_selection_material_volume_pasir_beton_891537() {
    let path = live_path("live-Selection/snapshot.json");
    let s = Snapshot::load(&path).unwrap();
    let p = proyek();
    let gs = groups(&p, &s);
    for (mat, harap) in [("pasir", 0.83532), ("beton tumbuk", 0.501192)] {
        let r = s
            .rows
            .iter()
            .find(|r| {
                r.element_id == "891537"
                    && r.method == "material_volume"
                    && r.material.to_lowercase().contains(mat)
            })
            .unwrap_or_else(|| panic!("material_volume {mat} 891537"));
        assert!(
            (r.quantity.unwrap_or_default() - harap).abs() < 1e-6,
            "{mat}: {:?}",
            r.quantity
        );
        let grup = gs
            .iter()
            .find(|g| g.keys.contains(&r.key))
            .expect("kelompok material_volume");
        let ch = pilihan(&grup.group.id, vec![r.key.clone()]);
        let n = preview(&p, &s, std::slice::from_ref(&ch)).unwrap();
        let item = &n.items[1];
        assert!((item.qty() - harap).abs() < 1e-6, "{mat}: {}", item.qty());
        assert_eq!(item.unit, "m³");
        assert_eq!(item.price, 0.);
        assert!(item.analysis.is_empty(), "tanpa auto-AHSP untuk {mat}");
    }
    // Area selection hanya elemen tersebut: 16,7064.
    let r = s
        .rows
        .iter()
        .find(|r| r.element_id == "891537" && r.method == "area")
        .expect("area 891537 di live-Selection");
    assert!((r.quantity.unwrap_or_default() - 16.7064).abs() < 1e-6);
}

fn baris_sintetis(key: &str, qty: f64) -> Row {
    Row {
        key: key.into(),
        uid: "u-uji".into(),
        element_id: "891537".into(),
        category: "Lantai".into(),
        method: "area".into(),
        unit: "m²".into(),
        quantity: Some(qty),
        level: "F.F.L.2".into(),
        ..Default::default()
    }
}

#[test]
fn r8_sintetis_update_hapus_stamp_dan_model_berubah() {
    let mut p = proyek();
    let mut s = Snapshot {
        schema: 1,
        model_id: "model-uji".into(),
        timestamp: "t1".into(),
        rows: vec![baris_sintetis("model-uji/host/u-uji/area/", 16.7064)],
        ..Default::default()
    };
    s.attach(&mut p, 0, &[0]).unwrap();
    assert!((p.items[0].qty() - 16.7064).abs() < 1e-9);
    assert_eq!(p.last_sync, "t1");
    // Update jumlah + stamp: re-sync memperbarui, bukan menggandakan.
    s.rows[0].quantity = Some(20.);
    s.timestamp = "t2".into();
    let changed = s.sync(&mut p).unwrap();
    assert!(changed >= 1, "qty berubah harus tercatat");
    assert!((p.items[0].qty() - 20.).abs() < 1e-9);
    assert_eq!(p.items[0].readings.len(), 1);
    assert_eq!(p.last_sync, "t2");
    // Sync ulang tanpa perubahan: stabil, nol perubahan.
    assert_eq!(s.sync(&mut p).unwrap(), 0);
    // Hapus dari snapshot: nilai lama dipertahankan tertandai stale.
    s.rows.clear();
    s.sync(&mut p).unwrap();
    assert!(p.items[0].readings[0].stale);
    assert!((p.items[0].qty() - 20.).abs() < 1e-9, "qty lama tidak hilang diam-diam");
    // Ganti model: ditolak utuh, proyek tidak berubah.
    let before = p.clone();
    s.model_id = "model-lain".into();
    assert!(s.sync(&mut p).is_err());
    assert_eq!(p, before);
}

#[test]
fn r8_sintetis_attach_to_id_map_dan_unit() {
    // Map tujuan berdasarkan ID stabil: hanya tujuan yang menerima.
    let mut p = proyek();
    p.items.push(Item {
        id: "id-lain".into(),
        code: "LAIN".into(),
        name: "Pekerjaan lain".into(),
        unit: "m²".into(),
        price: 1.,
        source: "Uji".into(),
        ..Default::default()
    });
    let s = Snapshot {
        schema: 1,
        model_id: "model-uji".into(),
        rows: vec![baris_sintetis("model-uji/host/u-uji/area/", 16.7064)],
        ..Default::default()
    };
    s.attach_to_id(&mut p, "id-lain", &[0]).unwrap();
    assert!(p.items[0].readings.is_empty());
    assert_eq!(p.items[1].readings.len(), 1);
    // ID tujuan hilang: gagal jelas, tanpa fallback ke pekerjaan lain.
    let before = p.clone();
    assert!(s.attach_to_id(&mut p, "tidak-ada", &[0]).is_err());
    assert_eq!(p, before);
    // Konflik satuan: ditolak atomik. Ejaan lama m2 tetap diterima.
    let mut row_m = baris_sintetis("model-uji/host/u-uji/area/", 5.);
    row_m.unit = "m".into();
    let s2 = Snapshot {
        schema: 1,
        model_id: "model-uji".into(),
        rows: vec![row_m],
        ..Default::default()
    };
    let mut q = proyek();
    let before_q = q.clone();
    assert!(s2.attach(&mut q, 0, &[0]).is_err());
    assert_eq!(q, before_q);
    let mut row_m2 = baris_sintetis("model-uji/host/u-uji/area/", 5.);
    row_m2.unit = "m2".into();
    let s3 = Snapshot {
        schema: 1,
        model_id: "model-uji".into(),
        rows: vec![row_m2],
        ..Default::default()
    };
    let mut r = proyek();
    s3.attach(&mut r, 0, &[0]).unwrap();
    assert!((r.items[0].qty() - 5.).abs() < 1e-9);
}

#[test]
fn r8_sintetis_kunci_asing_ditolak_preview() {
    let s = Snapshot {
        schema: 1,
        model_id: "model-uji".into(),
        rows: vec![baris_sintetis("model-uji/host/u-uji/area/", 16.7064)],
        ..Default::default()
    };
    let p = proyek();
    let gs = groups(&p, &s);
    let grup = gs.first().expect("satu kelompok");
    for keys in [
        vec!["kunci-palsu".to_string()],
        vec!["model-uji/host/u-uji/area/".to_string(), "kunci-lain".to_string()],
    ] {
        let ch = pilihan(&grup.group.id, keys);
        assert!(preview(&p, &s, std::slice::from_ref(&ch)).is_err());
        assert_eq!(p.items.len(), 1);
    }
    let _ = Path::new("");
}
