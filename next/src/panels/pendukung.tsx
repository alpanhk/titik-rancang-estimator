"use client";
// Panel pendukung: Navigator, Validasi, Catatan, Riwayat, Rekapitulasi, Informasi Proyek, Distribusi Biaya.
import { CircleAlert, FolderTree, History, Info, Redo2, Search, ShieldCheck, StickyNote, TriangleAlert, Undo2 } from "lucide-react";
import { cls } from "@/core/cls";
import { fmt, fmtTime, rp, terbilang } from "@/core/format";
import { usePersistScroll, useStore } from "@/core/store";
import * as M from "@/docking/model";
import { ancestors, resourceNeeds, summarize } from "@/domain/compute";
import type { ProjectInfo } from "@/domain/types";
import { runCmd } from "@/registry/commands";
import { PANELS } from "@/registry/meta";
import { openPanel, useLayout } from "@/state/layout";
import { projectStore, setInfo, setNote, useComputed, useProject } from "@/state/project";
import { pkey, selectItem, setUi, usePUi, useSel, useUi } from "@/state/ui";
import { ContextBar, Empty, SimTag, useCtxRow, type PanelProps } from "./common";
import { NumInput, TextInput } from "./estimasi";

export function NavigatorPanel(_: PanelProps) {
  const p = useProject();
  const c = useComputed();
  const sel = useSel();
  const layout = useLayout();
  const [q, setQ] = useUi("nav.q", "");
  const ref = usePersistScroll("nav");
  if (!p || !c) return null;
  const anc = new Set(sel ? [sel, ...ancestors(c, sel).map((a) => a.id)] : []);
  const ql = q.trim().toLowerCase();
  const groups = c.rows.filter((r) => r.type === "group" && (!ql || r.name.toLowerCase().includes(ql)));
  const nearest = sel ? ([sel, ...ancestors(c, sel).map((a) => a.id).reverse()].find((id) => c.byId.get(id)?.type === "group") ?? null) : null;
  return (
    <div className="pan">
      <div className="pan-body" ref={ref}>
        <div className="nav-h">Dokumen</div>
        {PANELS.filter((x) => x.kind === "doc").map((d) => (
          <button key={d.id} className={cls("nav-doc", M.isOpen(layout, d.id) && "open")} onClick={() => openPanel(d.id)} title={d.desc}>
            <d.icon />
            <span>{d.title}</span>
            {M.isOpen(layout, d.id) && <i>terbuka</i>}
          </button>
        ))}
        <div className="nav-h">
          Struktur Pekerjaan
          <label className="srch mini">
            <Search />
            <input value={q} placeholder="saring bab…" onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        {groups.map((r) => (
          <button
            key={r.id}
            className={cls("nav-row", `l${Math.min(r.level, 2)}`, r.id === nearest && "sel", anc.has(r.id) && "anc")}
            style={{ paddingLeft: 8 + r.level * 12 }}
            onClick={() => {
              selectItem(r.id, true);
              openPanel("doc.rab");
            }}
            title={`${r.no} ${r.name} — Rp ${rp(r.total)}`}
          >
            <span className="no">{r.no}</span>
            <span className="nm">{r.name}</span>
            <span className="pc">{c.total ? fmt((r.total / c.total) * 100, 1) : "0"}%</span>
          </button>
        ))}
        {!groups.length && (
          <Empty icon={FolderTree} title={c.rows.length ? "Tidak ada bab yang cocok" : "Belum ada struktur pekerjaan"}>
            {!c.rows.length && (
              <button className="btn" onClick={() => runCmd("rab.addBab")}>
                Tambah Bab
              </button>
            )}
          </Empty>
        )}
      </div>
    </div>
  );
}

export function ValidasiPanel(_: PanelProps) {
  const c = useComputed();
  const sel = useSel();
  const ref = usePersistScroll("valid");
  if (!c) return null;
  const n = (s: string) => c.issues.filter((i) => i.sev === s).length;
  return (
    <div className="pan">
      <div className="ptool">
        <span className="chip err">
          <CircleAlert /> {n("error")} galat
        </span>
        <span className="chip warn">
          <TriangleAlert /> {n("warn")} peringatan
        </span>
        <span className="chip">
          <Info /> {n("info")} info
        </span>
        <span className="grow" />
        <span className="muted">Klik baris untuk menuju pekerjaan</span>
      </div>
      <div className="pan-body" ref={ref}>
        {!c.issues.length ? (
          <Empty icon={ShieldCheck} title={c.nItems ? "Tidak ada masalah data" : "Belum ada pekerjaan untuk diperiksa"} />
        ) : (
          <table className="tbl hover">
            <thead>
              <tr>
                <th style={{ width: 22 }} />
                <th style={{ width: 76 }}>No</th>
                <th>Pekerjaan</th>
                <th>Masalah</th>
              </tr>
            </thead>
            <tbody>
              {[...c.issues]
                .sort((a, b) => "ewi".indexOf(a.sev[0]) - "ewi".indexOf(b.sev[0]))
                .map((i, k) => {
                  const r = c.byId.get(i.id);
                  const colGuess = /volume|rincian/i.test(i.msg) ? "vol" : /harga|AHSP/i.test(i.msg) ? "price" : /satuan/i.test(i.msg) ? "unit" : "name";
                  return (
                    <tr key={k} className={cls(i.id === sel && "sel")} title="Klik untuk membuka jalur bab, menyorot sel, dan memilih baris" onClick={() => { openPanel("doc.rab"); selectItem(i.id, true); setUi(pkey("col"), colGuess); }}>
                      <td className={cls("sevc", i.sev)}>{i.sev === "error" ? <CircleAlert /> : i.sev === "warn" ? <TriangleAlert /> : <Info />}</td>
                      <td className="code">{r?.path}</td>
                      <td>{r?.name || "(tanpa uraian)"}</td>
                      <td>{i.msg}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const NOTE_EMPTY: Record<string, string> = {};
export function CatatanPanel({ panelId }: PanelProps) {
  const { p, row } = useCtxRow(panelId);
  const [drafts, setDrafts] = usePUi<Record<string, string>>("noteDraft", NOTE_EMPTY);
  if (!p) return null;
  const saved = row ? (p.notes[row.id] ?? "") : "";
  const draft = row ? drafts[row.id] : undefined;
  const dirty = draft !== undefined && draft !== saved;
  const others = Object.keys(drafts).filter((k) => k !== row?.id && drafts[k] !== (p.notes[k] ?? "")).length;
  const drop = (id: string) => {
    const d = { ...drafts };
    delete d[id];
    setDrafts(d);
  };
  return (
    <div className="pan">
      <ContextBar
        panelId={panelId}
        row={row}
        extra={
          <>
            {dirty && <span className="chip draft">Draf belum disimpan</span>}
            {others > 0 && <span className="chip">{others} draf di pekerjaan lain</span>}
          </>
        }
      />
      {!row ? (
        <Empty icon={StickyNote} title="Pilih baris di RAB untuk menulis catatan" />
      ) : (
        <div className="note">
          <textarea
            data-note
            value={draft ?? saved}
            placeholder="Catatan pekerjaan: asumsi volume, acuan gambar, klarifikasi harga… (draf tersimpan otomatis dan tidak hilang saat panel dipindah atau browser dimuat ulang)"
            onChange={(e) => setDrafts({ ...drafts, [row.id]: e.target.value })}
            onKeyDown={(e) => e.stopPropagation()}
          />
          <div className="note-act">
            <button
              className="btn primary sm"
              disabled={!dirty}
              data-act="note-save"
              onClick={() => {
                setNote(row.id, draft ?? "");
                drop(row.id);
              }}
            >
              Simpan catatan
            </button>
            <button className="btn sm" disabled={!dirty} onClick={() => drop(row.id)}>
              Buang draf
            </button>
            <span className="muted">{dirty ? "Draf — belum menjadi bagian data proyek" : saved ? "Tersimpan di data proyek" : "Belum ada catatan"}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function RiwayatPanel(_: PanelProps) {
  const p = useProject();
  const c = useComputed();
  const log = useStore(projectStore, (s) => s.log);
  const nu = useStore(projectStore, (s) => s.undo.length);
  const nr = useStore(projectStore, (s) => s.redo.length);
  const ref = usePersistScroll("hist");
  if (!p || !c) return null;
  const list = log.filter((l) => l.pid === p.id);
  return (
    <div className="pan">
      <div className="ptool">
        <button className="tbtn" disabled={!nu} onClick={() => runCmd("edit.undo")}>
          <Undo2 />
          <span className="lbl">Urungkan ({nu})</span>
        </button>
        <button className="tbtn" disabled={!nr} onClick={() => runCmd("edit.redo")}>
          <Redo2 />
          <span className="lbl">Ulangi ({nr})</span>
        </button>
        <span className="grow" />
        <span className="muted">{list.length} perubahan tercatat</span>
      </div>
      <div className="pan-body" ref={ref}>
        {!list.length ? (
          <Empty icon={History} title="Belum ada perubahan data">
            Setiap perubahan uraian, volume, harga, struktur dan catatan tercatat di sini. Memindah panel atau mengganti workspace tidak tercatat karena tidak mengubah data proyek.
          </Empty>
        ) : (
          <table className="tbl hover">
            <tbody>
              {list.map((l, i) => {
                const r = l.itemId ? c.byId.get(l.itemId) : null;
                return (
                  <tr key={i} onClick={() => r && selectItem(r.id, true)}>
                    <td className="code" style={{ width: 52 }}>{fmtTime(l.t)}</td>
                    <td>{l.label}</td>
                    <td className="muted">{r ? `${r.path} ${r.name}` : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function RekapDoc(_: PanelProps) {
  const p = useProject();
  const c = useComputed();
  const sel = useSel();
  const ref = usePersistScroll("rekap");
  if (!p || !c) return null;
  const sum = summarize(p);
  const top = c.rows.filter((r) => r.level === 0);
  const anc = sel ? (ancestors(c, sel)[0]?.id ?? sel) : null;
  const ppn = sum.pajak;
  const grand = sum.totalAkhir;
  const bulat = sum.bulat;
  const mx = Math.max(1, ...top.map((r) => r.total));
  return (
    <div className="pan">
      <div className="pan-body pad" ref={ref}>
        <div className="doc-h">
          <b>REKAPITULASI RENCANA ANGGARAN BIAYA</b>
          <span>
            {p.info.name} · {p.info.lokasi || "lokasi belum diisi"} · Tahun {p.info.tahun}
          </span>
        </div>
        <table className="tbl hover rekap">
          <thead>
            <tr>
              <th style={{ width: 48 }}>No</th>
              <th>Uraian Pekerjaan</th>
              <th className="num" style={{ width: 150 }}>Jumlah Harga (Rp)</th>
              <th className="num" style={{ width: 62 }}>Bobot</th>
              <th style={{ width: "22%" }} />
            </tr>
          </thead>
          <tbody>
            {top.map((r) => (
              <tr key={r.id} className={cls(r.id === anc && "sel")} onClick={() => selectItem(r.id, true)} title="Klik untuk menuju bab ini di RAB">
                <td className="code">{r.type === "group" ? r.no : "—"}</td>
                <td>{r.name}</td>
                <td className="num">{fmt(r.total, 2)}</td>
                <td className="num">{c.total ? fmt((r.total / c.total) * 100, 2) : "0,00"}</td>
                <td>
                  <div className="bar">
                    <i style={{ width: `${(r.total / mx) * 100}%` }} />
                  </div>
                </td>
              </tr>
            ))}
            {!top.length && (
              <tr>
                <td colSpan={5} className="muted">
                  RAB masih kosong.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>A. Jumlah pekerjaan (sebelum pajak)</td>
              <td className="num">{fmt(sum.a, 2)}</td>
              <td colSpan={2} />
            </tr>
            <tr>
              <td colSpan={2}>X. Pekerjaan tidak dikenakan pajak (NONPPN)</td>
              <td className="num">{fmt(sum.x, 2)}</td>
              <td colSpan={2} />
            </tr>
            <tr>
              <td colSpan={2}>B. Dasar pengenaan pajak = A − X</td>
              <td className="num">{fmt(sum.dpp, 2)}</td>
              <td colSpan={2} />
            </tr>
            <tr>
              <td colSpan={2}>C. PPN {fmt(sum.ppnRate, 0)}% × B</td>
              <td className="num">{fmt(ppn, 2)}</td>
              <td colSpan={2} />
            </tr>
            <tr>
              <td colSpan={2}>D. Total akhir (A + C)</td>
              <td className="num">{fmt(grand, 2)}</td>
              <td colSpan={2} />
            </tr>
            <tr className="grand">
              <td colSpan={2}>E. Dibulatkan ke bawah (kelipatan Rp 1.000)</td>
              <td className="num">{fmt(bulat, 2)}</td>
              <td colSpan={2} className="muted">
                koreksi {fmt(sum.pembulatan, 2)}
              </td>
            </tr>
          </tfoot>
        </table>
        <div className="terbilang">
          <b>Terbilang:</b> {terbilang(bulat)}
        </div>
        <div className="muted small">
          Biaya langsung (dasar RAP): Rp {rp(sum.rap)} · {c.nItems} pekerjaan ({sum.taxableItems} dikenakan pajak · {sum.nonTaxItems} NONPPN) · pembulatan tercantum transparan, tidak memengaruhi total
        </div>
      </div>
    </div>
  );
}

const INFO_TXT: [keyof ProjectInfo, string][] = [["name", "Nama proyek"], ["lokasi", "Lokasi"], ["pemilik", "Pemilik / pengguna jasa"], ["sumberHarga", "Sumber harga"], ["acuan", "Acuan AHSP"]];
const INFO_NUM: [keyof ProjectInfo, string][] = [["tahun", "Tahun anggaran"], ["overhead", "Overhead (%)"], ["profit", "Profit (%)"], ["ppn", "PPN (%)"], ["durasi", "Durasi (minggu)"], ["minggu", "Minggu berjalan"], ["luas", "Luas bangunan (m²)"], ["lantai", "Jumlah lantai"]];
export function InfoProyekPanel(_: PanelProps) {
  const p = useProject();
  const c = useComputed();
  const ref = usePersistScroll("info");
  if (!p || !c) return null;
  return (
    <div className="pan">
      <div className="pan-body pad" ref={ref}>
        <div className="frm wide">
          {INFO_TXT.map(([k, l]) => (
            <span key={k} style={{ display: "contents" }}>
              <label>{l}</label>
              <TextInput value={String(p.info[k])} onCommit={(s) => setInfo({ [k]: s })} />
            </span>
          ))}
          {INFO_NUM.map(([k, l]) => (
            <span key={k} style={{ display: "contents" }} data-info={k}>
              <label>{l}</label>
              <NumInput value={Number(p.info[k])} onCommit={(n) => setInfo({ [k]: n })} />
            </span>
          ))}
        </div>
        <div className="kv">
          <span>Total RAB</span>
          <b>Rp {rp(c.total)}</b>
          <span>Biaya per m²</span>
          <b>{p.info.luas > 0 ? `Rp ${rp(c.total / p.info.luas)}` : "—"}</b>
          <span>Model BIM</span>
          <b>{p.hasModel ? "Model contoh tertaut (simulasi)" : "Tidak digunakan"}</b>
        </div>
        <div className="muted small">Mengubah overhead / profit langsung memperbarui harga satuan seluruh pekerjaan ber-AHSP. Harga langsung dianggap sudah termasuk overhead dan profit.</div>
      </div>
    </div>
  );
}

export function ChartPanel(_: PanelProps) {
  const p = useProject();
  const c = useComputed();
  const sel = useSel();
  const ref = usePersistScroll("chart");
  if (!p || !c) return null;
  const top = c.rows.filter((r) => r.level === 0 && r.type === "group");
  const anc = sel ? (ancestors(c, sel)[0]?.id ?? sel) : null;
  const mx = Math.max(1, ...top.map((r) => r.total));
  const needs = resourceNeeds(p);
  const sum = (k: string) => needs.filter((n) => n.r.kind === k).reduce((s, n) => s + n.amount, 0);
  const comp: [string, number, string][] = [["Upah", sum("upah"), "c1"], ["Bahan", sum("bahan"), "c2"], ["Alat", sum("alat"), "c3"]];
  const lain = Math.max(0, c.totalDirect - comp.reduce((s, x) => s + x[1], 0));
  comp.push(["Harga langsung", lain, "c4"]);
  const tot = c.totalDirect || 1;
  return (
    <div className="pan">
      <div className="pan-body pad" ref={ref}>
        <div className="sub-h">Komposisi biaya langsung (Σ volume × koefisien × harga dasar)</div>
        <div className="stack">
          {comp.map(([n, v, k]) => (
            <i key={n} className={k} style={{ width: `${(v / tot) * 100}%` }} title={`${n}: Rp ${rp(v)} (${fmt((v / tot) * 100, 1)}%)`} />
          ))}
        </div>
        <div className="legend">
          {comp.map(([n, v, k]) => (
            <span key={n}>
              <i className={k} />
              {n} {fmt((v / tot) * 100, 1)}%
            </span>
          ))}
        </div>
        <div className="sub-h">Distribusi biaya per bab</div>
        {top.map((r) => (
          <button key={r.id} className={cls("hbar", r.id === anc && "sel")} onClick={() => selectItem(r.id, true)} title={`${r.no} ${r.name}: Rp ${rp(r.total)}`}>
            <span className="no">{r.no}</span>
            <span className="nm">{r.name}</span>
            <span className="bar">
              <i style={{ width: `${(r.total / mx) * 100}%` }} />
            </span>
            <span className="pc">{c.total ? fmt((r.total / c.total) * 100, 1) : "0"}%</span>
          </button>
        ))}
        {!top.length && <div className="muted">Belum ada bab.</div>}
        <SimTag>DATA CONTOH</SimTag>
      </div>
    </div>
  );
}
