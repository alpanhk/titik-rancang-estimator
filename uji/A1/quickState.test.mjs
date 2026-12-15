// Uji R3 A1: helper nyata studio/quickState.ts (saring, ringkas, choices,
// pratinjau ganda, memori pemetaan, paginasi) — bukan salinan algoritme di tes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  saringGrup, daftarNilaiGrup, bangunChoices, ringkasPilihan, grupAmanUtama, idPilihanOtomatis,
  jumlahTersembunyi, halamanGrup, labelMetode, itemBaruDari, pratinjauSama, jumlahBelumLengkap,
  kunciMemori, saranMemori, simpanMemori, bacaMemori, FILTER_KOSONG,
} from '../../studio/quickState.ts'

const g = (x) => ({
  id: 'x', category: 'Dinding', name: 'Dinding', typeName: 'Tipe A', level: 'L2', zone: 'Utara',
  material: '', method: 'volume', unit: 'm3', qty: 10, count: 4, issues: [], suggestions: [], primary: true, linked: false, ...x,
})
const groups = [
  g({ id: 'lantai-1', category: 'Lantai', name: 'Lantai Keramik Kamar', typeName: 'Keramik 40x40', level: 'F.F.L.2', zone: 'Kamar', material: 'Keramik', method: 'area', unit: 'm²', qty: 16.7064, count: 10, suggestions: ['LNT-01'] }),
  g({ id: 'dinding-1', name: 'Dinding Bata', unit: 'm2', qty: 33.4, count: 7, suggestions: ['DSN-01', 'DSN-02'] }),
  g({ id: 'cat-1', name: 'Pengecatan', method: 'area', unit: 'm²', qty: 33.4, count: 7, primary: false, suggestions: ['CAT-01'] }),
  g({ id: 'sudah-1', name: 'Sudah masuk', unit: 'm²', qty: 5, count: 1, linked: true }),
  g({ id: 'konflik-1', name: 'Konflik', issues: ['Dua metode menumpang'], unit: 'm²', qty: 2, count: 1 }),
]

test('saringGrup: kategori, zona, dan pencarian bahasa pengguna', () => {
  assert.equal(saringGrup(groups, FILTER_KOSONG).length, 5)
  assert.deepEqual(saringGrup(groups, { ...FILTER_KOSONG, kategori: 'Lantai' }).map((x) => x.id), ['lantai-1'])
  assert.deepEqual(saringGrup(groups, { ...FILTER_KOSONG, teks: 'keramik kamar' }).map((x) => x.id), ['lantai-1'])
  assert.deepEqual(saringGrup(groups, { ...FILTER_KOSONG, teks: 'DSN-02' }).map((x) => x.id), ['dinding-1'])
  assert.deepEqual(daftarNilaiGrup(groups, 'category'), ['Dinding', 'Lantai'])
})

test('grupAmanUtama dan pilihan otomatis hanya untuk lingkup kecil', () => {
  assert.equal(grupAmanUtama(groups[0]), true)
  assert.equal(grupAmanUtama(groups[2]), false) // alternatif
  assert.equal(grupAmanUtama(groups[3]), false) // sudah linked
  assert.equal(grupAmanUtama(groups[4]), false) // berkonflik
  assert.deepEqual(idPilihanOtomatis(groups), ['lantai-1', 'dinding-1'])
  const banyak = Array.from({ length: 30 }, (_, i) => g({ id: 'g' + i }))
  assert.deepEqual(idPilihanOtomatis(banyak), [])
})

test('bangunChoices: AHSP, harga langsung, draf kosong, harga buruk ditolak bersama', () => {
  const peta = {
    'lantai-1': { dipilih: true, analysis: 'LNT-01', price: '' },
    'dinding-1': { dipilih: true, analysis: '', price: '45000' },
    'cat-1': { dipilih: true, analysis: '', price: '' },
    'sudah-1': { dipilih: true, analysis: 'LNT-01', price: '' },
  }
  const { choices, kesalahan } = bangunChoices(groups, peta)
  assert.deepEqual(choices, [
    { id: 'lantai-1', analysis: 'LNT-01', price: 0 },
    { id: 'dinding-1', analysis: '', price: 45000 },
    { id: 'cat-1', analysis: '', price: 0 },
  ])
  assert.deepEqual(kesalahan, [])
  const buruk = bangunChoices(groups, { 'cat-1': { dipilih: true, analysis: '', price: 'mahal' } })
  assert.deepEqual(buruk.choices, [])
  assert.equal(buruk.kesalahan.length, 1)
})

test('ringkasPilihan memisahkan satuan dan menghitung estimasi langsung saja', () => {
  const peta = {
    'lantai-1': { dipilih: true, analysis: 'LNT-01', price: '' },
    'dinding-1': { dipilih: true, analysis: '', price: '1000' },
    'cat-1': { dipilih: true, analysis: '', price: '' },
  }
  const r = ringkasPilihan(groups, peta)
  assert.equal(r.grup, 3)
  assert.equal(r.elemen, 24)
  assert.equal(r.ahsp, 1)
  assert.equal(r.draf, 1)
  assert.equal(r.estimasiLangsung, 33400) // hanya dinding harga langsung: 33.4 x 1000
  assert.deepEqual(r.perUnit.map((u) => u.unit), ['m2', 'm²'])
})

test('jumlahTersembunyi memperingatkan pilihan di luar halaman/saringan', () => {
  const peta = { 'lantai-1': { dipilih: true, analysis: '', price: '' }, 'cat-1': { dipilih: true, analysis: '', price: '' } }
  // halaman menampilkan hanya lantai; cat tersembunyi oleh paginasi/saringan
  assert.equal(jumlahTersembunyi([groups[0]], groups, peta), 1)
  assert.equal(jumlahTersembunyi(groups, groups, peta), 0)
})

test('halamanGrup membatasi DOM dan menjepit nomor halaman', () => {
  const list = Array.from({ length: 30 }, (_, i) => i)
  assert.deepEqual(halamanGrup(list, 1, 12), { items: list.slice(0, 12), halaman: 1, totalHalaman: 3, awal: 1, akhir: 12 })
  assert.equal(halamanGrup(list, 99, 12).halaman, 3)
  assert.deepEqual(halamanGrup([], 2, 12), { items: [], halaman: 1, totalHalaman: 1, awal: 0, akhir: 0 })
})

test('labelMetode menerjemahkan kode server tanpa menebak berlebih', () => {
  assert.equal(labelMetode('area'), 'Luas')
  assert.equal(labelMetode('material_area'), 'Luas lapisan/material')
  assert.equal(labelMetode('custom_x'), 'Custom x')
  assert.equal(labelMetode(''), 'Ukuran')
})

test('pratinjauSama mengenali hasil identik dan menolak kuantitas/sumber berubah', () => {
  const base = { items: [{ id: 'lama-0', code: '1.1' }] }
  const mk = (qty, key) => ({
    p: { items: [
      { id: 'lama-0', code: '1.1', name: 'Lama', unit: 'LS', analysis: '', price: 1, readings: [] },
      { id: 'baru-1', code: '2.1', name: 'Lantai Keramik', unit: 'm²', analysis: 'LNT-01', price: 0, readings: [{ key }] },
    ] },
    c: { total: 1000, items: [{ qty: 1 }, { qty }] },
  })
  const a = mk(16.7064, 'elemen:891537')
  assert.equal(pratinjauSama(base, a, mk(16.7064, 'elemen:891537')), true)
  assert.equal(pratinjauSama(base, a, mk(33.4128, 'elemen:891537')), false) // volume berubah
  assert.equal(pratinjauSama(base, a, mk(16.7064, 'lapisan:891537')), false) // sumber berubah
  assert.deepEqual(itemBaruDari(base, a), [
    { code: '2.1', name: 'Lantai Keramik', unit: 'm²', qty: 16.7064, analysis: 'LNT-01', price: 0, kunciSumber: ['elemen:891537'] },
  ])
  assert.equal(jumlahBelumLengkap(itemBaruDari(base, a)), 0) // ber-AHSP
  const draf = mk(16.7064, 'elemen:891537'); draf.p.items[1].analysis = ''
  assert.equal(jumlahBelumLengkap(itemBaruDari(base, draf)), 1) // harga langsung nol = draf
})

test('memori pemetaan: simpan per proyek+tipe/satuan, tawarkan ulang hanya bila AHSP cocok', () => {
  const gudang = new Map()
  const storage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v) }
  simpanMemori(storage, 'DEMO-01', [{ grup: groups[0], analysis: 'LNT-01', price: 0 }])
  const memori = bacaMemori(storage)
  assert.equal(kunciMemori('DEMO-01', groups[0]), 'DEMO-01|Lantai|Keramik 40x40|m²')
  assert.deepEqual(saranMemori(memori, 'DEMO-01', groups[0], [{ code: 'LNT-01', unit: 'm2' }]), { analysis: 'LNT-01', price: 0 })
  assert.equal(saranMemori(memori, 'DEMO-01', groups[0], [{ code: 'LNT-01', unit: 'm3' }]), null) // satuan beda
  assert.equal(saranMemori(memori, 'PRJ-9', groups[0], [{ code: 'LNT-01', unit: 'm2' }]), null) // proyek lain
  assert.equal(saranMemori(memori, 'DEMO-01', groups[0], [{ code: 'LAIN-99', unit: 'm2' }]), null) // kode hilang
  simpanMemori(storage, 'DEMO-01', [{ grup: groups[1], analysis: '', price: 45000 }])
  assert.deepEqual(saranMemori(bacaMemori(storage), 'DEMO-01', groups[1], []), { analysis: '', price: 45000 }) // ingatan harga langsung
  assert.deepEqual(bacaMemori(null), {})
})

test('koreksi integrasi: harga memakai parser rupiah resmi, bukan parseAngka', () => {
  const satuGrup = [g({ id: 'h1', qty: 2, unit: 'm²' })]
  const pilihan = (price) => ({ h1: { dipilih: true, analysis: '', price } })
  assert.deepEqual(bangunChoices(satuGrup, pilihan('100.000')).choices, [{ id: 'h1', analysis: '', price: 100000 }])
  assert.deepEqual(bangunChoices(satuGrup, pilihan('Rp100.000')).choices, [{ id: 'h1', analysis: '', price: 100000 }])
  assert.deepEqual(bangunChoices(satuGrup, pilihan('100000,50')).choices, [{ id: 'h1', analysis: '', price: 100000.5 }])
  assert.deepEqual(bangunChoices(satuGrup, pilihan('0')).choices, [{ id: 'h1', analysis: '', price: 0 }])
  assert.deepEqual(bangunChoices(satuGrup, pilihan('')).choices, [{ id: 'h1', analysis: '', price: 0 }]) // kosong = draf
  const ambigu = bangunChoices(satuGrup, pilihan('140.00'))
  assert.deepEqual(ambigu.choices, [])
  assert.equal(ambigu.kesalahan.length, 1) // 140.00 tidak ditafsir menjadi 14000
  // ringkasan memakai angka yang sama: 2 x Rp100.000 = Rp200.000 (bukan 2 x 100)
  assert.equal(ringkasPilihan(satuGrup, pilihan('100.000')).estimasiLangsung, 200000)
  assert.equal(ringkasPilihan(satuGrup, pilihan('140.00')).estimasiLangsung, 0)
  assert.equal(ringkasPilihan(satuGrup, pilihan('140.00')).draf, 1)
})

test('grupAmanUtama tetap menolak isu informasional apa pun dan linked', () => {
  assert.equal(grupAmanUtama(g({ issues: ['Tidak ada AHSP yang disarankan'] })), false)
  assert.equal(grupAmanUtama(g({ issues: ['Alternatif tersedia: CAT-01'] })), false)
  assert.equal(grupAmanUtama(g({ linked: true })), false)
  assert.equal(grupAmanUtama(g({})), true)
})

test('memori tanpa kode proyek: tidak menyimpan dan tidak menyarankan apa pun', () => {
  const gudang = new Map()
  const storage = { getItem: (k) => gudang.get(k) ?? null, setItem: (k, v) => gudang.set(k, v) }
  simpanMemori(storage, '', [{ grup: groups[0], analysis: 'LNT-01', price: 0 }])
  assert.deepEqual(bacaMemori(storage), {})
  assert.equal(gudang.size, 0)
  const seeded = { '|Lantai|Keramik 40x40|m²': { analysis: 'LNT-01', price: 0 } }
  assert.equal(saranMemori(seeded, '', groups[0], [{ code: 'LNT-01', unit: 'm2' }]), null)
  // harga langsung dari proyek lain tidak ditawarkan
  simpanMemori(storage, 'DEMO-01', [{ grup: groups[1], analysis: '', price: 45000 }])
  assert.equal(saranMemori(bacaMemori(storage), 'PRJ-9', groups[1], []), null)
  assert.equal(saranMemori(bacaMemori(storage), '', groups[1], []), null)
  // entri tanpa grup dilewati, entri valid tetap tersimpan
  simpanMemori(storage, 'DEMO-01', [{ grup: undefined, analysis: 'X-1', price: 1 }, { grup: groups[0], analysis: 'LNT-01', price: 0 }])
  assert.deepEqual(saranMemori(bacaMemori(storage), 'DEMO-01', groups[0], [{ code: 'LNT-01', unit: 'm2' }]), { analysis: 'LNT-01', price: 0 })
})
