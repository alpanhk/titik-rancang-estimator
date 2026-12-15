#![windows_subsystem="windows"]
use tr_estimator::{Project,engine,reports,export};
use serde_json::{json,Value};
use std::{path::PathBuf,process::Command};
use tr_estimator::book;
mod bim;mod catalog;mod prices;
type R=Result<Value,String>;
fn state(p:Project,path:Option<String>)->R{
 let items=p.items.iter().map(|i|json!({"sources":i.readings.iter().map(|r|json!({"value":r.value(),"pending":r.pending()})).collect::<Vec<_>>(),"qty":i.qty(),"hsp":p.hsp(i),"amount":i.qty()*p.hsp(i)})).collect::<Vec<_>>();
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
 let p=match &path{Some(f)=>engine::read(f.as_ref(),None).map_err(err)?,None=>engine::demo()};
 state(p,path)
}
#[tauri::command]
fn pick()->R{
 let f=rfd::FileDialog::new().add_filter("Proyek atau referensi Excel",&["tre3","xlsx"]).pick_file().ok_or("Dibatalkan")?;
 if f.extension().is_some_and(|e|e.eq_ignore_ascii_case("xlsx")){return state(tr_estimator::import::load(&f).map_err(err)?,None)}
 load(Some(f.display().to_string()))
}
#[tauri::command]
fn blank()->R{state(Project{name:"Proyek baru".into(),date:engine::today(),profile:"Konsultan".into(),..Default::default()},None)}
#[tauri::command]
fn save(path:Option<String>,p:Value)->R{
 let mut p:Project=serde_json::from_value(p).map_err(|e|e.to_string())?;
 for item in &p.items {for bar in &item.bars{bar.check().map_err(err)?;}}
 let f=match &path{Some(s)=>PathBuf::from(s),None=>rfd::FileDialog::new().add_filter("Proyek",&["tre3"]).set_file_name("Proyek.tre3").save_file().ok_or("Dibatalkan")?};
 if path.is_some(){let old=engine::read(&f,None).map_err(err)?;if old.rates_locked&&changed(&old,&p){return Err("Buka kunci harga sebelum mengubah tarif dan komposisi pekerjaan.".into())}}
 p.approved=false;
 engine::save(&f,&mut p,"Studio",path.is_none()).map_err(err)?;
 state(p,Some(f.display().to_string()))
}
#[tauri::command]
fn export_file(p:Value,kind:String)->R{
 let p:Project=serde_json::from_value(p).map_err(|e|e.to_string())?;
 let ext=if kind=="xlsx"{"xlsx"}else{"pdf"};
 let f=rfd::FileDialog::new().add_filter("Laporan",&[ext]).set_file_name(format!("Estimasi.{ext}")).save_file().ok_or("Dibatalkan")?;
 if f.exists(){return Err("Gunakan nama baru agar laporan lama tetap aman.".into())}
 match kind.as_str(){"xlsx"=>export::export(&p,&f),"ahsp"=>reports::pdf_ahsp(&p,&f),_=>reports::pdf(&p,&f)}.map_err(err)?;
 Ok(json!(f))
}
#[tauri::command]
fn advanced(path:Option<String>,page:usize)->R{
 let mut cmd=Command::new(std::env::current_exe().unwrap().with_file_name("tr_estimator.exe"));
 cmd.arg("--page").arg(page.to_string());
 if let Some(f)=path{cmd.arg(f);}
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
 if let Some(v)=rev{return state(engine::read(path.as_ref(),Some(v)).map_err(err)?,None)}
 Ok(json!(engine::history(path.as_ref()).map_err(err)?))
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
async fn print_book(p:Project,pages:Vec<String>,a3:bool)->R{
 tauri::async_runtime::spawn_blocking(move||{
 let f=rfd::FileDialog::new().add_filter("PDF",&["pdf"]).set_file_name("Buku RAB.pdf").save_file().ok_or("Dibatalkan")?;
 book::booklet(&p,&f,&pages.iter().map(String::as_str).collect::<Vec<_>>(),a3).map_err(err)?;
 Ok(json!(f))
 }).await.map_err(|e|e.to_string())?
}
fn main(){tauri::Builder::default().invoke_handler(tauri::generate_handler![cost_preview,catalog::library,catalog::save_library,catalog::archive_master,catalog::catalog,catalog::from_master,catalog::register_master,catalog::import_master,catalog::fetch_master,catalog::apply_rates,prices::price_preview,load,pick,blank,save,export_file,advanced,print_book,action,revision,bim::snapshot,bim::revit_action]).run(tauri::generate_context!()).expect("Studio");}

