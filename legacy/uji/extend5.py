from pathlib import Path
def sub(f,a,b):
 p=Path(f);s=p.read_text();assert a in s,a;p.write_text(s.replace(a,b))
p=Path('src/studio.rs');s=p.read_text()
pieces=[s[s.index(a):s.index(b)] for a,b in [('const PAGES_PRINT','#[derive(Default)]'),('fn unavailable','fn preset'),('pub fn booklet','fn import_rows')]]
Path('src/book.rs').write_text('use crate::{Project,export,engine::id,paper};\nuse anyhow::{Result,ensure,bail,Context};\nuse std::{path::{Path,PathBuf},fs,os::windows::process::CommandExt};\n'+''.join(pieces).replace('const PAGES_PRINT','pub const PAGES_PRINT').replace('fn unavailable','pub fn unavailable'))
for part in pieces:s=s.replace(part,'')
p.write_text(s.replace('use std::os::windows::process::CommandExt;','pub use tr_estimator::book::{booklet,PAGES_PRINT,unavailable};'))
sub('src/main.rs','mod paper;','')
sub('src/lib.rs','pub mod reports;','pub mod reports;\nmod paper;\npub mod book;')
f='studio/src-tauri/src/main.rs'
sub(f,'type R=',"""use tr_estimator::book;
mod bim;
type R=""")
sub(f,' Ok(json!({"p":p', ''' let pages=book::PAGES_PRINT.iter().map(|n|json!([n,book::unavailable(&p,n)])).collect::<Vec<_>>();
 let demand=p.demands().into_iter().map(|(k,d)|json!([k,d.total,d.incomplete])).collect::<Vec<_>>();
 let delta=p.changes().iter().map(|x|json!([x.code,x.name,x.before,x.now,x.state])).collect::<Vec<_>>();
 let session=std::env::args().nth(1).filter(|s|s=="--revit").and_then(|_|std::env::args().nth(2));
 Ok(json!({"p":p,"session":session,"pages":pages,"demand":demand,"delta":delta''')
sub(f,' engine::save(&f', ''' if path.is_some(){let old=engine::read(&f,None).map_err(err)?;if old.rates_locked&&changed(&old,&p){return Err("Buka kunci harga sebelum mengubah tarif dan komposisi pekerjaan.".into())}}
 engine::save(&f''')
sub(f,'fn main(){',"""use std::collections::HashMap;
"""+Path('src/lock.rs').read_text().split('use super::*;')[1].split('impl App')[0]+'''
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
fn main(){''')
sub(f,'export_file,advanced]','export_file,advanced,print_book,action,revision,bim::snapshot,bim::revit_action]')

