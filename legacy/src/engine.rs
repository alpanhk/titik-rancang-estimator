use crate::*;
use anyhow::{Context, Result, bail, ensure};
use rusqlite::{Connection, OpenFlags, params};
use std::{
    collections::{HashMap, HashSet},
    path::Path,
};
pub fn id() -> String {
    uuid::Uuid::new_v4().to_string()
}
pub fn today() -> String {
    chrono::Local::now().format("%Y-%m-%d").to_string()
}
pub fn stamp() -> String {
    chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string()
}
pub fn num(s: &str) -> Result<f64> {
    let s = s.trim();
    let v = s.strip_prefix('-').unwrap_or(s);
    let (int, frac) = v.split_once(',').unwrap_or((v, ""));
    let digits = |x: &str| !x.is_empty() && x.bytes().all(|c| c.is_ascii_digit());
    ensure!(
        digits(int) && (!s.contains(',') || digits(frac)),
        "Gunakan koma desimal tanpa pemisah ribuan, misalnya 150000 atau 0,25. Masukan: {s}"
    );
    let n: f64 = s.replace(',', ".").parse()?;
    ensure!(n.is_finite() && n.abs() <= 1e15, "Angka terlalu besar");
    Ok(n)
}
pub fn raw(n: f64) -> String {
    n.to_string().replace('.', ",")
}
pub fn fmt(n: f64) -> String {
    let mut s = format!("{:.4}", n.abs());
    while s.ends_with('0') {
        s.pop();
    }
    if s.ends_with('.') {
        s.pop();
    }
    let (a, b) = s.split_once('.').unwrap_or((&s, ""));
    let mut t = String::new();
    if n < 0. {
        t.push('-');
    }
    for (i, c) in a.chars().enumerate() {
        if i > 0 && (a.len() - i) % 3 == 0 {
            t.push('.');
        }
        t.push(c);
    }
    if !b.is_empty() {
        t.push(',');
        t.push_str(b);
    }
    t
}
pub fn rp(n: f64) -> String {
    format!("Rp {}", fmt((n * 100.).round() / 100.))
}
pub fn demo() -> Project {
    let mut p = Project {
        name: "Simulasi pengecatan aula".into(),
        code: "DEMO-01".into(),
        address: "Contoh pengukuran • 10 × 3 m, bukaan 1 × 2 m".into(),
        period: "Simulasi".into(),
        profile: "Konsultan".into(),
        date: today(),
        reviewer: "Tim simulasi".into(),
        ..Default::default()
    };
    for (code, name, unit, price, kind) in [
        ("TK-01", "Pekerja", "OH", 150000., "Upah"),
        ("BH-01", "Cat interior", "liter", 140000., "Bahan"),
    ] {
        p.resources.push(Resource {
            code: code.into(),
            name: name.into(),
            unit: unit.into(),
            kind: kind.into(),
            price,
            source: "Simulasi".into(),
        });
    }
    p.analyses.push(Analysis {
        code: "CAT-01".into(),
        name: "Cat interior satu sisi".into(),
        unit: "m²".into(),
        group: "Finishing".into(),
        components: vec![
            Component {
                code: "TK-01".into(),
                coef: 0.1,
                divisor: 1.,
            },
            Component {
                code: "BH-01".into(),
                coef: 0.25,
                divisor: 1.,
            },
        ],
        source: "Simulasi".into(),
        ..Default::default()
    });
    p.items.push(Item {
        id: id(),
        name: "Mobilisasi".into(),
        group: "Persiapan".into(),
        code: "1.1".into(),
        unit: "LS".into(),
        price: 750000.,
        source: "Simulasi".into(),
        weekly: vec![1., 0.],
        details: vec![Detail {
            qty: 1.,
            note: "Satu paket".into(),
            ..Default::default()
        }],
        ..Default::default()
    });
    p.items.push(Item {
        id: id(),
        name: "Pengecatan dinding".into(),
        group: "Finishing".into(),
        code: "2.1".into(),
        unit: "m²".into(),
        analysis: "CAT-01".into(),
        source: "Simulasi".into(),
        weekly: vec![15., 15.],
        details: vec![Detail {
            qty: 2.,
            location: "Koridor".into(),
            note: "Tambahan manual".into(),
        }],
        readings: vec![Reading {
            key: "demo".into(),
            qty: 28.,
            unit: "m²".into(),
            label: "Dinding contoh".into(),
            source: "Simulasi (10 × 3) - (1 × 2)".into(),
            ..Default::default()
        }],
        ..Default::default()
    });
    p.freeze("Rencana awal").unwrap();
    for (i, qty) in [(0, 1.), (1, 12.)] {
        p.record(i, 1, qty, "Simulasi", "Tim simulasi").unwrap();
    }
    p
}
impl Project {
    pub fn inspect(&self) -> Vec<String> {
        let mut e = vec![];
        let mut unique = HashSet::new();
        if self.name.trim().is_empty() || self.address.trim().is_empty() {
            e.push("Lengkapi nama dan alamat proyek".into());
        }
        if self.items.is_empty() {
            e.push("Belum ada pekerjaan".into());
        }
        if [self.overhead, self.profit, self.tax]
            .iter()
            .any(|x| !(0.0..=100.).contains(x))
            || self.smkk < 0.
            || self.rounding < 0.
        {
            e.push("Profil biaya tidak valid".into());
        }
        let prices: HashMap<_, _> = self.resources.iter().map(|r| (&r.code, r)).collect();
        let analyses: HashMap<_, _> = self.analyses.iter().map(|a| (&a.code, a)).collect();
        if prices.len() != self.resources.len() || analyses.len() != self.analyses.len() {
            e.push("Kode pustaka ganda".into());
        }
        let mut ids = HashSet::new();
        for i in &self.items {
            let mut err = |s: &str| e.push(format!("{} · {}: {}", i.code, i.name, s));
            if !unique.insert(i.code.trim().to_uppercase()) || !ids.insert(&i.id) || i.id.is_empty()
            {
                err("Identitas pekerjaan ganda atau kosong");
            }
            if i.name.trim().is_empty() || i.unit.trim().is_empty() || i.code.trim().is_empty() {
                err("Kode, uraian atau satuan kosong");
            }
            if i.qty() <= 0. || !i.qty().is_finite() {
                err("Volume harus positif");
            }
            if i.override_qty.is_some() && i.reason.trim().is_empty() {
                err("Alasan penggantian belum ada");
            }
            if !i.bars.is_empty()
                && (i.bars.iter().any(|b| b.check().is_err())
                    || (i.qty() - i.bars.iter().map(steel::Batch::mass).sum::<f64>()).abs() > 1e-6)
            {
                err("Periksa BBS dan perubahan tulangan Revit");
            }
            let mut keys = HashSet::new();
            for r in &i.readings {
                if r.pending() {
                    err(
                        "Selisih dimensi dan model. Pilih Revit atau dimensi dalam editor pekerjaan.",
                    );
                }
                if r.stale || r.unit != i.unit || !keys.insert(&r.key) {
                    err("Sumber tidak mutakhir, ganda atau berbeda satuan");
                    break;
                }
            }
            if i.analysis.is_empty() {
                if i.price <= 0. || i.source.trim().is_empty() {
                    err("Lengkapi harga langsung dan sumber");
                }
            } else if let Some(a) = analyses.get(&i.analysis) {
                if !mapping::same(&a.unit, &i.unit) {
                    err("Satuan AHSP berbeda dari pekerjaan");
                }
                if !(0.0..=100.).contains(&self.analysis_rate(a)) {
                    err("Periksa biaya umum dan keuntungan AHSP di luar 0–100%");
                }
                if a.components.is_empty()
                    || a.components.iter().any(|c| {
                        c.coef < 0.
                            || c.divisor < 0.
                            || prices
                                .get(&c.code)
                                .is_none_or(|r| r.price <= 0. || r.source.trim().is_empty())
                    })
                    || self.hsp(i) <= 0.
                {
                    err("Telusuri koefisien, HSD nol atau sumber biaya");
                }
            } else {
                err("Analisis tidak ditemukan");
            }
            if !i.weekly.is_empty()
                && ((i.weekly.iter().sum::<f64>() - i.qty()).abs() > 1e-6
                    || i.weekly.iter().any(|v| *v < 0.))
            {
                err("Alokasi minggu berbeda dari volume");
            }
        }
        e
    }
    pub fn freeze(&mut self, label: &str) -> Result<()> {
        let issues = self.inspect();
        ensure!(issues.is_empty(), "{}", issues.join(" • "));
        ensure!(
            !self.reviewer.trim().is_empty() && !label.trim().is_empty(),
            "Isi nama baseline dan pemeriksa proyek"
        );
        ensure!(
            self.direct() > 0. && self.items.iter().all(|i| !i.weekly.is_empty()),
            "Lengkapi jadwal tiap item terlebih dahulu"
        );
        let items = self
            .items
            .iter()
            .map(|i| Fixed {
                id: i.id.clone(),
                code: i.code.clone(),
                name: i.name.clone(),
                unit: i.unit.clone(),
                qty: i.qty(),
                hsp: self.hsp(i),
                weekly: i.weekly.clone(),
            })
            .collect();
        self.baselines.push(Baseline {
            name: label.into(),
            date: stamp(),
            items,
            progress: vec![],
        });
        Ok(())
    }
    pub fn record(
        &mut self,
        index: usize,
        week: usize,
        qty: f64,
        note: &str,
        reviewer: &str,
    ) -> Result<()> {
        let b = self
            .baselines
            .last_mut()
            .context("Simpan baseline dahulu")?;
        let i = b.items.get(index).context("Pilih pekerjaan")?;
        ensure!(
            (1..=520).contains(&week)
                && qty >= 0.
                && !note.trim().is_empty()
                && !reviewer.trim().is_empty(),
            "Isi minggu 1-520, volume, bukti dan pemeriksa"
        );
        ensure!(
            !b.progress.iter().any(|p| p.id == i.id && p.week == week),
            "Opname minggu ini sudah tersimpan"
        );
        ensure!(
            b.progress
                .iter()
                .filter(|p| p.id == i.id)
                .map(|p| p.qty)
                .sum::<f64>()
                + qty
                <= i.qty + 1e-7,
            "Melebihi kuantitas baseline"
        );
        b.progress.push(Progress {
            id: i.id.clone(),
            week,
            qty,
            note: note.into(),
            reviewer: reviewer.into(),
        });
        Ok(())
    }
}
pub fn curve(b: &Baseline) -> Vec<(usize, f64, Option<f64>, f64)> {
    let n = b
        .items
        .iter()
        .map(|i| i.weekly.len())
        .chain(b.progress.iter().map(|p| p.week))
        .max()
        .unwrap_or(0);
    let total = b.items.iter().map(|i| i.qty * i.hsp).sum::<f64>();
    if total <= 0. {
        return vec![];
    }
    let mut plan = vec![0.; n];
    let mut act = vec![None; n];
    let prices: HashMap<_, _> = b.items.iter().map(|i| (&i.id, i.hsp)).collect();
    for i in &b.items {
        for (k, q) in i.weekly.iter().enumerate() {
            plan[k] += q * i.hsp;
        }
    }
    for p in &b.progress {
        if p.week > 0 {
            *act[p.week - 1].get_or_insert(0.) += p.qty * prices.get(&p.id).unwrap_or(&0.);
        }
    }
    let (mut s, mut t) = (0., 0.);
    (0..n)
        .map(|k| {
            s += plan[k];
            t += act[k].unwrap_or(0.);
            (k + 1, s * 100. / total, act[k].map(|_| t * 100. / total), t)
        })
        .collect()
}
pub fn read(path: &Path, rev: Option<u64>) -> Result<Project> {
    let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    let (v, json): (u64, String) = db.query_row(
        "SELECT id,body FROM versions WHERE id=coalesce(?1,(SELECT max(id) FROM versions))",
        [rev],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;
    let mut p: Project = serde_json::from_str(&json)?;
    p.revision = v;
    Ok(p)
}
pub fn history(path: &Path) -> Result<Vec<(u64, String, String)>> {
    let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    let mut s = db.prepare("SELECT id,at,note FROM versions ORDER BY id DESC LIMIT 100")?;
    Ok(s.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
        .collect::<rusqlite::Result<Vec<_>>>()?)
}
// The caller holds BEGIN IMMEDIATE. A separate reader sees the last committed
// revision, including WAL pages, without backing up a live write transaction.
fn daily_backup(path: &Path) -> Result<()> {
    use rusqlite::backup::{Backup, StepResult};
    use std::fs;
    let folder = path.with_file_name("Cadangan-5D");
    let mut name = std::ffi::OsString::from(format!("{}-", today()));
    name.push(path.file_name().context("Nama proyek tidak tersedia")?);
    let dest = folder.join(name);
    fs::create_dir_all(&folder)?;
    match fs::File::create_new(&dest) {
        Ok(file) => drop(file),
        Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {
            // Never silently accept a partial backup left by a crash.
            let prior = Connection::open_with_flags(&dest, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
            prior.query_row(
                "SELECT id FROM versions ORDER BY id DESC LIMIT 1",
                [],
                |r| r.get::<_, u64>(0),
            )?;
            return Ok(());
        }
        Err(e) => return Err(e.into()),
    }
    let result = (|| -> Result<()> {
        let source = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY)?;
        let mut target = Connection::open_with_flags(&dest, OpenFlags::SQLITE_OPEN_READ_WRITE)?;
        let backup = Backup::new(&source, &mut target)?;
        ensure!(
            matches!(backup.step(-1)?, StepResult::Done),
            "Basis data sedang terkunci"
        );
        drop(backup);
        target.close().map_err(|(_, e)| e)?;
        Ok(())
    })();
    if result.is_err() {
        let _ = fs::remove_file(&dest);
    }
    result
}
pub fn save(path: &Path, p: &mut Project, note: &str, new: bool) -> Result<()> {
    if new && path.exists() {
        bail!("Gunakan nama berkas baru. Proyek lama dilindungi.");
    }
    if !new && !path.exists() {
        bail!("Berkas dipindahkan. Pilih Simpan sebagai.");
    }
    let mut db = if new {
        Connection::open(path)?
    } else {
        Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_WRITE)?
    };
    let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
    if new {
        tx.execute_batch("CREATE TABLE versions(id INTEGER PRIMARY KEY, at TEXT, note TEXT, body TEXT NOT NULL); PRAGMA user_version=3;")?;
    }
    let v: u64 = tx.query_row("SELECT coalesce(max(id),0) FROM versions", [], |r| r.get(0))?;
    ensure!(
        new || v == p.revision,
        "Ada perubahan dari sesi lain. Buka ulang atau simpan sebagai berkas baru"
    );
    let json = serde_json::to_string(p)?;
    if !new {
        let version: i64 = tx.query_row("PRAGMA user_version", [], |r| r.get(0))?;
        ensure!(
            version <= 3,
            "Versi proyek lebih baru. Perbarui aplikasi sebelum menyimpan."
        );
        daily_backup(path).map_err(|e| {
            anyhow::anyhow!(
                "Cadangan harian gagal. Proyek belum diubah. Periksa folder Cadangan-5D. {e:#}"
            )
        })?;
    }
    tx.execute(
        "INSERT INTO versions VALUES (?1,?2,?3,?4)",
        params![v + 1, stamp(), note, json],
    )?;
    tx.commit()?;
    p.revision = v + 1;
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn parser() {
        assert_eq!(num("0,25").unwrap(), 0.25);
        for s in ["0.25", "150000.00", "-", "0,1,2", "NaN"] {
            assert!(num(s).is_err());
        }
    }
    #[test]
    fn controls() {
        let mut p = demo();
        assert_eq!(p.total(), 2250000.);
        let v = curve(&p.baselines[0]);
        assert_eq!(v[0].2, Some(60.));
        assert_eq!(v[1].2, None);
        assert!(p.record(1, 1, 1., "x", "y").is_err());
        p.items[1].readings[0].qty = 34.;
        assert_eq!(p.total(), 2550000.);
        p.resources[1].price = 160000.;
        assert_eq!(p.total(), 2730000.);
        assert_eq!(curve(&p.baselines[0])[0].2, Some(60.));
        p.items[1].weekly = vec![18., 18.];
        p.analyses[0].unit = "m³".into();
        assert!(p.freeze("x").is_err());
        p.analyses[0].unit = "m²".into();
        p.resources[1].price = 0.;
        assert!(p.freeze("x").is_err());
    }
    #[test]
    fn persist() -> Result<()> {
        let mut a = demo();
        let dir = std::env::temp_dir().join(id());
        std::fs::create_dir(&dir)?;
        let path = dir.join("lama.tre3");
        let backups = dir.join("Cadangan-5D");
        save(&path, &mut a, "a", true)?;
        assert!(!backups.exists());
        Connection::open(&path)?.execute_batch("PRAGMA user_version=2;")?;
        let mut b = read(&path, None)?;
        save(&path, &mut a, "b", false)?;
        assert!(save(&path, &mut b, "c", false).is_err());
        assert_eq!(read(&path, None)?, a);
        save(&path, &mut a, "d", false)?;
        let copies = std::fs::read_dir(backups)?.collect::<std::io::Result<Vec<_>>>()?;
        assert_eq!(copies.len(), 1);
        assert_eq!(read(&copies[0].path(), None)?, b);
        std::fs::remove_dir_all(dir)?;
        Ok(())
    }

    #[test]
    fn backup_failure_and_future_schema_preserve_project() -> Result<()> {
        let dir = std::env::temp_dir().join(id());
        std::fs::create_dir(&dir)?;
        let path = dir.join("proyek.tre3");
        let mut p = demo();
        save(&path, &mut p, "awal", true)?;
        let original = p.clone();
        p.name = "edit".into();
        let blocker = dir.join("Cadangan-5D");
        std::fs::write(&blocker, "x")?;
        let err = save(&path, &mut p, "edit", false).unwrap_err();
        assert!(err.to_string().contains("Cadangan harian gagal"));
        assert_eq!(p.revision, original.revision);
        assert_eq!(read(&path, None)?, original);
        std::fs::remove_file(&blocker)?;
        Connection::open(&path)?.execute_batch("PRAGMA user_version=99;")?;
        assert!(save(&path, &mut p, "edit", false).is_err());
        assert_eq!(read(&path, None)?, original);
        assert!(!blocker.exists());
        std::fs::remove_dir_all(dir)?;
        Ok(())
    }
}
