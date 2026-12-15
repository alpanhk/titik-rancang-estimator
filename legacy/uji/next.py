from pathlib import Path
def patch(name,*pairs):
 p=Path('src/'+name+'.rs');s=p.read_text()
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s)
patch('main',('mod monitor;', '''mod monitor;
mod studio;
const EN:[&str;13]=["Overview","Project","Estimate","Revit model","Unit prices","Rate analysis","Schedule","Resources","Print center","History","Rate mapping","Reinforcement","5D control"];
fn surface(dark:bool)->C{if dark{C::from_rgb(32,48,58)}else{C::WHITE}}
fn accent(ui:&Ui)->C{if ui.visuals().dark_mode{TEAL}else{GREEN}}
'''),('struct App {','struct App {\n    tools:studio::Tools,'),('let mut a = Self {','let mut a = Self {\n            tools:Default::default(),'),('        self.p = p;\n        self.refresh();','''        self.tools.redo.clear();
        self.tools.undo.push(std::mem::replace(&mut self.p,p));
        if self.tools.undo.len()>10{self.tools.undo.remove(0);}
        self.refresh();'''),('self.monitor=Default::default();','self.tools.undo.clear();self.tools.redo.clear();self.tools.paste.clear();self.tools.group.clear();self.monitor=Default::default();'),
('for (k, name) in PAGES.iter()', 'for (k, name) in (if self.tools.english{EN}else{PAGES}).iter()'),('T::new(PAGES[self.tab])','T::new(if self.tools.english{EN[self.tab]}else{PAGES[self.tab]})'),
('ESTIMATOR    /    04','5D    /    04'),('v4.0 RC2','v4.0 RC3'),
('            if tab == 2 && ui.button("Tambah dari Revit")','''            if tab==2{
            e::ComboBox::from_id_salt("grp").selected_text(if self.tools.group.is_empty(){"Semua kelompok"}else{&self.tools.group}).show_ui(ui,|ui|{
            ui.selectable_value(&mut self.tools.group,String::new(),"Semua kelompok");
            for g in self.p.items.iter().map(|i|&i.group).collect::<std::collections::BTreeSet<_>>(){ui.selectable_value(&mut self.tools.group,g.clone(),g);}});
            }
            if tab == 2 && ui.button("Tambah dari Revit")'''),('        let columns:','        if tab==2{self.paste_rows(ui);}\n        let columns:'),('.filter(|(_, r)| q.is_empty()', '.filter(|(_,r)|tab!=2||self.tools.group.is_empty()||r[7]==self.tools.group)\n            .filter(|(_, r)| q.is_empty()'),
('if btn(ui, "Ekspor Excel")','''if ui.add_enabled(!self.tools.undo.is_empty(),e::Button::new(if self.tools.english{"Undo"}else{"Urungkan"})).clicked(){self.history_move(true);}
                    if ui.add_enabled(!self.tools.redo.is_empty(),e::Button::new(if self.tools.english{"Redo"}else{"Ulangi"})).clicked(){self.history_move(false);}
                    if ui.button(if self.tools.english{"ID"}else{"EN"}).on_hover_text("Bahasa navigasi / Navigation language").clicked(){self.tools.english=!self.tools.english;}
                    if ui.button(if self.tools.dark{"Terang"}else{"Gelap"}).clicked(){self.tools.dark=!self.tools.dark;if self.tools.dark{ctx.set_visuals(e::Visuals::dark());}else{configure(ctx);}}
                    if btn(ui, "Ekspor Excel")'''),
('        .fill(C::WHITE)\n        .inner_margin(15)','        .fill(surface(ui.visuals().dark_mode))\n        .inner_margin(15)'),('.fill(C::WHITE).inner_margin(','.fill(surface(self.tools.dark)).inner_margin('),('.fill(BG)', '.fill(if self.tools.dark{C::from_rgb(18,30,38)}else{BG})'),('.color(INK)', '.color(ui.visuals().text_color())'),('.color(GRAY)', '.color(if ui.visuals().dark_mode{C::LIGHT_GRAY}else{GRAY})'),('.color(GREEN)', '.color(accent(ui))'),('C::from_rgb(216, 240, 236)','if self.tools.dark{GREEN}else{C::from_rgb(216, 240, 236)}'),('                                    C::WHITE\n                                } else {\n                                    BG','                                    surface(self.tools.dark)\n                                } else {\n                                    if self.tools.dark{INK}else{BG}'),('if s.starts_with("Rp ") { GREEN } else { INK }','if s.starts_with("Rp ") { accent(ui) } else {ui.visuals().text_color()}'),('const WARN: C = C::from_rgb(168, 65, 23);','const WARN: C = C::from_rgb(205, 100, 45);'))
patch('files',('    fn job(', '    pub(super) fn job('),('    pub fn documents(&mut self, ui: &mut Ui) {','    pub fn documents(&mut self, ui: &mut Ui) {self.print_center(ui);'),('        "--pdf" =>','''        "--booklet"=>studio::booklet(&p,&out,&["COVER EE","REKAP EE","RAB LOG","Backup Volume","Harsat","ANAL PRINT","Kurva S","Pengadaan","Arus Kas"],false)?,
        "--pdf" =>'''))
patch('readiness',('    let mut report = Report {','''    let mut geometry=BTreeMap::<_,Vec<usize>>::new();
    for ids in groups.values(){
      if let Some(edges)=ids.iter().find_map(|k|s.rows[*k].edges.as_ref()).filter(|e|e.len()>=4){
       let mut key=edges.iter().map(|edge|{let p=edge.map(|v|(v*1000.).round() as i64);let mut ends=[[p[0],p[1],p[2]],[p[3],p[4],p[5]]];ends.sort();ends}).collect::<Vec<_>>();key.sort();
       geometry.entry((&s.rows[ids[0]].category,key)).or_default().push(ids[0]);
      }
    }
    let duplicates:HashSet<_>=geometry.values().filter(|v|v.len()>1).flatten().copied().collect();
    let mut report = Report {'''),('        let mut notes = vec![];','''        let mut notes = vec![];
        if duplicates.contains(&k){notes.push("Potensi duplikat. Tepi geometri kategori ini berimpit pada toleransi pembulatan 1 mm. Periksa fase dan tautan.");}'''),('        if res.phases > 1 {','''        if res.total>0&&!s.stale{
        let score=(res.total-res.flags.len()) as f32/res.total as f32;
        ui.add(e::ProgressBar::new(score).text(format!("{:.1}% elemen tanpa catatan pada pemeriksaan terpilih",score*100.)));
        }
        if res.phases > 1 {'''))
for f in ["Cargo.toml","Cargo.lock","setup.iss","revit/TitikRancang.Revit.csproj"]:
 p=Path(f);p.write_text(p.read_text().replace('4.0.0-rc.2','4.0.0-rc.3').replace('4-RC2-','4-RC3-').replace('revit-rc2','revit-rc3'))

