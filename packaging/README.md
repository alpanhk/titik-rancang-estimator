# Packaging — Installer Inno Setup Titik Rancang Studio R10 RC (beta privat)

Template installer **per-user, offline, berdampingan** untuk mandat R9. Versi
produk tetap **5.6.0**, label rilis **R10 RC**, nama keluaran produksi
`TitikRancangStudio-5.6.0-R10RC-beta-Setup.exe`. Ini **bukan** installer produk
final yang siap edar: kompilasi produksi dan signing hanya pada mandat
berikutnya setelah staging resmi tersedia.

## Berkas

| Berkas | Fungsi |
|---|---|
| `studio-r10.iss` | Template Inno Setup 6: AppId R10 baru, folder `Studio R10`, cek prasyarat offline, whitelist `[Files]`, tanpa `[Run]`/auto-start, tanpa entri Add-in Revit. |
| `compile.ps1` | Validasi whitelist staging lalu panggil `ISCC.exe` absolut. `-StageDir` & `-OutputDir` wajib eksplisit; `-Qa` + `-QaRoot` untuk mode QA. |
| `sign.ps1` | Prosedur sign dengan sertifikat resmi yang ditunjuk pemilik saat runtime (EKU code-signing + timestamp RFC3161 + verifikasi). **Tidak dijalankan pada mandat ini; jangan self-sign.** |
| `README.md` | Cara pakai ini. |

## Cara pakai

Prasyarat alat di mesin build: Inno Setup 6 (`ISCC.exe`, dilihat skrip di
`%LOCALAPPDATA%\Programs\Inno Setup 6\ISCC.exe` lalu `Program Files`), staging
final `P\stage\Studio` berisi persis: `tr_studio.exe`, `tr_estimator.exe`,
`NOTICE.txt`, opsional `Panduan.md`, dan subfolder `Notices\` berisi dua berkas
(`SBOM.cdx.json`, `THIRD-PARTY-LICENSES.txt`). Tanpa contoh/master/data user,
tanpa subfolder lain, tanpa symlink/junction.

Uji kompilasi QA (payload sintetik; yang dipakai bukti R9):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\compile.ps1 `
  -StageDir <folder-sintetik> -OutputDir <folder-kerja>\output-qa `
  -Qa -QaRoot <folder-kerja>\qa-root
```

Kompilasi produksi (**mandat berikutnya saja**, setelah staging resmi
`P\stage\Studio` ada dan lolos whitelist):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\compile.ps1 `
  -StageDir <P>\stage\Studio -OutputDir <folder-keluaran-resmi>
```

Signing (mandat berikutnya, hanya dengan sertifikat resmi organisasi):

```powershell
.\sign.ps1 -Thumbprint <thumbprint-dari-pemilik> `
  -TimestampUrl <URL-RFC3161-organisasi> -File <exe>,<installer.exe>
```

Installer yang sudah jadi, per-user dan offline: jalankan setup, pilih folder
bila perlu (default `%LOCALAPPDATA%\Programs\Studio R10`), pintasan desktop
opsional (tidak dicentang secara default), tanpa auto-start. Bila WebView2
atau VC++ v14 (x64) belum terpasang, installer berhenti dengan pesan jelas dan
tidak mengunduh/mengubah apa pun — pasang prasyarat dari sumber resmi/distribusi
internal lalu jalankan ulang. Copot pemasangan lewat
`{app}\unins000.exe` atau *Uninstall a program*; hanya berkas tercatat
pemasangan R10 yang dihapus, berkas lain di folder tidak disentuh.

## Perilaku installer

- **Berdampingan:** AppId R10 berbeda dari instalasi lama yang teramati
  (key HKCU `{748F45B2-61A4-4BA6-BE64-136F74F9E001}_is1`,
  `%LOCALAPPDATA%\Programs\Titik Rancang Studio`); folder, grup Start Menu,
  AppMutex, nama uninstall, dan registri uninstall R10 terpisah. Shortcut dan
  registri lama tidak disentuh; `UsePrevious*` dimatikan.
- **Per-user, tanpa admin & tanpa unduhan:** `PrivilegesRequired=lowest`,
  arsitektur x64 (Windows 10+). Tidak ada URL/unduhan/`[Run]` di template.
- **Prasyarat offline:** WebView2 dicek di
  `…\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}` (`pv`);
  VC++ v14 x64 dicek di
  `HKLM\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64` (`Installed`).
  Absen → `InitializeSetup` menolak sebelum menulis berkas. FASE INI belum
  menyematkan bootstrapper redistributable karena kontrak staging final hanya
  berisi exe+dokumen di atas; menyematkannya perlu mandat lanjutan yang
  memperluas kontrak staging & whitelist secara sadar.
- **Whitelist payload final:** dua exe (root → `{app}`); `NOTICE.txt` dan
  `Panduan.md` opsional (root → `{app}\docs`);
  `Notices\SBOM.cdx.json` + `Notices\THIRD-PARTY-LICENSES.txt`
  (→ `{app}\docs\Notices`). Manifest **tidak pernah** memasukkan contoh,
  master, `.tre3`, atau berkas pengguna: `compile.ps1` menolak staging di
  folder contoh (sebelum enumerasi isi), path relatif di luar set persis itu,
  subfolder selain `Notices`, symlink/junction (`LinkType`/`ReparsePoint`),
  dan StageDir tak ditemukan (path usang) — semua sebelum ISCC dijalankan.
- **Add-in Revit:** paket terpisah; template ini tidak memasangnya otomatis
  (tidak ada berkas `.addin`/DLL Revit di `[Files]`).
- **Uninstall aman:** default Inno (berkas tercatat saja), tanpa
  `[UninstallDelete]` rekursif dan tanpa `[Registry]` aplikasi.

## Staging final, upgrade RC aman, dan instalasi offline

- **Manifest installer:** hanya enam entri `[Files]` eksplisit di atas (tanpa
  wildcard). CLI release diakses dengan `--import`/`--check`/`--export` dari
  `tr_estimator.exe` hasil staging; GUI dari `tr_studio.exe` — keduanya tidak
  membawa data contoh apa pun.
- **Upgrade RC bila Studio lama aktif:** AppId R10 berbeda dari Studio lama,
  jadi keduanya bisa berdampingan dan yang lama tidak disentuh. Untuk
  mengganti RC terpasang: tutup jendela Studio R10 yang sedang aktif (data
  `.tre3` berada di folder pilihan pengguna, bukan di `{app}`), lalu jalankan
  setup RC baru — AppId yang sama membuat Inno mencopot pemasangan RC tercatat
  sebelumnya dan memasang yang baru di folder R10 yang sama. Jangan jalankan
  dua versi yang menulis proyek yang sama secara bersamaan.
- **Offline penuh:** prasyarat WebView2/VC++ dipasang lebih dulu dari media
  internal/resmi (installer ini tidak mengunduh apa pun dan berhenti bila
  prasyarat absen). Pasang per-user: jalankan setup, terima folder default
  `%LOCALAPPDATA%\Programs\Studio R10` (atau pilih folder per-user lain),
  pintasan desktop opsional. Tidak ada admin, tidak ada auto-start.

## Folder final R10 RC (T) — preflight & kompilasi resmi terpisah

Tujuan final baru adalah `P\R10 RC\` (portable): `Studio\` (staging installer;
dokumen + Notices disalin lebih dulu, biner GUI/CLI oleh agen build) dan
`Revit2027\` (paket add-in terpisah, tidak masuk installer Studio). Arsip
`P\stage\` dan `P\contoh\` tetap beku dan tidak diubah oleh alur ini.

- **Preflight saja (aman, tanpa compile):**
  `.\compile.ps1 -StageDir <P>\R10 RC\Studio -OutputDir <folder-kerja> -PreflightOnly`
  memvalidasi whitelist final + ketersediaan ISCC lalu berhenti **sebelum**
  membuat OutputDir / menjalankan ISCC (pesan `PREFLIGHT_OK`). Bila biner
  Studio belum di T, ia gagal secara spesifik (berkas wajib hilang).
- **Kompilasi resmi bungkus aman:** `.\compile-resmi.ps1` tanpa switch
  menolak (`SAFE_DEFAULT`); `-PreflightOnly` menjalankan preflight di atas
  dengan path final tetap (`R10 RC\Studio` → `R10 RC\Installer`);
  `-Compile` (mandat compile saja) mengompilasi produksi dari sana dan
  menolak menimpa installer template yang ada tanpa `-ForceReplace`
  eksplisit. Rename ke nama final tetap langkah operator sesudah hash
  diverifikasi.

## Mode QA vs produksi

| Aspek | Produksi (default `QaMode=0`) | QA (`-Qa`, `QaMode=1`) |
|---|---|---|
| AppId | `{E8362177-BD1D-4FD1-B2AD-8BA72B874476}` | `{6EE33449-D1D9-4AE1-A031-5BA606ECBA32}` (AppId uji terpisah) |
| Nama berkas | `TitikRancangStudio-5.6.0-R10RC-beta-Setup.exe` | `TitikRancangStudio-5.6.0-R10RC-QA-Setup.exe` |
| Folder pasang | `{localappdata}\Programs\Studio R10` (pemakai boleh memilih) | Wajib di bawah `-QaRoot`; `InitializeWizard` menolak folder di luarnya |
| Shortcut | Grup Start Menu `Studio R10`, desktop opsional tak tercentang | Tanpa `[Icons]` sama sekali |
| Registri | Info uninstall AppId R10 di HKCU (per-user) | Info uninstall AppId QA dibuat Inno saat pasang **dan wajib hilang sesudah uninstall QA**; uji QA memotret registri uninstall+shortcut sebelum/sesudah dan gagal bila ada perubahan residu atau sentuhan pada instalasi lama |
| Payload | `P\stage\Studio` resmi | Sintetik di folder kerja (exe dummy) untuk bukti kompilasi/pasang/lepas saja — bukan bukti exe produk |

## Batas yang diketahui

- R9 **tidak** membuat installer produk final, tidak menandatangani (sign
  butuh sertifikat resmi yang ditunjuk pemilik; self-sign dilarang), tidak
  memasang/mencopot instalasi nyata apa pun.
- `P\stage\Studio` diisi agen build lain (CLI/GUI release); jangan kompilasi
  produksi dari staging yang belum lengkap — `compile.ps1` akan menolaknya.
- Mesin bersih tanpa WebView2/VC++ belum teruji; installer akan berhenti
  secara benar pada kondisi itu sampai bootstrapper tertanam disetujui.
