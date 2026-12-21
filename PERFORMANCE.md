# Kinerja

Benchmark historis 100.000 item: p95 operasi domain berbasis indeks 0,772 ms vs 91,33 ms tanpa indeks. Bukan angka latensi UI atau klaim percepatan putaran ini. Evaluator tabel baru membangun peta sel sekali per tabel; belum ada benchmark sebelum/sesudah untuk rumus, penggunaan memori, loading UI atau ekspor fisik. Ukur Q8 pada 50/500/1.000/10.000/100.000 item sebelum memberi target kinerja rilis.
