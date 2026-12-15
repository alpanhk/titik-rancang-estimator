use tr_estimator::{engine,book};
use std::path::Path;
fn main()->anyhow::Result<()>{
 let p=engine::read(Path::new("dist/4.0.0/Rumah-Latihan.tre3"),None)?;
 book::booklet(&p,Path::new("dist/Studio5/Jilid-Studio.pdf"),&["COVER EE","REKAP EE","RAB LOG","Backup Volume","Harsat","ANAL PRINT","Kurva S","Pengadaan","Arus Kas"],false)
}
