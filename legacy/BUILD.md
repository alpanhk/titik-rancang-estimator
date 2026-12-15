# Build Windows x64

Gunakan Rust stable MSVC dengan C++ Build Tools, .NET SDK 10, API lokal Revit 2027 dan Inno Setup 6. Jalankan dari direktori hasil ekstraksi di PowerShell. Untuk uji lengkap, arahkan variabel ESTIMATOR_REFERENCE_DIR ke folder yang memuat dua XLSX asli.

    cargo build --locked --release
    cargo test --locked --release
    $env:ESTIMATOR_REFERENCE_DIR = 'D:\Referensi'
    cargo test --locked --release -- --include-ignored
    Push-Location revit
    dotnet build TitikRancang.Revit.csproj -c Release
    dotnet run --project tests/Verify.csproj -c Release
    Pop-Location
    & "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" /DEvaluasi setup.iss
    & "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" setup.iss

Edisi internal memakai data/referensi.tre3 dan data/ck.tre3. Arsip sumber memuat keduanya dan bersifat pribadi. Jangan unggah. Untuk membangun ulang data, gunakan tujuan baru dalam perintah berikut. Periksa hasil dahulu sebelum mengganti file seed.

    .\target\release\tr_estimator.exe --import "D:\Referensi\RAB AULA MARGOREJO 2026.xlsx" baru.tre3
    .\target\release\tr_estimator.exe --check baru.tre3 audit-baru.json
    .\target\release\tr_estimator.exe --export baru.tre3 buku-baru.xlsx

verify.py adalah utilitas QA opsional untuk Python dengan pywin32 dan Excel desktop. Jalankan dengan path XLSX uji sebagai argumen. revit/tests/host.py membutuhkan konteks IronPython Revit MCP dengan DB dan pyRevit. Lihat revit/README.md untuk protokol snapshot. Jangan ubah proyek asli saat pengujian.
