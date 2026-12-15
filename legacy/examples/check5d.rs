use std::path::Path;
use tr_estimator::{bridge::Snapshot, engine::demo, mapping::*};
fn main() -> anyhow::Result<()> {
    let snap = Snapshot::load(Path::new("dist/Kit-5D-2027/snapshot.json"))?;
    let mut p = demo();
    p.items.clear();
    p.baselines.clear();
    for (tag, expected) in [
        ("TR_WBS=A01", 28.),
        ("TR_FinishInside=CAT-01", 58.),
        ("TR_WBS=A0", 0.),
        ("TR_Building=Gedung A", 28.),
    ] {
        let rule = Template {
            name: "Cat".into(),
            category: "Dinding".into(),
            method: "area".into(),
            tag: tag.into(),
            analysis: "CAT-01".into(),
            ..Default::default()
        };
        let mut proposals = propose(&p, &snap, &[rule])?;
        let total: f64 = proposals.iter().map(|c| c.quantity).sum();
        println!("{tag} = {total:.2} m²");
        assert!((total - expected).abs() < 1e-6);
        if expected > 0. {
            proposals[0].selected = true;
            let q = apply(&p, &snap, &proposals)?;
            assert!((q.direct() - 50000. * expected).abs() < 1e-5);
        }
    }
    Ok(())
}
