# QA R10 — runner regresi lokal berkelanjutan

Runner PowerShell tanpa dependensi baru: `Invoke-R10QA.ps1` (Windows PowerShell 5.1+ / PowerShell 7).
Pelengkap — bukan pengganti — `uji\A4\verify.ps1` yang sudah ada; runner ini
menambah status SKIP jujur, discovery dinamis, quality gates, smoke, bukti
sertifikat/installer, dan bentuk yang sama untuk CI.

## Pakai (PowerShell, dari root repo)

```powershell
# Pratinjau saja: tidak menjalankan build/tes, mencetak perintahnya
powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite Unit,Preflight,RustCore,Node,Web,Tauri,Revit,ExcelPrivate,Smoke,ReleaseEvidence -DryRun

# Suite inti lokal
powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite RustCore,Node,Web
powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite Gates          # pindai statis, tanpa kompilasi
powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite Tauri          # hanya bila SDK ada, selain itu SKIP
powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite Revit          # hanya bila .NET + API Revit ada
powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite Smoke -EstimatorExe .\target\release\tr_estimator.exe
powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite ReleaseEvidence -InstallerPath .\installer.exe
powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite ExcelPrivate -ExcelPrivateDir <folder-salinan-xlsx>
powershell -File .\qa-r10\Invoke-R10QA.ps1 -Suite RustCore -LampungXlsx <salinan.xlsx>   # opt-in tes lampung #[ignore]
```

Output tiap run: folder baru `qa-r10\output\<stempel>\` (atau `-OutputDir`)
berisi `hasil.json`, `ringkasan.txt`, `logs\`. Exit code: `1` bila ada FAIL;
`2` bila `-RequireAll` dan ada SKIP; selain itu `0`. Status: PASS / FAIL /
SKIP / DRYRUN — SKIP dijelaskan alasannya dan tidak pernah tampil sebagai PASS.

## Suite

| Suite | Isi | Perilaku bila prasyarat absen |
|---|---|---|
| Preflight | versi cargo/node/dotnet, lockfile, inventaris `tests/*.rs` + `uji/**/*.test.mjs` | tool absen = SKIP; berkas wajib absen = FAIL |
| Unit | fixture sintetis folder sendiri: deteksi path absolut, payload, `#[ignore]`, resolusi target cargo | selalu jalan; tanpa kompilasi |
| RustCore | `cargo test --offline --locked --lib` lalu tiap `tests/*.rs` yang ditemukan (dinamis) | cargo absen = SKIP; environment privat dilepas dari anak proses; `-LampungXlsx <salinan>` menjalankan tes lampung `#[ignore]` (`--ignored`), path Documents/Desktop ditolak FAIL, tanpa opt-in dicatat SKIP |
| Node | `node --experimental-strip-types --test` per folder `uji/*` yang ditemukan | node absen = SKIP |
| Web | build web ke folder output run (bukan `studio\dist`) | npm/vite absen = SKIP |
| Tauri | `cargo test --manifest-path studio\src-tauri\Cargo.toml` | cargo/manifest absen = SKIP |
| Revit | `dotnet build revit\TitikRancang.Revit.csproj -c Release` + Verify bila ada | SDK/API absen = SKIP; Verify absen = SKIP terpisah |
| ExcelPrivate | **opt-in**: `cargo test --lib -- --include-ignored` dgn `ESTIMATOR_REFERENCE_DIR` | tanpa `-ExcelPrivateDir` = SKIP; path Documents/Desktop = FAIL (tolak) |
| Gates | path absolut non-allowlist, payload pengguna di luar allowlist seed, inventaris `#[ignore]`, lockfile | temuan = FAIL dengan file:baris |
| Smoke | `tr_estimator --demo` pada profil terisolasi → xlsx demo; info versi `tr_studio` tanpa meluncurkan GUI | biner absen = SKIP |
| ReleaseEvidence | `Get-AuthenticodeSignature` artefak + keberadaan `setup.iss` | artefak absen = SKIP; tak bertanda tangan = FAIL (blocker publik) |

Env proses-saja untuk cargo: `CARGO_TARGET_DIR` (default: `K\run\cargo` bila
struktur folder cocok, selain itu `<repo>\target-qa`), `CARGO_BUILD_JOBS=2`,
`CARGO_PROFILE_DEV_DEBUG=0`, `CARGO_PROFILE_TEST_DEBUG=0`. Milik lingkungan ini
mengikuti mandat R6–R10; di repo yang dipindah, teruskan `-CargoTargetDir`.

## Quality gates rilis (Suite Gates + ReleaseEvidence)

1. **Referensi fixture privat & path absolut**: pindai `.rs/.ts/.tsx/.cs/.ps1/.toml/.json`
   (di luar `node_modules/target/obj/dist/qa-r10`) untuk pola drive-letter.
   Allowlist sempit: font Windows `C:/Windows/Fonts/` dkk., API Revit default,
   dan probe toolchain standar (`Inno Setup 6\ISCC.exe`, signtool Windows Kits).
   Path proyek/data tidak pernah allowlist. Yang lain = FAIL. Temuan nyata
   saat harness dibuat: `tests\lampung.rs` dan `examples\a2_verify_wbs.rs`
   memakai path privat absolut (lihat catatan di bawah).
2. **Payload pengguna ditolak**: `.tre3/.xlsx/.xlsm/.xls` di repo selain allowlist
   seed internal (`data\ck.tre3`, `data\referensi.tre3`, `studio\seed\*`) = FAIL.
   Suite ExcelPrivate juga menolak direktori di bawah `Documents`/`Desktop`.
   Red flag khusus: semantik salin/sumber `contoh` di `packaging/*`
   (`Copy-Item`/`Source:` sebaris) atau folder `contoh/` berisi berkas di
   repo = FAIL — data pemilik di `P\contoh` tidak boleh pernah masuk repo
   maupun installer (staging installer memakai whitelist root-saja di
   `packaging\compile.ps1`; penyebutan protektif di skrip itu bukan temuan).
   Literal absolut di dalam modul `#[cfg(test)]` diklasifikasi INFO terpisah.
3. **Smoke biner minimal**: mode `--demo` CLI (sintetis, tanpa data privat)
   wajib menghasilkan berkas; GUI tidak diluncurkan oleh smoke.
4. **Sertifikat/installer**: signature `Valid` wajib untuk artefak rilis;
   `setup.iss` absen dicatat SKIP eksplisit, bukan PASS.

## Tes lama yang memerlukan data privat — saran (kontrak tidak diubah diam-diam)

- `src\import\tests.rs`: dua tes `#[ignore = "Requires private Excel references"]`
  (`ck`, `rab`) menuntut workbook asli "ANALISA 2026 CK ok.xlsx" dan
  "RAB AULA MARGOREJO 2026.xlsx" dengan hitungan persis. Pola ini sudah jujur
  (default suite tidak menjalankannya). **Saran**: tambahkan tes sintetis kecil
  (workbook .xlsx mini hasil generate di folder uji, hitungan diketahui) yang
  *bukan* ignored, di samping — bukan mengganti — kedua tes ignored itu.
  Suite ExcelPrivate runner adalah jalur opt-in untuk menjalankan yang ignored
  dengan salinan fixture.
- `tests\lampung.rs` (`lampung_aktual`): **sudah diperbaiki pemiliknya selama
  harness dibuat** — kini `#[ignore]`, membaca `LAMPUNG_XLSX` atau
  `../fixtures/lampung.xlsx` relatif terhadap root crate, dan assert gagal
  bila berkas tak ada (tidak lagi lulus diam-diam). Jalur opt-in runner:
  `-Suite RustCore -LampungXlsx <salinan.xlsx>` (menjalankan
  `cargo test --test lampung -- --ignored` dengan env tersebut; path
  Documents/Desktop ditolak). Catatan gap: fallback `../fixtures` relatif
  terhadap induk crate — pastikan folder itu berisi salinan, bukan asli.
  `examples\a2_verify_wbs.rs` juga sudah memakai pola env/relatif yang sama.

## CI

`.github\workflows\qa-r10.yml` menjalankan runner yang sama di `windows-latest`
bila repo ini kelak dipindah/dipush ke forge mana pun. Workflow ini tidak
mengunggah artefak apa pun; ia hanya menjalankan dan menahan kegagalan.
Tidak ada push/unggah yang dilakukan saat harness dibuat.
