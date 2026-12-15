// Uji murni R14-UI atas modul nyata studio (tanpa React/DOM, tanpa jaringan, tanpa data pengguna).
// Ekpektasi independen dari Kontrak13 §4.1/§4.2/§4.6 + skill studio-wbs/studio-rab/studio-bim.
// Pakai: node --import ./register.mjs uji-murni.mjs   (cwd = folder ini)
import { buildWbsTree, halamanPaging } from '../studio/WbsModel.ts'
import { rabWbsKeRomawi, rabWbsCaption, rabWbsPetaCaption, rabWbsSubtotalCabang, rabWbsTotal } from '../studio/RabWbs.ts'
import { applyRabTransaction, rabCanEditItem, createRabHistory } from '../studio/RabEdit.ts'
import { parseRupiah, parseAngka } from '../studio/money.ts'
import { rabTokenOfReading, rabBuildIndex, rabItemKeysForToken } from '../studio/RabSync.ts'

let lulus = 0, gagal = 0
const cek = (id, nama, kondisi, rinci = '') => {
  if (kondisi) { lulus++; console.log(`PASS ${id} ${nama}`) }
  else { gagal++; console.log(`FAIL ${id} ${nama}${rinci ? ' — ' + rinci : ''}`) }
}
const itemBaru = (id, code, name, group, unit = 'ls', price = 1000, qty = 1, extra = {}) => ({
  id, code, name, group, unit, location: '', analysis: '', price, source: 'Manual',
  details: [{ qty, location: '', note: '' }], readings: [], bars: [], override_qty: null,
  reason: '', weekly: [], predecessor: '', rap: 0, rules: [], ...extra,
})

// Fixture pohon: 4 bab (Aaaa..Dddd); Dddd(IV) > Aaaa(IV.1), Bbbb(IV.2) > Aaaa(IV.2.1)
const itemsPohon = [
  itemBaru('i1', 'A.1', 'Item A', 'Aaaa'),
  itemBaru('i2', 'B.1', 'Item B', 'Bbbb'),
  itemBaru('i3', 'C.1', 'Item C', 'Cccc'),
  itemBaru('i4', 'D.1.1', 'Item D11', 'Dddd > Aaaa'),
  itemBaru('i5', 'D.2.1a', 'Item D21a', 'Dddd > Bbbb > Aaaa', 'm2', 2000, 2),
  itemBaru('i6', 'D.2.1b', 'Item D21b', 'Dddd > Bbbb > Aaaa', 'm2', 3000, 3),
  itemBaru('i7', 'LOOSE', 'Tanpa kelompok', ''),
]
const amounts = [100, 200, 300, 400, 1000, 2000, 50] // sejajar itemsPohon

// M-01 caption murni IV.2.1 (Kontrak/skill studio-wbs: ([3,1,0]) -> "IV.2.1")
cek('M-01a', 'Romawi 4 = IV', rabWbsKeRomawi(4) === 'IV', rabWbsKeRomawi(4))
cek('M-01b', 'Caption [3,1,0] = IV.2.1', rabWbsCaption('Dddd > Bbbb > Aaaa', [3, 1, 0]) === 'IV.2.1', rabWbsCaption('x', [3, 1, 0]))

// M-02 peta caption dari pohon nyata (urutan anak = urutan pohon buildWbsTree)
const pohon = buildWbsTree(itemsPohon, amounts)
const peta = rabWbsPetaCaption(pohon)
cek('M-02a', 'Peta: Dddd = IV', peta.get('Dddd') === 'IV', peta.get('Dddd'))
cek('M-02b', 'Peta: Dddd>Bbbb = IV.2', peta.get('Dddd > Bbbb') === 'IV.2', peta.get('Dddd > Bbbb'))
cek('M-02c', 'Peta: Dddd>Bbbb>Aaaa = IV.2.1', peta.get('Dddd > Bbbb > Aaaa') === 'IV.2.1', peta.get('Dddd > Bbbb > Aaaa'))
cek('M-02d', 'Peta: tanpa kelompok = kosong', peta.get('__tanpa_kelompok__') === '', JSON.stringify(peta.get('__tanpa_kelompok__')))

// M-03 subtotal anti-ganda: cabang = daunnya sekali; total akar = Σamount (bukan Σ semua simpul)
const subD = rabWbsSubtotalCabang(itemsPohon, amounts, 'Dddd')
cek('M-03a', 'Subtotal Dddd = 400+1000+2000', subD === 3400, String(subD))
cek('M-03b', 'Total akar = Σamount 4050', rabWbsTotal(amounts) === 4050, String(rabWbsTotal(amounts)))
const simpulD = pohon.find((n) => n.path === 'Dddd')
cek('M-03c', 'Node Dddd subtotal = 3400', simpulD?.subtotal === 3400, String(simpulD?.subtotal))

// M-04 paging dua arah murni (halamanPaging): jepit + fokus lintas halaman
cek('M-04a', 'Paging 250/100 hal2 count100', halamanPaging(250, 100, 2, -1).page === 2 && halamanPaging(250, 100, 2, -1).count === 100)
cek('M-04b', 'Paging diminta 99 -> hal terakhir 3', halamanPaging(250, 100, 99, -1).page === 3)
cek('M-04c', 'Paging fokus idx249 -> hal3', halamanPaging(250, 100, 1, 249).page === 3)

// M-05 uang/angka (money.ts sumber tunggal): titik ribuan uang, koma desimal ukur
cek('M-05a', 'parseRupiah 140.000 = 140000', parseRupiah('140.000') === 140000, String(parseRupiah('140.000')))
cek('M-05b', 'parseRupiah 1.234.567,89 akurat', Math.abs((parseRupiah('1.234.567,89') ?? -1) - 1234567.89) < 1e-9, String(parseRupiah('1.234.567,89')))
cek('M-05c', 'parseAngka 1,50 = 1.5', parseAngka('1,50') === 1.5, String(parseAngka('1,50')))
cek('M-05d', 'parseAngka teks = null', parseAngka('abc') === null)

// M-06..M-11 transaksi RabEdit (SHELL satu-satunya jalur tulis)
const proyek = { items: [...itemsPohon], analyses: [], resources: [], rates_locked: false, revision: 1 }
const snapshotAwal = JSON.stringify(proyek.items)

const sec = applyRabTransaction(proyek, { kind: 'add-section', parentPath: 'Dddd > Bbbb', code: '', summary: 'Baru Uji' })
cek('M-06a', 'add-section bersarang ok (bab bayangan, items tetap)', sec.ok === true && sec.next.items.length === proyek.items.length, sec.errors.join('; '))
const secGanda = applyRabTransaction(proyek, { kind: 'add-section', parentPath: 'Dddd', code: '', summary: 'Bbbb' })
cek('M-06b', 'add-section jalur ada ditolak', secGanda.ok === false && secGanda.next === null, secGanda.summary)

const dupKode = applyRabTransaction(proyek, { kind: 'add-item', sectionPath: 'Aaaa', item: itemBaru('idBaru1', 'A.1', 'Kode ganda', 'Aaaa') })
cek('M-07a', 'add-item kode pekerjaan ganda ditolak', dupKode.ok === false, dupKode.summary)
const auto1 = applyRabTransaction(proyek, { kind: 'add-item', sectionPath: 'Dddd > Bbbb > Aaaa', item: itemBaru('idAuto1', '', 'Otomatis satu', 'Dddd > Bbbb > Aaaa') })
const auto2 = applyRabTransaction(auto1.next || proyek, { kind: 'add-item', sectionPath: 'Dddd > Bbbb > Aaaa', item: itemBaru('idAuto2', '', 'Otomatis dua', 'Dddd > Bbbb > Aaaa') })
const kode1 = auto1.next?.items.find((i) => i.id === 'idAuto1')?.code
const kode2 = auto2.next?.items.find((i) => i.id === 'idAuto2')?.code
cek('M-07b', 'add-item kode kosong -> kode unik otomatis berbeda', auto1.ok && auto2.ok && !!kode1 && !!kode2 && kode1 !== kode2, `${kode1} / ${kode2}`)

const batchOk = applyRabTransaction(proyek, { kind: 'add-items-batch', sectionPath: 'Cccc', items: [
  itemBaru('b1', 'C.2', 'Batch satu', 'Cccc'), itemBaru('b2', 'C.3', 'Batch dua', 'Cccc'), itemBaru('b3', 'C.4', 'Batch tiga', 'Cccc'),
] })
cek('M-08a', 'batch 3 valid -> satu transaksi +3', batchOk.ok === true && batchOk.next.items.length === proyek.items.length + 3, batchOk.errors.join('; '))
const batchRusak = applyRabTransaction(proyek, { kind: 'add-items-batch', sectionPath: 'Cccc', items: [
  itemBaru('b4', 'C.5', 'Batch sah', 'Cccc'), itemBaru('b5', 'C.6', '', 'Cccc'), itemBaru('b6', 'C.7', 'Batch sah dua', 'Cccc'),
] })
cek('M-08b', 'batch 1 baris salah -> ditolak utuh (next null)', batchRusak.ok === false && batchRusak.next === null, batchRusak.summary)
cek('M-08c', 'proyek masukan tak berubah sesudah semua transaksi', JSON.stringify(proyek.items) === snapshotAwal)

const bim = itemBaru('idBim', 'X.1', 'Item bacaan', 'Aaaa', 'm3', 5000, 2, { readings: [{ link: 'model-uji', uid: 'uid-uji-1', qty: 2, dimensions: [1, 1, 2] }] })
const proyekBim = { items: [bim], analyses: [], resources: [], rates_locked: false }
cek('M-09a', 'rabCanEditItem item berrreadings menolak', rabCanEditItem(proyekBim, bim).ok === false, rabCanEditItem(proyekBim, bim).reasons.join('; '))
const editBim = applyRabTransaction(proyekBim, { kind: 'update-item', itemKey: 'idBim', patch: { price: 9999 } })
cek('M-09b', 'update-item harga pada item terproteksi ditolak', editBim.ok === false && editBim.next === null, editBim.summary)

const terkunci = { items: proyek.items, analyses: [], resources: [], rates_locked: true }
const editHargaKunci = applyRabTransaction(terkunci, { kind: 'update-item', itemKey: 'i1', patch: { price: 7777 } })
cek('M-10a', 'rates_locked menolak edit harga', editHargaKunci.ok === false, editHargaKunci.summary)
const editRincianKunci = applyRabTransaction(terkunci, { kind: 'update-detail', itemKey: 'i1', detailIndex: 0, patch: { qty: 5 } })
cek('M-10b', 'rates_locked tetap boleh ubah rincian manual (Kontrak13)', editRincianKunci.ok === true, editRincianKunci.errors.join('; '))

const hist = createRabHistory()
const pA = { items: [], revision: 1 }, pB = { items: [itemBaru('h1', 'H.1', 'Satu', '')], revision: 1 }, pC = { items: [itemBaru('h2', 'H.2', 'Dua', '')], revision: 1 }
hist.push(pA); hist.push(pB)
// Kontrak RabEdit: snapshot ber-revision numerik dikembalikan dengan revision disegarkan (klon dangkal bila basi) — isi items yang sama, bukan identitas.
const undoA = hist.undo()
cek('M-11a', 'history undo -> isi A (revision disegarkan)', undoA !== null && undoA.items.length === 0)
const redoB = hist.redo()
cek('M-11b', 'history redo -> isi B', redoB !== null && redoB.items[0]?.id === 'h1', redoB?.items?.[0]?.id)
hist.undo(); hist.push(pC)
cek('M-11c', 'push sesudah undo memotong redo', hist.canRedo === false && hist.redo() === null)

// M-12 RabSync token kanonis link|uid (tanpa listener/invoke; murni)
cek('M-12a', 'token reading link|uid', rabTokenOfReading(bim.readings[0]) === 'model-uji|uid-uji-1', rabTokenOfReading(bim.readings[0]))
const indeks = rabBuildIndex(proyekBim)
cek('M-12b', 'indeks token -> itemKey', JSON.stringify(rabItemKeysForToken(indeks, 'model-uji|uid-uji-1')) === JSON.stringify(['idBim']), JSON.stringify(rabItemKeysForToken(indeks, 'model-uji|uid-uji-1')))

console.log(`\nuji-murni: PASS=${lulus} FAIL=${gagal}`)
process.exit(gagal > 0 ? 1 : 0)
