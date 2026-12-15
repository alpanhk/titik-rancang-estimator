use tr_estimator::{bridge::Snapshot, engine::*, *};
fn main() -> anyhow::Result<()> {
    let s = Snapshot::load(std::path::Path::new("uji/revit-bim/snapshot.json"))?;
    let mut p = demo();
    p.baselines.clear();
    p.name = "UJI PENGUKURAN DINDING REVIT".into();
    p.address = "Simulasi geometri · Revit 2027".into();
    p.items.remove(0);
    let i = &mut p.items[0];
    i.readings.clear();
    i.details[0].note = "2*1 = 2 · Tambahan manual".into();
    i.rules.push(Rule::from(
        s.rows.iter().find(|r| r.method == "area").unwrap(),
    ));
    let mut second = i.clone();
    second.id = id();
    second.code = "2.2".into();
    second.name = "Pengecatan sisi luar terpilih".into();
    second.rules.clear();
    second.details.clear();
    p.items.push(second);
    let ids = s
        .rows
        .iter()
        .enumerate()
        .filter(|(_, r)| r.method == "exterior")
        .map(|(j, _)| j)
        .take(2)
        .collect::<Vec<_>>();
    s.attach(&mut p, 1, &ids)?;
    assert!(p.items[0].readings.iter().any(|r| r.pending()));
    for r in &mut p.items[0].readings {
        if r.pending() {
            r.choice = 1;
        }
    }
    assert!((p.items[0].qty() - 83.).abs() < 1e-6);
    p.items[0].weekly = vec![40., 43.];
    p.items[1].weekly = vec![28., 28.];
    assert!((p.items[1].qty() - 56.).abs() < 1e-6);
    let demo = std::path::Path::new("uji/Contoh-Revit.tre3");
    if !demo.exists() {
        save(demo, &mut p, "Uji geometri tiga dinding", true)?;
        let q = read(demo, None)?;
        assert_eq!(q.items, p.items);
    }
    export::export(&p, std::path::Path::new("uji/Uji-Dinding.xlsx"))?;
    Ok(())
}
