use crate::*;
use anyhow::{Context, Result, ensure};
use std::{collections::HashMap, fs, path::Path};
#[derive(Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct Snapshot {
    pub schema: u8,
    pub model_id: String,
    pub title: String,
    pub path: String,
    pub scope: String,
    pub modified: bool,
    pub stale: bool,
    pub timestamp: String,
    pub warnings: Vec<String>,
    pub rows: Vec<Row>,
}
#[derive(Deserialize, Clone, Default, Debug)]
#[serde(default)]
pub struct Row {
    pub tags: std::collections::BTreeMap<String, String>,
    pub bar: Option<steel::Data>,
    pub phase: String,
    pub cost_code: String,
    pub key: String,
    pub uid: String,
    pub link: String,
    pub category: String,
    pub family: String,
    pub type_name: String,
    pub level: String,
    pub material: String,
    pub method: String,
    pub unit: String,
    pub quantity: Option<f64>,
    pub basis: String,
    pub element_id: String,
    pub zone: String,
    pub dimensions: Option<[f64; 3]>,
    pub edges: Option<Vec<[f64; 6]>>,
    pub stale: bool,
}
impl Row {
    pub fn reading(&self) -> Reading {
        Reading {
            rule: Some(Box::new(Rule::from(self))),
            thickness_mm: 0.,
            key: self.key.clone(),
            uid: self.uid.clone(),
            element_id: self.element_id.clone(),
            link: self.link.clone(),
            zone: self.zone.clone(),
            family: self.family.clone(),
            method: self.method.clone(),
            dimensions: self.dimensions.filter(|d| {
                d.iter().all(|v| v.is_finite() && *v >= 0.)
                    && d.iter().filter(|v| **v > 0.).count()
                        == match self.unit.as_str() {
                            "m²" => 2,
                            "m³" => 3,
                            _ => 4,
                        }
            }),
            choice: 0,
            edges: vec![],

            label: [
                self.category.as_str(),
                self.type_name.as_str(),
                self.material.as_str(),
                match self.method.as_str() {
                    "form2" | "form3" | "form4" | "soffit" => "Bekisting bruto",
                    "area" if self.category == "Dinding" => "Sisi dalam",
                    "area" => "Luas",
                    "exterior" => "Sisi luar",
                    "length" => "Panjang",
                    "volume" => "Volume",
                    "material_area" => "Luas lapisan",
                    "material_volume" => "Volume bahan",
                    "count" => "Jumlah",
                    "weight" => "Berat",
                    _ => &self.method,
                },
            ]
            .into_iter()
            .filter(|v| !v.is_empty())
            .collect::<Vec<_>>()
            .join(" · "),
            level: self.level.clone(),
            unit: self.unit.clone(),
            qty: self.quantity.unwrap_or_default(),
            source: format!("{} · {}", self.uid, self.basis),
            stale: self.stale || self.quantity.is_none(),
        }
    }
    pub fn matches(&self, filter: &str) -> bool {
        filter.is_empty()
            || self
                .tags
                .iter()
                .any(|(k, v)| format!("{k} {v}").to_lowercase().contains(filter))
            || format!(
                "{} {} {} {} {} {} {} {} {}",
                self.category,
                self.family,
                self.type_name,
                self.material,
                self.level,
                self.method,
                self.link,
                self.unit,
                self.uid
            )
            .to_lowercase()
            .contains(filter)
    }
}
impl Row {
    pub fn layer(&self, mm: f64) -> Reading {
        let mut r = self.reading();
        if mm > 0. {
            r.thickness_mm = mm;
            r.unit = "m³".into();
            r.dimensions = None;
            r.label = format!(
                "{} · {} m² × {} mm ÷ 1000",
                r.label,
                engine::fmt(r.qty),
                engine::fmt(mm)
            );
            r.source = format!(
                "{} · {} m² × {} mm ÷ 1000",
                r.source,
                engine::fmt(r.qty),
                engine::fmt(mm)
            );
            r.qty *= mm / 1000.;
        }
        r
    }
}
impl Snapshot {
    pub fn load(path: &Path) -> Result<Self> {
        let mut s: Self = serde_json::from_reader(std::io::BufReader::new(fs::File::open(path)?))?;
        ensure!(
            s.schema == 1 && !s.model_id.is_empty(),
            "Versi data Revit tidak dikenal"
        );
        s.derive();
        let mut ids = std::collections::HashSet::new();
        ensure!(
            s.rows
                .iter()
                .all(|r| !r.key.is_empty() && ids.insert(&r.key)),
            "Identitas sumber ganda"
        );
        Ok(s)
    }
    pub fn check(&self, p: &Project) -> Result<()> {
        ensure!(
            p.model.is_empty() || self.model_id == p.model,
            "Model berbeda. Pilih proyek estimasi terkait."
        );
        ensure!(
            p.model_path.is_empty() || p.model_path == self.path,
            "Lokasi RVT berubah. Periksa model dan tautkan ulang."
        );
        Ok(())
    }
    pub fn request(&self, path: &Path, highlight: Option<&str>) -> Result<()> {
        let dest = path.with_file_name(if highlight.is_some() {
            "highlight.json"
        } else {
            "refresh.json"
        });
        let tmp = dest.with_extension("tmp");
        fs::write(
            &tmp,
            serde_json::to_vec(
                &serde_json::json!({"key":highlight.unwrap_or_default(),"model_id":self.model_id}),
            )?,
        )?;
        fs::rename(tmp, dest)?;
        Ok(())
    }
    pub fn sync(&self, p: &mut Project) -> Result<usize> {
        self.check(p)?;
        let lookup: HashMap<_, _> = self.rows.iter().map(|r| (&r.key, r)).collect();
        let materials = self.material_index();
        let mut changed = 0;
        let shapes: HashMap<_, _> = self
            .rows
            .iter()
            .filter_map(|r| r.edges.as_ref().map(|e| ((&r.link, &r.uid), e)))
            .collect();
        for i in &mut p.items {
            if let Some(first) = i.bars.first().filter(|b| !b.key.is_empty()) {
                let stale = self.stale
                    || lookup
                        .get(&first.key)
                        .and_then(|r| steel::Batch::from_row(r, &first.profile).ok())
                        .is_none_or(|new| {
                            let mut old = i.bars.clone();
                            for b in &mut old {
                                b.stale = false;
                            }
                            new != old
                        });
                for bar in &mut i.bars {
                    if stale != bar.stale {
                        bar.stale = stale;
                        changed += 1;
                    }
                }
            }
            if !self.stale && !i.rules.is_empty() {
                let mut seen: std::collections::HashSet<_> =
                    i.readings.iter().map(|r| r.key.clone()).collect();
                for row in self.rows.iter().filter(|r| {
                    !r.stale
                        && r.quantity.is_some()
                        && r.unit == i.unit
                        && i.rules.iter().any(|rule| rule.accepts(r))
                }) {
                    if seen.insert(row.key.clone()) {
                        i.readings.push(row.reading());
                        changed += 1;
                    }
                }
            }
            for r in &mut i.readings {
                if r.key == "demo" {
                    continue;
                }
                let mut next = r.clone();
                if let Some(row) = lookup.get(&r.key).filter(|x| {
                    (if r.thickness_mm > 0. {
                        mapping::same(&x.unit, "m²") && mapping::same(&i.unit, "m³")
                    } else {
                        mapping::same(&x.unit, &i.unit)
                    }) && !x.stale
                        && x.quantity.is_some()
                        && r.rule.as_ref().is_none_or(|rule| {
                            rule.accepts(x) && x.matches_material(&rule.material_filter, &materials)
                        })
                }) {
                    next = row.layer(r.thickness_mm);
                    next.rule = r.rule.clone();
                    next.unit = i.unit.clone();
                    if next.qty == r.qty && next.dimensions == r.dimensions {
                        next.choice = r.choice;
                    }
                    if let Some(e) = shapes.get(&(&row.link, &row.uid)) {
                        next.edges = (*e).clone();
                    }
                } else {
                    next.stale = true
                }
                next.stale |= self.stale;
                if next != *r {
                    *r = next;
                    changed += 1;
                }
            }
            ensure!(
                i.qty() >= 0.,
                "Volume {} negatif. Tinjau koreksi sebelum sinkron.",
                i.code
            );
        }
        p.model = self.model_id.clone();
        p.model_path = self.path.clone();
        p.last_sync = self.timestamp.clone();
        Ok(changed)
    }
    pub fn attach(&self, p: &mut Project, idx: usize, rows: &[usize]) -> Result<()> {
        self.check(p)?;
        ensure!(
            !self.stale && !rows.is_empty(),
            "Sumber kosong atau tidak mutakhir"
        );
        let i = p.items.get_mut(idx).context("Pilih pekerjaan")?;
        ensure!(i.bars.is_empty(), "Kelola pekerjaan BBS melalui Pembesian");
        let mut used: std::collections::HashSet<String> =
            i.readings.iter().map(|r| r.key.clone()).collect();
        let mut add = vec![];
        for n in rows {
            let r = self.rows.get(*n).context("Baca ulang sumber")?.reading();
            ensure!(
                i.unit == r.unit && !r.stale,
                "Satuan berbeda atau data lama"
            );
            if used.insert(r.key.clone()) {
                add.push(r);
            }
        }
        ensure!(!add.is_empty(), "Semua sumber sudah terpetakan");
        i.readings.extend(add);
        self.sync(p)?;
        Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn sync_once() {
        let mut p = engine::demo();
        p.items[1].readings.clear();
        let mut s = Snapshot {
            model_id: "A".into(),
            rows: vec![Row {
                key: "wall".into(),
                unit: "m²".into(),
                quantity: Some(28.),
                ..Default::default()
            }],
            ..Default::default()
        };
        s.attach(&mut p, 1, &[0]).unwrap();
        assert_eq!(s.sync(&mut p).unwrap(), 0);
        assert_eq!(p.total(), 2250000.);
        assert!(s.attach(&mut p, 1, &[0]).is_err());
        s.rows[0].quantity = Some(34.);
        s.sync(&mut p).unwrap();
        assert_eq!(p.total(), 2550000.);
        s.rows.clear();
        s.sync(&mut p).unwrap();
        assert!(p.items[1].readings[0].stale);
        assert_eq!(p.total(), 2550000.);
        s.model_id = "B".into();
        assert!(s.sync(&mut p).is_err());
    }
}
