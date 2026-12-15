//! Uji simpan aktual R5: satu elemen 891537 (area) dari snapshot NSMTS via
//! jalur produksi quick::groups -> quick::preview -> engine::save -> engine::read.
//! Tujuan hanya berkas baru K\R5\Uji R5\NSMTS - Uji 891537.tre3 (tidak ditimpa).
//! Jalankan: cargo run --offline --locked --example qa_r5_save
use anyhow::{ensure, Result};
use tr_estimator::{bridge, engine, quick, Project};

fn proyek_baru() -> Project {
    Project {
        name: "Uji NSMTS - 891537".into(),
        date: engine::today(),
        // Alamat dan reviewer sengaja kosong: tidak ada data untuk mengarang.
        ..Default::default()
    }
}

fn main() -> Result<()> {
    let k = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).parent().expect("akar K").to_path_buf();
    let snap_path = k.join("R5/live-Project/snapshot.json");
    let target = k.join("R5/Uji R5/NSMTS - Uji 891537.tre3");
    ensure!(!target.exists(), "Tujuan sudah ada, tidak ditimpa: {}", target.display());

    let snap = bridge::Snapshot::load(&snap_path)?;
    let row_idx = snap
        .rows
        .iter()
        .position(|r| r.element_id == "891537" && r.method == "area")
        .expect("baris area 891537 ada di snapshot");
    let baris = &snap.rows[row_idx];
    let qty_baris = baris.quantity.expect("kuantitas baris 891537 ada");
    ensure!((qty_baris - 16.7064).abs() < 1e-6, "qty baris 891537 tidak 16,7064: {qty_baris}");

    let p = proyek_baru();
    let gs = quick::groups(&p, &snap);
    let grup = gs
        .iter()
        .find(|g| g.rows.contains(&row_idx))
        .expect("kelompok untuk 891537 ada");
    ensure!(grup.group.count == 4, "grup 891537 diharapkan 4 elemen, aktual {}", grup.group.count);
    ensure!((grup.group.qty - 47.8424225).abs() < 1e-6, "qty kelompok penuh {}", grup.group.qty);
    ensure!(grup.group.method == "area", "metode kelompok {}", grup.group.method);

    let choice = quick::Choice {
        id: grup.group.id.clone(),
        analysis: String::new(),
        price: 0.,
        keys: vec![baris.key.clone()],
    };
    let mut next = quick::preview(&p, &snap, &[choice.clone()])?;
    ensure!(next.items.len() == 1, "harus tepat 1 pekerjaan baru, aktual {}", next.items.len());
    let item = &next.items[0];
    ensure!((item.qty() - 16.7064).abs() < 1e-6, "qty pekerjaan {}", item.qty());
    ensure!(item.readings.len() == 1, "readings harus 1, aktual {}", item.readings.len());
    ensure!(item.readings[0].key == baris.key, "key reading tidak sama");
    ensure!(item.readings[0].uid == baris.uid, "UID reading tidak sama");
    ensure!(item.unit == baris.unit, "satuan tidak sama");
    ensure!(item.price == 0. && item.analysis.is_empty(), "harga tidak boleh terisi otomatis");

    engine::save(&target, &mut next, "R5 qa_r5_save", true)?;
    let baca = engine::read(&target, None)?;
    ensure!(baca.items.len() == 1, "baca ulang harus 1 item");
    let it = &baca.items[0];
    ensure!((it.qty() - 16.7064).abs() < 1e-6, "qty baca ulang {}", it.qty());
    ensure!(it.readings.len() == 1 && it.readings[0].key == baris.key, "key baca ulang beda");
    ensure!(it.readings[0].uid == baris.uid, "UID baca ulang beda");
    ensure!(it.unit == baris.unit, "satuan baca ulang beda");
    ensure!(it.price == 0. && it.analysis.is_empty(), "harga baca ulang terisi");
    // Model pada kunci sumber adalah segmen pertama key (model/link/source/uid/method/material).
    ensure!(it.readings[0].key.split('/').next() == Some(snap.model_id.as_str()), "model pada key != model_id snapshot");
    ensure!(baca.model == next.model, "model proyek berubah saat simpan/baca");

    // Duplikasi: preview pilihan yang sama atas proyek terbaca tidak menambah item.
    let lagi = quick::preview(&baca, &snap, &[choice])?;
    ensure!(lagi.items.len() == baca.items.len(), "duplikasi: item bertambah dari {} ke {}", baca.items.len(), lagi.items.len());
    println!("PASS utama 891537: qty=16.7064 unit={} countGrup={} duplikat=tidak", it.unit, grup.group.count);

    // Material pasir dan beton: hanya bila didukung quick pada snapshot ini.
    for (label, kata) in [("pasir", "pasir"), ("beton", "beton")] {
        let ketemu = gs.iter().find(|g| {
            g.group.material.to_lowercase().contains(kata)
                && g.group.qty > 0.
                && g.group.method.starts_with("material_")
        });
        match ketemu {
            None => println!("SKIP {label}: tidak ada kelompok material_{label} pada snapshot"),
            Some(g) => {
                let c = quick::Choice {
                    id: g.group.id.clone(),
                    analysis: String::new(),
                    price: 0.,
                    keys: vec![g.keys[0].clone()],
                };
                let mut uji = proyek_baru();
                let hasil = quick::preview(&uji, &snap, &[c.clone()])?;
                ensure!(hasil.items.len() == 1, "{label}: harus 1 item subset");
                let q = hasil.items[0].qty();
                ensure!(q > 0., "{label}: qty subset harus positif");
                let lagi = quick::preview(&hasil, &snap, &[c])?;
                ensure!(lagi.items.len() == hasil.items.len(), "{label}: duplikasi subset");
                println!("PASS {label}: subset 1 kunci qty={q} unit={} duplikat=tidak", hasil.items[0].unit);
                let _ = &mut uji;
            }
        }
    }
    println!("SELESAI target={}", target.display());
    Ok(())
}
