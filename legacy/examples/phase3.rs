use std::path::Path;
use tr_estimator::{bridge::Snapshot, engine::*, mapping::*, steel::*, *};
fn main() -> anyhow::Result<()> {
    let s = Snapshot::load(Path::new("uji/revit-steel/snapshot.json"))?;
    let mut p = demo();
    p.items.clear();
    p.baselines.clear();
    p.name = "Uji pemetaan dan pembesian Revit".into();
    p.address = "Model uji sementara · bukan proyek konstruksi".into();
    let rules = defaults(&s);
    let mut rows = propose(&p, &s, &rules)?;
    assert!(p.items.is_empty());
    for c in &mut rows {
        println!("{} {} {}", c.template.name, c.quantity, c.unit);
        if c.template.name.starts_with("Cat interior") {
            c.selected = true;
            c.template.analysis = "CAT-01".into();
        }
        if c.template.method == "form2" {
            c.selected = true;
            c.price = 100000.;
        }
        if c.selected {
            p.templates.push(c.template.clone());
        }
    }
    let mut q = apply(&p, &s, &rows)?;
    assert_eq!(q.items.len(), 2);
    assert!(apply(&q, &s, &rows).is_err());
    for i in &mut q.items {
        for y in &mut i.readings {
            if y.pending() {
                y.choice = 1;
            }
        }
    }
    assert!(
        (q.items
            .iter()
            .find(|i| i.analysis == "CAT-01")
            .unwrap()
            .qty()
            - 81.)
            .abs()
            < 0.0001
    );
    assert!(
        (q.items
            .iter()
            .find(|i| i.analysis.is_empty())
            .unwrap()
            .qty()
            - 168.)
            .abs()
            < 0.0001
    );
    let row = s.rows.iter().find(|r| r.bar.is_some()).unwrap();
    let profile = Profile::default();
    q.profiles.push(profile.clone());
    let bars = Batch::from_row(row, &profile)?;
    assert_eq!(bars[0].diameter, 12.7);
    assert!((bars[0].length() - 4.).abs() < 1e-6);
    assign(&mut q, None, bars.clone(), "Besi aktual uji", "", 15000.)?;
    assert!(assign(&mut q, None, bars, "Sumber sama", "", 15000.).is_err());
    assign(
        &mut q,
        None,
        vec![Batch {
            mark: "U-02".into(),
            shape: "L · ilustrasi".into(),
            count: 6,
            diameter: 10.,
            segments: vec![1.2, 2.8],
            profile: Profile {
                name: "Profil simulasi".into(),
                extra: 5.,
                ..Default::default()
            },
            ..Default::default()
        }],
        "Besi parametrik uji",
        "",
        14000.,
    )?;
    assert_eq!(s.sync(&mut q)?, 0);
    let mut old = q.clone();
    let mut removed = s.clone();
    removed.rows.retain(|x| x.bar.is_none());
    removed.sync(&mut old)?;
    assert!(old.items[2].bars[0].stale);
    println!("Total {} / {:?}", q.total(), q.inspect());
    let path = Path::new("uji/phase3.tre3");
    if !path.exists() {
        save(path, &mut q, "Simulasi pemetaan dan BBS", true)?;
        assert_eq!(read(path, None)?, q);
    }
    export::export(&q, Path::new("uji/phase3.xlsx"))
}
