# Titik Rancang Studio 5.6.0
Windows x64 dengan WebView2. Revit 2027 diperlukan untuk koneksi model langsung. Excel desktop digunakan saat menyusun PDF jilid. Edisi ini untuk pemakaian internal.

## Proyek
Pilih Proyek baru atau klik Studio Estimasi untuk membuka .tre3 atau mengimpor workbook .xlsx yang didukung. Simpan sebagai berkas baru sebelum mengubah proyek lama. Setelah disimpan, setiap penerapan perubahan membuat revisi. Riwayat membuka revisi sebagai salinan. Gunakan Muat ulang setelah menyunting di jendela lain.

## Pengukuran
Simpan pekerjaan dan mulai ulang Revit setelah pemasangan. Pada tab Titik Rancang, pilih lingkup pengukuran lalu Ambil volume dan Buka estimator. Di Studio pilih Sinkronkan. Tinjau identitas model, satuan, sumber, dan perubahan sebelum menyimpan. Kirim permintaan pembaruan dan sorot elemen hanya pada sesi aktif. Tanpa Revit, gunakan snapshot.json. Gambar gedung pada ringkasan adalah ilustrasi.

## Alat proyek
Tambahkan WBS dan rincian volume manual atau daftar pembesian. Edit harga dasar dan koefisien analisis yang tersedia. Volume terkait sumber diperbarui melalui sumbernya. Pengaturan proyek menyediakan kunci harga. Periksa perubahan terhadap baseline pada Kontrol 5D. Alokasikan volume mingguan dan tetapkan baseline setelah pemeriksaan. Catat volume aktual, bukti dan pemeriksa melalui opname. Kebutuhan konstruksi dihitung dari AHSP yang terhubung.

## Dokumen
Pusat dokumen menyediakan ekspor Excel gabungan, laporan ringkas dan PDF AHSP. Cetak jilid menyediakan pilihan urutan, A4 dan A3. Periksa pratinjau dan cetak satu sampel pada skala sebenarnya. Gunakan tombol Klasik untuk fungsi khusus seperti aturan pemetaan otomatis, pustaka lanjutan atau register lapangan. Simpan dahulu proyek aktif dan muat ulang setelah penyuntingan di Klasik.

## Build
Jalankan cargo build --release --locked di direktori utama. Jalankan npm ci dan npm run build dari studio. Di studio/src-tauri gunakan cargo build --release --locked dengan CARGO_TARGET_DIR menunjuk target di root. Kompilasi proyek revit/TitikRancang.Revit.csproj menggunakan .NET 10 dan API Revit 2027. Kompilasi studio/setup.iss menggunakan Inno Setup 6. Rilis belum ditandatangani digital. Periksa atribusi komponen baru sebelum distribusi eksternal.

## Biaya umum dan keuntungan · Studio 5.4
Buka Harga & AHSP → Atur metode. Pratinjau menampilkan total sebelum dan sesudah, termasuk SMKK, pajak dan pembulatan proyek. Buka kunci harga jika pengaturan terkunci.

- A (bawaan) memakai tarif gabungan setiap AHSP. Kedua tarif rekap nol. Harga manual dipakai apa adanya.
- B aktif jika salah satu tarif rekap positif. Seluruh tarif gabungan AHSP dinonaktifkan selama B aktif, termasuk pada suplemen. Kembali ke A untuk menggunakan lagi tarif tersimpan. Pastikan harga manual merupakan harga sebelum tambahan rekap.
- C mengganti tarif semua AHSP pada salinan proyek, termasuk suplemen. Setelah disimpan, perhitungan mengikuti A dengan tarif baru. Pulihkan revisi lama bila perlu. Master tetap utuh.

Proyek lama yang memuat tarif di kedua tingkat mengikuti B saat dibuka. Periksa total sebelum mencetak. Untuk memakai tarif asli, pilih A dan simpan. Di Excel, AHSP kolom H menyimpan tarif dasar, HSP kolom H menampilkan tarif efektif mengikuti Proyek C20 dan C21. Ubah metode di Studio lalu ekspor ulang untuk memperbarui susunan baris cetak.



## Lembar volume 5.5
Pada Volume & pemetaan, klik + Manual untuk pekerjaan baru. Ketik angka tanpa pemisah ribuan. Untuk mengubah volume manual, klik angka berwarna biru lalu isi lokasi, keterangan dan volume setiap baris. Periksa total sebelum menyimpan.

Untuk pekerjaan baru dari model gunakan + Dari Revit. Isi WBS, kelompok, uraian, satuan serta harga atau AHSP. Pilih elemen Revit, tinjau tautan dan simpan revisi. Langkah ini tidak menambahkan volume manual awal. Tautkan pada pekerjaan lama akan mempertahankan dan menjumlahkan volume manual yang sudah ada.

Klik uraian untuk melihat ID, level dan pengukuran. Gunakan filter Periksa untuk mencari sumber campuran, koreksi, volume kosong atau sumber yang perlu ditinjau. Angka pada Volume RAB mengikuti nilai yang digunakan mesin perhitungan termasuk koreksi.

Centang beberapa baris untuk memindahkan kelompok. Pilih kelompok yang ada atau ketik nama baru, kemudian klik Pindahkan. Hapus filter untuk menggeser baris dengan Naik atau Turun. Setiap perubahan yang tersimpan menjadi revisi. Saat harga terkunci, pengaturan susunan dinonaktifkan.

## Navigasi lembar kerja 5.6
Seluruh baris hasil tersedia dalam satu lembar. Gunakan Rapat untuk memadatkan baris dan Layar penuh untuk memperluas area kerja. Esc mengembalikan tampilan biasa. Ketik nomor baris atau alamat seperti B125 pada kotak kiri atas dan tekan Enter. Nomor baris mengikuti hasil filter, bukan identitas WBS.

Klik sel, lalu gunakan tombol panah, Page Up, Page Down, Home, End, Ctrl+Home dan Ctrl+End. Shift bersama panah memperluas pilihan. Ctrl+C menyalin isi sel yang dipilih ke Excel. Gunakan Enter atau F2 untuk mengaktifkan kontrol pertama pada sel. Perubahan data tetap melalui kolom dan formulir yang tersedia.
