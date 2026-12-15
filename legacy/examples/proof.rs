use tr_estimator::{engine,book,export};
use std::path::Path;
fn main()->anyhow::Result<()>{
 let dir=Path::new("dist").join(std::env::args().nth(1).unwrap());
 std::fs::create_dir_all(&dir)?;
 for (label,path) in [("Rumah","dist/4.0.0/Rumah-Latihan.tre3"),("Margorejo","data/referensi.tre3")]{
 let p=engine::read(Path::new(path),None)?;
 export::export(&p,&dir.join(format!("{label}.xlsx")))?;
 let pages=["COVER EE","REKAP EE","RAB LOG","Backup Volume","Harsat","ANAL PRINT","Kurva S","Pengadaan","Arus Kas"];
 book::booklet(&p,&dir.join(format!("{label}.pdf")),&pages,false)?;
 }
 Ok(())
}
