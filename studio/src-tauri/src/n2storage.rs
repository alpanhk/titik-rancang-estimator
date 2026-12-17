//! Baca/tulis berkas proyek JSON skema 6 secara atomik dengan verifikasi SHA-256.
//! Tanpa ketergantungan Tauri agar dapat diuji unit secara langsung.
//!
//! Disiplin tulis atomik (N2 §5.3):
//! 1. Validasi ukuran, JSON sah, dan versi skema <= 6.
//! 2. Cocokkan expected_sha256 (bila dikirim frontend) sebelum menyentuh disk.
//! 3. Tulis ke berkas sementara unik SEFOLDER (`create_new(true)`).
//! 4. `write_all` lalu `sync_all` (flush/fsync) lalu tutup handle.
//! 5. Ganti atomik (`fs::rename`); bersihkan temp bila gagal.
//! 6. Baca kembali berkas target dan bandingkan SHA-256 — hanya `Ok` bila cocok persis.

use serde::Serialize;
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

/// Versi skema proyek maksimum yang didukung tahap N2.
pub const MAX_SCHEMA: u64 = 6;

/// Batas ukuran payload JSON proyek (64 MiB; cukup jauh di atas bench 25.000 item ~3,5 MB).
pub const MAX_PROJECT_BYTES: usize = 64 * 1024 * 1024;

static TMP_SEQ: AtomicU64 = AtomicU64::new(1);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReadResult {
    pub path: String,
    pub content: String,
    pub bytes: usize,
    pub sha256: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WriteResult {
    pub path: String,
    pub bytes: usize,
    pub sha256: String,
    pub saved_at_ms: u64,
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    let digest = hasher.finalize();
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(digest.len() * 2);
    for &b in digest.iter() {
        out.push(HEX[(b >> 4) as usize] as char);
        out.push(HEX[(b & 0x0f) as usize] as char);
    }
    out
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis().min(u64::MAX as u128) as u64)
        .unwrap_or(0)
}

/// Validasi defensif JSON & versi skema sebelum menulis atau mengembalikan bacaan.
pub fn validate_json_envelope(content: &str) -> Result<(), String> {
    if content.len() > MAX_PROJECT_BYTES {
        return Err(format!(
            "Ukuran berkas melebihi batas maksimum ({MAX_PROJECT_BYTES} byte)."
        ));
    }
    let parsed: Value =
        serde_json::from_str(content).map_err(|_| "Berkas bukan JSON yang valid.".to_string())?;
    let obj = parsed
        .as_object()
        .ok_or_else(|| "Berkas bukan objek JSON proyek yang dikenali.".to_string())?;
    let proj = obj.get("project").and_then(Value::as_object).unwrap_or(obj);
    let schema = obj
        .get("schema")
        .or_else(|| proj.get("schema"))
        .or_else(|| obj.get("schemaVersion"));
    if let Some(s) = schema {
        if let Some(u) = s.as_u64() {
            if u > MAX_SCHEMA {
                return Err(format!(
                    "Versi skema proyek ({u}) lebih baru dari yang didukung aplikasi ini ({MAX_SCHEMA})."
                ));
            }
        } else if let Some(f) = s.as_f64() {
            if !f.is_finite() || f > MAX_SCHEMA as f64 {
                return Err(format!(
                    "Versi skema proyek ({f}) lebih baru dari yang didukung aplikasi ini ({MAX_SCHEMA})."
                ));
            }
        } else if !s.is_null() {
            return Err("Kolom versi skema proyek tidak valid.".into());
        }
    }
    if !proj.get("items").is_some_and(Value::is_array) {
        return Err("Daftar pekerjaan (items) tidak ditemukan atau rusak.".into());
    }
    Ok(())
}

pub fn read_project_file(path: &Path) -> Result<ReadResult, String> {
    let meta = fs::metadata(path).map_err(|e| format!("Berkas tidak dapat diakses: {e}"))?;
    if !meta.is_file() {
        return Err("Path tidak menunjuk ke berkas biasa.".into());
    }
    if meta.len() > MAX_PROJECT_BYTES as u64 {
        return Err(format!(
            "Ukuran berkas melebihi batas maksimum ({MAX_PROJECT_BYTES} byte)."
        ));
    }
    let raw = fs::read(path).map_err(|e| format!("Gagal membaca berkas: {e}"))?;
    if raw.len() > MAX_PROJECT_BYTES {
        return Err(format!(
            "Ukuran berkas melebihi batas maksimum ({MAX_PROJECT_BYTES} byte)."
        ));
    }
    let content =
        String::from_utf8(raw).map_err(|_| "Berkas bukan teks UTF-8 yang valid.".to_string())?;
    validate_json_envelope(&content)?;
    let sha256 = sha256_hex(content.as_bytes());
    let bytes = content.len();
    Ok(ReadResult {
        path: path.to_string_lossy().into_owned(),
        content,
        bytes,
        sha256,
    })
}

fn next_temp_path(target: &Path) -> Result<PathBuf, String> {
    let parent = target
        .parent()
        .ok_or_else(|| "Folder tujuan tidak tersedia.".to_string())?;
    let name = target
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("proyek.trnext.json");
    let pid = std::process::id();
    let seq = TMP_SEQ.fetch_add(1, Ordering::Relaxed);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.subsec_nanos())
        .unwrap_or(0);
    Ok(parent.join(format!(".{name}.tmp.{pid}.{seq}.{nanos}")))
}

pub fn write_project_file_atomic(
    path: &Path,
    content: &str,
    expected_sha256: Option<&str>,
) -> Result<WriteResult, String> {
    validate_json_envelope(content)?;
    let payload = content.as_bytes();
    let hash = sha256_hex(payload);
    if let Some(exp) = expected_sha256 {
        if !exp.eq_ignore_ascii_case(&hash) {
            return Err(
                "Checksum payload tidak cocok sebelum penulisan — penyimpanan dibatalkan.".into(),
            );
        }
    }
    let parent = path
        .parent()
        .ok_or_else(|| "Folder tujuan tidak tersedia.".to_string())?;
    if !parent.is_dir() {
        return Err("Folder tujuan tidak ditemukan.".into());
    }

    let tmp_path = next_temp_path(path)?;
    let write_res = (|| -> Result<(), String> {
        let mut f = OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&tmp_path)
            .map_err(|e| format!("Gagal membuat berkas sementara: {e}"))?;
        f.write_all(payload)
            .map_err(|e| format!("Gagal menulis data proyek: {e}"))?;
        f.sync_all()
            .map_err(|e| format!("Gagal menyinkronkan berkas ke disk: {e}"))?;
        Ok(())
    })();
    if let Err(e) = write_res {
        let _ = fs::remove_file(&tmp_path);
        return Err(e);
    }

    if let Err(e) = fs::rename(&tmp_path, path) {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("Gagal mengganti berkas tujuan secara atomik: {e}"));
    }

    // Baca kembali dan verifikasi hash sebelum menyatakan tersimpan.
    let readback = fs::read(path)
        .map_err(|e| format!("Verifikasi baca-balik gagal setelah menulis: {e}"))?;
    let rb_hash = sha256_hex(&readback);
    if rb_hash != hash || readback.len() != payload.len() {
        return Err(
            "Verifikasi baca-balik gagal: hash berkas di disk tidak cocok dengan data yang dikirim."
                .into(),
        );
    }

    Ok(WriteResult {
        path: path.to_string_lossy().into_owned(),
        bytes: payload.len(),
        sha256: hash,
        saved_at_ms: now_ms(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mk_dir(tag: &str) -> PathBuf {
        let seq = TMP_SEQ.fetch_add(1, Ordering::Relaxed);
        let dir = std::env::temp_dir().join(format!("tr-next-n2-{tag}-{}-{seq}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn has_temp_files(dir: &Path) -> bool {
        fs::read_dir(dir)
            .unwrap()
            .filter_map(Result::ok)
            .any(|e| e.file_name().to_string_lossy().contains(".tmp."))
    }

    #[test]
    fn sha256_matches_standard_vector() {
        assert_eq!(
            sha256_hex(b""),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        assert_eq!(
            sha256_hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn atomic_write_and_readback_succeeds_without_leftover_tmp() {
        let dir = mk_dir("ok");
        let file = dir.join("uji.trnext.json");
        let body = r#"{"schema":6,"project":{"items":[{"id":"1","type":"item","name":"Uji","qty":2.5,"price":120000}]}}"#;
        let expected = sha256_hex(body.as_bytes());
        let w = write_project_file_atomic(&file, body, Some(&expected)).unwrap();
        assert_eq!(w.sha256, expected);
        assert_eq!(w.bytes, body.len());
        assert!(!has_temp_files(&dir));
        let r = read_project_file(&file).unwrap();
        assert_eq!(r.content, body);
        assert_eq!(r.sha256, expected);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn rejects_schema_99_and_corrupt_json_preserving_original_n2_t04() {
        let dir = mk_dir("reject");
        let file = dir.join("asal.trnext.json");
        let orig = r#"{"schema":6,"project":{"items":[]}}"#;
        let orig_hash = sha256_hex(orig.as_bytes());
        write_project_file_atomic(&file, orig, None).unwrap();

        let schema99 = r#"{"schema":99,"project":{"items":[]}}"#;
        assert!(write_project_file_atomic(&file, schema99, None).is_err());
        assert!(write_project_file_atomic(&file, "{rusak", None).is_err());
        assert!(write_project_file_atomic(&file, orig, Some("0000")).is_err());

        let after_hash = sha256_hex(&fs::read(&file).unwrap());
        assert_eq!(orig_hash, after_hash);
        assert!(!has_temp_files(&dir));

        let bad_file = dir.join("bad99.trnext.json");
        fs::write(&bad_file, schema99).unwrap();
        assert!(read_project_file(&bad_file).is_err());

        let corrupt_file = dir.join("corrupt.trnext.json");
        fs::write(&corrupt_file, "{not-json").unwrap();
        assert!(read_project_file(&corrupt_file).is_err());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn rejects_missing_parent_directory() {
        let dir = mk_dir("noparent");
        let missing = dir.join("tidak-ada").join("uji.trnext.json");
        let body = r#"{"schema":6,"project":{"items":[]}}"#;
        assert!(write_project_file_atomic(&missing, body, None).is_err());
        assert!(!missing.exists());
        let _ = fs::remove_dir_all(&dir);
    }
}
