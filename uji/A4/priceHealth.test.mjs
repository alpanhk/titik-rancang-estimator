// QA A4-05 (bagian kesehatan harga): memanggil fungsi produksi
// studio/priceHealth.ts dengan kasus kecil yang dihitung manual di tes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { priceHealth } from '../../studio/priceHealth.ts'

const sumber = (code, price, source = 'Uji') => ({ code, name: code, unit: 'unit', kind: 'Bahan', price, source })
const analisa = (code, komponen, overhead = 10) => ({ code, name: code, unit: 'm²', overhead, components: komponen })

test('A4-05 parsial, nol penuh, lengkap, dan koefisien nol dibedakan', () => {
  const resources = [sumber('POS', 100000), sumber('NOL', 0)]
  const analyses = [
    analisa('LENGKAP', [{ code: 'POS', coef: 1, divisor: 1 }]),
    analisa('PARSIAL', [{ code: 'POS', coef: 1, divisor: 1 }, { code: 'NOL', coef: 2, divisor: 1 }]),
    analisa('NOLPENuh', [{ code: 'NOL', coef: 1, divisor: 1 }]),
    // Koefisien nol tidak mengaktifkan komponen berharga nol.
    analisa('KOEFNOL', [{ code: 'POS', coef: 1, divisor: 1 }, { code: 'NOL', coef: 0, divisor: 1 }]),
  ]
  const h = priceHealth(resources, analyses)
  assert.equal(h.byKodeAnalisis.get('LENGKAP').status, 'lengkap')
  assert.equal(h.byKodeAnalisis.get('PARSIAL').status, 'parsial')
  assert.deepEqual(h.byKodeAnalisis.get('PARSIAL').kodeHargaNol, ['NOL'])
  assert.equal(h.byKodeAnalisis.get('NOLPENuh').status, 'nol')
  assert.equal(h.byKodeAnalisis.get('KOEFNOL').status, 'lengkap')
  assert.equal(h.total.sumberDayaNol, 1)
  assert.equal(h.total.analisisTerdampakHargaNol, 2)
  assert.equal(h.total.analisisParsial, 1)
})

test('A4-05 kode hilang, ganda, negatif, sumber kosong, dan tarif di luar 0-100 ditandai', () => {
  const resources = [sumber('DUP', 10), sumber('DUP', 20), sumber('NEG', -5), sumber('KOS', 10, '')]
  const analyses = [
    analisa('HILANG', [{ code: 'TAKADA', coef: 1, divisor: 1 }]),
    analisa('GANDA', [{ code: 'DUP', coef: 1, divisor: 1 }]),
    analisa('TARIF200', [{ code: 'DUP', coef: 0, divisor: 1 }], 200),
    analisa('NEGATIF', [{ code: 'NEG', coef: 1, divisor: 1 }]),
  ]
  const h = priceHealth(resources, analyses)
  assert.deepEqual(h.byKodeAnalisis.get('HILANG').kodeHilang, ['TAKADA'])
  assert.equal(h.byKodeAnalisis.get('HILANG').status, 'bermasalah')
  assert.deepEqual(h.byKodeAnalisis.get('GANDA').kodeGanda, ['DUP'])
  assert.equal(h.byKodeAnalisis.get('TARIF200').tarifBermasalah, true)
  assert.equal(h.byKodeAnalisis.get('TARIF200').status, 'bermasalah')
  assert.ok(h.masalahSumberDaya.some((m) => m.code === 'NEG' && m.jenis === 'negatif'))
  assert.ok(h.masalahSumberDaya.some((m) => m.code === 'KOS' && m.jenis === 'sumber-kosong'))
})

test('A4-05 data kosong menghasilkan total nol, bukan status lengkap', () => {
  const h = priceHealth([], [])
  assert.equal(h.totalSumberDaya, 0)
  assert.equal(h.totalAnalisis, 0)
  assert.equal(h.total.analisisParsial, 0)
  assert.equal(h.total.analisisTerdampakHargaNol, 0)
})
