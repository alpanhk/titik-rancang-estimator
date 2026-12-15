// R7-Pratinjau: tinjauan biaya di Ringkasan proyek (main.tsx).
// Kontrak: angka ditampilkan ulang dari mesin Rust (state c: direct/total/
// items[].qty/hsp/amount); modul ini tidak menghitung ulang HSP dari
// price/koefisien AHSP, tidak memberi status final, dan contoh wajib
// dibatasi agar proyek besar tetap ringan (satu lintasan O(n)).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { summarizeCostReview, MAKS_CONTOH_WAJIB } from '../../studio/costReview.ts'

const profil = { overhead: 10, profit: 5, tax: 11, smkk: 10000, rounding: 1000, round_down: false }

function item(id, code, extra = {}) {
  return {
    id, code, name: `Pekerjaan ${code}`, unit: 'm2', group: 'Umum',
    analysis: '', price: 0, source: 'Sumber uji', ...extra,
  }
}

test('R7-01 angka mesin Rust diteruskan apa adanya; status bersih bukan final', () => {
  const p = {
    ...profil, warnings: [],
    items: [
      item('a1', 'A1', { analysis: '', price: 999999, source: 'Sumber A' }),
      item('a2', 'A2', { analysis: 'CAT-01', price: 1 }),
    ],
    analyses: [{ code: 'CAT-01' }],
  }
  // direct/total sengaja tidak cocok dengan hitung JS dari p.price (999999)
  // maupun markup JS: tinjauan wajib mencontoh Rust, bukan menghitung ulang.
  const c = {
    direct: 250000, total: 999999, issues: [],
    items: [
      { qty: 2, hsp: 100000, amount: 200000 },
      { qty: 1, hsp: 50000, amount: 50000 },
    ],
  }
  const r = summarizeCostReview(p, c)
  assert.equal(r.dataMesinTersedia, true)
  assert.equal(r.direct, 250000)
  assert.equal(r.total, 999999)
  assert.equal(r.selisihTotalDirect, 749999)
  assert.deepEqual(r.profil, { overhead: 10, profit: 5, tax: 11, smkk: 10000, rounding: 1000, roundDown: false })
  assert.equal(r.jumlahLangsung, 1)
  assert.equal(r.jumlahAhsp, 1)
  assert.equal(r.jumlahAhspTidakDitemukan, 0)
  assert.equal(r.subtotalLangsung, 200000)
  assert.equal(r.subtotalAhsp, 50000)
  assert.equal(r.subtotalAhspTidakDitemukan, 0)
  assert.equal(r.subtotalLangsung + r.subtotalAhsp + r.subtotalAhspTidakDitemukan, r.direct)
  assert.equal(r.jumlahPekerjaanWajib, 0)
  assert.deepEqual(r.contohWajib, [])
  assert.equal(r.status, 'bersih-ditinjau')
  assert.match(r.labelStatus, /bersih dari pemeriksaan mesin/i)
  assert.match(r.labelStatus, /bukan penawaran final/i)
  assert.equal(r.dapatDinyatakanFinal, false)
  assert.equal(r.tkdn.mode, 'manual')
  assert.equal(r.tkdn.status, 'belum diverifikasi')
  assert.match(r.tkdn.pesan, /kosong bukan nol/i)
})

test('R7-02 wajib dilengkapi: hitungan unik tanpa double count, tujuan ke pekerjaan terkait', () => {
  const p = {
    ...profil, warnings: [],
    analyses: [{ code: 'CAT-01' }, { code: 'AHSP-0' }],
    items: [
      item('b1', 'B1', { analysis: '', price: 0, source: '' }),
      item('b2', 'B2', { analysis: '', price: 75000, source: '  ' }),
      item('b3', 'B3', { analysis: 'HILANG', price: 0 }),
      item('b4', 'B4', { analysis: 'AHSP-0', price: 0 }),
      item('b5', 'B5', { analysis: 'CAT-01', price: 0 }),
      item('b6', 'B6', { analysis: '', price: 25000, source: 'Berkas uji [NONPPN] baris 7' }),
      item('b7', 'B7', { analysis: '', price: 40000, source: 'X[NONPPN]Y bukan token' }),
    ],
  }
  const c = {
    direct: 140000, total: 140000,
    issues: ['B1 · Pekerjaan B1: Lengkapi harga langsung dan sumber'],
    items: [
      { qty: 3, hsp: 0, amount: 0 },
      { qty: 1, hsp: 75000, amount: 75000 },
      { qty: 1, hsp: 0, amount: 0 },
      { qty: 2, hsp: 0, amount: 0 },
      { qty: 0, hsp: 10000, amount: 0 },
      { qty: 1, hsp: 25000, amount: 25000 },
      { qty: 1, hsp: 40000, amount: 40000 },
    ],
  }
  const r = summarizeCostReview(p, c)
  // Partisi jalur harga: setiap pekerjaan tepat satu jalur.
  assert.equal(r.jumlahPekerjaan, 7)
  assert.equal(r.jumlahLangsung, 4)
  assert.equal(r.jumlahAhsp, 2)
  assert.equal(r.jumlahAhspTidakDitemukan, 1)
  assert.equal(r.jumlahLangsung + r.jumlahAhsp + r.jumlahAhspTidakDitemukan, r.jumlahPekerjaan)
  assert.equal(r.subtotalLangsung, 140000)
  // B1+B2 adalah dua pekerjaan wajib, bukan dihitung dua kali pada headline.
  assert.equal(r.jumlahPekerjaanWajib, 5)
  assert.equal(r.perJenis.hargaLangsungNol, 1)
  assert.equal(r.perJenis.sumberLangsungKosong, 2)
  assert.equal(r.perJenis.ahspTidakDitemukan, 1)
  assert.equal(r.perJenis.ahspHargaNol, 1)
  assert.equal(r.perJenis.volumeTidakValid, 1)
  assert.equal(r.status, 'draf-belum-lengkap')
  assert.match(r.labelStatus, /DRAF/i)
  assert.match(r.labelStatus, /bukan penawaran final/i)
  assert.equal(r.dapatDinyatakanFinal, false)
  // [NONPPN] berbatas dihitung sebagai pengecualian dasar; X[NONPPN]Y tidak.
  assert.equal(r.jumlahDiLuarDasarPajak, 1)
  assert.equal(r.nilaiDiLuarDasarPajak, 25000)

  const byId = Object.fromEntries(r.contohWajib.map((w) => [w.id, w]))
  assert.equal(byId.b1.tujuan.halaman, 3)
  assert.deepEqual(byId.b1.tujuan.route, { itemId: 'b1' })
  assert.equal(byId.b2.tujuan.halaman, 3)
  assert.equal(byId.b3.tujuan.halaman, 2)
  assert.deepEqual(byId.b3.tujuan.route, { tab: 1, search: 'HILANG' })
  assert.equal(byId.b4.tujuan.halaman, 2)
  assert.deepEqual(byId.b4.tujuan.route, { tab: 1, search: 'AHSP-0' })
  assert.equal(byId.b5.tujuan.halaman, 1)
  assert.deepEqual(byId.b5.tujuan.route, { itemId: 'b5' })
  assert.match(byId.b3.alasan.join(' '), /tidak ditemukan/i)
  assert.match(byId.b4.alasan.join(' '), /berharga nol/i)
  assert.match(byId.b1.alasan.join(' '), /harga langsung nol/i)
  assert.match(byId.b1.alasan.join(' '), /sumber harga langsung kosong/i)
})

test('R7-03 contoh wajib dibatasi; hitungan penuh tetap satu lintasan pada proyek besar', () => {
  const items = []
  const centries = []
  for (let i = 0; i < 120; i++) {
    items.push(item(`w${i}`, `W${i}`, { analysis: '', price: 0, source: '' }))
    centries.push({ qty: 1, hsp: 0, amount: 0 })
  }
  for (let i = 0; i < 5000; i++) {
    items.push(item(`s${i}`, `S${i}`, { analysis: '', price: 1000, source: 'S' }))
    centries.push({ qty: 1, hsp: 1000, amount: 1000 })
  }
  const r = summarizeCostReview(
    { ...profil, warnings: [], analyses: [], items },
    { direct: 5000000, total: 5000000, issues: [], items: centries },
  )
  assert.equal(r.jumlahPekerjaan, 5120)
  assert.equal(r.jumlahPekerjaanWajib, 120)
  assert.equal(r.contohWajib.length, MAKS_CONTOH_WAJIB)
  assert.equal(r.subtotalLangsung, 5000000)
})

test('R7-04 kosong dan data mesin hilang tidak diberi status palsu', () => {
  const kosong = summarizeCostReview(
    { ...profil, warnings: [], items: [], analyses: [] },
    { direct: 0, total: 0, issues: [], items: [] },
  )
  assert.equal(kosong.status, 'kosong')
  assert.match(kosong.labelStatus, /belum ada pekerjaan/i)
  assert.equal(kosong.dapatDinyatakanFinal, false)

  const tanpaMesin = summarizeCostReview(
    { ...profil, warnings: [], items: [item('x1', 'X1', { price: 100, source: 'S' })], analyses: [] },
    null,
  )
  assert.equal(tanpaMesin.dataMesinTersedia, false)
  assert.equal(tanpaMesin.direct, null)
  assert.equal(tanpaMesin.total, null)
  assert.equal(tanpaMesin.status, 'data-mesin-belum-tersedia')
  assert.match(tanpaMesin.labelStatus, /belum tersedia/i)
  assert.equal(tanpaMesin.dapatDinyatakanFinal, false)

  const entriHilang = summarizeCostReview(
    { ...profil, warnings: [], items: [item('x1', 'X1', { price: 100, source: 'S' })], analyses: [] },
    { direct: 100, total: 100, issues: [], items: [] },
  )
  assert.equal(entriHilang.jumlahPekerjaanWajib, 1)
  assert.match(entriHilang.contohWajib[0].alasan.join(' '), /data mesin belum tersedia/i)
})

test('R7-05 main.tsx memakai tinjauan tanpa hook sesudah early return', () => {
  const main = readFileSync(fileURLToPath(new URL('../../studio/main.tsx', import.meta.url)), 'utf8')
  assert.match(main, /summarizeCostReview/)
  assert.match(main, /CostReviewPanel/)
  assert.match(main, /Status tinjauan biaya/)
  const app = main.slice(main.indexOf('function App()'))
  const anchor = app.indexOf('if(!data)return')
  assert.ok(anchor > 0)
  const sesudah = app.slice(anchor)
  assert.doesNotMatch(sesudah, /\buse(State|Effect|Ref|Memo|Callback|Reducer|Context|LayoutEffect)\s*\(/)
})
