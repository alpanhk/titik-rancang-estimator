from pathlib import Path
def mod(n,changes):
 p=Path('src/'+n+'.rs');s=p.read_text()
 for a,b in changes:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s)
p=Path('Cargo.toml');p.write_text(p.read_text().replace('[dependencies]','[dependencies]\npng="0.18"'))
mod('lib',[('    stale: bool','''    stale: bool,
    uid:String,element_id:String,link:String,family:String,zone:String,method:String,dimensions:Option<[f64;3]>,choice:u8,edges:Vec<[f64;6]>'''),('predecessor:String,rap:f64','predecessor:String,rap:f64,rules:Vec<Rule>'),('map(|r| r.qty)','map(Reading::value)'),('pub mod export;', '''model!(Rule {category:String,family:String,type_name:String,method:String,unit:String,material:String,link:String,level:String,zone:String});
pub mod measure;
pub mod export;''')])
mod('bridge',[('    pub basis: String,','''    pub basis: String,
    pub element_id:String,pub zone:String,pub dimensions:Option<[f64;3]>,pub edges:Option<Vec<[f64;6]>>,'''),('            key: self.key.clone(),','''            key: self.key.clone(),uid:self.uid.clone(),element_id:self.element_id.clone(),link:self.link.clone(),zone:self.zone.clone(),family:self.family.clone(),method:self.method.clone(),
            dimensions:self.dimensions.filter(|d|d.iter().all(|v|v.is_finite()&&*v>=0.) && d.iter().filter(|v|**v>0.).count()==match self.unit.as_str(){"m²"=>2,"m³"=>3,_=>4}),
            ..Default::default()
'''.replace('            ..Default::default()','            choice:0, edges:vec![],')),('let mut changed = 0;', '''let mut changed = 0;
        let shapes:HashMap<_,_>=self.rows.iter().filter_map(|r|r.edges.as_ref().map(|e|((&r.link,&r.uid),e))).collect();'''),('            for r in &mut i.readings {','''            if !self.stale && !i.rules.is_empty(){
                let mut seen:std::collections::HashSet<_>=i.readings.iter().map(|r|r.key.clone()).collect();
                for row in self.rows.iter().filter(|r|!r.stale && r.quantity.is_some() && r.unit==i.unit && i.rules.iter().any(|rule|rule.accepts(r))){
                 if seen.insert(row.key.clone()){ i.readings.push(row.reading()); changed+=1; }
                }
            }
            for r in &mut i.readings {'''),('next = row.reading()','''next = row.reading();
                    if next.qty==r.qty && next.dimensions==r.dimensions{next.choice=r.choice;}
                    if let Some(e)=shapes.get(&(&row.link,&row.uid)){next.edges=(*e).clone();}''')])
mod('engine',[('if r.stale || r.unit != i.unit', '''if r.pending(){err("Selisih dimensi dan model. Pilih Revit atau dimensi dalam editor pekerjaan.");}
                if r.stale || r.unit != i.unit''')])
mod('reports',[('fmt(r.qty)','fmt(r.value())')])
mod('export/costs',[('num(s, r, 6, y.qty, Q, false)?;', 'num(s, r, 6, y.value(), Q, false)?;')])
mod('main',[('    selected: usize,','    by_type: bool,\n    selected: usize,'),('            selected: 0,','            by_type:false,\n            selected: 0,')])
mod('files',[('        let mut action = 0;\n        ui.horizontal_wrapped(|ui| {\n            if btn(ui, "Buat pekerjaan dari pilihan")','''        ui.checkbox(&mut self.by_type,"Ikuti semua elemen sejenis pada level dan zona yang sama, termasuk elemen baru").on_hover_text("Mencocokkan kategori, family, tipe, level, zona, tautan, metode, material dan satuan. Berlaku pada lingkup pemindaian.");
        let mut action = 0;
        ui.horizontal_wrapped(|ui| {
            if btn(ui, "Buat pekerjaan dari pilihan")'''),('            if action == 3 {','''            if self.by_type{
              for k in &picks{let rule=Rule::from(&s.rows[*k]);if !i.rules.contains(&rule){i.rules.push(rule);}}
            }
            if action == 3 {'''),('                self.selected = idx;','                self.by_type=false;self.selected = idx;')])
mod('edit',[('    unlink: HashSet<String>,','    decisions:HashMap<String,u8>,clear_rules:bool,\n    unlink: HashSet<String>,'),('            unlink: HashSet::new(),','            decisions:HashMap::new(),clear_rules:false,unlink: HashSet::new(),'),('                i.readings.retain','''                if self.clear_rules{i.rules.clear();}
                ensure!(self.unlink.is_empty()||i.rules.is_empty(),"Matikan aturan otomatis sebelum melepas sumber");
                for r in &mut i.readings{if let Some(v)=self.decisions.get(&r.key){r.choice=*v;}}
                i.readings.retain'''),(' for r in &i.readings{ui.horizontal(',''' if !i.rules.is_empty(){ui.checkbox(&mut f.clear_rules,format!("Matikan {} aturan otomatis dan pertahankan sumber saat ini",i.rules.len()));}
 for r in &i.readings{
 if r.conflict(){ui.horizontal_wrapped(|ui|{
 ui.colored_label(WARN,format!("ID {}  •  Selisih {} {}",r.element_id,fmt(r.calculated().unwrap()-r.qty),r.unit));
 let choice=f.decisions.entry(r.key.clone()).or_insert(r.choice);
 ui.selectable_value(choice,1,format!("Revit {}",fmt(r.qty)));
 ui.selectable_value(choice,2,format!("Dimensi {}",fmt(r.calculated().unwrap())));
 });}
 ui.horizontal('''),('fmt(r.qty),r.unit,r.label','fmt(r.value()),r.unit,r.label')])

