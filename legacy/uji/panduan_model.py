from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
import pymupdf as pdf
from pathlib import Path
for n,f in [('R','arial'),('B','arialbd')]:fm.registerFont(TTFont(n,'C:/Windows/Fonts/'+f+'.ttf'))
dest=Path('dist/Panduan-Model-5D/Panduan-Model-Revit.pdf')
c=canvas.Canvas(str(dest),pagesize=A4)
c.setTitle('Titik Rancang 5D | Panduan pemodelan Revit 2027')
W,H=A4; L=85;R=W-43;ink='#163B48';sea='#00695E';gray='#465967'
def text(x,y,t,size=10,bold=False,col=ink):
 f='B' if bold else 'R'
 assert x+fm.stringWidth(t,f,size)<R+2,(x,t)
 c.setFillColor(HexColor(col));c.setFont(f,size);c.drawString(x,H-y,t)
def para(x,y,t,size=10.5,color=gray,pad=0):
 a=''
 for w in t.split():
  if fm.stringWidth((a+' '+w).strip(),'R',size)>R-x-pad:
   text(x,y,a,size,False,color);a='';y+=size*1.38
  a=(a+' '+w).strip()
 text(x,y,a,size,False,color)
 return y+size*1.38
def line(y):
 c.setStrokeColor(HexColor('#BED2D1'));c.line(L,H-y,R,H-y)
def header(n,label,title,sub):
 text(L,52,'TITIK RANCANG    /    5D',10,True,sea);text(R-120,52,'REVIT 2027    /    '+label,9,True,gray);line(63)
 text(L,103,title,22,True);y=para(L,128,sub,11)
 line(782);text(L,800,'PANDUAN PENGGUNA     /     PRATINJAU     •     DESEMBER 2026',8,True,gray);text(R-31,800,f'0{n} / 02',9,True,sea)
 return y+15
def item(y,num,h,t):
 text(L,y,num,10,True,sea);text(L+32,y,h,12,True);return para(L+32,y+18,t)+14
def block(y,heading,txt,ht):
 c.setFillColor(HexColor('#E4F3EF'));c.rect(L,H-y-ht,R-L,ht,fill=1,stroke=0)
 text(L+13,y+21,heading,11,True,sea)
 end=para(L+13,y+39,txt,10,ink,13)
 assert end<y+ht+6,(end,y+ht)
 return y+ht+24
y=header(1,'MULAI','Mulai dari satu dinding','Gunakan model yang sudah ada. Uji satu tipe dan satu lantai terlebih dahulu agar sumber setiap angka bisa ditelusuri sebelum menghitung seluruh gedung.')
y=item(y,'01','Tentukan apa yang akan dihitung','Contoh pekerjaan cat satu sisi dalam m². Gunakan kategori Walls, beri nama tipe yang menunjukkan spesifikasi, lalu periksa batas tinggi, level dan fase. Contoh nama tipe adalah DND-BATA-RINGAN-100.')
y=item(y,'02','Pastikan bukaan benar-benar memotong dinding','Periksa pintu dan jendela di potongan atau 3D. Tentukan muka yang dicat. Pada partisi, label interior dan eksterior mengikuti orientasi dinding. Cocokkan dengan sisi ruang yang dimaksud.')
y=block(y,'Contoh ukur satu sisi    •    28 m²','Dinding 10 × 3 m dengan satu bukaan 1 × 2 m menghasilkan 30 − 2 = 28 m². Jika luas bersih terbaca 28 m², gunakan langsung. Jangan kurangi 2 m² sekali lagi. Jika kedua sisi identik dicat penuh, total cat menjadi 56 m².',88)
y=item(y,'03','Kirim pilihan dari Revit','Pilih dinding. Buka Titik Rancang › Panel volume. Pilih lingkup elemen terpilih, lalu Ambil volume. Periksa uraian sumber. Untuk sesi terhubung gunakan Buka estimator. Untuk aplikasi pratinjau terpisah gunakan Buka data Revit dan pilih snapshot.json sesi yang sesuai.')
y=item(y,'04','Periksa sebelum memetakan AHSP','Di aplikasi pratinjau buka Model Revit › Periksa kesiapan model. Aktifkan opsi zona atau material hanya bila diperlukan. Arahkan kursor ke catatan untuk membaca rinciannya. Sorot memerlukan sesi Revit sumber yang masih aktif.')
y=item(y,'05','Uji satu aturan, kemudian gunakan kembali','Di Pemetaan AHSP, pilih tipe dan metode yang sesuai. Hubungkan pekerjaan cat ke analisis bersatuan m². Bandingkan dengan Schedule Revit serta Backup Volume, lalu simpan aturan. Tambahkan pekerjaan lain hanya jika masuk lingkup kontrak.')
y=para(L,y+3,'Sesudah revisi, baca ulang model dan tinjau perubahan. Jangan menggabungkan luas permukaan, luas lapisan dan luas cat untuk pekerjaan yang sama.',10,sea)
print(y);assert y<780;c.showPage()
y=header(2,'PERIKSA','Daftar periksa model','Lakukan pemeriksaan per disiplin. Model dapat digunakan tanpa template khusus. Lengkapi hanya informasi yang diperlukan oleh metode ukur proyek.')
for n,h,t in [
('01','Arsitektur','Bedakan spesifikasi melalui Type dan material. Gunakan kategori pintu serta jendela untuk hitungan unit. Bila penutup lantai sudah dimodelkan terpisah, pilih satu sumber untuk pekerjaan penutup tersebut.'),
('02','Struktur','Periksa volume beton pada pertemuan kolom, balok dan pelat. Bekisting turunan adalah luas bruto. Koreksi sisi tanpa cetakan. Gunakan Rebar atau rincian manual per bagian dan hindari duplikasi.'),
('03','MEP','Gunakan kategori asli untuk pipa, ducting, konduit dan tray. Pisahkan panjang jalur dari jumlah fitting. Bedakan ukuran dan spesifikasi melalui tipe atau pemilihan yang terverifikasi. Panjang kabel perlu diperiksa tersendiri.'),
('04','Lokasi dan spesifikasi','Gunakan Level untuk lantai. Bila diperlukan, gunakan satu parameter teks instance bernama Zona atau Zone. Contoh nilai Z01 dan Z02. Hindari dua parameter bernama sama. Untuk harga, koefisien dan AHSP gunakan pustaka estimator.'),
('05','Fase, opsi desain dan model tertaut','Periksa apakah pekerjaan eksisting, pembongkaran dan alternatif desain sudah dipisahkan. Hindari menghitung objek yang sama di model utama dan tautan. Pastikan tautan termuat. Tautan bertingkat dan Parts tidak ditelusuri oleh konektor ini.'),
('06','Bandingkan jumlah dan volume','Bandingkan jumlah elemen per kategori serta volume terhadap Schedule Revit pada lingkup yang sama. Periksa juga unit, pembulatan, batas pengukuran dan sumber manual. Pemeriksaan otomatis hanya melihat elemen yang diterima.')]:
 y=item(y,n,h,t)
y=block(y,'Contoh latihan tanpa membuka Revit','Buka contoh-snapshot.json melalui Model Revit › Buka data Revit. Tiga dinding dan satu set tulangan terbaca. Catatan level tulangan perlu ditinjau jika pekerjaan dipisah per lantai. Tombol Sorot tidak tersedia secara fungsional untuk file latihan offline.',90)
print(y);assert y<797;c.save()
d=pdf.open(dest)
for i,p in enumerate(d):p.get_pixmap(matrix=pdf.Matrix(.69,.69)).save('uji/model-guide'+str(i)+'.png')

