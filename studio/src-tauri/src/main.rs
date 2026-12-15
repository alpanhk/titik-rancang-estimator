#![windows_subsystem="windows"]
use tr_estimator::{Project,engine,reports,export};
use serde_json::{json,Value};
use std::{path::PathBuf,process::Command};
use tr_estimator::book;
mod bim;mod catalog;mod prices;mod security;
type R=Result<Value,String>;
fn state(p:Project,path:Option<String>)->R{
 let idx=tr_estimator::PriceIndex::new(&p);
 let items=p.items.iter().map(|i|{let q=i.qty();let h=idx.hsp(i);json!({"sources":i.readings.iter().map(|r|json!({"value":r.value(),"pending":r.pending()})).collect::<Vec<_>>(),"qty":q,"hsp":h,"amount":q*h})}).collect::<Vec<_>>();
 let curve=p.baselines.last().map(engine::curve).unwrap_or_default();
 let pages=book::PAGES_PRINT.iter().map(|n|json!([n,book::unavailable(&p,n)])).collect::<Vec<_>>();
 let demand=p.demands().into_iter().map(|(k,d)|json!([k,d.total,d.incomplete])).collect::<Vec<_>>();
 let delta=p.changes().iter().map(|x|json!([x.code,x.name,x.before,x.now,x.state])).collect::<Vec<_>>();
 let session=std::env::args().nth(1).filter(|s|s=="--revit").and_then(|_|std::env::args().nth(2));
 Ok(json!({"p":p,"session":session,"pages":pages,"demand":demand,"delta":delta,"path":path,"c":{"items":items,"total":p.total(),"direct":p.direct(),"issues":p.inspect(),"curve":curve}}))
}
fn err(e:anyhow::Error)->String{format!("{e:#}")}
#[tauri::command]
fn cost_preview(p:Project)->R{
 Ok(json!(p.total()))
}
#[tauri::command]
fn load(path:Option<String>)->R{
 let p=match &path{Some(f)=>{let f=security::validate_project_path(f,&["tre3"])?;engine::read(&f,None).map_err(err)?},None=>engine::demo()};
 state(p,path)
}
#[tauri::command]
fn pick()->R{
 let f=rfd::FileDialog::new().add_filter("Proyek atau referensi Excel",&["tre3","xlsx"]).pick_file().ok_or("Dibatalkan")?;
 if f.extension().is_some_and(|e|e.eq_ignore_ascii_case("xlsx")){return state(tr_estimator::import::load(&f).map_err(err)?,None)}
 load(Some(f.display().to_string()))
}
#[tauri::command]
fn blank(name:Option<String>)->R{let title=name.map(|s|s.trim().to_string()).filter(|s|!s.is_empty()).unwrap_or_else(||"Proyek baru".into());state(Project{name:title,date:engine::today(),profile:"Konsultan".into(),..Default::default()},None)}
#[tauri::command]
fn save(path:Option<String>,p:Value)->R{
 let mut p:Project=serde_json::from_value(p).map_err(|e|e.to_string())?;
 for item in &p.items {for bar in &item.bars{bar.check().map_err(err)?;}}
 let f=match &path{Some(s)=>security::validate_project_path(s,&["tre3"])?,None=>rfd::FileDialog::new().add_filter("Proyek",&["tre3"]).set_file_name("Proyek.tre3").save_file().ok_or("Dibatalkan")?};
 if path.is_some(){let old=engine::read(&f,None).map_err(err)?;if old.rates_locked&&changed(&old,&p){return Err("Buka kunci harga sebelum mengubah tarif dan komposisi pekerjaan.".into())}}
 let cek=catalog::validation::validate_project(&p);
 if let Some(s)=security::summarize_validation(&cek.errors){if !p.warnings.contains(&s){p.warnings.push(s);}}
 p.approved=false;
 engine::save(&f,&mut p,"Studio",path.is_none()).map_err(err)?;
 state(p,Some(f.display().to_string()))
}
fn used_ahsp_count(p:&Project)->usize{
 p.items.iter().filter(|i|!i.analysis.is_empty()&&p.analyses.iter().any(|a|a.code==i.analysis)).count()
}
/// Gerbang ekspor A3: status dibaca ulang dari proyek, bukan angka kiriman klien.
/// Pesan sama maknanya dengan assessExport di studio/shellExport.ts.
fn export_gate(p:&Project,kind:&str,draft_confirmed:Option<bool>)->std::result::Result<(),String>{
 let known=matches!(kind,"xlsx"|"pdf"|"ahsp"|"print");
 if !known{return Err(format!("Jenis laporan tidak dikenal: {}. Ekspor dibatalkan.",kind));}
 if p.items.is_empty(){return Err("Proyek belum memiliki pekerjaan. Tambahkan pekerjaan sebelum ekspor; laporan biaya kosong tidak dibuat.".into());}
 if kind=="ahsp"&&used_ahsp_count(p)==0{return Err("Belum ada AHSP terpakai yang terhubung ke pekerjaan. Hubungkan pekerjaan ke AHSP sebelum mengekspor PDF AHSP.".into());}
 let mut problems=p.inspect();
 problems.extend(p.warnings.iter().cloned());
 if !problems.is_empty(){
  let can_draft=matches!(kind,"xlsx"|"pdf");
  if can_draft{
   if draft_confirmed!=Some(true){
    return Err(format!("Masih ada {} masalah yang perlu diperiksa sebelum ekspor: {}. Ekspor draf memerlukan konfirmasi sadar.",problems.len(),problems.iter().take(3).cloned().collect::<Vec<_>>().join(" • ")));
   }
  } else if kind=="print"{
   return Err(format!("Cetak jilid tidak memuat tanda DRAF yang jelas pada lembar terpilih, jadi jalur berisiko diblokir ({} masalah). Selesaikan pemeriksaan, atau ekspor draf Excel/PDF ringkas.",problems.len()));
  } else {
   return Err(format!("PDF AHSP tidak memuat tanda DRAF yang jelas, jadi jalur berisiko diblokir ({} masalah). Selesaikan pemeriksaan sebelum mengekspor PDF AHSP.",problems.len()));
  }
 }
 Ok(())
}
#[tauri::command]
fn export_file(p:Value,kind:String,draft_confirmed:Option<bool>)->R{
 let p:Project=serde_json::from_value(p).map_err(|e|e.to_string())?;
 export_gate(&p,&kind,draft_confirmed)?;
 let ext=if kind=="xlsx"{"xlsx"}else{"pdf"};
 let f=rfd::FileDialog::new().add_filter("Laporan",&[ext]).set_file_name(format!("Estimasi.{ext}")).save_file().ok_or("Dibatalkan")?;
 if f.exists(){return Err("Gunakan nama baru agar laporan lama tetap aman.".into())}
 match kind.as_str(){"xlsx"=>export::export(&p,&f),"ahsp"=>reports::pdf_ahsp(&p,&f),"pdf"=>reports::pdf(&p,&f),_=>return Err(format!("Jenis laporan tidak dikenal: {}. Ekspor dibatalkan.",kind))}.map_err(err)?;
 Ok(json!(f))
}
#[tauri::command]
fn advanced(path:Option<String>,page:usize)->R{
 let exe=security::sibling_exe(&std::env::current_exe().map_err(|e|e.to_string())?,"tr_estimator.exe")?;
 let mut cmd=Command::new(exe);
 cmd.arg("--page").arg(page.to_string());
 if let Some(f)=&path{cmd.arg(security::validate_project_path(f,&["tre3"])?);}
 cmd.spawn().map_err(|e|e.to_string())?;Ok(Value::Null)
}
use std::collections::HashMap;

fn changed(p: &Project, q: &Project) -> bool {
    if p.resources != q.resources
        || p.analyses != q.analyses
        || p.overhead != q.overhead
        || p.profit != q.profit
        || p.smkk != q.smkk
        || p.rounding != q.rounding
        || p.round_down != q.round_down
        || p.tax != q.tax
        || p.period != q.period
    {
        return true;
    }
    let before: HashMap<_, _> = p.items.iter().map(|i| (&i.id, i)).collect();
    q.items.iter().any(|i| {
        before.get(&i.id).is_none_or(|v| {
            v.price != i.price || v.analysis != i.analysis || v.unit != i.unit || v.rap != i.rap
        })
    }) || q.items.len() != p.items.len()
}

#[tauri::command]
fn revision(path:String,rev:Option<u64>)->R{
 let path=security::validate_project_path(&path,&["tre3"])?;
 if let Some(v)=rev{return state(engine::read(&path,Some(v)).map_err(err)?,None)}
 Ok(json!(engine::history(&path).map_err(err)?))
}
#[tauri::command]
fn action(path:Option<String>,mut p:Project,kind:String,args:Value)->R{
 match kind.as_str(){
 "freeze"=>p.freeze(args["label"].as_str().unwrap_or("")),
 "record"=>p.record(args["index"].as_u64().ok_or("Pilih pekerjaan")? as usize,args["week"].as_u64().unwrap_or(0) as usize,args["qty"].as_f64().ok_or("Isi volume")?,args["note"].as_str().unwrap_or(""),args["reviewer"].as_str().unwrap_or("")),
 _=>return Err("Perintah tidak dikenal".into())
 }.map_err(err)?;
 save(path,json!(p))
}
#[tauri::command]
async fn print_book(p:Project,pages:Vec<String>,a3:bool,draft_confirmed:Option<bool>)->R{
 export_gate(&p,"print",draft_confirmed)?;
 if pages.is_empty(){return Err("Pilih minimal satu lembar untuk dicetak.".into());}
 for n in &pages{
  if !book::PAGES_PRINT.contains(&n.as_str()){return Err(format!("Nama lembar tidak dikenal: {n}"));}
  if let Some(msg)=book::unavailable(&p,n){return Err(format!("{n} belum tersedia. {msg}"));}
 }
 tauri::async_runtime::spawn_blocking(move||{
 let f=rfd::FileDialog::new().add_filter("PDF",&["pdf"]).set_file_name("Buku RAB.pdf").save_file().ok_or("Dibatalkan")?;
 book::booklet(&p,&f,&pages.iter().map(String::as_str).collect::<Vec<_>>(),a3).map_err(err)?;
 Ok(json!(f))
 }).await.map_err(|e|e.to_string())?
}
fn main(){tauri::Builder::default()
.setup(|app|{
 use tauri::Manager;
 // Window13: jendela Windows wajib resize/maximize/restore/drag tepi natural.
 // tauri.conf.json sudah eksplisit; penegakan ulang di sini agar tidak bergantung pada default implisit.
 if let Some(w)=app.get_webview_window("main"){
  let _=w.set_decorations(true);
  let _=w.set_resizable(true);
  let _=w.set_maximizable(true);
  let _=w.set_minimizable(true);
  let _=w.set_min_size(Some(tauri::Size::Logical(tauri::LogicalSize::new(970.0,640.0))));
 }
 Ok(())
})
.invoke_handler(tauri::generate_handler![cost_preview,catalog::library,catalog::save_library,catalog::archive_master,catalog::catalog,catalog::from_master,catalog::register_master,catalog::import_master,catalog::fetch_master,catalog::apply_rates,prices::price_preview,load,pick,blank,save,export_file,advanced,print_book,action,revision,bim::snapshot,bim::revit_action,bim::revit_selection,bim::quick_groups,bim::quick_preview]).run(tauri::generate_context!()).expect("Studio");}
#[cfg(test)]
mod export_gate_tests{
 use super::*;
 use tr_estimator::engine;
 #[test]
 fn kosong_diblokir_semua_format(){
  let p=Project::default();
  for kind in ["xlsx","pdf","ahsp","print"]{
   let e=export_gate(&p,kind,Some(true)).unwrap_err();
   assert!(e.contains("belum memiliki pekerjaan"),"{kind}: {e}");
  }
 }
 #[test]
 fn jenis_tak_dikenal_ditolak(){
  let p=engine::demo();
  let e=export_gate(&p,"docx",Some(true)).unwrap_err();
  assert!(e.contains("tidak dikenal"),"{e}");
 }
 #[test]
 fn sehat_bersih_lolos_tanpa_draf(){
  let p=engine::demo();
  assert!(p.inspect().is_empty(),"demo harus bersih: {:?}",p.inspect());
  for kind in ["xlsx","pdf","ahsp","print"]{
   assert!(export_gate(&p,kind,None).is_ok(),"{kind}");
  }
 }
 #[test]
 fn peringatan_impor_perlu_konfirmasi_draf_xlsx_pdf(){
  let mut p=engine::demo();
  p.warnings.push("Baris 12 dilewati saat impor".into());
  assert!(export_gate(&p,"xlsx",None).unwrap_err().contains("konfirmasi sadar"));
  assert!(export_gate(&p,"pdf",Some(true)).is_ok());
  assert!(export_gate(&p,"xlsx",Some(true)).is_ok());
 }
 #[test]
 fn format_tanpa_tanda_draf_diblokir_saat_bermasalah(){
  let mut p=engine::demo();
  p.warnings.push("peringatan impor".into());
  let e=export_gate(&p,"ahsp",Some(true)).unwrap_err();
  assert!(e.contains("DRAF"),"{e}");
  let e=export_gate(&p,"print",Some(true)).unwrap_err();
  assert!(e.contains("Cetak jilid"),"{e}");
 }
 #[test]
 fn ahsp_tanpa_terpakai_diblokir(){
  let mut p=engine::demo();
  for i in &mut p.items{i.analysis=String::new();}
  let e=export_gate(&p,"ahsp",Some(true)).unwrap_err();
  assert!(e.contains("AHSP terpakai"),"{e}");
 }
 #[test]
 fn sumber_kedaluwarsa_menjadi_masalah_inspect(){
  let mut p=engine::demo();
  let idx=p.items.iter().position(|i|!i.readings.is_empty()).expect("demo punya reading");
  p.items[idx].readings[0].stale=true;
  assert!(!p.inspect().is_empty());
  assert!(export_gate(&p,"xlsx",None).is_err());
  assert!(export_gate(&p,"xlsx",Some(true)).is_ok());
  assert!(export_gate(&p,"print",Some(true)).is_err());
 }
}

