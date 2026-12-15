// Regresi W-Fokus: satu ketikan tidak boleh hilang oleh debounce/echo state.
// Menguji helper produksi buatAntiHilangQ (studio/WbsModel.ts) dengan timer palsu.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buatAntiHilangQ } from '../../studio/WbsModel.ts'

function buatTiru() {
  const pending = new Map()
  let seq = 0
  return {
    setTimeout: (fn) => { const id = ++seq; pending.set(id, fn); return id },
    clearTimeout: (id) => pending.delete(id),
    nyalakanSemua: () => { const fns = [...pending.values()]; pending.clear(); fns.forEach((f) => f()) },
    jumlah: () => pending.size,
  }
}
function buatSkenario() {
  const tiru = buatTiru()
  const teraplikasi = []
  const el = { value: '' }
  const q = buatAntiHilangQ((v) => teraplikasi.push(v), 150, tiru)
  q.attach(el)
  return { tiru, el, q, teraplikasi }
}
const ketik = (s, teks) => { for (const ch of teks) { s.el.value += ch; s.q.ketik() } }

test('ketik cepat 24 karakter: diterapkan sekali utuh, DOM tidak ditulis ulang', () => {
  const s = buatSkenario()
  const teks = 'Lampung Selatan 12345678'
  ketik(s, teks)
  assert.equal(s.el.value, teks)
  s.tiru.nyalakanSemua()
  assert.deepEqual(s.teraplikasi, [teks])
  assert.equal(s.el.value, teks)
})

test('nilai basi tidak pernah diterapkan atau menimpa ketikan lanjutan', () => {
  const s = buatSkenario()
  ketik(s, 'TE')
  ketik(s, 'N-40')
  s.tiru.nyalakanSemua()
  assert.deepEqual(s.teraplikasi, ['TEN-40'])
  assert.equal(s.el.value, 'TEN-40')
})

test('reset eksternal membatalkan timer tertunda dan mengosongkan input', () => {
  const s = buatSkenario()
  ketik(s, 'abc')
  s.q.sinkronEksternal('')
  assert.equal(s.el.value, '')
  s.tiru.nyalakanSemua()
  assert.deepEqual(s.teraplikasi, [])
})

test('echo penerapan sendiri tidak menimpa ketikan yang lebih baru', () => {
  const s = buatSkenario()
  ketik(s, 'SEL')
  s.tiru.nyalakanSemua()
  assert.deepEqual(s.teraplikasi, ['SEL'])
  ketik(s, '-40')
  // Sinkronisasi dari state filter lama (nilai yang baru saja diterapkan)
  // tidak boleh menulis ulang DOM yang sudah berisi ketikan lanjutan.
  s.q.sinkronEksternal('SEL')
  assert.equal(s.el.value, 'SEL-40')
  s.tiru.nyalakanSemua()
  assert.deepEqual(s.teraplikasi, ['SEL', 'SEL-40'])
})

test('komposisi IME: tidak menjadwalkan saat komposisi, menerapkan sesudah selesai', () => {
  const s = buatSkenario()
  s.q.mulaiKomposisi()
  ketik(s, 'ka')
  assert.equal(s.tiru.jumlah(), 0)
  s.q.selesaiKomposisi()
  assert.equal(s.tiru.jumlah(), 1)
  s.tiru.nyalakanSemua()
  assert.deepEqual(s.teraplikasi, ['ka'])
})
