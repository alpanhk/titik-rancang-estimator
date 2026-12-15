from pathlib import Path
def change(n,*pairs):
 p=Path('src/'+n+'.rs');s=p.read_text()
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s)
change('lib',('rules:Vec<Rule>','rules:Vec<Rule>,bars:Vec<steel::Batch>'),('model!(Project{name:', 'model!(Project{templates:Vec<mapping::Template>,profiles:Vec<steel::Profile>,name:'),('pub mod measure;','pub mod measure;\npub mod mapping;\npub mod steel;'))
change('bridge',('pub struct Row {','pub struct Row {\n    pub bar:Option<steel::Data>,pub phase:String,pub cost_code:String,'),('let s: Self = serde_json','let mut s: Self = serde_json'),('let mut ids = std::collections','s.derive();let mut ids = std::collections'),('        for i in &mut p.items {','''        for i in &mut p.items {
            if let Some(first)=i.bars.first().filter(|b|!b.key.is_empty()){
             let stale=self.stale||lookup.get(&first.key).and_then(|r|steel::Batch::from_row(r,&first.profile).ok()).is_none_or(|new|{
                 let mut old=i.bars.clone(); for b in &mut old{b.stale=false;} new!=old
             });
             for bar in &mut i.bars{if stale!=bar.stale{bar.stale=stale;changed+=1;}}
            }'''),('x.unit == i.unit && !x.stale','mapping::same(&x.unit,&i.unit) && !x.stale'),('next = row.reading();','next = row.reading();next.unit=i.unit.clone();'),('let mut used: std::collections','ensure!(i.bars.is_empty(),"Kelola pekerjaan BBS melalui Pembesian");let mut used: std::collections'))
change('engine',('            let mut keys = HashSet::new();','''            if !i.bars.is_empty() && (i.bars.iter().any(|b|b.check().is_err())|| (i.qty()-i.bars.iter().map(steel::Batch::mass).sum::<f64>()).abs()>1e-6){err("Periksa BBS dan perubahan tulangan Revit");}
            let mut keys = HashSet::new();'''),('if a.unit != i.unit {','if !mapping::same(&a.unit,&i.unit) {'))
change('edit',('                i.code = code;', '''                ensure!(i.bars.is_empty(),"Ubah melalui Pembesian agar BBS tetap terhubung");i.code = code;'''))
change('main',('mod edit;', 'mod edit;\nmod workshop;'),('const PAGES: [&str; 10]', 'const PAGES: [&str; 12]'),('    "Riwayat",','    "Riwayat","Pemetaan AHSP","Pembesian",'),('struct App {','struct App {\n    ws:workshop::State,'),('        let mut a = Self {','        let mut a = Self {\n            ws:Default::default(),'),('self.p = p;\n        self.path = path;', 'self.ws=Default::default();self.p = p;\n        self.path = path;'),('3=>self.revit(ui),','10|11=>self.workshop(ui),3=>self.revit(ui),'),('e::vec2(177., 35.)','e::vec2(177., 30.)'),('if [0, 2, 6].contains(&k)','if [0, 2, 6,10].contains(&k)'),('2 => "ESTIMASI",','2 => "ESTIMASI",10=>"PENGUKURAN",'))
change('files',('self.snap = Some(s);','self.ws.reset_model();self.snap = Some(s);'),('if let Err(e) = self.commit(p, &note) {','if !self.review_changes(&p,&note){self.refresh();return;} if let Err(e) = self.commit(p, &note) {'),('.and_then(|_| self.commit(p, "Pemetaan Revit tersimpan"))','.and_then(|_| {ensure!(self.review_changes(&p,"Pemetaan Revit"),"Pemetaan dibatalkan"); self.commit(p, "Pemetaan Revit tersimpan")})'),('    pub fn revit(&mut self, ui: &mut Ui) {','''    pub fn revit(&mut self, ui: &mut Ui) {
        ui.horizontal_wrapped(|ui|{if btn(ui,"Pratinjau pekerjaan & AHSP"){self.goto(10);} if ui.button("Pembesian dan BBS").clicked(){self.goto(11);}});'''),('("weight", "Berat"),','("weight", "Berat"),("form4","Bekisting empat sisi"),("form3","Bekisting balok"),("form2","Bekisting dinding"),("soffit","Bekisting bawah"),'),('if action == 3 {','if !i.bars.is_empty(){self.fail("Kelola pekerjaan BBS melalui Pembesian");return;} if action == 3 {'))

