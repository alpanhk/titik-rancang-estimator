from pathlib import Path
p=Path("src/export/forms.rs");s=p.read_text();i=s.index("    for (name, title, note, heads) in [");j=s.index("] {",i);a=s[s.index("[",i):j+1]
s=s[:i]+'''    for &(name,title,note,heads) in crate::control::REGISTERS {
        let entries=b.p.control.registers.get(name).map(Vec::as_slice).unwrap_or_default();
        let last=if entries.is_empty(){18}else{end(entries.len())};
'''+s[j+3:];s=s.replace('            19,\n        )?;\n        for r in 7..=18 {','''            last,
        )?;
        for r in 7..=last {
            if let Some(entry)=entries.get((r-7)as usize){
                for (j,v) in entry.iter().enumerate(){
                 if name=="Perubahan" && (j==2||j==4) && !v.is_empty(){
                    num(s,r,j as u16+1,crate::engine::num(v)?,if j==4{RP}else{Q},true)?;
                 }else{text(s,r,j as u16+1,v)?;}
                }
                let cells=entry.iter().zip([12,21,17,14,27,27,14,16]).map(|(v,w)|(v.as_str(),w)).collect::<Vec<_>>();
                line(s,r,&cells)?;
                continue;
            }''');assert 'for r in 7..=last' in s
p.write_text(s)
p=Path("src/control.rs");s=p.read_text().replace('pub struct Control {','pub struct Control {\n pub registers:BTreeMap<String,Vec<[String;8]>>,')
s+='\npub const REGISTERS:&[(&str,&str,&str,[&str;8])]=&'+a+';\n';p.write_text(s)
p=Path("src/main.rs");p.write_text(p.read_text().replace("ESTIMATOR    /    03","ESTIMATOR    /    04"))
p=Path("src/monitor.rs");s=p.read_text().replace('    mode: u8,','''    mode: u8,
    register:usize,
    entry:[String;8],
    edit:Option<usize>,
    ''').replace('            m.code.clear();','            m.code.clear();m.entry=Default::default();m.edit=None;').replace('"Pengadaan", "Kas mingguan"','"Pengadaan", "Kas mingguan","Administrasi"').replace('            _ => {\n                title(ui, "Arus kas proyek");','            3=>self.register_page(ui,&mut m),\n            _ => {\n                title(ui, "Arus kas proyek");').replace('for mode in 0..3','for mode in 0..4')
p.write_text(s)
p=Path("examples/control4.rs");s=p.read_text().replace('    let path = Path::new("uji/Kontrol-5D.tre3");','''    p.control.registers.insert("Perubahan".into(),vec![[p.items[0].code.clone(),"Simulasi revisi harga cat".into(),"0".into(),"m²".into(),"81000".into(),"0 hari".into(),"Usulan".into(),"SIM-001".into()]]);
    p.control.registers.insert("Harian".into(),vec![["2027-01-04","Simulasi","Tim contoh","Cat interior","Persiapan aula","Pemeriksaan bahan","SIM-001","Tim simulasi"].map(String::from)]);
    let path = Path::new("uji/Simulasi-5D.tre3");''');p.write_text(s)
