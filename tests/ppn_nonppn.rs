use tr_estimator::{Analysis, Component, Item, Project, Resource};

fn item(id: &str, price: f64, qty: f64, source: &str) -> Item {
    Item {
        id: id.into(),
        code: id.into(),
        name: format!("Item {id}"),
        unit: "LS".into(),
        price,
        source: source.into(),
        override_qty: Some(qty),
        ..Default::default()
    }
}

/// Dua wilayah × PLN Rp364.330.000 (bebas PPN) + satu pekerjaan kena pajak Rp100.000.000.
fn dua_wilayah(token: bool) -> Project {
    let tag = if token { " [NONPPN]" } else { "" };
    Project {
        tax: 11.,
        items: vec![
            item("PLN-A", 364_330_000., 1., &format!("PLN wilayah A{tag}")),
            item("PLN-B", 364_330_000., 1., &format!("PLN wilayah B{tag} sel 12")),
            item("UMUM", 100_000_000., 1., "Harga umum"),
        ],
        ..Default::default()
    }
}

#[test]
fn dua_wilayah_pln_dikecualikan_selisih_80152600() {
    let p = dua_wilayah(true);
    assert_eq!(p.ppn_excluded(), 728_660_000.);
    // Tanpa pengecualian: pajak 11% × 828.660.000 = 91.152.600; total 919.812.600.
    // Dengan pengecualian: pajak 11% × 100.000.000 = 11.000.000; total 839.660.000.
    let bulat = |x: f64| (x * 100.).round() / 100.;
    assert_eq!(bulat(p.total()), 839_660_000.);
    assert_eq!(11_000_000. + 80_152_600., 91_152_600.);
    assert_eq!(bulat(919_812_600. - p.total()), 80_152_600.);
    // Biaya langsung tetap memuat PLN (tidak hilang dari direct).
    assert_eq!(p.direct(), 828_660_000.);
}

#[test]
fn tanpa_token_perilaku_lama_pajak_global() {
    let p = dua_wilayah(false);
    assert_eq!(p.ppn_excluded(), 0.);
    assert_eq!(p.tax_base(), p.direct());
    assert_eq!((p.total() * 100.).round() / 100., 919_812_600.);
}

#[test]
fn input_nol_tetap_nol() {
    let mut p = Project { tax: 11., ..Default::default() };
    assert_eq!(p.ppn_excluded(), 0.);
    assert_eq!(p.total(), 0.);
    p.items.push(item("PLN", 364_330_000., 0., "PLN [NONPPN]"));
    assert_eq!(p.ppn_excluded(), 0.);
    assert_eq!(p.total(), 0.);
    p.items[0].price = 0.;
    assert_eq!(p.total(), 0.);
}

#[test]
fn batas_token_persis_nonppn() {
    let kasus: &[(&str, bool)] = &[
        ("PLN [NONPPN]", true),
        ("[NONPPN]", true),
        ("sel 12 [NONPPN] revisi", true),
        ("revisi:[NONPPN].", true),
        ("[NONPPNX]", false),
        ("x[NONPPN]", false),
        ("PLN[NONPPN]", false),
        ("[NONPPN]2", false),
        ("[NONPPN]_x", false),
        ("[nonppn]", false),
        ("NONPPN tanpa kurung", false),
    ];
    for (id, (source, harus)) in kasus.iter().enumerate() {
        let mut p = Project::default();
        p.items.push(item(&format!("I{id}"), 1000., 2., source));
        assert_eq!(p.ppn_excluded() > 0., *harus, "source={source:?}");
        if *harus {
            assert_eq!(p.ppn_excluded(), 2000.);
        }
    }
}

#[test]
fn pengecualian_memakai_hsp_analisis() {
    let mut p = Project {
        tax: 11.,
        resources: vec![Resource { code: "R".into(), price: 500., ..Default::default() }],
        analyses: vec![Analysis {
            code: "A1".into(),
            components: vec![Component { code: "R".into(), coef: 2., ..Default::default() }],
            ..Default::default()
        }],
        ..Default::default()
    };
    let mut it = item("A", 0., 3., "AHSP PLN [NONPPN]");
    it.analysis = "A1".into();
    p.items.push(it);
    assert_eq!(p.hsp(&p.items[0]), 1000.);
    assert_eq!(p.ppn_excluded(), 3000.);
}

#[test]
fn pembulatan_akhir_tetap_setelah_pengecualian() {
    // Subtotal 365.330.000 (PLN tetap di biaya), dasar pajak 1.000.000,
    // pajak 11% = 110.000, total 365.440.000 -> bulat 365.440.000 per 1.000.
    let mut p = Project {
        tax: 11.,
        rounding: 1000.,
        items: vec![
            item("PLN", 364_330_000., 1., "PLN [NONPPN]"),
            item("UMUM", 1_000_000., 1., "umum"),
        ],
        ..Default::default()
    };
    assert_eq!(p.total(), 365_440_000.);
    p.round_down = true;
    assert_eq!(p.total(), 365_440_000.);
    // Pembulatan naik: total mentah 1.370.369,37 -> 1.370.000 (terdekat 1.000) tanpa token.
    let q = Project {
        tax: 11.,
        rounding: 1000.,
        items: vec![item("U", 1_234_567., 1., "umum")],
        ..Default::default()
    };
    assert_eq!(q.total(), 1_370_000.);
}
