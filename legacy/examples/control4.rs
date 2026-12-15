use std::path::Path;
use tr_estimator::{control::*, engine::*, export};
fn main() -> anyhow::Result<()> {
    let mut p = read(Path::new("uji/phase3.tre3"), None)?;
    p.name = "Simulasi BIM 5D • Aula".into();
    p.code = "SIM-5D".into();
    for i in &mut p.items {
        let q = i.qty();
        i.weekly = vec![q / 3., q / 3., q / 3.];
    }
    p.freeze("Rencana awal simulasi")?;
    for j in 0..p.items.len() {
        p.record(j, 1, p.items[j].qty() / 4., "Uji M1", "Tim simulasi")?;
    }
    p.resources
        .iter_mut()
        .find(|r| r.code == "BH-01")
        .unwrap()
        .price += 4000.;
    for k in 0..p.items.len() {
        p.items[k].rap = p.hsp(&p.items[k]) * 0.8;
    }
    p.control.start = "2027-01-04".into();
    p.control.supplies.insert(
        "BH-01".into(),
        Supply {
            unit: "liter".into(),
            stock: 5.,
            ordered: 2.,
            pack: 5.,
            days: 4,
            supplier: "Pemasok simulasi".into(),
        },
    );
    p.control.cash.insert(
        1,
        Cash {
            planned: Some(7000000.),
            received: Some(6000000.),
            spent: Some(4250000.),
            proof: "SIM-001".into(),
        },
    );
    p.control.cash.insert(
        2,
        Cash {
            planned: Some(6500000.),
            ..Default::default()
        },
    );
    assert!((p.baseline_delta().unwrap() - 81000.).abs() < 1e-6);
    assert!(p.inspect().is_empty(), "{:?}", p.inspect());
    p.control.registers.insert(
        "Perubahan".into(),
        vec![[
            p.items[0].code.clone(),
            "Simulasi revisi harga cat".into(),
            "0".into(),
            "m²".into(),
            "81000".into(),
            "0 hari".into(),
            "Usulan".into(),
            "SIM-001".into(),
        ]],
    );
    p.control.registers.insert(
        "Harian".into(),
        vec![
            [
                "2027-01-04",
                "Simulasi",
                "Tim contoh",
                "Cat interior",
                "Persiapan aula",
                "Pemeriksaan bahan",
                "SIM-001",
                "Tim simulasi",
            ]
            .map(String::from),
        ],
    );
    let path = Path::new("uji/Simulasi-5D.tre3");
    if !path.exists() {
        save(path, &mut p, "Simulasi BIM 5D", true)?;
    }
    let q = read(path, None)?;
    assert_eq!(q.control, p.control);
    println!("{} {}", q.direct(), q.baseline_delta().unwrap());
    export::export(&q, Path::new("uji/Kontrol-5D.xlsx"))
}
