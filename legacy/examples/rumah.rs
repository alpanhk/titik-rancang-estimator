use std::path::Path;
use tr_estimator::{bridge::Snapshot, engine::*, mapping::*, *};
fn main() -> anyhow::Result<()> {
    let dir = Path::new("dist/4.0.0");
    let s = Snapshot::load(&dir.join("snapshot.json"))?;
    let mut p = demo();
    p.items.clear();
    p.baselines.clear();
    p.name = "Rumah dua lantai • Simulasi pengukuran".into();
    p.address = "Model latihan 6 × 8 m • Harga ilustrasi".into();
    p.code = "TR-LAB".into();
    let mut rows = vec![];
    for (cat, method, name, price, qty) in [
        ("Lantai", "volume", "Beton pelat simulasi", 1100000., 14.4),
        ("Dinding", "area", "Cat interior satu muka", 0., 193.5),
        ("Pipa", "length", "Pipa simulasi", 85000., 14.),
        ("Konduit", "length", "Konduit simulasi", 26000., 8.),
    ] {
        let t = Template {
            category: cat.into(),
            method: method.into(),
            name: name.into(),
            analysis: if price == 0. {
                "CAT-01".into()
            } else {
                String::new()
            },
            ..Default::default()
        };
        let mut c = propose(&p, &s, &[t.clone()])?.remove(0);
        println!("{} {} {}", name, c.quantity, c.unit);
        assert!((c.quantity - qty).abs() < 1e-5);
        p.templates.push(t);
        c.selected = true;
        c.price = price;
        rows.push(c);
    }
    let mut q = apply(&p, &s, &rows)?;
    for (k, start) in [0, 3, 1, 1].into_iter().enumerate() {
        let h = q.hsp(&q.items[k]);
        let i = &mut q.items[k];
        for r in &mut i.readings {
            if r.conflict() {
                r.choice = 1;
            }
        }
        i.rap = 0.85 * h;
        let qty = i.qty();
        i.weekly = vec![0.; 6];
        for a in start..start + 3 {
            i.weekly[a] = qty / 3.;
        }
    }
    println!("{} {:?}", q.total(), q.inspect());
    q.freeze("Simulasi enam minggu")?;
    for k in 0..4 {
        let qty = q.items[k].weekly[0] * 0.9;
        q.record(k, 1, qty, "Latihan M1", "Simulasi")?;
    }
    q.control.start = "2027-01-04".into();
    q.control.supplies.insert(
        "BH-01".into(),
        control::Supply {
            pack: 5.,
            days: 4,
            unit: "liter".into(),
            ..Default::default()
        },
    );
    let f = dir.join("Rumah-Latihan.tre3");
    if !f.exists() {
        save(&f, &mut q, "Latihan 17 elemen", true)?;
    }
    export::export(&q, &dir.join("Rumah-Latihan.xlsx"))
}
