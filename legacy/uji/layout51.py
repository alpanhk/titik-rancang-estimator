from pathlib import Path
p=Path('src/export/reference.rs')
s=p.read_text()
s=s.replace('fn base()', '''// Calibri 12 at a common zoom. The last column absorbs Excel pixel rounding.
const PRINT_ZOOM: u16 = 78;
const HEADER: &str = "#DCE6EC";
fn grid_widths(s: &mut Worksheet, widths: &[f64], first: usize, landscape: bool) -> Result<()> {
    let pixels: u32 = if landscape { 1266 } else { 832 };
    let sum = widths[first..].iter().sum::<f64>();
    let mut left = pixels;
    for (i, width) in widths.iter().enumerate() {
        if i < first {
            s.set_column_width(i as u16, *width)?;
            continue;
        }
        let w = if i+1 == widths.len() { left } else { (pixels as f64 * width / sum).round() as u32 };
        s.set_column_width_pixels(i as u16, w)?;
        left -= w;
    }
    Ok(())
}
fn base()''')
s=s.replace('set_print_scale(68)','set_print_scale(PRINT_ZOOM)').replace('set_print_center_horizontally(true)','set_print_center_horizontally(false)')
a=s.index('    for (j, width)');b=s.index('    let mid',a)
s=s[:a]+'''    grid_widths(s, &[13.,42.,9.,8.,12.3,14.6,15.],0,false)?;
    let title = center().set_font_size(19);
'''+s[b:]
s=s.replace('if breaks.is_empty() { 39 } else { 44 }','if breaks.is_empty() { 34 } else { 38 }')
s=s.replace('    for (i, v) in widths.iter().enumerate() {\n        s.set_column_width(i as u16, *v)?;\n    }','''    if name == "COVER EE" {
        for (i,v) in widths.iter().enumerate() { s.set_column_width(i as u16,*v)?; }
    } else {
        let wide = name == "Backup Volume";
        if wide { s.set_landscape(); }
        s.set_print_scale(PRINT_ZOOM);
        grid_widths(s,widths,if name=="Harsat" {2} else {0},wide)?;
    }''')
s=s.replace('6., 8., 8., 8., 3., 8., 10., 14., 9., 11., 18., 20.', '6., 7., 7., 7., 3., 7., 9., 14., 10., 11., 18., 20.')
s=s.replace('    let mid = mid.set_font_size(13);\n    let price = price.set_font_size(13);\n    let txt = txt.set_font_size(13);\n    s.set_print_scale(62)','    s').replace('cell().set_font_size(13).set_text_wrap()', 'cell().set_text_wrap()').replace('    s.set_print_scale(74);','')
s=s.replace('div_ceil(36)','div_ceil(30)').replace('> 965','> 820').replace('<= 965','<= 820').replace('used > 800','used > 675').replace('> 980','> 840')
s=s.replace('set_font_size(11)','set_font_size(12)').replace('base().set_bold(),\n    )?;\n    field(\n        s,\n        2,\n        3,','center().set_font_size(19),\n    )?;\n    field(\n        s,\n        2,\n        3,')
s=s.replace('set_background_color("#C6E0B4")','set_background_color(HEADER)').replace('set_background_color("#DAE3E9")','set_background_color(HEADER)').replace('set_background_color("#DCE6EC")','set_background_color(HEADER)').replace('set_background_color("#FFFF00")','set_background_color("#E8EFF3")')
s=s.replace('let green =','let volume_header =').replace('&green)?','&volume_header)?').replace('let yellow =','let volume_total =').replace('&yellow','&volume_total')
s=s.replace('s.set_row_height(r - 1, 25)?.set_row_height(r, 10)?;', 's.set_row_height(r - 1, 25)?.set_row_height(r, 6)?;')
p.write_text(s)

