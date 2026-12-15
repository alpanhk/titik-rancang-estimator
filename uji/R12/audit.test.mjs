// Uji R12 permanen: audit kuantitas (QsAudit) + tinjauan asal biaya (Cakupan).
// Modul produk berformat .tsx (JSX/CSS) tak bisa diimpor node --test langsung,
// jadi dimuat lewat Vite ssrLoadModule dari studio yang sama (bukan salinan logika).
// Kasus B/C/G = temuan Kontrol R12 (H\Kontrol.md): mutu silang, dimensi peran ganda,
// satuan pada item berbars. Tes ini memaku perilaku yang benar menurut kontrak.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const studioDir = fileURLToPath(new URL('../../studio/', import.meta.url))
// React/react-dom dimuat native dari studio (instance sama dgn impor komponen via ssr);
// ssrLoadModule('react') justru meng-inline CJS react dan gagal "module is not defined".
const requireStudio = createRequire(path.join(studioDir, 'package.json'))
let server, cacheDir, qs, ck, React, renderToString

before(async () => {
  cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'r12audit-'))
  const vite = await import(pathToFileURL(path.join(studioDir, 'node_modules', 'vite', 'dist', 'node', 'index.js')).href)
  server = await vite.createServer({
    root: studioDir, logLevel: 'silent', cacheDir,
    server: { middlewareMode: true }, appType: 'custom',
  })
  qs = await server.ssrLoadModule('/QsAudit.tsx')
  ck = await server.ssrLoadModule('/Cakupan.tsx')
  React = requireStudio('react')
  renderToString = requireStudio('react-dom/server').renderToString
})

after(async () => {
  if (server) await server.close()
  if (cacheDir) fs.rmSync(cacheDir, { recursive: true, force: true })
})

const bimItem = (amt) => ({ amount: amt, readings: [{ qty: 1, unit: 'm3' }], details: [], bars: [] })
const manItem = (amt, extra = {}) => ({ amount: amt, readings: [], details: [{ qty: 1 }], bars: [], ...extra })

test('R12-A1 fixture kontrak 7+7: satu indikasi dimensi, pembanding cocok utuh', () => {
  const items = [], rows = []
  for (let i = 0; i < 14; i++) {
    const cocok = i < 7
    items.push({
      id: `id-${i}`, code: `B${i}`, group: 'Lampung > Struktur > Balok 30x50', unit: 'm2',
      name: cocok ? 'Balok 30x50' : 'Balok 400x700 mm', location: '',
      readings: [{ label: cocok ? 'Balok 30x50' : 'Balok 400x700 mm', family: 'Beam', unit: 'm2', qty: 1 }],
      details: [],
    })
    rows.push({ qty: cocok ? 90 / 7 : 147.66 / 7, amount: 1000 })
  }
  const r = qs.auditKuantitas(items, rows, [])
  assert.equal(r.warnings.length, 1)
  const w = r.warnings[0]
  assert.equal(w.kind, 'dimensi')
  assert.equal(w.count, 7)
  assert.equal(w.volumeLabel, '147,66 m2')
  assert.equal(w.nominal, 7000)
  const bukti = w.bukti.join('\n')
  assert.match(bukti, /Tipe cocok acuan/)
  assert.match(bukti, /7 pekerjaan/)
  assert.match(bukti, /90,00 m2/)
})

test('R12-A2 normalisasi dimensi cocok tidak ditandai (30x50=300x500mm, 0,4x0,7m=400x700mm)', () => {
  const items = [
    { id: 'n1', code: 'N1', group: 'Struktur > Balok 300x500 mm', unit: 'm2', name: 'Balok 30x50', readings: [{ label: 'Balok 30x50', family: 'Beam', unit: 'm2', qty: 1 }], details: [] },
    { id: 'n2', code: 'N2', group: 'Struktur > Balok 400x700 mm', unit: 'm2', name: 'Balok 0,4×0,7 m', readings: [{ label: 'Balok 0,4×0,7 m', family: 'Beam', unit: 'm2', qty: 1 }], details: [] },
  ]
  const r = qs.auditKuantitas(items, [{ qty: 1, amount: 10 }, { qty: 1, amount: 10 }], [])
  assert.equal(r.warnings.filter((w) => w.kind === 'dimensi').length, 0)
})

test('R12-A3 dimensi tanpa konteks balok tidak ditandai', () => {
  const items = [{
    id: 'k1', code: 'K1', group: 'Struktur > Kolom 30x50', unit: 'm3', name: 'Kolom 40x40',
    readings: [{ label: 'Kolom 40x40', family: 'Column', unit: 'm3', qty: 1 }], details: [],
  }]
  const r = qs.auditKuantitas(items, [{ qty: 1, amount: 10 }], [])
  assert.equal(r.warnings.length, 0)
  assert.equal(r.stats.dimensi.acuan, 0)
})

test('R12-A4 acuan dimensi tanpa tipe terbaca dilaporkan belum, bukan indikasi', () => {
  const items = [{
    id: 'b1', code: 'B1', group: 'Struktur > Balok 30x50', unit: 'm2', name: 'Balok utama',
    readings: [{ label: 'Beam utama', family: 'Beam', unit: 'm2', qty: 1 }], details: [],
  }]
  const r = qs.auditKuantitas(items, [{ qty: 1, amount: 10 }], [])
  assert.equal(r.warnings.length, 0)
  assert.equal(r.stats.dimensi.acuan, 1)
  assert.equal(r.stats.dimensi.belum, 1)
})

test('R12-BUG2 dimensi peran ganda: item tak boleh sekaligus pembanding cocok dan indikasi beda', () => {
  const items = [{
    id: 'd1', code: 'BLK1', group: 'Lampung > Struktur > Balok 30x50', unit: 'm2', name: 'Balok 30x50',
    readings: [{ label: 'Balok 400x700 mm', family: 'Beam', unit: 'm2', qty: 10 }], details: [],
  }]
  const r = qs.auditKuantitas(items, [{ qty: 10, amount: 12345 }], [])
  const dw = r.warnings.filter((w) => w.kind === 'dimensi')
  assert.equal(dw.length, 1)
  assert.deepEqual(dw[0].itemKeys, ['d1'])
  const klaimCocok = dw[0].bukti.some((b) => /Tipe cocok acuan/.test(b) && /1 pekerjaan/.test(b))
  assert.equal(klaimCocok, false, 'item yang sama tidak boleh dihitung sebagai bukti cocok')
})

test('R12-BUG3 satuan: item berbars (BBS) bukan murni model, tak diindikasi; kontrol tanpa bars tetap ditandai', () => {
  const mk = (id, bars) => ({
    id, code: id.toUpperCase(), group: 'Struktur > Pelat', unit: 'm3', name: 'Pelat lantai',
    readings: [{ label: 'Floor', family: 'Floor', unit: 'm2', qty: 10 }], details: [], bars,
  })
  const r = qs.auditKuantitas([mk('s1', [{ qty: 1 }]), mk('s2', [])],
    [{ qty: 10, amount: 999 }, { qty: 10, amount: 999 }], [])
  const sw = r.warnings.filter((w) => w.kind === 'satuan')
  assert.equal(sw.length, 1)
  assert.deepEqual(sw[0].itemKeys, ['s2'])
})

test('R12 satuan item tertaut murni berbeda dari bacaan ditandai sekali', () => {
  const items = [{
    id: 's9', code: 'S9', group: 'Struktur > Pelat', unit: 'm2', name: 'Pelat lantai',
    readings: [{ label: 'Floor', family: 'Floor', unit: 'm3', qty: 10 }], details: [], bars: [],
  }]
  const r = qs.auditKuantitas(items, [{ qty: 10, amount: 500 }], [])
  assert.equal(r.warnings.length, 1)
  assert.equal(r.warnings[0].kind, 'satuan')
  assert.equal(r.warnings[0].nominal, 500)
})

test('R12-BUG1 mutu silang: hanya pasangan tak-berpasangan, item dihitung satu kali', () => {
  const items = [{
    id: 'm1', code: 'BETON1', group: 'Struktur > Pelat', unit: 'm3',
    name: 'Beton K200 dan K300 praktis',
    readings: [{ label: 'Beton K200 dan K400', family: 'Concrete', unit: 'm3', qty: 5 }], details: [],
  }]
  const r = qs.auditKuantitas(items, [{ qty: 5, amount: 500000 }], [])
  const mw = r.warnings.filter((w) => w.kind === 'mutu')
  assert.equal(mw.length, 1, `harap 1 indikasi mutu, dapat ${mw.length}: ${JSON.stringify(mw.map((w) => w.judul))}`)
  assert.deepEqual(mw[0].itemKeys, ['m1'])
  assert.equal(mw.reduce((a, w) => a + w.nominal, 0), 500000)
})

test('R12 mutu sama persis di dua sisi tidak ditandai', () => {
  const items = [{
    id: 'm2', code: 'BETON2', group: 'Struktur > Balok', unit: 'm3', name: 'Balok beton K300',
    readings: [{ label: 'Balok beton K300', family: 'Beam', unit: 'm3', qty: 2 }], details: [],
  }]
  const r = qs.auditKuantitas(items, [{ qty: 2, amount: 100 }], [])
  assert.equal(r.warnings.filter((w) => w.kind === 'mutu').length, 0)
  assert.equal(r.stats.mutu.keduanya, 1)
})

test('R12 mutu hanya di satu sisi: belum dapat diperiksa, bukan indikasi', () => {
  const items = [{
    id: 'm3', code: 'BETON3', group: 'Struktur > Balok', unit: 'm3', name: 'Balok beton K300',
    readings: [{ label: 'Balok beton', family: 'Beam', unit: 'm3', qty: 2 }], details: [],
  }]
  const r = qs.auditKuantitas(items, [{ qty: 2, amount: 100 }], [])
  assert.equal(r.warnings.length, 0)
  assert.equal(r.stats.mutu.sisiItem, 1)
  assert.equal(r.stats.mutu.belum, 1)
})

test('R12 mutu beda sederhana K300 vs K200 ditandai satu kali', () => {
  const items = [{
    id: 'm4', code: 'BETON4', group: 'Struktur > Balok', unit: 'm3', name: 'Balok beton K300',
    readings: [{ label: 'Balok beton K200', family: 'Beam', unit: 'm3', qty: 2 }], details: [],
  }]
  const r = qs.auditKuantitas(items, [{ qty: 2, amount: 777 }], [])
  const mw = r.warnings.filter((w) => w.kind === 'mutu')
  assert.equal(mw.length, 1)
  assert.match(mw[0].judul, /K300/)
  assert.match(mw[0].judul, /K200/)
  assert.equal(mw[0].nominal, 777)
})

test('R12 qsParseMutu: referensi sel Sheet!K118 bukan mutu; K-300 dan K 225 terbaca', () => {
  assert.deepEqual(qs.qsParseMutu('Sheet1!K118'), [])
  assert.deepEqual(qs.qsParseMutu('Beton K-300'), [300])
  assert.deepEqual(qs.qsParseMutu('beton k 225'), [225])
})

test('R12 qsItemKey: id diteruskan, fallback __boq_ selaras BoqRab', () => {
  assert.equal(qs.qsItemKey({ id: 'abc' }, 3), 'abc')
  assert.equal(qs.qsItemKey({ code: 'X' }, 3), '__boq_3')
})

test('R12 qsNormUnit: simbol m2/m3 setara, buah menjadi bh, tak dikenal kosong', () => {
  assert.equal(qs.qsNormUnit('m²'), 'm2')
  assert.equal(qs.qsNormUnit('M3'), 'm3')
  assert.equal(qs.qsNormUnit('buah'), 'bh')
  assert.equal(qs.qsNormUnit('xyz'), '')
})

test('R12 Cakupan contoh OBQ-34: 59,51% lalu 56,83%', () => {
  const e1 = ck.ringkasanCakupan({}, [bimItem(222134921.37), manItem(151122545.0)])
  assert.equal(e1.penyebut, 373257466.37)
  assert.equal(e1.pembilangTerverifikasi, 222134921.37)
  assert.ok(Math.abs(e1.persenTerverifikasi - 59.5125) < 0.001)
  assert.equal(e1.persenTerverifikasi.toFixed(2), '59.51')
  const e2 = ck.ringkasanCakupan({}, [bimItem(222134921.37), manItem(151122545.0), manItem(17651700)])
  assert.equal(e2.penyebut, 390909166.37)
  assert.equal(e2.persenTerverifikasi.toFixed(2), '56.83')
})

test('R12 Cakupan markup overhead/profit/SMKK/pajak di luar penyebut; NONPPN tetap masuk dan diungkap', () => {
  const project = { overhead: 15, profit: 10, smkk: 1234567, tax: 11 }
  const r = ck.ringkasanCakupan(project, [bimItem(60_000_000), manItem(40_000_000, { source: 'RS [NONPPN] baris 1' })])
  assert.equal(r.penyebut, 100_000_000)
  assert.equal(r.persenTerverifikasi, 60)
  assert.deepEqual(r.nonppn, { amount: 40_000_000, count: 1 })
})

test('R12 Cakupan stale menjadi campuran, pembilang tetap nol', () => {
  const stale = { amount: 100, readings: [{ qty: 1, unit: 'm3', stale: true }], details: [], bars: [] }
  assert.equal(ck.klasifikasiSumber(stale).bucket, 'campuran')
  const r = ck.ringkasanCakupan({}, [stale])
  assert.equal(r.pembilangTerverifikasi, 0)
  assert.equal(r.persenTerverifikasi, 0)
})

test('R12 Cakupan pending (dimensi != qty, belum dipilih) menjadi campuran; choice=2 terverifikasi', () => {
  const pending = { amount: 100, readings: [{ qty: 10, dimensions: [2, 3], choice: 0 }], details: [], bars: [] }
  assert.equal(ck.klasifikasiSumber(pending).bucket, 'campuran')
  const dipilih = { amount: 100, readings: [{ qty: 10, dimensions: [2, 3], choice: 2 }], details: [], bars: [] }
  assert.equal(ck.klasifikasiSumber(dipilih).bucket, 'bim')
  assert.equal(ck.nilaiBaca(dipilih.readings[0]), 6)
})

test('R12 Cakupan invalid/campuran: rincian+ bacaan, override, tanpa jumlah, kosong, penyebut nol', () => {
  const campur = { amount: 100, readings: [{ qty: 1 }], details: [{ qty: 1 }], bars: [] }
  assert.equal(ck.klasifikasiSumber(campur).bucket, 'campuran')
  const koreksi = { amount: 100, override_qty: 5, readings: [{ qty: 1 }], details: [], bars: [] }
  assert.equal(ck.klasifikasiSumber(koreksi).bucket, 'campuran')
  const tanpaJumlah = ck.ringkasanCakupan({}, [{ readings: [{ qty: 1 }], details: [], bars: [] }])
  assert.equal(tanpaJumlah.persenTerverifikasi, null)
  assert.ok(tanpaJumlah.alasanPersen.some((a) => /tanpa jumlah/.test(a)))
  const kosong = ck.ringkasanCakupan({}, [])
  assert.equal(kosong.persenTerverifikasi, null)
  assert.ok(kosong.alasanPersen.some((a) => /Tidak ada pekerjaan/.test(a)))
  const nol = ck.ringkasanCakupan({}, [bimItem(0)])
  assert.equal(nol.persenTerverifikasi, null)
  assert.ok(nol.alasanPersen.some((a) => /Penyebut/.test(a)))
})

test('R12 Cakupan penanda impor menjadi bucket impor; bacaan+impor menjadi campuran', () => {
  const impor = { amount: 100, source: 'Lampung · AHSP 1.2.3 · baris', readings: [], details: [{ qty: 1, note: 'impor' }], bars: [] }
  assert.equal(ck.klasifikasiSumber(impor).bucket, 'impor')
  assert.notEqual(ck.buktiImpor(impor), '')
  const campur = { amount: 100, source: 'Lampung · AHSP 1.2.3 · baris', readings: [{ qty: 1 }], details: [], bars: [] }
  assert.equal(ck.klasifikasiSumber(campur).bucket, 'campuran')
})

test('R12 Cakupan harga langsung hanya metode harga: bucket dan penyebut tak berubah', () => {
  const item = { amount: 100, analysis: '', price: 50000, readings: [{ qty: 1 }], details: [], bars: [] }
  assert.equal(ck.klasifikasiSumber(item).bucket, 'bim')
  const r = ck.ringkasanCakupan({}, [item])
  assert.equal(r.penyebut, 100)
  assert.equal(r.pembilangTerverifikasi, 100)
  assert.equal(r.hargaLangsung.count, 1)
  assert.equal(r.hargaLangsung.amount, 100)
})

test('R12 markup panel AuditQS menampilkan indikasi, volume, dan cakupan belum-diperiksa', () => {
  const items = [{
    id: 'd9', code: 'BLK9', group: 'Lampung > Struktur > Balok 30x50', unit: 'm2', name: 'Balok 400x700 mm',
    readings: [{ label: 'Balok 400x700 mm', family: 'Beam', unit: 'm2', qty: 3 }], details: [],
  }]
  const r = qs.auditKuantitas(items, [{ qty: 3, amount: 1000 }], [])
  const html = renderToString(React.createElement(qs.QsAuditPanel, {
    warnings: r.warnings, stats: r.stats, onNavigate: () => {}, onClose: () => {},
  }))
  assert.match(html, /Audit kuantitas/)
  assert.match(html, /400×700/)
  assert.match(html, /3,00 m2/)
  assert.match(html, /belum dapat diperiksa/)
})

test('R12 markup Cakupan: persen contoh tampil; items kosong tampil tidak tersedia', () => {
  const Cakupan = ck.default
  const html = renderToString(React.createElement(Cakupan, {
    project: { overhead: 10, profit: 5, tax: 11 },
    items: [bimItem(222134921.37), manItem(151122545.0)],
  }))
  assert.match(html, /59,51%/)
  assert.match(html, /bukan progres/)
  const htmlKosong = renderToString(React.createElement(Cakupan, { project: {}, items: [] }))
  assert.match(htmlKosong, /Tidak tersedia/)
})
