use super::*;
use std::collections::{BTreeMap, HashMap};
pub(super) fn write(b: &mut Book) -> Result<()> {
    let p = b.p;
    let mut groups: BTreeMap<String, u32> = BTreeMap::new();
    for (i, x) in p.items.iter().enumerate() {
        groups.entry(x.group.to_lowercase()).or_insert(row(i));
    }
    let t = end(groups.len()) + 1;
    let s=b.sheet("Rekap","Rekapitulasi anggaran biaya","Nilai per kelompok sebelum biaya tambahan. Biaya umum dan keuntungan dihitung dari jumlah pekerjaan.",&[14,35,18,27],&["Urutan","Kelompok / komponen","Porsi / tarif","Jumlah (Rp)"],t+12)?;
    for (i, &src) in groups.values().enumerate() {
        let r = row(i);
        num(s, r, 1, (i + 1) as f64, "00", false)?;
        let g = &p.items[(src - 7) as usize].group;
        text(s, r, 2, if g.is_empty() { "Tanpa kelompok" } else { g })?;
        line(s, r, &[(g, 30)])?;
        fx(s, r, 3, format!(r#"IFERROR(E{r}/E{t},"")"#), PCT)?;
        let e = end(p.items.len());
        fx(
            s,
            r,
            4,
            format!("SUMPRODUCT(--(RAB!D7:D{e}=RAB!D{src}),RAB!J7:J{e})"),
            RP,
        )?;
    }
    for (i,(label,f)) in [
("Jumlah pekerjaan",format!("SUM(E7:E{})",t-1)),
("Biaya umum",format!("E{t}*D{}/100",t+1)),
("Keuntungan",format!("E{t}*D{}/100",t+2)),
("Penerapan SMKK","SMKK!F7".into()),
("Dasar pengenaan pajak",format!("SUM(E{t}:E{})",t+3)),
("Pajak",format!("E{}*D{}/100",t+4,t+5)),
("Sebelum pembulatan",format!("SUM(E{}:E{})",t+4,t+5)),
("Selisih pembulatan",format!("E{}-E{}",t+8,t+6)),
("Nilai akhir",format!("IF(Proyek!C24>0,IF(Proyek!C25=1,INT(E{}/Proyek!C24),ROUND(E{}/Proyek!C24,0))*Proyek!C24,E{})",t+6,t+6,t+6)),
].iter().enumerate(){
let r=t+i as u32;
let st=if [0,4,6,8].contains(&i){&*TOT}else{&*TEXT};
s.set_row_height(r-1,24)?;
band(s,r,1,2,label,st)?;
if [1,2,5].contains(&i){fx(s,r,3,format!("Proyek!C{}",match i{1=>20,2=>21,_=>22}),RATE)?;}else{s.write_blank(r-1,3,st)?;}
if i==8||i==0{cached(s,r,4,f,if i==8{p.total()}else{p.direct()},RP,st)?;}else{s.write_formula_with_format(r-1,4,f.as_str(),&val(st,RP))?;}
}
    band(s, t + 10, 1, 4, "Terbilang dalam rupiah penuh", &NOTE)?;
    band(s, t + 11, 1, 4, "", &TEXT)?;
    s.write_formula_with_format(t + 10, 1, "Terbilang!B14", &TEXT.clone().set_bold())?
        .set_row_height(t + 10, 58)?;
    let cover = b.wb.worksheet_from_name("Sampul")?;
    cached(
        cover,
        16,
        1,
        &format!("Rekap!E{}", t + 8),
        p.total(),
        RP,
        &plain().set_font_size(20).set_bold().set_font_color(SEA),
    )?;
    rab(b)?;
    boq(b)?;
    volume(b)?;
    prices(b)?;
    spelling(b, t + 8)?;
    let s=b.sheet("SMKK","Biaya penerapan SMKK","Anggaran tunggal dari profil proyek. Rincian alokasi di bawah digunakan untuk mencocokkan pagu, tanpa penambahan kedua.",&[15,36,12,15,23,24,30],&["Kode","Kebutuhan","Satuan","Volume","Jumlah (Rp)","Harga satuan","Dasar / bukti"],21)?;
    labels(s, 7, 1, &["SMKK", "Pagu keselamatan konstruksi", "LS"])?;
    num(s, 7, 4, 1., "0", false)?;
    fx(s, 7, 5, "E7*G7", RP)?;
    fx(s, 7, 6, "Proyek!C23", RP)?;
    text(s, 7, 7, "Profil proyek")?;
    band(
        s,
        9,
        1,
        7,
        "Rincian alokasi untuk diisi sesuai lingkup proyek",
        &TOT,
    )?;
    for r in 10..20 {
        for c in [1, 2, 3, 4, 6, 7] {
            blank(
                s,
                r,
                c,
                match c {
                    4 => Q,
                    6 => RP,
                    _ => "",
                },
            )?;
        }
        s.set_row_height(r - 1, 25)?;
        fx(
            s,
            r,
            5,
            format!(r#"IF(COUNT(E{r},G{r})<2,"",E{r}*G{r})"#),
            RP,
        )?;
    }
    band(s, 20, 1, 4, "Jumlah rincian", &TOT)?;
    fx(s, 20, 5, "SUM(F10:F19)", RP)?;
    band(s, 21, 1, 4, "Sisa pagu", &TOT)?;
    fx(s, 21, 5, "F7-F20", RP)?;
    Ok(())
}
fn rab(b: &mut Book) -> Result<()> {
    let p = b.p;
    let e = end(p.items.len());
    let s=b.sheet("RAB","Rencana anggaran biaya","Pilih WBS untuk menelusuri volume. Harga langsung dan RAP per satuan dapat diisi di kolom L dan M. Angka menggunakan presisi penuh.",&[13,37,20,19,9,15,16,21,23,25,21,21],&["WBS","Pekerjaan","Kelompok","Lokasi","Satuan","Volume","Kode AHSP","HSP (Rp)","Jumlah (Rp)","Sumber","Harga langsung","RAP / satuan"],e+1)?;
    for (i, x) in p.items.iter().enumerate() {
        let r = row(i);
        jump(s, r, 1, "Volume", &format!("B{r}"), &x.code)?;
        labels(s, r, 2, &[&x.name, &x.group, &x.location, &x.unit])?;
        cached(s, r, 6, &format!("Volume!J{r}"), x.qty(), Q, &TEXT)?;
        let price = if x.analysis.is_empty() {
            text(s, r, 7, "")?;
            num(s, r, 11, x.price, RP, true)?;
            format!("L{r}")
        } else if let Some(j) = p.analyses.iter().position(|a| a.code == x.analysis) {
            jump(s, r, 7, "HSP", &format!("B{}", row(j)), &x.analysis)?;
            format!("HSP!I{}", row(j))
        } else {
            text(s, r, 7, &x.analysis)?;
            "0".to_string()
        };
        cached(s, r, 8, &price, p.hsp(x), RP, &TEXT)?;
        cached(
            s,
            r,
            9,
            &format!("G{r}*I{r}"),
            x.qty() * p.hsp(x),
            RP,
            &TEXT,
        )?;
        text(s, r, 10, &x.source)?;
        if x.rap != 0. {
            num(s, r, 12, x.rap, RP, true)?;
        } else {
            blank(s, r, 12, RP)?;
        }
        line(
            s,
            r,
            &[
                (&x.name, 31),
                (&x.code, 11),
                (&x.group, 16),
                (&x.location, 16),
                (&x.analysis, 13),
                (&x.source, 21),
            ],
        )?;
    }
    band(s, e + 1, 1, 8, "Jumlah pekerjaan", &TOT)?;
    cached(s, e + 1, 9, &format!("SUM(J7:J{e})"), p.direct(), RP, &TOT)?;
    s.set_row_height(e, 25)?;
    Ok(())
}
fn volume(b: &mut Book) -> Result<()> {
    let p = b.p;
    let cnt = p
        .items
        .iter()
        .map(|x| (x.details.len() + x.readings.len()).max(1))
        .sum();
    let s=b.sheet("Rincian","Bukti perhitungan volume","Kuantitas manual bertanda negatif mengurangi volume. Nilai model berasal dari pembacaan elemen. Data lama perlu disinkronkan.",&[14,32,14,22,12,17,37,41,18],&["WBS","Pekerjaan","Sumber","Lokasi / level","Satuan","Kuantitas","Catatan / metode","Identitas elemen","Status"],end(cnt))?;
    let mut r = 7;
    let mut ranges = vec![];
    for x in &p.items {
        let start = r;
        for y in &x.readings {
            labels(s, r, 1, &[&x.code, &x.name, "Revit", &y.level, &y.unit])?;
            num(s, r, 6, y.value(), Q, false)?;
            let label = format!("{}  {}", y.label, y.source);
            labels(
                s,
                r,
                7,
                &[
                    &label,
                    &y.key,
                    if y.stale {
                        "Data lama"
                    } else if y.unit != x.unit {
                        "Cek satuan"
                    } else {
                        "Model"
                    },
                ],
            )?;
            line(
                s,
                r,
                &[(&x.name, 27), (&label, 32), (&y.key, 35), (&y.level, 18)],
            )?;
            r += 1;
        }
        for y in &x.details {
            labels(s, r, 1, &[&x.code, &x.name, "Manual", &y.location, &x.unit])?;
            num(s, r, 6, y.qty, Q, true)?;
            text(s, r, 7, &y.note)?;
            line(s, r, &[(&x.name, 27), (&y.note, 31), (&y.location, 18)])?;
            r += 1;
        }
        if r == start {
            labels(s, r, 1, &[&x.code, &x.name, "Manual", &x.location, &x.unit])?;
            blank(s, r, 6, Q)?;
            text(s, r, 9, "Belum diisi")?;
            line(s, r, &[(&x.name, 27)])?;
            r += 1;
        }
        ranges.push((start, r - 1));
    }
    let s=b.sheet("Volume","Backup volume pekerjaan","Pilih WBS untuk melihat bukti. Angka pengganti, termasuk nol, mengesampingkan hasil ukur sampai sel dikosongkan.",&[14,35,11,16,16,16,16,16,16,16,33,22],&["WBS","Pekerjaan","Satuan","Revit","Tambahan","Pengurangan","Hasil ukur","Pengganti","Dipakai","Selisih","Alasan pengganti","Status"],end(p.items.len()))?;
    for (i, x) in p.items.iter().enumerate() {
        let r = row(i);
        let (lo, hi) = ranges[i];
        jump(s, r, 1, "Rincian", &format!("B{lo}"), &x.code)?;
        labels(s, r, 2, &[&x.name, &x.unit])?;
        let q = format!("Rincian!G{lo}:G{hi}");
        let m = format!("Rincian!D{lo}:D{hi}");
        fx(s, r, 4, format!(r#"SUMIF({m},"Revit",{q})"#), Q)?;
        fx(s, r, 5, format!(r#"SUMIFS({q},{m},"Manual",{q},">0")"#), Q)?;
        fx(s, r, 6, format!(r#"-SUMIFS({q},{m},"Manual",{q},"<0")"#), Q)?;
        fx(s, r, 7, format!("E{r}+F{r}-G{r}"), Q)?;
        if let Some(v) = x.override_qty {
            num(s, r, 8, v, Q, true)?;
        } else {
            blank(s, r, 8, Q)?;
        }
        cached(
            s,
            r,
            9,
            &format!(r#"IF(I{r}="",H{r},I{r})"#),
            x.qty(),
            Q,
            &TOT,
        )?;
        fx(s, r, 10, format!("J{r}-H{r}"), Q)?;
        s.write_string_with_format(r - 1, 11, &x.reason, &EDIT)?;
        fx(
            s,
            r,
            12,
            format!(
                r#"IF(J{r}<0,"Negatif",IF(I{r}="",IF(COUNT({q})=0,"Tanpa sumber","Hasil ukur"),IF(L{r}="","Isi alasan","Pengganti")))"#
            ),
            "",
        )?;
        line(s, r, &[(&x.name, 30), (&x.reason, 28)])?;
    }
    Ok(())
}

pub(super) fn analysis_rows(p: &Project) -> Vec<(u32, u32)> {
    let mut r = 7;
    p.analyses
        .iter()
        .map(|a| {
            let lo = r;
            r += a.components.len().max(1) as u32;
            (lo, r - 1)
        })
        .collect()
}
fn prices(b: &mut Book) -> Result<()> {
    let p = b.p;
    let ranges = analysis_rows(p);
    let s=b.sheet("HSP","Daftar harga satuan pekerjaan","Pilih kode untuk membuka analisis. Tarif AHSP otomatis nonaktif bila biaya umum atau keuntungan di rekap lebih dari nol.",&[16,39,10,22,22,22,15,23,31],&["Kode","Pekerjaan","Satuan","Upah","Bahan","Alat / lain","Tambahan","HSP (Rp)","Acuan"],end(p.analyses.len()))?;
    for (i, a) in p.analyses.iter().enumerate() {
        let r = row(i);
        let (lo, hi) = ranges[i];
        jump(s, r, 1, "AHSP", &format!("B{lo}"), &a.code)?;
        labels(s, r, 2, &[&a.name, &a.unit])?;
        for (j, kind) in ["Upah", "Bahan"].iter().enumerate() {
            fx(
                s,
                r,
                4 + j as u16,
                format!(r#"SUMIF(AHSP!L{lo}:L{hi},"{kind}",AHSP!O{lo}:O{hi})"#),
                RP,
            )?;
        }
        fx(s, r, 6, format!("SUM(AHSP!O{lo}:O{hi})-E{r}-F{r}"), RP)?;
        fx(s, r, 7, format!("IF(OR(Proyek!$C$20>0,Proyek!$C$21>0),0,AHSP!H{lo})"), RATE)?;
        cached(
            s,
            r,
            8,
            &format!("SUM(E{r}:G{r})*(1+H{r}/100)"),
            p.analysis_price(a),
            RP,
            &TOT,
        )?;
        text(s, r, 9, &a.source)?;
        line(s, r, &[(&a.name, 33), (&a.source, 26), (&a.code, 13)])?;
    }
    let last = ranges.last().map(|x| x.1).unwrap_or(7);
    let s=b.sheet("AHSP","Analisis harga satuan pekerjaan","Tambahan per kode di baris pertama. Pembagi kosong atau nol berlaku sebagai satu. Pembulatan 1 berarti dua desimal per komponen.",&[15,32,9,19,15,14,13,25,12,11,13,26,21,22,10],&["Kode","Pekerjaan","Satuan","Kelompok","Kode HSD","Koefisien","Tambahan %","Sumber","Pembagi","Bulat 1/0","Jenis","Komponen","HSD (Rp)","Jumlah (Rp)","Sat. HSD"],last)?;
    let mut map = HashMap::new();
    for (i, x) in p.resources.iter().enumerate() {
        map.entry(&x.code).or_insert(row(i));
    }
    for (i, a) in p.analyses.iter().enumerate() {
        let (lo, hi) = ranges[i];
        for r in lo..=hi {
            labels(s, r, 1, &[&a.code, &a.name, &a.unit, &a.group])?;
            if r == lo {
                num(s, r, 7, a.overhead, RATE, true)?;
                num(s, r, 10, a.round_components as i32 as f64, "0", true)?;
            } else {
                cached(s, r, 7, &format!("H{lo}"), a.overhead, RATE, &TEXT)?;
                cached(
                    s,
                    r,
                    10,
                    &format!("K{lo}"),
                    a.round_components as i32 as f64,
                    "0",
                    &TEXT,
                )?;
            }
            text(s, r, 8, &a.source)?;
            let Some(c) = a.components.get((r - lo) as usize) else {
                text(s, r, 12, "Tanpa komponen")?;
                continue;
            };
            num(s, r, 6, c.coef, Q, true)?;
            num(s, r, 9, c.divisor, Q, true)?;
            let mut label = "Kode tidak ditemukan";
            if let Some(&h) = map.get(&c.code) {
                jump(s, r, 5, "HSD", &format!("B{h}"), &c.code)?;
                label = &p.resources[(h - 7) as usize].name;
                for (j, k) in [(11, "E"), (12, "C"), (13, "F"), (15, "D")] {
                    fx(
                        s,
                        r,
                        j,
                        format!("HSD!{k}{h}"),
                        if j == 13 { RP } else { "" },
                    )?;
                }
            } else {
                text(s, r, 5, &c.code)?;
                text(s, r, 12, label)?;
            }
            let raw = format!("G{r}*N{r}/IF(J{r}>0,J{r},1)");
            fx(s, r, 14, format!("IF(K{r}=1,ROUND({raw},2),{raw})"), RP)?;
            line(
                s,
                r,
                &[
                    (&a.name, 27),
                    (&a.source, 21),
                    (&a.group, 15),
                    (label, 21),
                    (&a.code, 12),
                    (&c.code, 12),
                ],
            )?;
        }
    }
    let s=b.sheet("HSD","Harga satuan dasar","Harga per satuan tenaga kerja, bahan dan peralatan. Perubahan harga diterapkan pada seluruh analisis terkait.",&[17,42,11,15,23,39,22],&["Kode","Uraian","Satuan","Kelompok","Harga (Rp)","Sumber","Pemeriksaan"],end(p.resources.len()))?;
    for (i, x) in p.resources.iter().enumerate() {
        let r = row(i);
        labels(s, r, 1, &[&x.code, &x.name, &x.unit, &x.kind])?;
        num(s, r, 5, x.price, RP, true)?;
        text(s, r, 6, &x.source)?;
        fx(
            s,
            r,
            7,
            format!(r#"IF(F{r}<=0,"Cek harga",IF(G{r}="","Isi sumber",""))"#),
            "",
        )?;
        line(s, r, &[(&x.name, 36), (&x.source, 33), (&x.code, 14)])?;
    }
    Ok(())
}
fn spelling(b: &mut Book, total: u32) -> Result<()> {
    let s=b.sheet("Terbilang","Terbilang nilai akhir","Bilangan bulat terdekat dalam rupiah. Berlaku untuk nilai nonnegatif di bawah satu kuadriliun.",&[16,13,13,13,14,14,38],&["Satuan","Kelompok","Ratusan","Sisa","Puluhan","Satuan","Sebutan"],15)?;
    let words = r#""","satu","dua","tiga","empat","lima","enam","tujuh","delapan","sembilan""#;
    for (i, suffix) in ["triliun", "miliar", "juta", "ribu", ""].iter().enumerate() {
        let r = row(i);
        let factor = 1000u64.pow(4 - i as u32);
        text(s, r, 1, if i == 4 { "rupiah" } else { suffix })?;
        fx(
            s,
            r,
            2,
            format!("MOD(INT(ROUND(Rekap!E{total},0)/{factor}),1000)"),
            "0",
        )?;
        for (j, f) in [
            (3, format!("INT(C{r}/100)")),
            (4, format!("MOD(C{r},100)")),
            (5, format!("INT(E{r}/10)")),
            (6, format!("MOD(E{r},10)")),
        ] {
            fx(s, r, j, f, "0")?;
        }
        let hundred =
            format!(r#"IF(D{r}=0,"",IF(D{r}=1,"seratus ",CHOOSE(D{r}+1,{words})&" ratus "))"#);
        let units = format!("CHOOSE(G{r}+1,{words})");
        let lower = format!(
            r#"IF(E{r}=10,"sepuluh",IF(E{r}=11,"sebelas",IF(F{r}=1,{units}&" belas",IF(F{r}>1,CHOOSE(F{r}+1,{words})&" puluh ","")&{units})))"#
        );
        let val = format!(r#"TRIM({hundred}&{lower}&" {suffix}")"#);
        let val = if i == 3 {
            format!(r#"IF(C{r}=1,"seribu",{val})"#)
        } else {
            val
        };
        fx(s, r, 7, format!(r#"IF(C{r}=0,"",{val})"#), "")?;
        s.set_row_height(r - 1, 34)?;
    }
    band(s, 14, 1, 7, "", &TOT)?;
    s.write_formula_with_format(13,1,Formula::new(format!(r#"IF(OR(Rekap!E{total}<0,ROUND(Rekap!E{total},0)>=1E15),"Periksa nilai",IF(ROUND(Rekap!E{total},0)=0,"Nol rupiah",TRIM(H7&" "&H8&" "&H9&" "&H10&" "&H11&" rupiah")))"#)),&TOT)?.set_row_height(13,65)?;
    Ok(())
}
