//! QA independen A4 (TR560-1312) — memanggil fungsi produksi tr_estimator.
//! Data harapan berasal dari dokumen audit (fixtures/Audit Studio 5.6.0.md)
//! dan brief A4, bukan dari menyalin keluaran aktual saat tes ditulis.
//! Tes tulis hanya memakai salinan di QA560_WORKDIR (atau folder temp unik).

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use tr_estimator::bridge::{Row, Snapshot};
use tr_estimator::{engine, Item, Project};

fn manifest() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
}
fn fixtures() -> PathBuf {
    if let Ok(v) = std::env::var("QA560_FIXTURE_DIR") {
        if !v.is_empty() {
            return PathBuf::from(v);
        }
    }
    manifest().join("..").join("fixtures")
}
fn workdir(tag: &str) -> PathBuf {
    let base = std::env::var("QA560_WORKDIR")
        .ok()
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| std::env::temp_dir().join("qa560-a4"));
    let dir = base.join(format!("{tag}-{}", engine::id()));
    std::fs::create_dir_all(&dir).expect("buat folder kerja uji");
    dir
}
fn proyek_uji() -> Project {
    let mut p = Project::default();
    p.name = "Uji A4".into();
    p.address = "Uji A4".into();
    p.reviewer = "A4".into();
    p.items = vec![Item {
        id: "item-uji-a4".into(),
        code: "UJI".into(),
        name: "Lantai".into(),
        unit: "m²".into(),
        price: 100000.,
        source: "Uji fiktif A4".into(),
        ..Default::default()
    }];
    p
}
fn baris(
    key: &str,
    method: &str,
    material: &str,
    unit: &str,
    qty: f64,
    link: &str,
) -> Row {
    Row {
        key: key.into(),
        uid: "uid-891537-a4".into(),
        element_id: "891537".into(),
        category: "Lantai".into(),
        method: method.into(),
        material: material.into(),
        level: "F.F.L.2".into(),
        unit: unit.into(),
        quantity: Some(qty),
        link: link.into(),
        ..Default::default()
    }
}
fn snapshot_891537() -> Snapshot {
    Snapshot {
        schema: 1,
        model_id: "model-uji-a4".into(),
        path: "model-uji.rvt".into(),
        rows: vec![
            baris("a4-area", "area", "", "m²", 16.7064, ""),
            baris("a4-pasir", "material_area", "01. Pasir", "m²", 16.7064, ""),
        ],
        ..Default::default()
    }
}
fn ada_temuan_tumpang(issues: &[String], id: &str) -> bool {
    issues.iter().any(|x| {
        let l = x.to_lowercase();
        x.contains(id) && (l.contains("tumpang") || l.contains("ganda") || l.contains("overlap"))
    })
}
/// Kontrak A4: pasangan beririsan dalam satu WBS tidak boleh lolos diam-diam.
/// Diterima: attach/sync menolak tanpa perubahan sebagian, ATAU tersimpan
/// tetapi inspect menandai konflik (dengan ID) dan freeze/baseline tertahan.
fn assert_tidak_lolos_diam_diam(
    hasil: &Result<(), anyhow::Error>,
    p: &Project,
    qty_sebelum: f64,
    jumlah_reading_sebelum: usize,
) {
    match hasil {
        Err(e) => {
            assert!(
                e.to_string().contains("891537"),
                "penolakan harus menyebut ID elemen: {e}"
            );
            assert_eq!(
                p.items[0].readings.len(),
                jumlah_reading_sebelum,
                "penolakan tidak boleh meninggalkan perubahan sebagian"
            );
            assert!(
                (p.items[0].qty() - qty_sebelum).abs() < 1e-9,
                "qty berubah setelah penolakan"
            );
        }
        Ok(()) => {
            let issues = p.inspect();
            assert!(
                ada_temuan_tumpang(&issues, "891537"),
                "pasangan tumpang tindih lolos tanpa temuan inspect: {issues:?}"
            );
            let mut kirim = p.clone();
            assert!(
                kirim.freeze("uji-a4").is_err(),
                "baseline tidak boleh terbentuk saat konflik aktif"
            );
        }
    }
}

#[test]
fn audit_snapshot_437_nilai_cocok() {
    let path = fixtures().join("snapshot.json");
    let s = Snapshot::load(&path).expect("snapshot fixture harus terbaca");
    // 5.723 baris sumber + 167 turunan bekisting = 5.890 pilihan.
    assert_eq!(s.rows.len(), 5890, "jumlah pilihan setelah derive");
    let derived = s
        .rows
        .iter()
        .filter(|r| r.key.contains("/derived/"))
        .count();
    assert_eq!(derived, 167, "baris turunan bekisting");
    assert_eq!(
        s.rows.iter().filter(|r| r.quantity.is_none()).count(),
        33,
        "baris tanpa nilai pada data awal"
    );

    // (kategori OST di independent.json, kategori snapshot, metode, jumlah non-null)
    let peta: [(&str, &str, &str, usize); 9] = [
        ("OST_Floors", "Lantai", "area", 26),
        ("OST_Roofs", "Atap", "area", 4),
        ("OST_Ceilings", "Plafon", "area", 23),
        ("OST_PipeCurves", "Pipa", "length", 165),
        ("OST_Walls", "Dinding", "volume", 123),
        ("OST_StructuralColumns", "Kolom struktur", "volume", 42),
        ("OST_StructuralFraming", "Rangka struktur", "volume", 33),
        ("OST_Doors", "Pintu", "count", 14),
        ("OST_Windows", "Jendela", "count", 7),
    ];
    let ind_text = std::fs::read_to_string(fixtures().join("independent.json")).unwrap();
    let ind: serde_json::Value = serde_json::from_str(&ind_text).unwrap();
    let mut indeks: HashMap<(String, String, String), Option<f64>> = HashMap::new();
    for r in &s.rows {
        if r.key.contains("/derived/") {
            continue;
        }
        indeks.insert(
            (r.category.clone(), r.method.clone(), r.element_id.clone()),
            r.quantity,
        );
    }
    let mut total_cocok = 0usize;
    let mut total_null = 0usize;
    for (ost, kategori, metode, target) in peta {
        let grup = ind[ost].as_object().expect("grup independent hilang");
        let mut cocok = 0usize;
        for (id, harap) in grup {
            match harap.as_f64() {
                Some(v) => {
                    let kunci = (kategori.to_string(), metode.to_string(), id.clone());
                    let nyata = indeks
                        .get(&kunci)
                        .unwrap_or_else(|| panic!("{ost}/{id}: baris snapshot tidak ada"));
                    let nyata = nyata.unwrap_or_else(|| {
                        panic!("{ost}/{id}: nilai snapshot kosong, bukan nol")
                    });
                    assert!(
                        (nyata - v).abs() <= 1e-7,
                        "{ost}/{id}: selisih melebihi toleransi 1e-7"
                    );
                    cocok += 1;
                }
                None => {
                    total_null += 1;
                    assert_eq!(ost, "OST_Walls", "null hanya pada dinding curtain");
                    let kunci = (kategori.to_string(), metode.to_string(), id.clone());
                    assert!(
                        indeks.get(&kunci).copied().flatten().is_none(),
                        "{ost}/{id}: curtain wall dilaporkan terpisah, bukan nilai nol"
                    );
                }
            }
        }
        assert_eq!(cocok, target, "{ost}: jumlah nilai cocok");
        total_cocok += cocok;
    }
    assert_eq!(total_cocok, 437, "total nilai cocok audit");
    assert_eq!(total_null, 7, "tujuh curtain wall tanpa volume pembanding");
}

#[test]
fn audit_konflik_dimensi_dinding_79_dan_374294() {
    let s = Snapshot::load(&fixtures().join("snapshot.json")).unwrap();
    let mut konflik = 0usize;
    let mut target: Option<Row> = None;
    for r in &s.rows {
        if r.category == "Dinding" && r.method == "volume" && r.quantity.is_some() {
            if r.reading().conflict() {
                konflik += 1;
            }
            if r.element_id == "374294" {
                target = Some(r.clone());
            }
        }
    }
    assert_eq!(konflik, 79, "volume dinding berbeda dari perkalian dimensi");
    let r = target.expect("ID 374294 harus ada");
    assert!(
        (r.quantity.unwrap() - 2.093819004).abs() < 1e-6,
        "volume Revit ID 374294"
    );
    let bacaan = r.reading();
    let hitung = bacaan.calculated().expect("dimensi 374294 lengkap");
    assert!((hitung - 3.90190025).abs() < 1e-6, "hasil dimensi ID 374294");
    assert!(bacaan.pending(), "pilihan dimensi 374294 belum diputuskan");
}

#[test]
fn audit_hitung_ganda_891537_satu_batch() {
    let s = snapshot_891537();
    let mut single = proyek_uji();
    s.attach(&mut single, 0, &[0]).unwrap();
    assert!((single.items[0].qty() - 16.7064).abs() < 1e-9);
    assert!((single.total() - 1670640.).abs() < 1e-6);
    assert!(
        !ada_temuan_tumpang(&single.inspect(), "891537"),
        "satu sumber sah tidak boleh ditandai tumpang tindih: {:?}",
        single.inspect()
    );
    let mut p = proyek_uji();
    let hasil = s.attach(&mut p, 0, &[0, 1]);
    assert_tidak_lolos_diam_diam(&hasil, &p, 0.0, 0);
}

#[test]
fn audit_hitung_ganda_891537_terpisah() {
    let s = snapshot_891537();
    let mut p = proyek_uji();
    s.attach(&mut p, 0, &[0]).unwrap();
    let hasil = s.attach(&mut p, 0, &[1]);
    assert_tidak_lolos_diam_diam(&hasil, &p, 16.7064, 1);
}

#[test]
fn audit_kunci_sama_ditolak() {
    let s = snapshot_891537();
    let mut p = proyek_uji();
    s.attach(&mut p, 0, &[0]).unwrap();
    assert!(s.attach(&mut p, 0, &[0]).is_err(), "kunci identik wajib ditolak");
    assert!((p.items[0].qty() - 16.7064).abs() < 1e-9);
    assert_eq!(p.items[0].readings.len(), 1);
}

#[test]
fn audit_bacaan_legacy_manual_ditandai_inspect() {
    // Jalur berkas lama: bacaan sudah tersimpan tanpa lewat attach baru.
    let s = snapshot_891537();
    let mut p = proyek_uji();
    for r in &s.rows {
        p.items[0].readings.push(r.reading());
    }
    let qty0 = p.items[0].qty();
    assert!((qty0 - 33.4128).abs() < 1e-9, "qty legacy sebelum koreksi");
    assert!((p.total() - 3341280.).abs() < 1e-3, "total legacy sebelum koreksi");
    let issues = p.inspect();
    assert!(
        ada_temuan_tumpang(&issues, "891537"),
        "inspect harus menandai pasangan legacy dengan ID: {issues:?}"
    );
    let garis = issues
        .iter()
        .find(|x| x.contains("891537"))
        .cloned()
        .unwrap_or_default();
    assert!(
        garis.contains("material_area") && (garis.contains("area")),
        "pesan harus menyebut kedua metode: {garis}"
    );
    assert!(
        (p.items[0].qty() - qty0).abs() < 1e-12,
        "inspect tidak boleh mengubah total lama"
    );
    let mut kirim = p.clone();
    assert!(kirim.freeze("uji-a4").is_err(), "baseline tertahan saat konflik");
}

#[test]
fn audit_dua_wbs_sah_tidak_ditandai() {
    // Beton (volume elemen) dan pelapis (luas lapisan) pada elemen sama,
    // tetapi dua pekerjaan berbeda: penggunaan lintas pekerjaan yang sah.
    let mut beton = baris("a4-vol", "volume", "", "m³", 1.420044, "");
    beton.uid = "uid-sah".into();
    let mut lapis = baris("a4-lapis", "material_area", "01. Pasir", "m²", 16.7064, "");
    lapis.uid = "uid-sah".into();
    let s = Snapshot {
        schema: 1,
        model_id: "model-uji-a4".into(),
        rows: vec![beton, lapis],
        ..Default::default()
    };
    let mut p = proyek_uji();
    p.items.push(Item {
        id: "item-lapis".into(),
        code: "UJI-LAPIS".into(),
        name: "Lapisan lantai".into(),
        unit: "m²".into(),
        price: 50000.,
        source: "Uji fiktif A4".into(),
        ..Default::default()
    });
    p.items[0].unit = "m³".into();
    p.items[0].code = "UJI-BETON".into();
    p.items[0].name = "Beton lantai".into();
    s.attach(&mut p, 0, &[0]).unwrap();
    s.attach(&mut p, 1, &[1]).unwrap();
    let issues = p.inspect();
    assert!(
        !ada_temuan_tumpang(&issues, "891537"),
        "lintas WBS sah tidak boleh ditandai tumpang tindih: {issues:?}"
    );
}

#[test]
fn audit_link_instance_membedakan_pasangan() {
    // Pasangan sama pada dua instance link berbeda adalah elemen berbeda.
    let s = Snapshot {
        schema: 1,
        model_id: "model-uji-a4".into(),
        rows: vec![
            baris("a4-la", "area", "", "m²", 16.7064, "Link-A"),
            baris("a4-lb", "material_area", "01. Pasir", "m²", 16.7064, "Link-B"),
        ],
        ..Default::default()
    };
    let mut p = proyek_uji();
    s.attach(&mut p, 0, &[0, 1]).unwrap();
    assert!(
        !ada_temuan_tumpang(&p.inspect(), "891537"),
        "dua instance link tidak boleh dianggap satu elemen: {:?}",
        p.inspect()
    );
}

#[test]
fn audit_satuan_alias_diterima_dan_mismatch_ditolak() {
    let kasus_ok: [(&str, &str, &str, f64); 3] = [
        ("m²", "m2", "area", 16.7064),
        ("m2", "m²", "area", 16.7064),
        ("m3", "m³", "volume", 1.420044),
    ];
    for (unit_item, unit_baris, metode, qty) in kasus_ok {
        let s = Snapshot {
            schema: 1,
            model_id: "model-uji-a4".into(),
            rows: vec![baris("a4-alias", metode, "", unit_baris, qty, "")],
            ..Default::default()
        };
        let mut p = proyek_uji();
        p.items[0].unit = unit_item.into();
        s.attach(&mut p, 0, &[0])
            .unwrap_or_else(|e| panic!("alias {unit_item}/{unit_baris} harus diterima: {e}"));
        assert!((p.items[0].qty() - qty).abs() < 1e-9);
        assert!(
            !p.inspect().iter().any(|x| x.contains("berbeda satuan")),
            "alias {unit_item}/{unit_baris} tidak boleh jadi temuan satuan: {:?}",
            p.inspect()
        );
    }
    let kasus_salah: [(&str, &str, &str); 3] = [
        ("m²", "m³", "volume"),
        ("kg", "bh", "count"),
        ("m", "m²", "area"),
    ];
    for (unit_item, unit_baris, metode) in kasus_salah {
        let s = Snapshot {
            schema: 1,
            model_id: "model-uji-a4".into(),
            rows: vec![baris("a4-salah", metode, "", unit_baris, 1.0, "")],
            ..Default::default()
        };
        let mut p = proyek_uji();
        p.items[0].unit = unit_item.into();
        assert!(
            s.attach(&mut p, 0, &[0]).is_err(),
            "satuan berbeda {unit_item} vs {unit_baris} wajib ditolak"
        );
        assert_eq!(p.items[0].readings.len(), 0, "tanpa perubahan sebagian");
    }
}

#[test]
fn audit_sumber_buruk_dan_tiga_sinkronisasi() {
    // Batch sebagian salah satuan: tidak ada perubahan sebagian.
    let s = Snapshot {
        schema: 1,
        model_id: "model-uji-a4".into(),
        path: "model-uji.rvt".into(),
        rows: vec![
            baris("a4-ok", "area", "", "m²", 10.0, ""),
            baris("a4-unit-salah", "volume", "", "m³", 2.0, ""),
        ],
        ..Default::default()
    };
    let mut p = proyek_uji();
    assert!(s.attach(&mut p, 0, &[0, 1]).is_err());
    assert_eq!(p.items[0].readings.len(), 0);
    // Snapshot usang.
    let mut usang = s.clone();
    usang.stale = true;
    assert!(usang.attach(&mut p, 0, &[0]).is_err());
    assert_eq!(p.items[0].readings.len(), 0);
    // Data null.
    let mut null = s.clone();
    null.rows[0].quantity = None;
    assert!(null.attach(&mut p, 0, &[0]).is_err());
    assert_eq!(p.items[0].readings.len(), 0);
    // Baris usang.
    let mut baris_usang = s.clone();
    baris_usang.rows[0].stale = true;
    assert!(baris_usang.attach(&mut p, 0, &[0]).is_err());
    // Tautkan dengan benar, lalu salah model/path pada sync.
    s.attach(&mut p, 0, &[0]).unwrap();
    assert_eq!(p.model, "model-uji-a4");
    let mut salah_model = s.clone();
    salah_model.model_id = "model-lain".into();
    assert!(salah_model.sync(&mut p).is_err());
    assert!((p.items[0].qty() - 10.0).abs() < 1e-9);
    let mut salah_path = s.clone();
    salah_path.path = "lain.rvt".into();
    assert!(salah_path.sync(&mut p).is_err());
    assert!((p.items[0].qty() - 10.0).abs() < 1e-9);
    // Tiga sinkronisasi dari sumber sama: idempoten.
    for _ in 0..3 {
        assert_eq!(s.sync(&mut p).unwrap(), 0, "sync berulang tanpa perubahan");
        assert!((p.items[0].qty() - 10.0).abs() < 1e-9);
        assert!((p.total() - 1000000.).abs() < 1e-6);
    }
    // Sumber berubah kuantitas: sync memperbarui nilai.
    let mut berubah = s.clone();
    berubah.rows[0].quantity = Some(12.5);
    assert_eq!(berubah.sync(&mut p).unwrap(), 1);
    assert!((p.items[0].qty() - 12.5).abs() < 1e-9);
    // Sumber hilang dari snapshot baru: bacaan menjadi usang, qty lama dipertahankan.
    let kosong = Snapshot {
        schema: 1,
        model_id: "model-uji-a4".into(),
        path: "model-uji.rvt".into(),
        rows: vec![],
        ..Default::default()
    };
    kosong.sync(&mut p).unwrap();
    assert!(p.items[0].readings[0].stale, "sumber hilang harus usang");
    assert!((p.items[0].qty() - 12.5).abs() < 1e-9, "qty lama tidak terhapus diam-diam");
}

#[test]
fn audit_pilihan_dimensi_tersimpan_dan_ditinjau_ulang() {
    let mut dinding = baris("a4-dinding", "volume", "", "m³", 2.093819004, "");
    dinding.category = "Dinding".into();
    dinding.dimensions = Some([8.4475, 0.155, 2.98]);
    let s = Snapshot {
        schema: 1,
        model_id: "model-uji-a4".into(),
        rows: vec![dinding],
        ..Default::default()
    };
    let mut p = proyek_uji();
    p.items[0].unit = "m³".into();
    p.items[0].name = "Dinding uji".into();
    s.attach(&mut p, 0, &[0]).unwrap();
    assert!(p.items[0].readings[0].pending());
    // Pilihan 1 = Revit bersih dipertahankan oleh sync yang sama.
    p.items[0].readings[0].choice = 1;
    s.sync(&mut p).unwrap();
    assert_eq!(p.items[0].readings[0].choice, 1);
    assert!((p.items[0].qty() - 2.093819004).abs() < 1e-9);
    // Pilihan 2 = dimensi dipertahankan dan dipakai Item::qty.
    p.items[0].readings[0].choice = 2;
    s.sync(&mut p).unwrap();
    assert_eq!(p.items[0].readings[0].choice, 2);
    assert!((p.items[0].qty() - 3.90190025).abs() < 1e-6);
    // Kuantitas sumber berubah: keputusan wajib ditinjau lagi (pending).
    let mut berubah = s.clone();
    berubah.rows[0].quantity = Some(2.5);
    berubah.sync(&mut p).unwrap();
    assert_eq!(p.items[0].readings[0].choice, 0);
    assert!(p.items[0].readings[0].pending());
}

#[test]
fn audit_fixture_tre3_hitung_ganda_dan_simpan_salinan() {
    let sumber = fixtures().join("05-SIMULASI-hitung-ganda.tre3");
    let sebelum = std::fs::read(&sumber).unwrap();
    let p = engine::read(&sumber, None).expect("fixture TRE3 harus bisa dibaca");
    assert_eq!(
        std::fs::read(&sumber).unwrap(),
        sebelum,
        "membaca fixture tidak boleh mengubah berkas asli"
    );
    assert_eq!(p.items.len(), 1);
    assert!((p.items[0].qty() - 33.4128).abs() < 1e-6);
    assert!((p.total() - 3341280.).abs() < 0.01);
    let issues = p.inspect();
    assert!(
        ada_temuan_tumpang(&issues, "891537"),
        "fixture hitung ganda harus memunculkan temuan sebelum koreksi: {issues:?}"
    );
    // Salin fixture ke folder kerja uji, lalu simpan sebagai salinan baru.
    let dir = workdir("tre3");
    let salinan = dir.join("salinan.tre3");
    std::fs::write(&salinan, &sebelum).unwrap();
    let mut kirim = engine::read(&salinan, None).unwrap();
    let baru = dir.join("hasil-simpan-salinan.tre3");
    engine::save(&baru, &mut kirim, "uji-A4", true).unwrap();
    let baca = engine::read(&baru, None).unwrap();
    assert!((baca.items[0].qty() - p.items[0].qty()).abs() < 1e-9);
    assert_eq!(baca.items[0].readings.len(), 2);
    // Perlindungan revisi basi pada salinan kerja.
    let mut a = engine::read(&baru, None).unwrap();
    let mut b = engine::read(&baru, None).unwrap();
    a.name = "Revisi A".into();
    engine::save(&baru, &mut a, "a", false).unwrap();
    b.name = "Revisi B basi".into();
    assert!(
        engine::save(&baru, &mut b, "b", false).is_err(),
        "simpan dengan revisi basi wajib ditolak"
    );
    assert_eq!(std::fs::read(&sumber).unwrap(), sebelum, "fixture asli tetap utuh");
    // Baseline tertahan selama konflik fixture aktif (penelaah terisi).
    let mut konflik = p.clone();
    konflik.reviewer = "A4".into();
    let err = konflik.freeze("uji-a4").unwrap_err();
    assert!(
        err.to_string().contains("891537"),
        "freeze tertahan karena konflik 891537: {err}"
    );
}

#[test]
fn audit_demo_harga_cat_dan_kontrol_5d() {
    // Harga harapan dihitung dari komponen AHSP demo, bukan disalin dari
    // keluaran: CAT-01 = 0,1*TK-01 + 0,25*BH-01.
    let harapan_hsp = |harga_bh: f64| 0.1 * 150000. + 0.25 * harga_bh;
    for (harga_bh, total_harap) in [
        (140000., 2250000.),
        (140., 1201050.),
        (150000., 2325000.),
    ] {
        let mut p = engine::demo();
        p.resources[1].price = harga_bh;
        let hsp = p.hsp(&p.items[1].clone());
        assert!(
            (hsp - harapan_hsp(harga_bh)).abs() < 1e-9,
            "HSP CAT-01 untuk BH-01={harga_bh}"
        );
        // Total = mobilisasi 750.000 + 30 m² * HSP.
        let harap = 750000. + 30. * harapan_hsp(harga_bh);
        assert!((harap - total_harap).abs() < 1e-9);
        assert!((p.total() - total_harap).abs() < 1e-6, "total demo BH-01={harga_bh}");
    }
    // Kontrol 5D demo: rencana minggu 1 = 66,6667%, aktual = 60%, dan nilai
    // aktual baseline tidak berubah setelah tarif berubah.
    let mut p = engine::demo();
    let v = engine::curve(&p.baselines[0]);
    assert!((v[0].1 - 66.6666667).abs() < 1e-4, "rencana kumulatif minggu 1");
    assert_eq!(v[0].2, Some(60.));
    assert_eq!(v[1].2, None);
    p.resources[1].price = 160000.;
    assert_eq!(engine::curve(&p.baselines[0])[0].2, Some(60.));
    // HSD nol pada komponen terpakai menahan baseline.
    let mut rusak = engine::demo();
    rusak.resources[1].price = 0.;
    assert!(
        rusak.inspect().iter().any(|x| x.contains("HSD")),
        "HSD nol terpakai harus terlihat di inspect: {:?}",
        rusak.inspect()
    );
    assert!(rusak.freeze("uji-a4").is_err());
}

#[test]
fn audit_metode_biaya_pajak_smkk_pembulatan() {
    let mut p = Project::default();
    p.name = "Uji A4".into();
    p.address = "Uji A4".into();
    p.reviewer = "A4".into();
    p.resources.push(tr_estimator::Resource {
        code: "R-UJI".into(),
        name: "Sumber uji".into(),
        unit: "unit".into(),
        kind: "Bahan".into(),
        price: 200000.,
        source: "Uji fiktif A4".into(),
        ..Default::default()
    });
    for (kode, tarif) in [("UA", 20.), ("UB", 5.)] {
        p.analyses.push(tr_estimator::Analysis {
            code: kode.into(),
            name: format!("Analisa {kode}"),
            unit: "m²".into(),
            overhead: tarif,
            components: vec![tr_estimator::Component {
                code: "R-UJI".into(),
                coef: 1.,
                divisor: 1.,
            }],
            ..Default::default()
        });
        p.items.push(Item {
            id: format!("item-{kode}"),
            code: format!("W-{kode}"),
            name: format!("Pekerjaan {kode}"),
            unit: "m²".into(),
            analysis: kode.into(),
            override_qty: Some(1.),
            reason: "Uji A4".into(),
            ..Default::default()
        });
    }
    // Metode A (tarif per-AHSP, rekap 0%): 200rb*1,20 + 200rb*1,05.
    assert!((p.total() - 450000.).abs() < 1e-6, "metode A");
    // Metode B (tarif rekap menonaktifkan tarif AHSP): 400rb * (1+10%).
    p.overhead = 7.;
    p.profit = 3.;
    assert!((p.total() - 440000.).abs() < 1e-6, "metode B tanpa ganda overhead");
    // SMKK + pajak: (440rb + 15rb) * 1,10.
    p.smkk = 15000.;
    p.tax = 10.;
    assert!((p.total() - 500500.).abs() < 1e-6, "SMKK dan pajak");
    // Pembulatan ke kelipatan 100.000.
    p.rounding = 100000.;
    assert!((p.total() - 500000.).abs() < 1e-6, "pembulatan");
    // Metode C (rekap 0%): tarif AHSP kembali berlaku, tanpa tarif rekap.
    p.rounding = 0.;
    p.smkk = 0.;
    p.tax = 0.;
    p.overhead = 0.;
    p.profit = 0.;
    assert!((p.total() - 450000.).abs() < 1e-6, "kembali ke tarif AHSP");
}

#[test]
fn audit_seed_master_hsd_nol_dan_ahsp_terdampak() {
    let kasus: [(&str, usize, usize, usize, usize, usize, f64); 2] = [
        // berkas, resources, HSD nol, analyses, AHSP terdampak, parsial, tarif 3.11.1.9
        ("ck.tre3", 2743, 129, 2019, 145, 145, 15.),
        ("referensi.tre3", 2604, 1644, 2089, 1691, 1681, 200.),
    ];
    for (nama, n_res, n_nol, n_ana, n_terdampak, n_parsial, tarif) in kasus {
        let path = manifest().join("studio/seed").join(nama);
        let sebelum = std::fs::read(&path).unwrap();
        let p = engine::read(&path, None).unwrap_or_else(|e| panic!("seed {nama}: {e}"));
        assert_eq!(std::fs::read(&path).unwrap(), sebelum, "seed {nama} tidak berubah");
        assert_eq!(p.resources.len(), n_res, "{nama}: jumlah HSD");
        assert_eq!(
            p.resources.iter().filter(|r| r.price == 0.).count(),
            n_nol,
            "{nama}: HSD nol"
        );
        assert_eq!(p.analyses.len(), n_ana, "{nama}: jumlah AHSP");
        let harga: HashMap<&str, f64> =
            p.resources.iter().map(|r| (r.code.as_str(), r.price)).collect();
        let mut terdampak = 0usize;
        let mut parsial = 0usize;
        for a in &p.analyses {
            let aktif: Vec<f64> = a
                .components
                .iter()
                .filter(|c| c.coef > 0.)
                .map(|c| harga.get(c.code.as_str()).copied().unwrap_or(f64::NAN))
                .collect();
            let ada_nol = aktif.iter().any(|v| *v == 0.);
            let ada_pos = aktif.iter().any(|v| *v > 0.);
            assert!(
                aktif.iter().all(|v| v.is_finite()),
                "{nama}/{}: komponen tanpa HSD tidak boleh diasumsikan",
                a.code
            );
            if ada_nol {
                terdampak += 1;
            }
            if ada_nol && ada_pos {
                parsial += 1;
            }
        }
        assert_eq!(terdampak, n_terdampak, "{nama}: AHSP terdampak HSD nol");
        assert_eq!(parsial, n_parsial, "{nama}: AHSP parsial");
        let kode = p
            .analyses
            .iter()
            .find(|a| a.code == "3.11.1.9")
            .expect("kode 3.11.1.9 ada");
        assert_eq!(kode.overhead, tarif, "{nama}: tarif 3.11.1.9 tidak dibetulkan diam-diam");
    }
    let referensi = engine::read(&manifest().join("studio/seed/referensi.tre3"), None).unwrap();
    assert!(
        referensi.period.to_uppercase().contains("2025"),
        "periode Margorejo harus terbaca"
    );
}

#[test]
fn audit_ekspor_pustaka_menghasilkan_berkas() {
    let p = engine::demo();
    let dir = workdir("ekspor");
    let xlsx = dir.join("demo.xlsx");
    tr_estimator::export::export(&p, &xlsx).expect("ekspor xlsx pustaka");
    let isi = std::fs::read(&xlsx).unwrap();
    assert!(isi.len() > 1000, "berkas xlsx tidak boleh kosong");
    assert_eq!(&isi[0..2], b"PK", "xlsx adalah arsip zip");
    let pdf = dir.join("ahsp.pdf");
    tr_estimator::reports::pdf_ahsp(&p, &pdf).expect("ekspor pdf AHSP pustaka");
    let isi_pdf = std::fs::read(&pdf).unwrap();
    assert!(isi_pdf.starts_with(b"%PDF"), "pdf AHSP harus berkas PDF");
    let _ = Path::new(""); // jaga import Path tetap terpakai pada semua cfg
}
