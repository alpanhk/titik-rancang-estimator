// QA A4 R2 — helper produksi lintas peran: master aman (P0#1), routing
// Edit/BBS (P0#2), cache filter (P1), sasaran BIM + nilai efektif (P0#4/#5),
// guard dirty shell + konfirmasi cetak (P0#6/P1). Hanya memanggil fungsi
// produksi; nilai kasus dipilih independen dari tes pemilik.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  kunciMasterSama, pilihMaster, periodeMaster, wilayahMaster,
  tujuanEditRab, barsUntukSimpan, kunciProyekFilter, buatCacheFilterRab,
} from '../../studio/priceHealth.ts'
import { resolveTarget, effectiveValue, newOverlapPairs, overlapsPair } from '../../studio/bimHelpers.ts'
import { hasDirtyEditor, printChanged, exportSnapshot } from '../../studio/shellExport.ts'

test('R2 master: kunci kosong tidak pernah sama; katalog null/kosong aman', () => {
  assert.equal(kunciMasterSama(undefined, undefined), false)
  assert.equal(kunciMasterSama(null, null), false)
  assert.equal(kunciMasterSama('', ''), false)
  assert.equal(kunciMasterSama('ck', 'ck'), true)
  assert.equal(kunciMasterSama('ck', 'margorejo'), false)
  assert.equal(pilihMaster(null, 'ck'), null)
  assert.equal(pilihMaster(undefined, undefined), null)
  assert.equal(pilihMaster([], 'ck'), null)
  assert.equal(pilihMaster([null, undefined], 'ck'), null)
  const daftar = [{ id: 'ck' }, { id: 'margorejo' }]
  assert.equal(pilihMaster(daftar, 'margorejo').id, 'margorejo')
  assert.equal(pilihMaster(daftar, undefined).id, 'ck')
})

test('R2 master: periode dan wilayah tampil atau dinyatakan belum terverifikasi', () => {
  assert.match(periodeMaster({ period: 'TRIWULAN I TAHUN 2025' }), /2025/)
  assert.equal(periodeMaster(null), 'belum terverifikasi')
  assert.match(wilayahMaster({ province: 'Jawa Timur', city: 'X' }), /Jawa Timur/)
  assert.equal(wilayahMaster(undefined), 'belum terverifikasi')
})

test('R2 BBS: Edit berbatang ke Pembesian; simpan umum tidak pernah menghapus bars', () => {
  assert.equal(tujuanEditRab({ bars: [{ mark: 'B01' }] }), 'pembesian')
  assert.equal(tujuanEditRab({ bars: [] }), 'pekerjaan')
  assert.equal(tujuanEditRab({}), 'pekerjaan')
  assert.equal(tujuanEditRab(null), 'pekerjaan')
  const draf = [{ mark: 'B01', diameter: 10, count: 1, segments: [1], segmentText: '1' }]
  assert.deepEqual(barsUntukSimpan('umum', draf, []), [{ mark: 'B01', diameter: 10, count: 1, segments: [1] }])
  assert.deepEqual(barsUntukSimpan('umum', null, null), [])
  assert.equal(barsUntukSimpan('ahsp', draf, draf), undefined)
  assert.deepEqual(barsUntukSimpan('pembesian', draf, [{ mark: 'B02' }]), [{ mark: 'B02' }])
})

test('R2 filter RAB: pulih per proyek, edit kedua menimpa, tidak bocor lintas proyek', () => {
  const cache = buatCacheFilterRab()
  const kunciA = kunciProyekFilter({ code: 'DEMO-01', name: 'Simulasi', address: 'Aula', revision: 1 })
  const kunciARevisi2 = kunciProyekFilter({ code: 'DEMO-01', name: 'Simulasi', address: 'Aula', revision: 2 })
  assert.equal(kunciA, kunciARevisi2, 'kunci stabil melewati simpan revisi')
  const kunciB = kunciProyekFilter({ code: 'LAIN', name: 'Simulasi', address: 'Aula' })
  assert.notEqual(kunciA, kunciB)
  const entri = { search: 'cat', group: 'Finishing', tab: 0, used: false, masalah: '', hanyaMasalah: false, itemId: 'x', gulir: 120 }
  cache.simpan(kunciA, entri)
  assert.deepEqual(cache.pulihkan(kunciA), entri)
  assert.equal(cache.pulihkan(kunciB), null)
  cache.simpan(kunciA, { ...entri, search: 'dinding', gulir: 300 })
  assert.equal(cache.pulihkan(kunciA).search, 'dinding')
  assert.equal(cache.pulihkan(''), null)
})

test('R2 sasaran BIM: eksplisit menang; ID hilang gagal tanpa jatuh ke indeks/route lain', () => {
  const items = [{ id: 'id-1.1' }, { id: 'id-2.1' }]
  assert.deepEqual(
    resolveTarget(items, { routeId: 'id-2.1', targetId: 'id-1.1' }),
    { id: 'id-1.1', index: 0, missing: false, source: 'tujuan' },
  )
  assert.equal(resolveTarget(items, { explicitId: 'id-2.1', targetId: 'id-1.1', routeId: 'id-1.1' }).id, 'id-2.1')
  assert.equal(resolveTarget(items, { explicitId: 'id-2.1', targetId: 'id-1.1', routeId: 'id-1.1' }).source, 'eksplisit')
  const hilang = resolveTarget(items, { routeId: 'id-hilang' })
  assert.equal(hilang.missing, true)
  assert.equal(hilang.index, -1)
  const eksplisitHilang = resolveTarget(items, { explicitId: 'id-hilang', targetId: 'id-1.1' })
  assert.equal(eksplisitHilang.missing, true, 'ID eksplisit hilang tidak boleh jatuh ke targetId')
  assert.equal(resolveTarget(items, {}).source, 'indeks')
  assert.equal(resolveTarget(items, { initialIndex: 9 }).missing, true)
})

test('R2 nilai efektif dimensi dan pasangan baru nol->positif', () => {
  assert.equal(effectiveValue({ qty: 0, choice: 2, dimensions: [2, 4] }), 8)
  assert.equal(effectiveValue({ qty: 0, choice: 0, dimensions: [2, 4] }), 0)
  assert.equal(effectiveValue({ qty: 5, choice: 1, dimensions: [2, 4] }), 5)
  assert.equal(effectiveValue({ quantity: 7 }), 7)
  assert.equal(effectiveValue({}), null)
  const aEfektif = { key: 'k1', uid: 'u-r2', method: 'area', qty: 0, choice: 2, dimensions: [4, 2], unit: 'm²' }
  const bMat = { key: 'k2', uid: 'u-r2', method: 'material_area', qty: 8, unit: 'm²' }
  assert.equal(overlapsPair(aEfektif, bMat), true)
  const sebelum = [{ id: 'it', readings: [{ key: 'k1', uid: 'u-r2', method: 'area', qty: 0, element_id: '891537' }, { key: 'k2', uid: 'u-r2', method: 'material_area', qty: 8, element_id: '891537' }] }]
  const sesudah = [{ id: 'it', readings: [{ key: 'k1', uid: 'u-r2', method: 'area', qty: 8, element_id: '891537' }, { key: 'k2', uid: 'u-r2', method: 'material_area', qty: 8, element_id: '891537' }] }]
  const baru = newOverlapPairs(sebelum, sesudah)
  assert.equal(baru.length, 1)
  assert.equal(baru[0].itemId, 'it')
  assert.equal(baru[0].id, '891537')
  assert.equal(newOverlapPairs(sesudah, sesudah).length, 0, 'pasangan lama bukan kondisi baru')
})

test('R2 shell: deteksi dirty tepat pemilih kontrak; cetak berubah menginvalidasi', () => {
  let pemilih = ''
  const docKotor = { querySelector: (s) => { pemilih = s; return {} } }
  assert.equal(hasDirtyEditor(docKotor), true)
  assert.equal(pemilih, '[data-tr-dirty="true"]')
  assert.equal(hasDirtyEditor({ querySelector: () => null }), false)
  assert.equal(hasDirtyEditor({ querySelector: () => { throw new Error('uji') } }), false)
  const snap = exportSnapshot({ name: 'P', code: 'C', revision: 1, items: [{}] }, { total: 100, issues: [] }, '')
  const konfirmasi = { snapshot: snap, pages: ['RAB', 'Volume'], a3: false }
  assert.equal(printChanged(konfirmasi, { ...konfirmasi }), false)
  assert.equal(printChanged(konfirmasi, { ...konfirmasi, a3: true }), true)
  assert.equal(printChanged(konfirmasi, { ...konfirmasi, pages: ['Volume', 'RAB'] }), true)
  assert.equal(printChanged(konfirmasi, null), true)
})
