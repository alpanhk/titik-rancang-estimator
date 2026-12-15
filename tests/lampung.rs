//! Uji integrasi impor gabungan Lampung terhadap berkas acuan aktual.
//! Workbook privat tidak disertakan sebagai payload: tetapkan LAMPUNG_XLSX ke
//! salinan read-only di mesin uji, atau letakkan lampung.xlsx di ../fixtures
//! relatif terhadap root crate. Tes ditandai #[ignore] secara eksplisit per
//! konvensi harness — bukan lulus diam-diam — dan dijalankan dengan
//! `cargo test --test lampung -- --ignored` plus env tersebut.
use std::collections::HashSet;
use std::path::PathBuf;

#[test]
#[ignore = "Requires private Lampung reference; set LAMPUNG_XLSX"]
fn lampung_aktual() {
    let path = std::env::var_os("LAMPUNG_XLSX")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../fixtures/lampung.xlsx"));
    assert!(
        path.is_file(),
        "Berkas Lampung tidak ditemukan di {} — set LAMPUNG_XLSX ke salinan read-only",
        path.display()
    );
    let p = tr_estimator::import::load(&path).expect("impor Lampung harus berhasil");

    // Pajak/rounding/profil sesuai berkas.
    assert_eq!(p.tax, 11.0);
    assert_eq!(p.rounding, 1.0);
    assert_eq!(p.overhead, 0.0);
    assert_eq!(p.profit, 0.0);
    assert_eq!(p.smkk, 0.0);

    // Sekurang-kurangnya 27 pekerjaan per lokasi; rincian disiplin menambahnya.
    let selatan: Vec<_> = p.items.iter().filter(|i| i.group.starts_with("Lampung Selatan > ")).collect();
    let tengah: Vec<_> = p.items.iter().filter(|i| i.group.starts_with("Lampung Tengah > ")).collect();
    assert!(selatan.len() >= 27, "Selatan hanya {} item", selatan.len());
    assert!(tengah.len() >= 27, "Tengah hanya {} item", tengah.len());

    // Kode unik dan jalur WBS lokasi > bangunan > disiplin.
    let mut kode = HashSet::new();
    for item in &p.items {
        assert!(kode.insert(item.code.clone()), "kode ganda {}", item.code);
        let tingkat = item.group.matches(" > ").count();
        assert!(tingkat == 2 || tingkat == 3, "jalur WBS (lokasi>gedung>disiplin[>sub]) {}", item.group);
        if item.unit == "LS" {
            assert_eq!(item.qty(), 1.0, "paket/disiplin qty 1 LS: {}", item.code);
        } else {
            assert!(item.qty() > 0.0, "item terukur harus bervolume: {}", item.code);
        }
    }

    // Asrama siswa 1-4 hadir sebagai bangunan tersendiri di kedua lokasi.
    for n in 1..=4 {
        assert!(
            p.items.iter().any(|i| i.group.contains(&format!("Asrama Siswa - {n} >"))),
            "asrama siswa {n} tidak ditemukan"
        );
    }

    // Baris PLN (40) bertoken [NONPPN]; total dasar per lokasi mengikuti D14:D40 berkas.
    let pln: Vec<_> = p.items.iter().filter(|i| i.source.contains("[NONPPN]")).collect();
    assert_eq!(pln.len(), 2, "PLN di kedua lokasi harus bertoken [NONPPN]: {:?}", pln.iter().map(|i| &i.code).collect::<Vec<_>>());
    assert!(pln.iter().all(|i| i.price == 364_330_000.0));

    // Ekspansi terukur: item dengan volume nyata (bukan paket LS qty 1) dalam jumlah besar.
    let terukur: Vec<_> = p.items.iter().filter(|i| i.unit != "LS").collect();
    eprintln!("item={} terukur={} paketLS={}", p.items.len(), terukur.len(), p.items.len() - terukur.len());
    assert!(!terukur.is_empty(), "tidak ada item terukur sama sekali");
    // Target minimum: STR Serbaguna dan STR Sekolah terukur di kedua wilayah.
    for lokasi in ["Lampung Selatan", "Lampung Tengah"] {
        for gedung in ["Serbaguna", "Sekolah 1", "Sekolah 2"] {
            assert!(
                p.items.iter().any(|i| i.group.contains(&format!("{lokasi} > {gedung} > Struktur")) && i.unit != "LS"),
                "STR {gedung} {lokasi} belum terukur"
            );
        }
        // Persiapan dan Lapangan Olahraga terukur di kedua wilayah (R5 lanjutan).
        assert!(
            p.items.iter().any(|i| i.group.starts_with(&format!("{lokasi} > Persiapan > Persiapan")) && i.unit != "LS"),
            "Persiapan {lokasi} belum terukur"
        );
        assert!(
            p.items.iter().any(|i| i.group.contains(&format!("{lokasi} > Lapangan Olahraga > Infrastruktur")) && i.unit != "LS"),
            "Lapangan Olahraga {lokasi} belum terukur"
        );
        // INFRA jalan/drainase/pagar hadir dan terukur lewat formula SUM aktual.
        for infra in ["Jalan Kawasan", "Drainase Kawasan", "Pagar Kawasan"] {
            assert!(
                p.items.iter().any(|i| i.group.contains(&format!("{lokasi} > {infra} > Infrastruktur")) && i.unit != "LS"),
                "{infra} {lokasi} belum terukur dari formula"
            );
        }
    }
    assert!(p.items.iter().any(|i| i.unit == "LS"), "paket LS untuk disiplin/baris tak terekspansi harus tetap ada");

    // Baris bata 3.6.4.2 di Serbaguna kedua wilayah: volume sama, harga langsung berbeda.
    let bata: Vec<_> = p.items.iter().filter(|i| i.source.contains("AHSP 3.6.4.2") && i.group.contains("Serbaguna")).collect();
    assert_eq!(bata.len(), 2, "baris bata Serbaguna harus ada di kedua lokasi, dapat {}: {:?}", bata.len(), bata.iter().map(|i| (&i.code, i.qty(), i.price)).collect::<Vec<_>>());
    assert!(bata.iter().all(|i| (i.qty() - 408.005).abs() < 1e-9));
    assert!(bata.iter().any(|i| i.group.starts_with("Lampung Selatan > ") && i.price == 190981.0));
    assert!(bata.iter().any(|i| i.group.starts_with("Lampung Tengah > ") && i.price == 190339.0));
    // Koordinat sel nyata (Sheet.cell 1-based): bata Serbaguna di G37/H37 pada kedua ARS.
    assert!(
        bata.iter().all(|i| i.source.contains("G37/H37")),
        "source bata harus memuat G37/H37: {:?}",
        bata.iter().map(|i| &i.source).collect::<Vec<_>>()
    );

    // Total mesin mengikuti REKAP E17 (termasuk PPN, PLN di luar dasar pajak).
    let total = p.total();
    eprintln!("total={:.2} selisihE17={:.2}", total, total - 794_579_000_000.0);
    assert!((total - 794_579_000_000.0).abs() < 1_000_000.0, "total menyimpang dari REKAP E17: {total:.2}");

    // Rincian STR/ARS/MEP hasil telusur subtotal benar-benar muncul (bukan semua paket).
    assert!(p.items.iter().any(|i| i.group.ends_with(" > Struktur")), "tidak ada item Struktur hasil telusur");
    assert!(p.items.iter().any(|i| i.group.contains("> Arsitektur")), "tidak ada item Arsitektur hasil telusur");

    // Warisan/kosong ditandai dan dihitung; teks nilai tanam lama tidak muncul lagi di produksi.
    assert!(
        p.warnings.iter().any(|w| w.contains("ditandai [PERLU VERIFIKASI]")),
        "peringatan warisan tidak ditemukan: {:?}",
        p.warnings
    );
    assert!(p.items.iter().any(|i| i.source.contains("[PERLU VERIFIKASI]")));
    assert!(!p.warnings.iter().any(|w| w.contains("nilai verifikasi berkas")));

    // Peringatan bobot (bukan 100%) dilaporkan untuk kedua lokasi.
    assert!(p.warnings.iter().any(|w| w.contains("tidak 100%")), "peringatan bobot tidak ditemukan: {:?}", p.warnings);
}
