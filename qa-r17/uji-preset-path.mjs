// Hybrid R15 — regresi race preset path (QA Final-adab32 View bagian C).
// Skenario: startup load(null)->blank-then-quick incarnation lama selesai
// SETELAH harness/user menetapkan localStorage 'path' baru lalu reload;
// completion lama DILARANG menghapus preset yang bukan milik awalnya.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bolehBersihkanPathTersimpan } from '../studio/shellExport.ts'

test('race: preset baru (null -> treCopy) TIDAK boleh dibersihkan completion lama', () => {
  assert.equal(bolehBersihkanPathTersimpan(null, 'C:\\salinan\\Demo.tre3'), false)
})

test('race: path berubah di tengah jalan (X -> Y) TIDAK boleh dibersihkan', () => {
  assert.equal(bolehBersihkanPathTersimpan('X.tre3', 'Y.tre3'), false)
  assert.equal(bolehBersihkanPathTersimpan('X.tre3', null), false)
})

test('normal: tak berubah (null->null, X->X) tetap boleh dibersihkan', () => {
  assert.equal(bolehBersihkanPathTersimpan(null, null), true)
  assert.equal(bolehBersihkanPathTersimpan('X.tre3', 'X.tre3'), true)
  assert.equal(bolehBersihkanPathTersimpan('', ''), true)
  assert.equal(bolehBersihkanPathTersimpan(undefined, null), true)
})

test('main.tsx call() memakai guard pada cabang penghapusan path', () => {
  const src = readFileSync(new URL('../studio/main.tsx', import.meta.url), 'utf8')
  assert.ok(src.includes('bolehBersihkanPathTersimpan'), 'guard harus dipakai main.tsx')
  const cabang = src.slice(src.indexOf("localStorage.removeItem('path')") - 400, src.indexOf("localStorage.removeItem('path')"))
  assert.ok(cabang.includes('bolehBersihkanPathTersimpan'), 'removeItem hanya di dalam guard pathSaatCall')
})
