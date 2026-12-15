// Uji R2 A1#1: Master aman sebelum katalog tiba / null / kosong / kunci undefined.
// Pola crash R1: muatHealth?.key === key sama-sama undefined lalu muatHealth.p dari null.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pilihMaster, periodeMaster, wilayahMaster, kunciMasterSama } from '../../studio/priceHealth.ts'

const ck = { id: 'ck', name: 'Analisa CK', period: '', year: '', province: '', city: '', source: 'Referensi internal' }
const margorejo = { id: 'margorejo', name: 'Margorejo', period: 'Triwulan I', year: '2025', province: 'Jawa Timur', city: 'Surabaya', source: 'Referensi internal' }

test('pilihMaster aman untuk katalog belum tiba, kosong, dan null', () => {
  assert.equal(pilihMaster(undefined, ''), null)
  assert.equal(pilihMaster(null, undefined), null)
  assert.equal(pilihMaster([], 'ck'), null)
  assert.equal(pilihMaster([null, undefined], 'ck'), null)
})

test('pilihMaster memilih id terpilih atau master pertama', () => {
  assert.equal(pilihMaster([ck, margorejo], 'margorejo'), margorejo)
  assert.equal(pilihMaster([ck, margorejo], ''), ck)
  assert.equal(pilihMaster([ck, margorejo], undefined), ck)
  assert.equal(pilihMaster([ck, margorejo], 'tidak-ada'), ck)
})

test('kunciMasterSama: undefined/kosong tidak pernah dianggap sama (akar crash)', () => {
  assert.equal(kunciMasterSama(undefined, undefined), false)
  assert.equal(kunciMasterSama('', ''), false)
  assert.equal(kunciMasterSama(null, null), false)
  assert.equal(kunciMasterSama('ck', 'ck'), true)
  assert.equal(kunciMasterSama('ck', 'margorejo'), false)
})

test('pola sehatMaster awal tidak melempar saat muatHealth null dan kunci undefined', () => {
  const muatHealth = null, key = undefined
  const hasil = muatHealth && kunciMasterSama(muatHealth?.key, key) && muatHealth.p ? 'ada' : null
  assert.equal(hasil, null)
  const gantiCepat = kunciMasterSama('ck', 'margorejo') // hasil master lama tidak tampil untuk kunci baru
  assert.equal(gantiCepat, false)
})

test('periode dan wilayah master, termasuk Margorejo Triwulan I 2025', () => {
  assert.equal(periodeMaster(margorejo), 'Triwulan I 2025')
  assert.equal(wilayahMaster(margorejo), 'Jawa Timur · Surabaya')
  assert.equal(periodeMaster(ck), 'belum terverifikasi')
  assert.equal(wilayahMaster(ck), 'belum terverifikasi')
  assert.equal(periodeMaster(null), 'belum terverifikasi')
  assert.equal(wilayahMaster(undefined), 'belum terverifikasi')
})
