from pathlib import Path
p=Path('src/bridge.rs');s=p.read_text()
s=s.replace('''label: format!(
                "{} · {} · {} {}",
                self.category, self.type_name, self.material, self.method
            ),''','''label: [self.category.as_str(), self.type_name.as_str(), self.material.as_str(),match self.method.as_str(){
                "area" if self.category=="Dinding"=>"Sisi dalam","area"=>"Luas","exterior"=>"Sisi luar","length"=>"Panjang","volume"=>"Volume","material_area"=>"Luas lapisan","material_volume"=>"Volume bahan","count"=>"Jumlah","weight"=>"Berat",_=>&self.method
            }].into_iter().filter(|v|!v.is_empty()).collect::<Vec<_>>().join(" · "),''')
p.write_text(s)
p=Path('src/edit.rs');s=p.read_text().replace('fmt(r.calculated().unwrap()-r.qty)','fmt(r.qty-r.calculated().unwrap())').replace('let choice=f.decisions.entry','let choice=f.decisions.entry');p.write_text(s)
p=Path('src/export/takeoff.rs');s=p.read_text().replace('    pub value: f64,\n','')
s='\n'.join(v for v in s.splitlines() if not v.strip().startswith('value:'))+'\n'
s=s.replace('let expr = sum(&g, src);','let expr = if diff || y.dimensions.is_none(){sum(&g, src)}else{"dim".into()};')
s=s.replace('    let mut src = 7;', '''    let mut src = 7;
    let mut print_row=15;
    let mut last=None;''')
s=s.replace('        for (k, y) in i.readings.iter().enumerate() {','''        if last!=Some(&i.group){print_row+=1;last=Some(&i.group);}
        let mut manual_row=print_row;
        for g in measure::groups(i){
            let y=&i.readings[g[0]];
            for k in &g{s.write_number(src-1+*k as u32,10,(src+g[0] as u32) as f64)?;}
            manual_row+=1+u32::from(y.conflict()&&y.choice!=2);
        }
        for (k,d) in i.details.iter().enumerate(){
          if measure::manual(d,&i.unit).is_some(){
            cached(s,src+i.readings.len() as u32+k as u32,6,&format!("'Backup Volume'!O{}",manual_row+k as u32),d.qty,Q,&TEXT)?;
          }
        }
        print_row=manual_row+i.details.len() as u32+u32::from(i.details.is_empty()&&i.readings.is_empty())+u32::from(i.override_qty.is_some());
        for (k, y) in i.readings.iter().enumerate() {''')
s=s.replace('    super::sketch::append(b)','    s.set_column_hidden(10)?;\n    super::sketch::append(b)')
a=s.index('    let mut ranges = vec![];',s.index('fn sum('));b=s.index('\n}',a)
s=s[:a]+'''    let a=base+v[0] as u32;let z=base+*v.last().unwrap() as u32;
    if a==z{format!("Rincian!G{a}")}else{format!("SUMIF(Rincian!K{a}:K{z},{a},Rincian!G{a}:G{z})")}'''+s[b:]
s=s.replace('r#"IF(K{r}="Dimensi",H{r},I{r})"#','r#"IF(K{r}="Dimensi",H{r},I{r})"#')
s=s.replace('s.write_string_with_format(r - 1, 10, y.verdict(), &style)?;', '''s.write_string_with_format(r - 1, 10, y.verdict(), &style)?;''').replace('&format!(r#"IF(K{r}="Dimensi",H{r},I{r})"#),','&if y.choice==2 {format!("H{r}")}else{format!("I{r}")},')
p.write_text(s)
p=Path('src/export/reference.rs');s=p.read_text().replace('let rows = super::takeoff::lines(x, src);','let rows = super::takeoff::lines(x, src);').replace('let label = if k == 0 {','let label = if k == 0 {')
s=s.replace('let note = if v.warn {','let note = if v.warn {')
s=s.replace('field(s, r, 11, 11, &format!("=PRODUCT(I{r}:K{r})"), &qty)?;', 'field(s, r, 11, 11, &format!("=PRODUCT(I{r}:K{r})"), &qty)?;')
s=s.replace('        field(s, f, 15, 15, &format!("=Volume!J{}", row(i)), &yellow)?;', '''        field(s, f, 15, 15, &format!("=Volume!J{}", row(i)), &yellow)?;
        s.set_row_height(13,6)?;''')
s=s.replace('let label = if k == 0 {','let label = if k == 0 {').replace('        if last != Some(&x.group) {','        if last != Some(&x.group) {\n            s.set_row_height(r-1,24)?;')
p.write_text(s)
p=Path('src/engine.rs');s=p.read_text().replace('if r.pending() {','if r.pending() {')
p.write_text(s)
p=Path('examples/bim.rs');s=p.read_text().replace('    export::export(&p,', '''    let demo=std::path::Path::new("uji/Contoh-Revit.tre3");
    if !demo.exists(){save(demo,&mut p,"Uji geometri tiga dinding",true)?;let q=read(demo,None)?;assert_eq!(q.items,p.items);}
    export::export(&p,''')
p.write_text(s)
p=Path('setup.iss');s=p.read_text().replace('{app}\\revit','{app}\\revit-bim');p.write_text(s)

