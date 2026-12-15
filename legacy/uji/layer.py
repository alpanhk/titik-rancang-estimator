from pathlib import Path
def patch(name,*pairs):
 p=Path('src/'+name+'.rs');s=p.read_text()
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s)
patch('export/plan',('.filter(|(_, x)| x.kind.eq_ignore_ascii_case(kind))','.filter(|(j, x)| x.kind.eq_ignore_ascii_case(kind) && !rows[*j].is_empty())'))
patch('lib',('model!(Reading {','model!(Reading {\n    thickness_mm:f64,'))
patch('bridge',('            key: self.key.clone(),','            thickness_mm:0.,key: self.key.clone(),'),('impl Snapshot {','''impl Row{
 pub fn layer(&self,mm:f64)->Reading{
 let mut r=self.reading();
 if mm>0.{
 r.thickness_mm=mm;r.unit="m³".into();
 r.dimensions=Some([r.qty,0.,mm/1000.]);
 r.label=format!("{} · luas × {} mm",r.label,engine::fmt(mm));
 r.source=format!("{} · {} m² × {} mm ÷ 1000",r.source,engine::fmt(r.qty),engine::fmt(mm));
 r.qty*=mm/1000.;
 }
 r
 }
}
impl Snapshot {'''),('.filter(|x| mapping::same(&x.unit, &i.unit) && !x.stale && x.quantity.is_some())','.filter(|x| (if r.thickness_mm>0.{mapping::same(&x.unit,"m²")&&mapping::same(&i.unit,"m³")}else{mapping::same(&x.unit,&i.unit)}) && !x.stale && x.quantity.is_some())'),('next = row.reading();','next = row.layer(r.thickness_mm);'))
patch('mapping',('pub struct Template {','pub struct Template {\n    pub thickness_mm:f64,'),('        let mut c = Candidate {','''        ensure!(t.thickness_mm.is_finite()&&(0.0..=10000.).contains(&t.thickness_mm),"Periksa tebal lapisan");
        let mut c = Candidate {'''),('                if !c.unit.is_empty() && c.unit != r.unit {','''                if t.thickness_mm>0.{
                 ensure!(same(&r.unit,"m²"),"Tebal lapisan hanya berlaku untuk sumber luas m²");
                 c.unit="m³".into();c.ids.push(j);c.quantity+=r.quantity.unwrap()*t.thickness_mm/1000.;continue;
                }
                if !c.unit.is_empty() && c.unit != r.unit {'''),('r.method == t.method && r.unit == c.unit','r.method == t.method && (if t.thickness_mm>0.{same(&r.unit,"m²")&&same(&c.unit,"m³")}else{r.unit==c.unit})'),('            let mut y = r.reading();','            let mut y = r.layer(t.thickness_mm);'),('    result\n}', '''    for name in ["Urugan pasir","Lantai kerja","Lapisan perata"]{
 result.push(Template{name:name.into(),method:"area".into(),category:"Lantai".into(),..Default::default()});
 }
    result
}'''))
patch('workshop',('                if ui.button("Uji aturan").clicked()', '''                ui.label("Tebal mm • 0 = ukur langsung");
                ui.add(e::DragValue::new(&mut w.rule.thickness_mm).range(0.0..=10000.).max_decimals(3));
                if ui.button("Uji aturan").clicked()'''),('            w.rows = mapping::propose','''            ensure!(list.iter().all(|t|!["Urugan pasir","Lantai kerja","Lapisan perata"].contains(&t.name.as_str())||t.thickness_mm>0.||t.method=="volume"),"Isi tebal lapisan atau gunakan sumber volume");
            w.rows = mapping::propose'''))

