use super::{R, err};
use serde_json::{Value, json};
use std::path::{Path, PathBuf};
use tr_estimator::{Project, bridge::Snapshot};

fn root() -> Result<PathBuf, String> {
    Ok(
        PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Folder pengguna tidak ditemukan")?)
            .join("TitikRancang/Estimator/Revit"),
    )
}
fn session(f: &Path) -> bool {
    f.ends_with("snapshot.json")
        && f.parent().and_then(Path::parent) == root().ok().as_deref()
        && f.canonicalize()
            .ok()
            .and_then(|x| x.parent()?.parent().map(Path::to_path_buf))
            == root().ok().and_then(|d| d.canonicalize().ok())
}
#[tauri::command]
pub fn snapshot(source: String, file: Option<String>, model: String) -> R {
    let f = match source.as_str() {
        "pick" => rfd::FileDialog::new()
            .add_filter("Snapshot Revit", &["json"])
            .pick_file()
            .ok_or("Dibatalkan")?,
        "live" => {
            std::fs::read_dir(root()?)
                .map_err(|_| "Ambil volume melalui ribbon Revit terlebih dahulu.")?
                .flatten()
                .filter_map(|d| {
                    let f = d.path().join("snapshot.json");
                    let t = f.metadata().ok()?.modified().ok()?;
                    if !session(&f)
                        || !model.is_empty() && Snapshot::load(&f).ok()?.model_id != model
                    {
                        return None;
                    }
                    Some((t, f))
                })
                .max_by_key(|x| x.0)
                .ok_or("Tidak ada data sesi yang cocok. Ambil volume melalui ribbon Revit.")?
                .1
        }
        _ => PathBuf::from(file.ok_or("Pilih sumber")?),
    };
    let s = Snapshot::load(&f).map_err(err)?;
    let rows=s.rows.iter().map(|r|json!({"key":r.key,"label":r.reading().label,"level":r.level,"zone":r.zone,"id":r.element_id,"unit":r.unit,"qty":r.quantity,"stale":r.stale})).collect::<Vec<_>>();
    Ok(
        json!({"file":f,"live":session(&f),"model":s.model_id,"title":s.title,"path":s.path,"scope":s.scope,"stamp":s.timestamp,"stale":s.stale,"warnings":s.warnings,"rows":rows}),
    )
}
#[tauri::command]
pub fn revit_action(
    file: String,
    stamp: String,
    model: String,
    p: Value,
    op: String,
    index: usize,
    keys: Vec<String>,
) -> R {
    let f = PathBuf::from(file);
    let s = Snapshot::load(&f).map_err(err)?;
    if s.model_id != model || s.timestamp != stamp {
        return Err("Data sumber berubah. Baca ulang sebelum melanjutkan.".into());
    }
    let mut p: Project = serde_json::from_value(p).map_err(|e| e.to_string())?;
    s.check(&p).map_err(err)?;
    let lookup: std::collections::HashMap<_, _> = s
        .rows
        .iter()
        .enumerate()
        .map(|(i, r)| (&r.key, i))
        .collect();
    let rows = keys
        .iter()
        .map(|k| lookup.get(k).copied().ok_or("Elemen tidak ditemukan"))
        .collect::<Result<Vec<_>, _>>()?;
    match op.as_str() {
        "refresh" | "highlight" => {
            if !session(&f) {
                return Err("Pilih sesi konektor Revit".into());
            }
            let key = if op == "highlight" {
                Some(keys.first().ok_or("Pilih elemen")?.as_str())
            } else {
                None
            };
            s.request(&f, key).map_err(err)?;
            return Ok(Value::Null);
        }
        "attach" => s.attach(&mut p, index, &rows).map_err(err)?,
        "sync" => {
            if s.stale {
                return Err("Baca ulang data model di Revit".into());
            }
            s.sync(&mut p).map_err(err)?;
        }
        _ => return Err("Perintah tidak dikenal".into()),
    }
    super::state(p, None)
}
