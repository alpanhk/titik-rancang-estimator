use std::{collections::{BTreeMap,HashSet},path::Path};
use tr_estimator::{*,bridge::Snapshot};
use anyhow::{Result,ensure};
fn main()->Result<()> {
 let root=Path::new("dist/Studio-5.6.0/NSMTS");
 let s=Snapshot::load(&root.join("view1/snapshot.json"))?;
 ensure!(!s.stale && s.title=="NSMTS_REI_ARC");
 let mut p=Project{name:"NSMTS_REI_ARC • Uji volume".into(),code:"NSMTS-QA".into(),address:"Tampilan {{3D}}1 • uji tanpa harga".replace("{{","{").replace("}}","}"),date:engine::today(),profile:"Konsultan".into(),notes:"Uji pembacaan per elemen. Belum dipetakan ke AHSP.".into(),..Default::default()};
 let mut groups=BTreeMap::new();
 let mut ids=HashSet::new();
 for (i,r) in s.rows.iter().enumerate(){
 let method=match r.category.as_str(){"Pipa"|"Profil fasad"|"Pagar tangga"=>"length","Kolom struktur"|"Rangka struktur"=>"volume","Lantai"|"Panel fasad"|"Topografi"=>"area",_=>"count"};
 if r.method!=method {continue}
 ensure!(ids.insert(&r.uid)&&r.quantity.is_some_and(|n|n>0.)&&!r.stale);
 let key=(&r.category,&r.family,&r.type_name,&r.level,&r.unit);
 groups.entry(key).or_insert_with(Vec::new).push(i);
 }
 ensure!(ids.len()==524);
 for ((cat,fam,ty,level,unit),indices) in groups{
 let i=p.items.len();
 let name=[fam,ty,level].into_iter().filter(|x|!x.is_empty()).map(|x|x.as_str()).collect::<Vec<_>>().join(" · ");
 p.items.push(Item{id:engine::id(),code:format!("V{:03}",i+1),group:cat.clone(),unit:unit.clone(),location:level.clone(),name,source:"Revit · uji kuantitas".into(),..Default::default()});
 s.attach(&mut p,i,&indices)?;
 ensure!(s.attach(&mut p,i,&indices).is_err());
 }
 let before=p.items.clone();
 for _ in 0..3{s.sync(&mut p)?;ensure!(before==p.items);}
 println!("{} WBS {} elemen {} perlu tinjau",p.items.len(),ids.len(),p.items.iter().flat_map(|x|&x.readings).filter(|r|r.pending()||r.stale).count());
 engine::save(&root.join("NSMTS-Volume.tre3"),&mut p,"Uji model 5.6.0",true)?;
 export::export(&p,&root.join("NSMTS-Volume.xlsx"))?;
 book::booklet(&p,&root.join("NSMTS-Volume.pdf"),&["Backup Volume","Register BIM"],false)
}
