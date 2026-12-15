// Regresi Patch-UX: tombol PanelLeft (toggle panel kompak) wajib bernama
// aksesibel kondisional + title + aria-expanded tersinkron dengan keadaan
// compact. Audit DOM A3 menemukan tombol ikon ini sebagai satu-satunya
// tombol tanpa nama pada Ringkasan dan Volume.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const src = readFileSync(fileURLToPath(new URL('../../studio/main.tsx', import.meta.url)), 'utf8')
const at = src.indexOf('<PanelLeft')
assert.ok(at > 0, 'tombol PanelLeft tidak ditemukan')
const seg = src.slice(Math.max(0, at - 320), at)

test('tombol PanelLeft punya aria-label dan title kondisional Ciutkan/Tampilkan', () => {
  assert.ok(seg.includes('aria-label='), seg)
  assert.ok(seg.includes('title='), seg)
  assert.ok(seg.includes('Ciutkan panel samping'), seg)
  assert.ok(seg.includes('Tampilkan panel samping'), seg)
  assert.ok(seg.includes('compact'), 'label harus mengikuti keadaan compact')
})

test('aria-expanded tombol PanelLeft tersinkron (panel terbuka saat tidak compact)', () => {
  assert.ok(seg.includes('aria-expanded={!compact}'), seg)
})
