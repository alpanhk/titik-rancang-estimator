"use client";
// Pratinjau impor tempelan Excel (P0-01). Tidak ada perubahan data sebelum pengguna menekan tombol terapkan.
import { useState } from "react";
import { CircleAlert, CircleCheck, CircleSlash, TriangleAlert, X } from "lucide-react";
import { cls } from "@/core/cls";
import { useStore } from "@/core/store";
import { appStore, toast } from "@/state/app";
import { getSel } from "@/state/ui";
import { parseNumeric } from "@/domain/formula";
import { applyPasteRows } from "./rabActions";
import type { PasteAnalysis, PasteRow } from "./gridIO";

function StatusIcon({ s }: { s: PasteRow["status"] }) {
  if (s === "ok") return <CircleCheck className="ok" />;
  if (s === "warn") return <TriangleAlert className="warn" />;
  if (s === "error") return <CircleAlert className="err" />;
  return <CircleSlash className="muted" />;
}

export function PasteReview() {
  const a = useStore(appStore, (s) => s.paste);
  const [rows, setRows] = useState<PasteRow[]>([]);
  const close = () => appStore.set({ paste: null });
  // Reset baris lokal untuk SETIAP analisis baru, berdasarkan identitas objek analisisnya
  // (bukan jumlah baris/hitungan status). Dengan begitu paste yang dibatalkan — atau paste
  // berbeda yang kebetulan jumlah/statusnya sama — tidak pernah memakai baris lama:
  // rows selalu disalin ulang dari analisis yang sedang ditampilkan, dan dibersihkan
  // saat dialog ditutup (a === null).
  const [seen, setSeen] = useState<PasteAnalysis | null>(null);
  if (a !== seen) {
    setSeen(a);
    setRows(a ? a.rows.map((r) => ({ ...r })) : []);
  }
  if (!a) return null;
  const errs = rows.filter((r) => r.status === "error" && !r.skip);
  const appliable = rows.filter((r) => !r.skip && r.status !== "error");
  const patch = (i: number, pt: Partial<PasteRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...pt } : r)));
  const fixCell = (i: number, field: "volRaw" | "priceRaw", raw: string) => {
    setRows((rs) =>
      rs.map((r, j) => {
        if (j !== i) return r;
        const out = { ...r, [field]: raw };
        const v = raw.trim() === "" ? { ok: true as const, value: null } : parseNumeric(raw);
        if (field === "volRaw") {
          out.vol = raw.trim() === "" ? null : v.ok ? v.value : null;
          out.volErr = v.ok ? undefined : v.error ? v.message : undefined;
        } else {
          out.price = raw.trim() === "" ? null : v.ok ? v.value : null;
          out.priceErr = v.ok ? undefined : v.error ? v.message : undefined;
        }
        const hard = !!out.volErr || !!out.priceErr || (!out.name && (out.vol !== null || out.price !== null));
        out.status = hard ? "error" : out.reason.length || out.ahspUnknown ? "warn" : "ok";
        // skip TIDAK diubah otomatis di sini: baris yang menjadi bermasalah tetap
        // harus diperbaiki atau dilewati secara eksplisit oleh pengguna
        // (checkbox per baris / "Lewati semua baris bermasalah"). Pilihan skip yang
        // sudah dibuat pengguna juga dipertahankan apa adanya.
        return out;
      }),
    );
  };
  return (
    <div className="dlg-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="paste">
        <div className="paste-h">
          <b>Pratinjau Tempel dari Excel</b>
          <span className="paste-sum">
            {a.nOk} siap · {a.nWarn} peringatan · <b className="err-t">{a.nError} bermasalah</b> · {a.nEmpty} kosong
          </span>
          <button className="iconbtn" title="Batalkan tanpa mengubah apa pun" onClick={close}>
            <X />
          </button>
        </div>
        <div className="paste-warn">
          <TriangleAlert />
          <span>
            Kolom sumber dipetakan <b>Uraian → Satuan → Volume → Harga satuan → Kode AHSP</b>. Baris bermasalah <b>tidak</b> akan masuk ke RAB kecuali
            diperbaiki atau Anda menekan <b>Lewati baris bermasalah</b>. Seluruh batch menjadi satu transaksi (Ctrl+Z membatalkan semuanya).
          </span>
        </div>
        <div className="paste-body">
          <table className="tbl">
            <thead>
              <tr>
                <th style={{ width: 26 }}>#</th>
                <th style={{ width: 26 }}></th>
                <th>Uraian</th>
                <th style={{ width: 44 }}>Sat</th>
                <th style={{ width: 110 }}>Volume</th>
                <th style={{ width: 150 }}>Harga Satuan</th>
                <th style={{ width: 84 }}>AHSP</th>
                <th>Keterangan</th>
                <th style={{ width: 52 }}>Lewati</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className={cls(r.status === "error" && "bad", r.skip && "skipped")}>
                  <td className="muted">{r.n}</td>
                  <td>
                    <StatusIcon s={r.status} />
                  </td>
                  <td>
                    <input className="pi" value={r.name} onChange={(e) => patch(i, { name: e.target.value })} />
                  </td>
                  <td>
                    <input className="pi" value={r.unit} onChange={(e) => patch(i, { unit: e.target.value })} />
                  </td>
                  <td>
                    <input className={cls("pi num", r.volErr && "badc")} value={r.volRaw} title={r.volErr} onChange={(e) => fixCell(i, "volRaw", e.target.value)} />
                  </td>
                  <td>
                    <input className={cls("pi num", r.priceErr && "badc")} value={r.priceRaw} title={r.priceErr} onChange={(e) => fixCell(i, "priceRaw", e.target.value)} />
                  </td>
                  <td>
                    <input className={cls("pi", r.ahspUnknown && "badc")} value={r.ahsp} title={r.ahspUnknown ? "Tidak ada di database — kode tetap disimpan" : "Kode AHSP"} onChange={(e) => patch(i, { ahsp: e.target.value.toUpperCase() })} />
                  </td>
                  <td className="why">{r.reason.join("; ")}</td>
                  <td className="skipc">
                    <input type="checkbox" checked={r.skip} onChange={(e) => patch(i, { skip: e.target.checked })} title={r.status === "error" ? "Baris bermasalah: wajib dilewati atau diperbaiki" : "Lewati baris ini"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="paste-act">
          <label className="chk">
            <input
              type="checkbox"
              checked={rows.every((r) => (r.status === "error" ? r.skip : true))}
              onChange={(e) => {
                const want = e.target.checked;
                setRows((rs) => rs.map((r) => (r.status === "error" ? { ...r, skip: want } : r)));
              }}
            />{" "}
            Lewati semua baris bermasalah
          </label>
          <span className="grow" />
          <button className="btn" data-act="paste-cancel" onClick={close}>
            Batalkan
          </button>
          <button
            className="btn primary"
            data-act="paste-apply"
            disabled={appliable.length === 0 || errs.length > 0}
            title={errs.length > 0 ? "Masih ada baris bermasalah yang akan mengubah anggaran — perbaiki atau lewati barisnya" : `Terapkan ${appliable.length} baris sebagai satu transaksi`}
            onClick={() => {
              // Penjaga eksplisit: baris bermasalah yang belum dilewati secara eksplisit
              // tidak pernah diterapkan, walau tombol entah bagaimana aktif.
              if (errs.length > 0) return;
              applyPasteRows(rows, getSel());
              close();
            }}
          >
            Terapkan {appliable.length} baris
          </button>
        </div>
      </div>
    </div>
  );
}
