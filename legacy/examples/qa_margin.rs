use tr_estimator::{book,import};
use std::path::Path;
fn main()->anyhow::Result<()>{
 let p=import::load(Path::new("E:/REIN/Project Files/MAS AZIS/RNAUL/RAB AULA MARGOREJO 2026.xlsx"))?;
 book::booklet(&p,Path::new("uji/Margorejo-541.pdf"),&["REKAP EE","RAB LOG","ANAL PRINT"],false)
}
