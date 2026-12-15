//! Uji subset R5 A4-Subset: preview satu elemen (891537) dari kelompok
//! lantai yang lebih besar memakai snapshot live Revit, kunci palsu
//! ditolak, penggunaan ulang idempotent. Memanggil quick::preview produksi.

use tr_estimator::bridge::Snapshot;
use tr_estimator::quick::{groups, preview, Choice};
use tr_estimator::Project;

fn live_snapshot() -> (Snapshot, Project) {
    let path = std::env::var("QA560_LIVE_SNAPSHOT")
        .ok()
        .filter(|v| !v.is_empty())
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|| {
            std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .join("..")
                .join("R5/live-Project/snapshot.json")
        });
    let s = Snapshot::load(&path).unwrap_or_else(|e| panic!("snapshot live {}: {e}", path.display()));
    let mut p = Project::default();
    p.name = "Uji subset R5".into();
    p.address = "Uji".into();
    p.reviewer = "A4".into();
    (s, p)
}

#[test]
fn r5_subset_satu_elemen_891537_dari_snapshot_live() {
    let (s, p) = live_snapshot();
    let area_idx = s
        .rows
        .iter()
        .position(|r| r.element_id == "891537" && r.method == "area")
        .expect("baris area 891537 di snapshot live");
    let area_key = s.rows[area_idx].key.clone();
    let gs = groups(&p, &s);
    let grup = gs
        .iter()
        .find(|g| g.rows.contains(&area_idx))
        .expect("kelompok berisi area 891537");
    assert_eq!(grup.group.method, "area");
    assert_eq!(grup.group.category, "Lantai");
    assert!(
        (grup.group.qty - 47.8424225).abs() < 1e-4,
        "qty kelompok lantai penuh: {}",
        grup.group.qty
    );
    assert!(grup.keys.len() > 1, "kelompok berisi lebih dari satu elemen");

    // Satu elemen saja: 16,7064 m², bukan seluruh kelompok.
    let subset = Choice {
        id: grup.group.id.clone(),
        analysis: String::new(),
        price: 100000.,
        keys: vec![area_key.clone()],
    };
    let n1 = preview(&p, &s, std::slice::from_ref(&subset)).unwrap();
    assert_eq!(n1.items.len(), 1);
    let item = &n1.items[0];
    assert!((item.qty() - 16.7064).abs() < 1e-6, "qty subset: {}", item.qty());
    assert_eq!(item.readings.len(), 1);
    assert_eq!(item.readings[0].key, area_key);
    assert_eq!(item.readings[0].method, "area", "lingkup metode tidak berubah");

    // Penggunaan ulang subset yang sama: idempotent, tidak menggandakan.
    let n2 = preview(&n1, &s, std::slice::from_ref(&subset)).unwrap();
    assert_eq!(n2.items.len(), 1, "subset sama tidak menggandakan item");
    assert!((n2.items[0].qty() - 16.7064).abs() < 1e-6);

    // Sisa elemen kelompok (kunci lain) dapat diambil sesudahnya sebagai item baru.
    let sisa_key = grup
        .keys
        .iter()
        .find(|k| **k != area_key)
        .expect("kunci elemen lain dalam kelompok")
        .clone();
    let sisa = Choice { keys: vec![sisa_key], ..subset.clone() };
    let n3 = preview(&n1, &s, std::slice::from_ref(&sisa)).unwrap();
    assert_eq!(n3.items.len(), 2, "subset sisa menjadi item kedua");
    assert!((n3.items[0].qty() - 16.7064).abs() < 1e-6, "item pertama tidak berubah");

    // Kelompok penuh (keys kosong) tetap kompatibel seperti lama.
    let penuh = Choice {
        id: grup.group.id.clone(),
        analysis: String::new(),
        price: 100000.,
        keys: vec![],
    };
    let np = preview(&p, &s, std::slice::from_ref(&penuh)).unwrap();
    assert_eq!(np.items.len(), 1);
    assert!((np.items[0].qty() - grup.group.qty).abs() < 1e-6);
}

#[test]
fn r5_subset_grup_terfilter_dan_grup_tidak_terkunci_penuh() {
    let (s, p) = live_snapshot();
    let gs = groups(&p, &s);
    // Simulasi hasil grup terfilter: ambil dua kunci pertama grup lantai area.
    let grup = gs
        .iter()
        .find(|g| g.group.category == "Lantai" && g.group.method == "area" && g.group.primary)
        .expect("grup lantai area primer");
    assert!(grup.keys.len() >= 2);
    let kunci_terfilter: Vec<String> = grup.keys[..2].to_vec();
    let qty_harapan: f64 = grup
        .rows
        .iter()
        .filter(|&&i| kunci_terfilter.contains(&s.rows[i].key))
        .map(|&i| s.rows[i].quantity.unwrap_or_default())
        .sum();
    let ch = Choice {
        id: grup.group.id.clone(),
        analysis: String::new(),
        price: 1000.,
        keys: kunci_terfilter.clone(),
    };
    let n1 = preview(&p, &s, std::slice::from_ref(&ch)).unwrap();
    assert_eq!(n1.items.len(), 1);
    assert!(
        (n1.items[0].qty() - qty_harapan).abs() < 1e-6,
        "qty subset terfilter {} != harapan {qty_harapan}",
        n1.items[0].qty()
    );
    assert_eq!(n1.items[0].readings.len(), 2);
    // Satu subset terimpor TIDAK menandai seluruh grup terkunci di groups().
    let gs2 = groups(&n1, &s);
    let g2 = gs2.iter().find(|g| g.group.id == grup.group.id).expect("grup sesudah subset");
    assert!(!g2.group.linked, "grup tidak boleh terkunci penuh hanya karena 1 subset terimpor");
    // Sisa kunci grup tetap dapat diambil sebagai subset berikutnya.
    let sisa: Vec<String> = grup.keys.iter().filter(|k| !kunci_terfilter.contains(k)).cloned().collect();
    if !sisa.is_empty() {
        let ch2 = Choice { keys: sisa, ..ch.clone() };
        let n3 = preview(&n1, &s, std::slice::from_ref(&ch2)).unwrap();
        assert_eq!(n3.items.len(), n1.items.len() + 1, "sisa grup menjadi item subset berikutnya");
    }
}

#[test]
fn r5_subset_material_pasir_891537() {
    let (s, p) = live_snapshot();
    let idx = s
        .rows
        .iter()
        .position(|r| {
            r.element_id == "891537"
                && r.method == "material_volume"
                && r.material.to_lowercase().contains("pasir")
        })
        .expect("baris material_volume pasir 891537");
    let key = s.rows[idx].key.clone();
    let gs = groups(&p, &s);
    let grup = gs.iter().find(|g| g.rows.contains(&idx)).expect("kelompok pasir");
    let ch = Choice {
        id: grup.group.id.clone(),
        analysis: String::new(),
        price: 0.,
        keys: vec![key.clone()],
    };
    let n = preview(&p, &s, std::slice::from_ref(&ch)).unwrap();
    assert_eq!(n.items.len(), 1);
    assert!((n.items[0].qty() - 0.83532).abs() < 1e-6, "qty pasir: {}", n.items[0].qty());
    assert_eq!(n.items[0].readings[0].key, key);
}

#[test]
fn r5_subset_kunci_palsu_asing_ganda_dan_kosong_ditolak() {
    let (s, p) = live_snapshot();
    let gs = groups(&p, &s);
    let grup = gs.iter().find(|g| g.group.method == "area").expect("grup area");
    let key_benar = grup.keys[0].clone();
    let kunci_asing = gs
        .iter()
        .find(|g| g.group.id != grup.group.id)
        .and_then(|g| g.keys.first().cloned())
        .expect("kunci grup lain");
    let kasus: Vec<(&str, Vec<String>)> = vec![
        ("palsu", vec!["kunci-palsu-r5-xyz".into()]),
        ("asing", vec![kunci_asing]),
        ("ganda", vec![key_benar.clone(), key_benar.clone()]),
        ("kosong", vec!["".into()]),
        ("spasi", vec!["   ".into()]),
        ("campur", vec![key_benar.clone(), "kunci-palsu-r5-xyz".into()]),
    ];
    for (label, keys) in kasus {
        let ch = Choice {
            id: grup.group.id.clone(),
            analysis: String::new(),
            price: 1000.,
            keys,
        };
        assert!(
            preview(&p, &s, std::slice::from_ref(&ch)).is_err(),
            "kunci {label} harus ditolak"
        );
        assert!(p.items.is_empty(), "basis tidak berubah pada penolakan {label}");
    }
}
