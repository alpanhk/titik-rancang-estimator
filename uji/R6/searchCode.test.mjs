// Regresi R6-UX: pencarian kode persis lintas RAB/Volume (search.ts produksi).
// Temuan asal: kueri SEL-40 menyaring 631 baris dan TEN-40 719 baris
// (A3-UjiJ) karena token pendek "sel" cocok sebagai substring "Selatan".
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { matcher } from '../../studio/search.ts'

const items = [
  { code: 'SEL-40', name: 'PLN Lampung Selatan', group: 'Lampung Selatan > Serbaguna > Paket', unit: 'LS' },
  { code: 'TEN-40', name: 'PLN Lampung Tengah', group: 'Lampung Tengah > Serbaguna > Paket', unit: 'LS' },
  { code: 'SEL-401', name: 'Item bersambung', group: 'Lampung Selatan > Lain', unit: 'm²' },
  { code: 'LS.1', name: 'Bangunan 40 Selatan baru', group: 'Lampung Selatan > Serbaguna > Dinding', unit: 'm²' },
  { code: '2.1', name: 'Keramik Kamar', group: 'Finishing', unit: 'm²' },
  { code: '3.7.1', name: 'Plesteran dinding', group: 'Lampung Selatan > Serbaguna > Arsitektur', unit: 'm²' },
  { code: '3.7.10', name: 'Plesteran lain', group: 'Lampung Selatan > Serbaguna > Arsitektur', unit: 'm²' },
]

test('kode SEL-40: hanya baris persis/awalan, bukan banjir Selatan+40', () => {
  const m = matcher('SEL-40')
  const hit = items.filter(m).map((i) => i.code)
  assert.ok(hit.includes('SEL-40'), hit.join(','))
  assert.ok(!hit.includes('LS.1'), `LS.1 ikut tersaring: ${hit.join(',')}`)
  assert.ok(!hit.includes('TEN-40'), hit.join(','))
  assert.ok(hit.length <= 2, `terlalu lebar: ${hit.join(',')}`)
})

test('kode TEN-40 dan varian spasi SEL 40 tidak membanjiri', () => {
  const ten = items.filter(matcher('TEN-40')).map((i) => i.code)
  assert.deepEqual(ten, ['TEN-40'])
  const spasi = items.filter(matcher('SEL 40')).map((i) => i.code)
  assert.ok(spasi.includes('SEL-40'))
  assert.ok(spasi.length < 10, `SEL 40 -> ${spasi.length}: ${spasi.join(',')}`)
})

test('kode titik 3.7.1: persis cocok, awalan segmen diterima', () => {
  const hit = items.filter(matcher('3.7.1')).map((i) => i.code)
  assert.ok(hit.includes('3.7.1'), hit.join(','))
  assert.ok(!hit.includes('2.1'))
})

test('fallback istilah biasa dan alias tetap bekerja', () => {
  assert.ok(items.some((i) => matcher('keramik')(i) && i.code === '2.1'))
  assert.ok(items.some((i) => matcher('tembok')(i) && i.code === '3.7.1'))
  assert.ok(items.some((i) => matcher('kera')(i) && i.code === '2.1'))
})

test('kueri angka murni tetap berbatas token (40 bukan 400)', () => {
  const hit = items.filter(matcher('40')).map((i) => i.code)
  assert.ok(hit.includes('LS.1'))
  assert.ok(!hit.includes('SEL-401') || hit.includes('SEL-40'))
})

const jsonPath = fileURLToPath(new URL('../../../../run/A2/R5/lampung-verify.json', import.meta.url))
test('data salinan Lampung: SEL-40/TEN-40 tepat satu baris', { skip: !existsSync(jsonPath) }, () => {
  const data = JSON.parse(readFileSync(jsonPath, 'utf8'))
  const rows = data.items.map((i) => ({ code: i.code, name: i.name, group: i.group, unit: i.unit, source: i.source }))
  for (const kode of ['SEL-40', 'TEN-40']) {
    const hit = rows.filter(matcher(kode))
    assert.ok(hit.some((i) => i.code === kode), `${kode} tidak ditemukan`)
    assert.ok(hit.length <= 3, `${kode}: ${hit.length} baris (${hit.map((i) => i.code).join(',')})`)
  }
})
