from pathlib import Path
def edit(file,changes):
 p=Path('src/'+file+'.rs');s=p.read_text()
 for a,b in changes:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s)
edit('export',[('.set_margins(0.5, 0.35, 0.4, 0.55, 0.18, 0.23)','.set_margins(1.18, 0.6, 0.65, 0.75, 0.25, 0.36)'),('.set_repeat_rows(1, 5)?',''),('        if total > 100 {','        if !heads.is_empty(){ s.set_repeat_rows(5,5)?; }\n        if total > 100 {'),('let footer = if self.public {','let footer = if !self.public {'),('"&LBOQ&C&A&R&P / &N".into()', '"&R&P / &N".into()')])
p=Path('src/export.rs')
s=p.read_text();s=s[:s.index('        let footer = if !self.public')]+'        s.set_footer("&R&P / &N");\n'+s[s.index('        Ok(s)',s.index('        let footer = if !self.public')):];p.write_text(s)
edit('export/forms',[('.set_margins(0.6, 0.5, 0.4, 0.5, 0.1, 0.1)', '.set_margins(1.18, 0.6, 0.65, 0.75, 0.25, 0.36)')])
edit('export/plan',[('.set_freeze_panes(5, 3)?\n        .set_repeat_rows(1, 4)?;', '.set_freeze_panes(5, 3)?;\n    if panels==1 {s.set_repeat_rows(23,23)?;}')])
edit('export/reference',[
('base().set_border(FormatBorder::Thin)','base().set_border(FormatBorder::Thin).set_border_color("#86939C").set_font_color("#162634")'),
('.set_print_scale(72)', '.set_print_scale(73).set_print_center_horizontally(true).set_footer("&R&P / &N")'),
('0.7, 0.7, 0.75, 0.75, 0.3, 0.3','1.18, 0.60, 0.65, 0.75, 0.25, 0.36'),
('0.45, 0.45, 0.5, 0.5, 0.2, 0.2','1.18, 0.60, 0.65, 0.75, 0.25, 0.36'),
('set_repeat_rows(0, 8)','set_repeat_rows(6, 8)'),
('let title = base().set_bold();','let title = base().set_bold().set_font_size(15);'),
('let head = mid.clone().set_bold().set_text_wrap();','let head = mid.clone().set_bold().set_text_wrap().set_background_color("#DAE3E9");'),
('15.75','19.5'),('field(s, 2, 0, 6,','s.set_row_height(0,5)?.set_row_height(1,27)?.set_row_height(5,9)?;\n    field(s, 2, 0, 6,'),
('&title.clone().set_shrink()', '&base().set_bold().set_shrink()'),
('page + size > 49','page + size > if breaks.is_empty(){39}else{44}'),
('#D9D9D9','#DCE6EC'),
('&a.name, &cell().set_bold().set_text_wrap()', '&a.name, &cell().set_bold().set_text_wrap().set_background_color("#E8EFF3").set_indent(1)'),
('s.set_repeat_rows(0, repeat - 1)?','let first=match name{"RAB LOG"=>12,"Backup Volume"=>11,"Harsat"=>3,_=>repeat-1};\n        s.set_repeat_rows(first, repeat - 1)?.set_footer("&R&P / &N")'),
('field(s, r, 0, 3, label, &base().set_font_size(10))?;', 's.set_row_height(r-1,19)?;\n        field(s, r, 0, 3, label, &base().set_font_size(11))?;'),
('&base().set_font_size(10).set_shrink()', '&base().set_font_size(12).set_shrink()'),
('r#"=IF(Proyek!C10="","",UPPER(Proyek!C10))"#','r#"=IF(Proyek!C10="","DOKUMEN ESTIMASI BIAYA",UPPER(Proyek!C10))"#'),
('r#"=IF(Proyek!C11="","",UPPER(Proyek!C11))"#','r#"=IF(Proyek!C11="","DRAF UNTUK PEMERIKSAAN",UPPER(Proyek!C11))"#'),
('let price = cell().set_num_format', 'let price = cell().set_align(Right).set_indent(1).set_num_format'),
('let txt = cell().set_shrink();','let txt = cell().set_indent(1).set_shrink();'),
('s.set_row_height(r - 1, 20)?;', 's.set_row_height(r - 1, 24)?;'),
('s.set_row_height(r - 1, 21)?;', 's.set_row_height(r - 1, 24)?;'),
('&[7., 8., 8., 8., 3., 9., 10., 16., 9., 13., 20., 21.]','&[6., 8., 8., 8., 3., 8., 10., 14., 9., 11., 18., 20.]'),
('    r = 17;', '''    s.set_print_scale(67).set_row_height(2,6)?.set_row_height(3,6)?.set_row_height(10,6)?.set_row_height(11,6)?.set_row_height(15,5)?;
    for j in 12..15{s.set_row_height(j,18)?;}
    let mut breaks=vec![];
    let mut used=210u32;
    let height=|x:&crate::Item| 24+17*(x.name.chars().count().div_ceil(36).clamp(1,12) as u32-1);
    r = 17;'''),
('    for (i, (_, items)) in groups.iter().enumerate() {','''    for (i, (_, items)) in groups.iter().enumerate() {
        let size=62+items.iter().map(|&j|height(&p.items[j])).sum::<u32>();
        if used>0 && used+size>925 && (size<=925 || used>800) {breaks.push(r-1);used=0;}
        used+=27;
        s.set_row_height(r-1,27)?;'''),
('&txt.clone().set_bold(),\n        )?;\n        r += 1;', '&txt.clone().set_bold().set_background_color("#E4ECF1"),\n        )?;\n        r += 1;'),
('let x = &p.items[a];','let x = &p.items[a];\n            if used+height(x)+55>960 && n>0 {breaks.push(r-1);used=0;}\n            used+=height(x);'),
('&format!("=RAB!C{j}"), &cell().set_text_wrap()', '&format!("=RAB!C{j}"), &cell().set_text_wrap().set_indent(1)'),
('17. * (x.name.chars().count().div_ceil(33).clamp(1, 12) as f64)','height(x) as f64'),
('        r += 2;\n    }\n    field(s, r, 0, 10, "JUMLAH PEKERJAAN"', '''        s.set_row_height(r-1,25)?.set_row_height(r,10)?;
        used+=35;
        r += 2;
    }
    if !breaks.is_empty(){s.set_page_breaks(&breaks)?;}
    s.set_row_height(r-1,29)?;
    field(s, r, 0, 10, "JUMLAH PEKERJAAN"'''),
('    let mut i = 0;\n    let mut r = 7;', '    s.set_row_height(0,27)?.set_row_height(1,20)?.set_row_height(2,21)?.set_row_height(3,22)?.set_row_height(4,22)?.set_row_height(5,5)?;\n    let mut i = 0;\n    let mut r = 7;'),
('                first = false;', '                s.set_row_height(r-1,25)?;\n                first = false;'),
('17. * x.name.chars().count().div_ceil(32).clamp(1, 12) as f64','22. + 16.*(x.name.chars().count().div_ceil(35).clamp(1,12)-1) as f64'),
('&cell().set_align(Center).set_bold().set_text_wrap(),','&cell().set_align(Center).set_bold().set_text_wrap().set_background_color("#DAE3E9"),')])
edit('reports',[('let mut y = 900.;','let mut first = true;\n    let mut y = 900.;'),('            start(w, p, title);\n            y = 119.;','''            if first { start(w,p,title); first=false; y=119.; }
            else {
                w.pages.push(String::new());
                w.line(36.,797.,558.,797.,0.6,RULE);
                w.right(558.,815.,8.,true,GREEN,&format!("HALAMAN   {:02}",w.pages.len()));
                y=40.;
            }'''),('w:h="16838"/>','w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1701" w:header="550" w:footer="550" w:gutter="0"/>')])
edit('reports/ahsp',[('fn header(w: &mut Paper, p: &Project) -> f32 {','fn header(w: &mut Paper, p: &Project,first:bool) -> f32 {'),('    let caption','    w.right(550.,815.,8.,true,MUTE,&format!("{:02}",w.pages.len()));\n    if first {\n    let caption'),('    grid(\n        w,\n        104.,','    }\n    let top=if first{104.}else{42.};\n    grid(\n        w,\n        top,'),('    140.','    top+36.'),('    let mut y = 900.;','    let first_page=w.pages.len();\n    let mut y = 900.;'),('header(w, p)','header(w,p,w.pages.len()==first_page)'),('13.', '15.'),('26. > 790.', '30. > 790.'),('39. > 790.', '45. > 790.')])
edit('reports/paper',[('for page in self.pages {','''for page in self.pages {
            // A4, single-sided left binding. Keep the original vector content and font metrics.
            let page=format!("q 0.89 0 0 0.89 53 46 cm\\n{page}\\nQ");''')])
