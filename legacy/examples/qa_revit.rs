use anyhow::{Result,ensure};
use tr_estimator::{*,bridge::Snapshot};
use std::path::Path;
fn main()->Result<()> {
 let root=Path::new("dist/Studio-5.4.0/Uji-Revit");
 let mut p=Project{name:"Uji koneksi Revit - Simulasi 2026".into(),code:"QA-2027".into(),address:"Model uji terisolasi".into(),date:engine::today(),profile:"Konsultan".into(),period:"Simulasi 2026".into(),..Default::default()};
 for (k,unit,price,name) in [("D01","m²",100000.,"Permukaan dinding"),("D02","m³",1000000.,"Beton dinding")]{
  p.resources.push(Resource{code:k.into(),name:name.into(),unit:unit.into(),kind:"Bahan".into(),price,source:"Simulasi QA".into(),..Default::default()});
  p.analyses.push(Analysis{code:k.into(),name:name.into(),unit:unit.into(),overhead:15.,components:vec![Component{code:k.into(),coef:1.,..Default::default()}],..Default::default()});
  p.items.push(Item{id:engine::id(),code:k.into(),analysis:k.into(),unit:unit.into(),name:name.into(),group:"Dinding".into(),..Default::default()});
 }
 p.items.push(Item{id:engine::id(),code:"M01".into(),name:"Pembersihan manual".into(),unit:"ls".into(),group:"Penutup".into(),price:200000.,source:"Simulasi QA".into(),details:vec![Detail{qty:1.,location:"Lokasi uji".into(),note:"Manual".into()}],..Default::default()});
 for (file,area) in [("awal",30.),("ubah",36.)]{
  let s=Snapshot::load(&root.join(format!("{file}.json")))?;
  ensure!(!s.stale);
  for (idx,method) in ["area","volume"].iter().enumerate(){
   let ids:Vec<_>=s.rows.iter().enumerate().filter(|(_,r)|r.method==*method).map(|(i,_)|i).collect();
   ensure!(ids.len()==2,"{method} {:?}",ids);
   if file=="awal"{s.attach(&mut p,idx,&ids)?;}
   ensure!(s.attach(&mut p,idx,&ids).is_err());
  }
  for _ in 0..3{
   s.sync(&mut p)?;
   println!("{file}: {:?} total {:.2}",p.items.iter().map(Item::qty).collect::<Vec<_>>(),p.total());
   for (i,q) in [area,area*0.2,1.].iter().enumerate(){ensure!((p.items[i].qty()-q).abs()<1e-6);}
   ensure!((p.total()-(area*300000.*1.15+200000.)).abs()<0.01);
  }
 }
 ensure!(p.inspect().is_empty(),"{:?}",p.inspect());
 let dir=root.join(std::env::args().nth(1).unwrap_or("hasil".into()));
 std::fs::create_dir_all(&dir)?;
 engine::save(&dir.join("Uji.tre3"),&mut p,"Revit QA",true)?;
 for mode in ["A","B"]{
  if mode=="B"{p.overhead=10.;p.profit=5.;ensure!((p.total()-12650000.).abs()<0.01);}
  export::export(&p,&dir.join(format!("RAB-{mode}.xlsx")))?;
  book::booklet(&p,&dir.join(format!("Jilid-{mode}.pdf")),&["COVER EE","REKAP EE","RAB LOG","Backup Volume","Harsat","ANAL PRINT","Register BIM"],false)?;
 }
 Ok(())
}


