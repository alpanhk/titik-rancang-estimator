//! Verifikasi temporer R5 A2-Final: impor workbook Lampung lewat jalur
//! produksi `import::load`, lalu keluarkan JSON ringkas (item + total
//! mesin Rust) ke berkas temp untuk dibaca tes integrasi JS.
//! Pemakaian:
//!   cargo run --offline --locked --example a2_verify_wbs -- <input.xlsx> <output.json>
//! Argumen opsional; bila kosong urutannya: env LAMPUNG_XLSX / A2_VERIFY_OUT,
//! lalu ../fixtures/lampung.xlsx dan lampung-verify.json relatif terhadap root
//! crate. Tidak menulis proyek asli; path privat tidak ditanam di sumber.

use anyhow::Result;
use std::path::Path;

fn main() -> Result<()> {
    let args: Vec<String> = std::env::args().collect();
    let input = args
        .get(1)
        .cloned()
        .or_else(|| std::env::var("LAMPUNG_XLSX").ok())
        .unwrap_or_else(|| {
            Path::new(env!("CARGO_MANIFEST_DIR"))
                .join("../fixtures/lampung.xlsx")
                .to_string_lossy()
                .into_owned()
        });
    let output = args
        .get(2)
        .cloned()
        .or_else(|| std::env::var("A2_VERIFY_OUT").ok())
        .unwrap_or_else(|| {
            Path::new(env!("CARGO_MANIFEST_DIR"))
                .join("lampung-verify.json")
                .to_string_lossy()
                .into_owned()
        });
    let p = tr_estimator::import::load(Path::new(&input))?;
    let items: Vec<_> = p
        .items
        .iter()
        .map(|i| {
            let qty = i.qty();
            serde_json::json!({
                "id": i.id,
                "code": i.code,
                "name": i.name,
                "group": i.group,
                "unit": i.unit,
                "source": i.source,
                "analysis": i.analysis,
                "price": i.price,
                "qty": qty,
                "amount": p.hsp(i) * qty,
                "details": i.details.iter().map(|d| serde_json::json!({
                    "qty": d.qty, "location": d.location, "note": d.note
                })).collect::<Vec<_>>(),
                "readings": i.readings.len(),
            })
        })
        .collect();
    let v = serde_json::json!({
        "itemCount": p.items.len(),
        "items": items,
        "direct": p.direct(),
        "ppnExcluded": p.ppn_excluded(),
        "taxBase": p.tax_base(),
        "total": p.total(),
        "fin": {
            "profit": p.profit, "overhead": p.overhead, "smkk": p.smkk,
            "tax": p.tax, "rounding": p.rounding, "roundDown": p.round_down,
        },
        "warnings": p.warnings,
    });
    let out_path = Path::new(&output);
    if let Some(parent) = out_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    std::fs::write(out_path, serde_json::to_string_pretty(&v)?)?;
    println!(
        "items={} direct={} excluded={} taxBase={} total={}",
        p.items.len(),
        p.direct(),
        p.ppn_excluded(),
        p.tax_base(),
        p.total()
    );
    Ok(())
}
