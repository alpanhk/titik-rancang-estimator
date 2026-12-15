import assert from 'node:assert/strict'
import {test} from 'node:test'
import {parseHref,normalizeRoute} from '../../studio/shellRoute.ts'

test('A3-05 Susun/Lihat jadwal tidak jatuh ke halaman 0', () => {
  assert.equal(parseHref('/proyek/1/jadwal').page, 4)
  assert.equal(parseHref('/proyek/99/jadwal').page, 4)
  assert.equal(parseHref('/jadwal').page, 4)
})

test('A3-05 hash realisasi pada jadwal menjadi tab progres (1)', () => {
  assert.deepEqual(parseHref('/proyek/1/jadwal#realisasi'), {page: 4, route: {tab: 1}})
  assert.equal(parseHref('/jadwal#realisasi').route.tab, 1)
})

test('A3-05 grup Finishing hanya meneruskan grupnya sendiri', () => {
  const r = parseHref('/volume?group=' + encodeURIComponent('Pekerjaan Finishing'))
  assert.equal(r.page, 1)
  assert.equal(r.route.group, 'Pekerjaan Finishing')
})

test('A3-05 nama spasi, tanda &, dan non-ASCII pada query utuh', () => {
  assert.equal(parseHref('/volume?group=' + encodeURIComponent('Persiapan & Umum')).route.group, 'Persiapan & Umum')
  assert.equal(parseHref('/volume?group=' + encodeURIComponent('Pekerjaan ≈ Ångström')).route.group, 'Pekerjaan ≈ Ångström')
  assert.equal(parseHref('/rab?search=' + encodeURIComponent('cat dinding & plafon')).route.search, 'cat dinding & plafon')
})

test('A3-05 grup hilang dan grup kosong tidak crash dan tidak mengarang grup', () => {
  assert.deepEqual(parseHref('/volume').route, {})
  assert.deepEqual(parseHref('/volume?group=').route, {})
  assert.deepEqual(parseHref('/volume?group=%20%20').route, {})
  assert.deepEqual(parseHref('').route, {})
  assert.deepEqual(parseHref('#').route, {})
})

test('kontrak route: itemId, analysisCode, kembali, tab angka', () => {
  const a = parseHref('/rab?itemId=item-7&kembali=rab')
  assert.equal(a.page, 3)
  assert.deepEqual(a.route, {itemId: 'item-7', kembali: 'rab'})
  const b = parseHref('/harga?analysisCode=CAT-01')
  assert.deepEqual(b.route, {analysisCode: 'CAT-01'})
  assert.equal(parseHref('/dokumen?tab=1').route.tab, 1)
  assert.deepEqual(parseHref('/dokumen?tab=abc').route, {})
})

test('halaman khusus mandat tetap terpeta', () => {
  assert.equal(parseHref('').page, 0)
  assert.equal(parseHref('/').page, 0)
  assert.equal(parseHref('/rab').page, 3)
  assert.equal(parseHref('/kelola').page, 6)
  assert.equal(parseHref('/addin?proyek=9').page, 7)
  assert.equal(parseHref('/panduan?proyek=1').modal, 'info')
})

test('path tak dikenal tidak dipetakan ke halaman 0', () => {
  assert.equal(parseHref('/tidak-ada').page, undefined)
})

test('normalizeRoute hanya menyimpan kunci kontrak', () => {
  assert.deepEqual(normalizeRoute({group: ' x ', tab: 1, asing: 'y', itemId: ''}), {group: 'x', tab: 1})
  assert.deepEqual(normalizeRoute(null), {})
  assert.deepEqual(normalizeRoute(undefined), {})
})
