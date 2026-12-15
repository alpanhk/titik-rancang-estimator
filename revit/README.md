# Titik Rancang Estimator 5.6.0 • Revit 2027

Pengukuran tidak menulis RVT. Dua perintah eksplisit dapat mengubah proyek setelah persetujuan. Parameter 5D menambah ikatan parameter opsional. Isi data 5D mengisi Zona, Gedung atau WBS kosong pada pilihan model utama. Periksa sebelum menyimpan. TR_Exclude yang dicentang mengeluarkan elemen dari pengukuran baru. TR_Zone didahulukan atas Zona atau Zone. Filter aturan menerima satu pasangan nama dan nilai persis, misalnya TR_WBS=A01. Template lama tetap didukung. Distribusi portable menempatkan DLL dan TR-5D-Parameters.txt di subfolder revit di sebelah tr_studio.exe/tr_estimator.exe (atau sefolder dengan exe; pada paket stage, folder Studio bersaudara dengan folder plugin didahulukan). Perintah Buka estimator hanya mencari relatif terhadap folder DLL dengan urutan itu, tidak pernah ke PATH/registri.



1. Buka proyek RVT. Pada tab **Titik Rancang** di panel **Estimator**, klik **Panel volume**.
2. Pilih seluruh proyek, elemen terpilih, atau tampilan aktif. Centang **Sertakan tautan** untuk instance tautan langsung. Pada mode pilihan, pilih instance tautan untuk membaca seluruh isinya atau pilih elemen individual di dalam tautan. Filter opsional menggunakan satu nama dan nilai persis. Contohnya Level dan Lantai 1, atau nama parameter Gedung dan nilai A.
3. Klik **Ambil volume** untuk menetapkan lingkup. Pemeriksaan berikut memakai ID tampilan atau himpunan ID pilihan yang telah ditetapkan. Mengganti tampilan atau pilihan tidak mengubah lingkup secara otomatis. Periksa nama lingkup di bawah status. Gunakan Ambil volume kembali untuk mengganti lingkup.
4. Cari baris dan klik untuk melihat dasar ukur. Klik **Tunjukkan** untuk memilih sumber. **Buka estimator** membaca ulang lingkup terakhir dan memanggil aplikasi dengan argumen --revit dan lokasi snapshot. Jika belum pernah membaca, tombol ini menerapkan lingkup panel.
5. **Sinkron sekarang** melakukan pembacaan penuh. **Sinkron otomatis** menunggu sekitar 750 ms setelah perubahan terakhir, termasuk Undo dan Redo. Pembacaan dibagi per jeda Idling. Berpindah dokumen menandai hasil sebelumnya sebagai data lama. Periksa perubahan lokasi setelah Save As sebelum menautkan ulang proyek. Setelah menutup dan membuka ulang Revit, tetapkan kembali lingkup model.

## Cakupan dan batas

- Daftar kategori dan metode ada pada ModelScan.cs. Kategori dalam daftar belum diuji satu per satu di model aktif. Jenis elemen yang tidak tercantum, Parts, induk dinding bertumpuk dan anak FamilyInstance bertingkat dilewati. Tautan bersarang tidak ditelusuri. Seluruh proyek dapat memuat beberapa fase dan opsi desain. Periksa filter sebelum mengaitkan hasil.
- Jumlah instance, panjang, luas atau volume parameter tersedia sesuai elemen. Dinding memakai luas bidang interior dan eksterior terpisah. Bukaan tidak dikurangi lagi. Luas lapisan dan cat dipisahkan. Berat material hanya dihitung dari volume dan massa jenis aset struktur yang tersedia. Tulangan memakai Rebar.Quantity, TotalLength dan Volume. Berbagai metode adalah alternatif. Jangan menjumlahkan luas lapisan, cat dan luas bidang sebagai pekerjaan yang sama.
- Nilai gagal dibaca dapat muncul sebagai Periksa. Parameter yang tidak tersedia tidak ditawarkan. Hasil tautan yang tidak termuat dapat dipertahankan sebagai data lama pada sesi dan lingkup yang sama. Sumber hilang tidak dikirim sebagai pengukuran aktif baru.
- Berkas sementara lokal ada di %LOCALAPPDATA%\TitikRancang\Estimator\Revit\<id sesi>. snapshot.json ditulis dengan penggantian atomik, satu folder per sesi dokumen. highlight.json membawa model_id, key, dan stamp snapshot; refresh.json membawa model_id dan stamp — konektor menolak permintaan tanpa stamp atau berstamp berbeda dari snapshot terakhirnya, agar permintaan lama tidak diproses sesudah model berubah. selection.json membawa model_id, stamp, dan tokens [{link, uid}] pilihan elemen Revit saat ini (ditulis saat pilihan berubah dari snapshot segar; Studio membacanya hanya bila model/stamp sama dengan snapshot tampil). Contoh skema ada di sample.json. Berkas sesi memuat judul, jalur dan pengukuran dan tetap tersedia setelah aplikasi ditutup. Tutup kedua aplikasi sebelum membersihkan folder sesi lama.

## Build dan uji lokal

Dari folder revit dengan .NET 10 SDK dan referensi lokal Revit 2027 jalankan dua perintah berikut.

    dotnet build TitikRancang.Revit.csproj -c Release
    dotnet run --project tests/Verify.csproj -c Release

Jika lokasi Autodesk berbeda, berikan -p:RevitApiDir="D:\Autodesk\Revit 2027" saat build. Build menyalin hasil ke dist. Installer/opt-in perlu menempatkan DLL dan TR-5D-Parameters.txt di subfolder revit di sebelah tr_studio.exe/tr_estimator.exe (atau sefolder dengan exe) dan mengganti @ASSEMBLY@ pada manifest dengan jalur absolut DLL yang di-escape untuk XML. Manifest final ditempatkan di %APPDATA%\Autodesk\Revit\Addins\2027; ganti manifest lama yang memakai AddInId sama, jangan memasang keduanya bersamaan. Tidak perlu mendistribusikan DLL Autodesk.

Pengujian konsol memeriksa metadata assembly, data simulasi, penulisan atomik, isolasi dokumen dan panel WPF secara terpisah. Gambar tests/panel.png dibuat di luar Revit. Uji lanjutan dalam Revit perlu memeriksa pemuatan, pilihan tampilan dan elemen, dinding 28 m² menjadi 34 m², Undo/Redo, ganti dokumen, dua instance tautan, muat ulang tautan, Save As, sorot dan respons aplikasi desktop.

Acuan Autodesk meliputi [.NET 10](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-WhatsNew/files/GUID-8D7A4715-EAF8-4BD1-BE78-061F900D0BCE.htm), [integrasi add-in](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-API/files/Revit_API_Developers_Guide/Introduction/Add_In_Integration/Revit_API_Revit_API_Developers_Guide_Introduction_Add_In_Integration_Overview_html.html), dan [panel WPF](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-API/files/Revit_API_Developers_Guide/Advanced_Topics/Revit_API_Revit_API_Developers_Guide_Advanced_Topics_Dockable_Dialog_Panes_html.html).
