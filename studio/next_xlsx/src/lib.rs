//! N5 Excel desktop (lot L61): `next_export_xlsx` + `next_import_xlsx_preview`.
//!
//! - Ekspor = `tr_estimator::export::export` (salinan R17 di `../r17-reference`)
//!   apa adanya. Gerbang draf meniru persis `export_gate` di
//!   `studio/src-tauri/src/main.rs` R17: proyek kosong ditolak semua format;
//!   ada masalah -> `.xlsx`/`pdf` hanya sebagai draf terkonfirmasi sadar;
//!   format tanpa tanda DRAF jelas (`ahsp`, `print`) diblokir.
//! - Impor pratinjau = `tr_estimator::import::load` R17 (calamine): hanya
//!   nilai tersimpan yang dibaca, rumus tidak pernah dijalankan. Fungsi ini
//!   murni membaca dan tidak menulis apa pun — proyek aktif tidak tertimpa;
//!   hasil terapkan adalah keputusan pemanggil sesudah pratinjau.
//! - Tujuan ekspor yang sudah ada ditolak (tidak pernah menimpa laporan lama).

use calamine::{Reader, Sheets};
use serde::{Deserialize, Serialize};
use std::fs::File;
use std::io::BufReader;
use std::path::Path;
use tr_estimator::Project;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportReport {
    pub path: String,
    pub bytes: u64,
    pub sheets: Vec<String>,
    pub total: f64,
    pub item_count: usize,
    pub draft: bool,
    pub problem_count: usize,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewItem {
    pub code: String,
    pub name: String,
    pub unit: String,
    pub qty: f64,
    pub price: f64,
    pub amount: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewResource {
    pub code: String,
    pub name: String,
    pub unit: String,
    pub kind: String,
    pub price: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportPreview {
    pub source_path: String,
    pub project_name: String,
    pub project_code: String,
    pub item_count: usize,
    pub resource_count: usize,
    pub analysis_count: usize,
    pub total: f64,
    pub warnings: Vec<String>,
    pub items: Vec<PreviewItem>,
    pub resources: Vec<PreviewResource>,
    pub values_only: bool,
    pub formula_policy: String,
}

fn used_ahsp_count(p: &Project) -> usize {
    p.items
        .iter()
        .filter(|i| !i.analysis.is_empty() && p.analyses.iter().any(|a| a.code == i.analysis))
        .count()
}

/// Masalah ekspor = `inspect()` proyek + `warnings` tersimpan (sama
/// persis dengan `export_gate` R17 di studio/src-tauri/src/main.rs:58-59).
pub fn export_problems(p: &Project) -> Vec<String> {
    let mut problems = p.inspect();
    problems.extend(p.warnings.iter().cloned());
    problems
}

/// Gerbang ekspor Next — cermin `export_gate` R17 (studio/src-tauri/src/main.rs).
/// Status dibaca ulang dari proyek, bukan angka kiriman klien.
pub fn next_export_gate(p: &Project, kind: &str, draft_confirmed: Option<bool>) -> Result<(), String> {
    let known = matches!(kind, "xlsx" | "pdf" | "ahsp" | "print");
    if !known {
        return Err(format!("Jenis laporan tidak dikenal: {}. Ekspor dibatalkan.", kind));
    }
    if p.items.is_empty() {
        return Err(
            "Proyek belum memiliki pekerjaan. Tambahkan pekerjaan sebelum ekspor; laporan biaya kosong tidak dibuat."
                .into(),
        );
    }
    if kind == "ahsp" && used_ahsp_count(p) == 0 {
        return Err(
            "Belum ada AHSP terpakai yang terhubung ke pekerjaan. Hubungkan pekerjaan ke AHSP sebelum mengekspor PDF AHSP."
                .into(),
        );
    }
    let problems = export_problems(p);
    if !problems.is_empty() {
        let can_draft = matches!(kind, "xlsx" | "pdf");
        if can_draft {
            if draft_confirmed != Some(true) {
                return Err(format!(
                    "Masih ada {} masalah yang perlu diperiksa sebelum ekspor: {}. Ekspor draf memerlukan konfirmasi sadar.",
                    problems.len(),
                    problems.iter().take(3).cloned().collect::<Vec<_>>().join(" • ")
                ));
            }
        } else if kind == "print" {
            return Err(format!(
                "Cetak jilid tidak memuat tanda DRAF yang jelas pada lembar terpilih, jadi jalur berisiko diblokir ({} masalah). Selesaikan pemeriksaan, atau ekspor draf Excel/PDF ringkas.",
                problems.len()
            ));
        } else {
            return Err(format!(
                "PDF AHSP tidak memuat tanda DRAF yang jelas, jadi jalur berisiko diblokir ({} masalah). Selesaikan pemeriksaan sebelum mengekspor PDF AHSP.",
                problems.len()
            ));
        }
    }
    Ok(())
}

/// Ekspor `.xlsx` desktop = `export::export` R17 salinan, digerbang draf.
/// Tujuan wajib berekstensi `.xlsx`, foldernya ada, dan belum ada berkasnya.
pub fn next_export_xlsx(
    p: &Project,
    dest: &Path,
    draft_confirmed: Option<bool>,
) -> Result<ExportReport, String> {
    next_export_gate(p, "xlsx", draft_confirmed)?;
    let ext_ok = dest
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("xlsx"));
    if !ext_ok {
        return Err(format!(
            "Tujuan ekspor harus berekstensi .xlsx: {}",
            dest.display()
        ));
    }
    if dest.exists() {
        return Err("Gunakan nama baru agar laporan lama tetap aman.".into());
    }
    if let Some(parent) = dest.parent() {
        if !parent.as_os_str().is_empty() && !parent.exists() {
            return Err(format!("Folder tujuan tidak ditemukan: {}", parent.display()));
        }
    }
    if let Err(e) = tr_estimator::export::export(p, dest) {
        let _ = std::fs::remove_file(dest);
        return Err(format!("{e:#}"));
    }
    let bytes = std::fs::metadata(dest)
        .map_err(|e| format!("Berkas ekspor tidak terbaca kembali: {e}"))?
        .len();
    let sheets = {
        let book: Sheets<BufReader<File>> = calamine::open_workbook_auto(dest)
            .map_err(|e| format!("Berkas ekspor bukan workbook yang terbaca: {e}"))?;
        book.sheet_names()
    };
    let problems = export_problems(p);
    Ok(ExportReport {
        path: dest.display().to_string(),
        bytes,
        sheets,
        total: p.total(),
        item_count: p.items.len(),
        draft: !problems.is_empty(),
        problem_count: problems.len(),
    })
}

/// Impor `.xlsx` pratinjau: `import::load` R17 baca-nilai-saja -> ringkasan
/// untuk pratinjau. Tidak menulis berkas apa pun dan tidak menerima proyek
/// aktif, sehingga tidak mungkin menimpa pekerjaan yang sedang dibuka.
pub fn next_import_xlsx_preview(path: &Path) -> Result<ImportPreview, String> {
    let ext_ok = path
        .extension()
        .is_some_and(|e| e.eq_ignore_ascii_case("xlsx"));
    if !ext_ok {
        return Err(format!(
            "Impor pratinjau Next hanya menerima berkas .xlsx: {}",
            path.display()
        ));
    }
    if !path.exists() {
        return Err(format!("Berkas tidak ditemukan: {}", path.display()));
    }
    let p = tr_estimator::import::load(path).map_err(|e| format!("{e:#}"))?;
    let idx = tr_estimator::PriceIndex::new(&p);
    let items = p
        .items
        .iter()
        .map(|i| {
            let qty = i.qty();
            let price = idx.hsp(i);
            PreviewItem {
                code: i.code.clone(),
                name: i.name.clone(),
                unit: i.unit.clone(),
                qty,
                price,
                amount: qty * price,
            }
        })
        .collect::<Vec<_>>();
    let resources = p
        .resources
        .iter()
        .map(|r| PreviewResource {
            code: r.code.clone(),
            name: r.name.clone(),
            unit: r.unit.clone(),
            kind: r.kind.clone(),
            price: r.price,
        })
        .collect::<Vec<_>>();
    Ok(ImportPreview {
        source_path: path.display().to_string(),
        project_name: p.name.clone(),
        project_code: p.code.clone(),
        item_count: p.items.len(),
        resource_count: p.resources.len(),
        analysis_count: p.analyses.len(),
        total: p.total(),
        warnings: p.warnings.clone(),
        items,
        resources,
        values_only: true,
        formula_policy:
            "nilai tersimpan saja (calamine via import::load R17; rumus tidak pernah dijalankan)"
                .into(),
    })
}
