// Integrasi A12 (lintas berkas): jembatan transaksi panel Multi.
// Tidak ada impor ke domain/multiO.ts (tetap domain dasar tanpa multiO3 → tanpa siklus).
import type { Project } from "@/domain/types";
import { addNode, type MultiNode } from "@/domain/multiO";
import { wariskanKeSheet } from "@/domain/multiO3";
import { mutate, mutateMulti } from "@/state/project";

/**
 * Satu transaksi untuk panel kontrak UI (O2): proyek ber-multiRab memakai
 * mutateMulti (validasi tiap sheet, pengamanan kunci, satu undo); proyek
 * tunggal tetap memakai mutate seperti 02.
 */
export function jalankanTransaksi(p: Project, label: string, fn: (cur: Project) => Project): boolean {
  return p.multiRab ? mutateMulti(label, fn) : mutate(label, fn);
}

/**
 * Tambah node pohon (A1); bila node RAB, harga bersama HSD (multiO3) diwariskan
 * ke sheet baru dalam transaksi yang sama. Bila tidak ada harga bersama/pin/
 * manual yang dapat diwariskan, penambahan node tetap sah dan sheet tetap kosong
 * sesuai kontrak A1 (hasil waris yang ditolak tidak boleh membatalkan addNode).
 */
export function addNodeDenganHsd(p: Project, node: MultiNode): Project {
  const next = addNode(p, node);
  if (node.kind !== "rab") return next;
  const w = wariskanKeSheet(next, node.id);
  return w.ok ? w.project : next;
}
