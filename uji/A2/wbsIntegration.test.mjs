// Uji integrasi R5 A2-Final: logika produksi WbsModel diuji terhadap
// data impor nyata workbook Lampung yang dihasilkan contoh Rust
// examples/a2_verify_wbs.rs.
// Fixture TERKUNCI (R6-Fixture): P/run/A2/R5/lampung-verify.json berisi
// impor R5 Lampung 25.740 item (25.733 rincian, 7 agregat) — angka-angka
// itu diasertakan persis, bukan rentang. Kasus lama 20.077 item
// (K/run/A2/R5/lampung-verify.json) tetap divalidasi bila berkasnya ada.
// Calon impor R7 (25.785) sengaja tidak diterima oleh asersi fixture ini.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  auditRingkasan, parseAhspSource, parseItemBadges, isPaketPerluDipecah,
  paketQty, hasNonppn, hasAhspMarker, duplicateBranchItems,
} from '../../studio/WbsModel.ts'
import { matcher } from '../../studio/search.ts'

const path = fileURLToPath(new URL('../../../run/A2/R5/lampung-verify.json', import.meta.url))
const ada = existsSync(path)
const data = ada ? JSON.parse(readFileSync(path, 'utf8')) : null
const pathLama = fileURLToPath(new URL('../../../../run/A2/R5/lampung-verify.json', import.meta.url))
const dataLama = existsSync(pathLama) ? JSON.parse(readFileSync(pathLama, 'utf8')) : null
const dekat = (x, y, tol = 1) => assert.ok(Math.abs(x - y) <= tol, `${x} != ${y} (tol ${tol})`)

test('integrasi impor Lampung nyata: total wilayah & gabungan cocok p.total() Rust', { skip: !ada }, () => {
  const items = data.items
  assert.ok(items.length > 1000, `item=${items.length}`)
  assert.equal(data.itemCount, items.length)
  const a = auditRingkasan(items, items, data.fin)
  dekat(a.direct, data.direct)
  dekat(a.nonppnDirect, data.ppnExcluded)
  dekat(a.taxBase, data.taxBase)
  dekat(a.grandTotal, data.total)
  assert.ok(a.nonppnCount >= 1)
  const roots = a.perWilayah.map((w) => w.wilayah)
  assert.ok(roots.includes('Lampung Selatan'), roots.join(','))
  assert.ok(roots.includes('Lampung Tengah'), roots.join(','))
  let jumlahWilayah = 0
  for (const w of a.perWilayah) jumlahWilayah += w.direct
  dekat(jumlahWilayah, data.direct)
  // Klasifikasi importer fixture terkunci: 25.733 rincian berpenanda AHSP, 7 agregat.
  assert.equal(items.length, 25740)
  assert.equal(a.rincian, 25733)
  assert.equal(a.perluVerifikasi, 7)
  assert.equal(a.cekUraianSatuan, 7)
  const cekHarapan = items.filter((i) => (i.source || '').includes('[PERLU VERIFIKASI]')).length
  assert.equal(a.cekUraianSatuan, cekHarapan)
  const paketRpHarapan = items.reduce((s, i) => s + (isPaketPerluDipecah(i) ? i.amount : 0), 0)
  assert.ok(Math.abs(a.paketRupiah - paketRpHarapan) < 0.01, `${a.paketRupiah} != ${paketRpHarapan}`)
  assert.ok(Math.abs(a.paketPersen - (paketRpHarapan / a.direct) * 100) < 1e-9)
  // Sebelum/sesudah pajak per lokasi (Lampung: tanpa markup/SMKK).
  for (const w of a.perWilayah) {
    assert.ok(w.afterTax !== null, w.wilayah)
    dekat(w.afterTax, w.beforeTax + ((w.beforeTax - w.nonppnDirect) * data.fin.tax) / 100)
  }
})

test('integrasi: rincian PLN [NONPPN] persis himpunan Rust', { skip: !ada }, () => {
  const items = data.items
  const nonppn = items.filter((i) => hasNonppn(i.source))
  assert.ok(nonppn.length >= 1)
  assert.ok(nonppn.every((i) => !(i.source || '').includes('x[NONPPN]y')))
  const a = auditRingkasan(items, items, data.fin)
  assert.equal(a.nonppnCount, nonppn.length)
  let sum = 0
  for (const i of nonppn) sum += i.amount
  dekat(a.nonppnDirect, sum, 0.01)
})

test('integrasi: kode AHSP penanda impor dikenal, referensi sel tidak jadi kode', { skip: !ada }, () => {
  const bertanda = data.items.filter((i) => {
    const m = (i.source || '').match(/AHSP\s+(\S+)/)
    return m && !m[1].startsWith('·')
  })
  assert.ok(bertanda.length > 0)
  // Baris penanda AHSP kosong di sumber nyata memang ada dan harus tetap kosong.
  const kosong = data.items.filter((i) => /AHSP\s+·/.test(i.source || ''))
  for (const i of kosong.slice(0, 50)) assert.equal(parseAhspSource(i.source), '')
  for (const i of bertanda) {
    const kode = parseAhspSource(i.source)
    assert.ok(kode && i.source.includes(`AHSP ${kode}`), `${i.code}: ${kode}`)
    assert.equal(parseItemBadges(i).ahspSumber, kode)
  }
  const tanpaTanda = data.items.filter((i) => !/AHSP\s+\S+/.test(i.source || ''))
  for (const i of tanpaTanda.slice(0, 2000)) {
    const kode = parseAhspSource(i.source)
    // Tanpa penanda, hasil hanya boleh pola kode kuat (bukan desimal 1.11 / sel D40).
    assert.ok(kode === '' || /-\d/.test(kode) || (kode.match(/\./g) || []).length >= 2, `${i.code}: ${kode} dari ${i.source}`)
  }
})

test('integrasi: paket LS qty=1 terdeteksi sebagai flag, label Paket saja tidak cukup', { skip: !ada }, () => {
  let harapan = 0
  for (const i of data.items) {
    const flagPaket = (i.unit || '').trim().toUpperCase() === 'LS' && Math.abs(paketQty(i) - 1) < 1e-9 && !hasAhspMarker(i.source)
    if (flagPaket) harapan++
    assert.equal(isPaketPerluDipecah(i), flagPaket, `${i.code} ${i.group} ${i.unit}`)
  }
  assert.equal(harapan, 7)
  assert.ok(data.items.some((i) => (i.unit || '').toUpperCase() === 'LS' && Math.abs(paketQty(i) - 1) < 1e-9 && hasAhspMarker(i.source)))
})

test('integrasi: duplikasi cabang Lampung tanpa menggandakan sumber Revit', { skip: !ada }, () => {
  const items = data.items
  const sebelum = items[0].group
  let n = 0
  const res = duplicateBranchItems(items, 'Lampung Selatan', 'Lampung Selatan Uji', () => `uji-${++n}`)
  assert.ok(res.count > 0)
  assert.equal(res.items.length, items.length + res.count)
  const copies = res.items.slice(items.length)
  assert.ok(copies.every((c) => Array.isArray(c.readings) && c.readings.length === 0))
  assert.ok(copies.every((c) => c.group.startsWith('Lampung Selatan Uji')))
  const codes = new Set(res.items.map((i) => i.code))
  assert.equal(codes.size, res.items.length)
  assert.equal(items[0].group, sebelum)
})

test('integrasi: pencarian kode atas data fixture terkunci tepat', { skip: !ada }, () => {
  for (const kode of ['SEL-40', 'TEN-40']) {
    const hit = data.items.filter(matcher(kode))
    assert.ok(hit.some((i) => i.code === kode), `${kode} tidak ditemukan`)
    assert.ok(hit.length <= 3, `${kode}: ${hit.length} baris (${hit.map((i) => i.code).join(',')})`)
  }
})

test('integrasi: kasus lama 20.077 tetap divalidasi bila JSON lama tersedia', { skip: !dataLama }, () => {
  assert.equal(dataLama.itemCount, 20077)
  const a = auditRingkasan(dataLama.items, dataLama.items, dataLama.fin)
  assert.equal(a.rincian, 20022)
  assert.equal(a.perluVerifikasi, 55)
  dekat(a.grandTotal, dataLama.total)
  let harapan = 0
  for (const i of dataLama.items) {
    const flag = (i.unit || '').trim().toUpperCase() === 'LS' && Math.abs(paketQty(i) - 1) < 1e-9 && !hasAhspMarker(i.source)
    if (flag) harapan++
    assert.equal(isPaketPerluDipecah(i), flag, `${i.code}`)
  }
  assert.equal(harapan, 55)
})

test('integrasi: beban puluhan ribu baris tetap terhitung', { skip: !ada }, () => {
  const big = []
  for (let k = 0; k < 5; k++) big.push(...data.items)
  const a = auditRingkasan(big, big, data.fin)
  assert.equal(a.perWilayah.reduce((s, w) => s + w.totalItems, 0), big.length)
  dekat(a.direct, data.direct * 5, Math.max(1, data.direct * 5 * 1e-9))
})
