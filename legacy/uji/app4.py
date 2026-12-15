from pathlib import Path
def change(path,*pairs):
 p=Path(path);s=p.read_text()
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b,1)
 p.write_text(s)
change("src/lib.rs",("model!(Project{","pub mod control;\nmodel!(Project{control:control::Control,"))
change("src/main.rs",("mod workshop;","mod workshop;\nmod monitor;"),("12] = [","13] = ["),('    "Pembesian",','    "Pembesian",\n    "Kontrol 5D",'),("    ws: workshop::State,","    monitor:monitor::Monitor,\n    ws: workshop::State,"),("ws: Default::default(),","monitor:Default::default(),ws: Default::default(),"),("self.ws = Default::default();","self.monitor=Default::default();self.ws = Default::default();"),("10|11=>self.workshop","12=>self.monitor(ui),10|11=>self.workshop"),('if ui.button("Susun jadwal")','if btn(ui,"Kontrol 5D"){self.goto(12);}\n            if ui.button("Susun jadwal")'),("v3.1","v4.0 RC"),("177., 30.","177., 28."))
change("Cargo.toml",('version="3.1.0"','version="4.0.0-rc.1"'))
change("Cargo.lock",('name = "tr_estimator"\nversion = "3.1.0"','name = "tr_estimator"\nversion = "4.0.0-rc.1"'))
change("setup.iss",("AppVersion=3.1.0","AppVersion=4.0.0-rc.1"),("Estimator-3-Evaluasi","Estimator-4-RC1-Evaluasi"),("Estimator-3-Setup","Estimator-4-RC1-Setup"),("[Files]",'[Files]\nSource: "PANDUAN-5D.txt"; DestDir: "{app}"; Flags: ignoreversion'),("[Icons]",'[Icons]\nName: "{group}\\Panduan Kontrol 5D"; Filename: "{app}\\PANDUAN-5D.txt"'))
p=Path("src/export/plan.rs");s=p.read_text();s=s[:s.index("    let weeks = p")]+"""    let weeks=p.weeks();
"""+s[s.index('    anyhow::ensure!'):]
s=s.replace('    finance(b, weeks)?;','''    finance(b, weeks)?;
    let changes=p.changes();
    if !changes.is_empty(){
    let last=end(changes.len());
    let s=b.sheet("Kontrol 5D","Perubahan biaya langsung terhadap baseline terakhir","Dasar dan status mengikuti revisi saat ekspor. Nilai perubahan perlu persetujuan tersendiri. Belum termasuk tambahan dan pajak.",&[16,36,21,21,21,24],&["WBS","Pekerjaan","Baseline (Rp)","Revisi (Rp)","Selisih (Rp)","Status"],last+1)?;
    for (k,v) in changes.iter().enumerate(){
    let r=row(k);labels(s,r,1,&[v.code,v.name])?;num(s,r,3,v.before,RP,false)?;
    if let Some(j)=v.row{cached(s,r,4,&format!("RAB!J{}",row(j)),v.now,RP,&TEXT)?;}else{num(s,r,4,0.,RP,false)?;}
    cached(s,r,5,&format!("E{r}-D{r}"),v.now-v.before,RP,&TEXT)?;
    text(s,r,6,v.state)?;line(s,r,&[(v.name,29),(v.code,12)])?;
    }
    band(s,last+1,1,2,"Total langsung",&TOT)?;
    for c in 3..=5{let a=col(c);fx(s,last+1,c,format!("SUM({a}7:{a}{last})"),RP)?;}
    }''')
s=s.replace('let s=b.sheet("Pengadaan"', 'let demands=p.demands();let s=b.sheet("Pengadaan"')
i=s.index('                fx(',s.index('for c in [5, 6, 8, 10'))
s=s[:i]+'''                if let (Some(cfg),Some(d))=(p.control.supplies.get(&x.code).filter(|a|a.unit==x.unit),demands.get(&x.code)){
                let order=cfg.order(d,&p.control.start)?;
                for (c,v) in [(5,cfg.stock),(6,cfg.ordered),(8,cfg.pack),(11,cfg.days as f64)]{num(s,r,c,v,Q,true)?;}
                text(s,r,13,&cfg.supplier)?;
                if let Some(need)=order.need{num(s,r,10,(need-chrono::NaiveDate::from_ymd_opt(1899,12,30).unwrap()).num_days() as f64,"dd/mm/yyyy",true)?;}
                text(s,r,14,if order.packs==0.{"Cukup"}else if d.incomplete{"Cek jadwal"}else if order.need.is_none(){"Isi tanggal"}else{"Rencana"})?;
                line(s,r,&[(&cfg.supplier,19),(&x.name,27)])?;
                }
'''+s[i:]
i=s.index('        fx(',s.index('for j in [2, 5, 6, 9]'))
s=s[:i]+'''        if let Some(v)=p.control.cash.get(&(k+1)){
        v.check()?;
        for (j,q) in [(2,v.planned),(5,v.received),(6,v.spent)]{if let Some(q)=q{num(s,r,j,q,RP,true)?;}}
        text(s,r,9,&v.proof)?;
        }
'''+s[i:]
s=s.replace('        s.set_row_height(r - 1, 24)?;\n    }\n    let s=b.sheet("Termin"', '''        s.set_row_height(r - 1, 24)?;
        if let Some(v)=p.control.cash.get(&(k+1)){line(s,r,&[(&v.proof,22)])?;}
    }
    let s=b.sheet("Termin"''')
p.write_text(s)
