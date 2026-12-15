// Uji A1-06: salinan seed studio/seed/*.tre3 dibaca read-only; hanya agregat yang diasertakan.
// Angka acuan dari fixtures/Audit Studio 5.6.0.md (hitung independen audit).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { priceHealth } from '../../studio/priceHealth.ts'

function muatProject(namaFile) {
  const db = new DatabaseSync(fileURLToPath(new URL(`../../studio/seed/${namaFile}`, import.meta.url)), { readOnly: true })
  try {
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name)
    for (const t of tables) {
      const cols = db.prepare(`PRAGMA table_info(${t})`).all().map((r) => r.name)
      for (const c of cols) {
        const rows = db.prepare(`SELECT ${c} AS v FROM ${t} LIMIT 5`).all()
        for (const row of rows) {
          if (typeof row.v === 'string' && row.v.trim().startsWith('{')) {
            const parsed = JSON.parse(row.v)
            if (parsed && Array.isArray(parsed.resources) && Array.isArray(parsed.analyses)) return parsed
          }
        }
      }
    }
    throw new Error(`JSON proyek tidak ditemukan pada ${namaFile}`)
  } finally { db.close() }
}

test('CK: 129 HSD nol dari 2.743; 145 AHSP terdampak parsial dari 2.019', () => {
  const p = muatProject('ck.tre3')
  const h = priceHealth(p.resources, p.analyses)
  assert.equal(h.totalSumberDaya, 2743)
  assert.equal(h.total.sumberDayaNol, 129)
  assert.equal(h.totalAnalisis, 2019)
  assert.equal(h.total.analisisTerdampakHargaNol, 145)
  assert.equal(h.total.analisisParsial, 145)
})

test('Margorejo: 1.644 HSD nol dari 2.604; 1.691 terdampak, 1.681 parsial dari 2.089', () => {
  const p = muatProject('referensi.tre3')
  const h = priceHealth(p.resources, p.analyses)
  assert.equal(h.totalSumberDaya, 2604)
  assert.equal(h.total.sumberDayaNol, 1644)
  assert.equal(h.totalAnalisis, 2089)
  assert.equal(h.total.analisisTerdampakHargaNol, 1691)
  assert.equal(h.total.analisisParsial, 1681)
  const target = h.kesehatanAnalisis.find((x) => x.code === '3.11.1.9')
  assert.ok(target.tarifBermasalah) // tarif 200% ditandai, tidak dibetulkan otomatis
})
