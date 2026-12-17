"use client";
import { useMemo, useState } from "react";
import { Copy, Database, Plus, Search, Trash2 } from "lucide-react";
import { cls } from "@/core/cls";
import { fmt, rp } from "@/core/format";
import { PRICE_BOOKS, priceBook } from "@/data/master";
import { ahspByCode, ahspCalc, ahspUsage, ohpPct, projectAhsp, projectResources, resourceNeeds } from "@/domain/compute";
import { activityResources, bbsLength, bbsTotal, bbsWeight, suggestedDurationWeeks } from "@/domain/integration";
import { applyBbsVolume } from "@/adapters/bim";
import type { Ahsp, BbsRow, Resource } from "@/domain/types";
import { mutate, newItemId, useComputed, useProject } from "@/state/project";
import { openPanel } from "@/state/layout";
import { selectItem, useSel, useUi } from "@/state/ui";
import { toast } from "@/state/app";
import { ContextBar, Empty, SimTag, useCtxRow, type PanelProps } from "./common";
import { AhspTable, NumInput, TextInput } from "./estimasi";

const uid = (p:string)=>`${p}-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random()*999)}`;

export function DatabaseDoc(_: PanelProps) {
  const p=useProject(), c=useComputed(), sel=useSel();
  const [tab,setTab]=useUi("dbdoc.tab","ahsp");
  const [q,setQ]=useUi("dbdoc.q","");
  const [pick,setPick]=useUi("dbdoc.pick","B.02");
  const [kind,setKind]=useUi("dbdoc.kind","semua");
  const [newRes,setNewRes]=useState({name:"",unit:"m³",price:0,kind:"bahan" as Resource["kind"]});
  if(!p||!c)return null;
  const ahsp=projectAhsp(p), resources=projectResources(p), pc=ohpPct(p), ql=q.trim().toLowerCase();
  const current=ahspByCode(p,pick) ?? ahsp[0];
  const custom=!!current && p.customAhsp?.some(a=>a.code===current.code);
  const book=priceBook(p.info.priceBookId);
  const updateAhsp=(patch:Partial<Ahsp>,label="Ubah AHSP proyek")=>mutate(label,pp=>({...pp,customAhsp:(pp.customAhsp??[]).map(a=>a.code===current.code?{...a,...patch}:a)}));
  const clone=()=>{
    if(!current)return;
    let n=1,code=`${current.code}-P${n}`; while(ahspByCode(p,code))code=`${current.code}-P${++n}`;
    mutate(`Buat AHSP proyek ${code}`,pp=>({...pp,customAhsp:[...(pp.customAhsp??[]),{...current,code,name:`${current.name} (proyek)`,comps:current.comps.map(x=>[...x] as [string,number])}]}));
    setPick(code); toast(`${code} dibuat di database proyek; master tidak berubah`);
  };
  const usage=current?ahspUsage(c,current.code):[];
  const curCalc=current?ahspCalc(current.code,pc,p.priceOv,p):null;
  const curProblems:string[]=[];
  if(curCalc?.empty)curProblems.push(`AHSP ${current?.code} belum memiliki komponen — harga satuan Rp0`);
  if(curCalc&&curCalc.missing.length)curProblems.push(`Komponen hilang: ${curCalc.missing.join(", ")}`);
  if(curCalc&&curCalc.badCoef.length)curProblems.push(`Koefisien tidak sah: ${curCalc.badCoef.join(", ")}`);
  if(curCalc?.allZeroCoef)curProblems.push(`Semua koefisien nol: ${current?.comps.map(x=>x[0]).join(", ")}`);
  if(curCalc&&curCalc.badPrice.length)curProblems.push(`Harga efektif tidak positif: ${curCalc.badPrice.join(", ")}`);
  return <div className="pan">
    <div className="ptool wrap">
      <Database/><b>Database harga</b>
      <label className="inline-lab">Wilayah / periode
        <select data-price-book value={book.id} onChange={e=>{const b=priceBook(e.target.value);mutate("Ganti buku harga",pp=>({...pp,info:{...pp.info,priceBookId:b.id,sumberHarga:`${b.source} · ${b.region} · ${b.period}`}}));}}>
          {PRICE_BOOKS.map(b=><option key={b.id} value={b.id}>{b.region} · {b.period} · ×{fmt(b.factor,2)}</option>)}
        </select>
      </label>
      <span className="chip">Master baca-saja</span><span className="chip">{(p.customAhsp??[]).length} AHSP proyek</span><span className="chip">{Object.keys(p.priceOv??{}).length} override</span>
      <span className="grow"/><SimTag>BUKU HARGA SIMULASI</SimTag>
    </div>
    <div className="ptool">
      <div className="seg">{[["ahsp","AHSP"],["harga","Harga dasar"],["telusur","Keterlacakan"]].map(([k,t])=><button key={k} className={cls(tab===k&&"on")} onClick={()=>setTab(k)}>{t}</button>)}</div>
      <label className="srch"><Search/><input value={q} placeholder="Cari kode / uraian…" onChange={e=>setQ(e.target.value)}/></label>
      {tab==="harga"&&<select value={kind} onChange={e=>setKind(e.target.value)}><option value="semua">Semua</option><option value="upah">Tenaga kerja</option><option value="bahan">Material</option><option value="alat">Peralatan</option></select>}
      <span className="muted">Overhead {p.info.overhead}% + keuntungan {p.info.profit}% = {pc}%</span>
    </div>
    {tab==="harga" ? <div className="pan-body">
      <div className="addbar">
        <select value={newRes.kind} onChange={e=>setNewRes({...newRes,kind:e.target.value as Resource["kind"]})}><option value="upah">Tenaga</option><option value="bahan">Material</option><option value="alat">Alat</option></select>
        <input aria-label="Nama sumber daya" placeholder="Nama sumber daya proyek" value={newRes.name} onChange={e=>setNewRes({...newRes,name:e.target.value})}/>
        <input aria-label="Satuan" style={{width:64}} value={newRes.unit} onChange={e=>setNewRes({...newRes,unit:e.target.value})}/>
        <input aria-label="Harga" type="number" style={{width:110}} value={newRes.price||""} placeholder="Harga" onChange={e=>setNewRes({...newRes,price:Number(e.target.value)})}/>
        <button className="btn sm" disabled={!newRes.name.trim()||newRes.price<=0} onClick={()=>{const id=uid("CUS");mutate("Tambah sumber daya proyek",pp=>({...pp,customResources:[...(pp.customResources??[]),{id,...newRes,name:newRes.name.trim()}]}));setNewRes({...newRes,name:"",price:0});}}><Plus/> Sumber daya proyek</button>
      </div>
      <table className="tbl hover"><thead><tr><th>Kode</th><th>Jenis</th><th>Uraian</th><th>Sat</th><th className="num">Master</th><th className="num">Buku harga</th><th className="num">Efektif proyek</th><th>Asal</th><th/></tr></thead><tbody>
      {resources.filter(r=>(kind==="semua"||r.kind===kind)&&(!ql||r.name.toLowerCase().includes(ql)||r.id.toLowerCase().includes(ql))).map(r=>{
        const isCustom=p.customResources?.some(x=>x.id===r.id), bookPrice=r.price*book.factor;
        return <tr key={r.id}><td className="code">{r.id}</td><td>{r.kind}</td><td>{r.name}</td><td>{r.unit}</td><td className="num">{fmt(r.price,0)}</td><td className="num">{fmt(bookPrice,0)}</td>
        <td><NumInput value={p.priceOv?.[r.id]??bookPrice} onCommit={v=>mutate(`Penyesuaian harga ${r.id}`,pp=>{const next={...(pp.priceOv??{})};if(Math.abs(v-bookPrice)<.5)delete next[r.id];else next[r.id]=v;return {...pp,priceOv:next};})}/></td>
        <td>{p.priceOv?.[r.id]!==undefined?<span className="chip warn">override proyek</span>:isCustom?<span className="chip">proyek</span>:book.id}</td>
        <td>{isCustom&&<button className="xbtn" title="Hapus sumber daya proyek bila tidak dipakai" onClick={()=>{if(ahsp.some(a=>a.comps.some(x=>x[0]===r.id)))return toast("Masih dipakai AHSP; lepaskan komponennya dulu");mutate("Hapus sumber daya proyek",pp=>({...pp,customResources:(pp.customResources??[]).filter(x=>x.id!==r.id)}));}}><Trash2/></button>}</td></tr>})}
      </tbody></table></div>
    : tab==="telusur" ? <div className="pan-body pad">
      <div className="sub-h">Harga dapat ditelusuri tanpa membuka jendela baru</div>
      <p className="muted">Buku aktif <b>{book.region}, {book.period}</b> ({book.source}, faktor {fmt(book.factor,2)}). Override dan data custom hanya hidup di proyek ini dan ikut undo/redo serta ekspor proyek.</p>
      <table className="tbl hover"><thead><tr><th>AHSP</th><th>Uraian</th><th className="num">Dipakai</th><th className="num">HSP efektif</th><th>Komponen override</th></tr></thead><tbody>
      {ahsp.map(a=>{const u=ahspUsage(c,a.code),calc=ahspCalc(a.code,pc,p.priceOv,p);if(!u.length&&!p.customAhsp?.some(x=>x.code===a.code))return null;return <tr key={a.code} onClick={()=>{setPick(a.code);setTab("ahsp");}}><td className="code">{a.code}</td><td>{a.name}</td><td className="num">{u.length}</td><td className="num">{fmt(calc?.total??0,2)}</td><td>{calc?.lines.filter(x=>x.overridden).map(x=>x.r.id).join(", ")||"—"}</td></tr>})}
      </tbody></table></div>
    : <div className="two">
      <div className="two-a"><table className="tbl hover"><thead><tr><th>Kode</th><th>Analisa</th><th>Sat</th><th className="num">HSP</th><th className="num">Pakai</th></tr></thead><tbody>
        {ahsp.filter(a=>!ql||a.code.toLowerCase().includes(ql)||a.name.toLowerCase().includes(ql)).map(a=><tr key={a.code} className={cls(a.code===current?.code&&"sel")} onClick={()=>setPick(a.code)}><td className="code">{a.code}{p.customAhsp?.some(x=>x.code===a.code)&&<i className="tg">P</i>}</td><td>{a.name}</td><td>{a.unit}</td><td className="num">{fmt(ahspCalc(a.code,pc,p.priceOv,p)?.total??0,0)}</td><td className="num">{ahspUsage(c,a.code).length||"—"}</td></tr>)}
      </tbody></table></div>
      <div className="two-b">{current&&<>
        <div className="ahsp-head"><b>{current.code}</b>{custom?<><TextInput value={current.name} onCommit={v=>updateAhsp({name:v})}/><TextInput value={current.unit} onCommit={v=>updateAhsp({unit:v})}/></>:<><span>{current.name}</span><em>per {current.unit} · master</em></>}
          <span className="grow"/><button className="btn sm" data-act="clone-ahsp" onClick={clone}><Copy/> Salin ke proyek</button>
          {custom&&<button className="btn sm" onClick={()=>{if(usage.length)return toast(`Masih dipakai ${usage.length} pekerjaan`);mutate("Hapus AHSP proyek",pp=>({...pp,customAhsp:(pp.customAhsp??[]).filter(a=>a.code!==current.code)}));setPick("B.02");}}>Hapus</button>}
        </div>
        {curProblems.length>0&&<div className="notice" data-ahsp-issues role="alert">{curProblems.join(" · ")} — pekerjaan pemakai AHSP ini ditandai galat dan keluaran final diblokir sampai diperbaiki. Menghapus komponen terakhir dapat dipulihkan dengan undo (Ctrl+Z).</div>}
        {custom?<div className="pan-body">
          <div className="addbar"><select id="db-add-comp" defaultValue={resources[0]?.id}>{resources.map(r=><option key={r.id} value={r.id}>{r.id} · {r.name} ({r.unit})</option>)}</select>
          <button className="btn sm" onClick={()=>{const id=(document.getElementById("db-add-comp") as HTMLSelectElement).value;if(current.comps.some(x=>x[0]===id))return toast("Komponen sudah ada");updateAhsp({comps:[...current.comps,[id,1]]},"Tambah komponen AHSP");}}><Plus/> Komponen</button></div>
          <table className="tbl"><thead><tr><th>Kode</th><th>Komponen</th><th>Jenis</th><th>Sat</th><th className="num">Koefisien</th><th/></tr></thead><tbody>
          {current.comps.map(([id,coef],i)=>{const r=resources.find(x=>x.id===id);return <tr key={id} className={cls(!r&&"neg")}><td className="code">{id}</td><td>{r?r.name:<span className="chip warn" data-missing-comp={id}>Referensi hilang: {id}</span>}</td><td>{r?.kind}</td><td>{r?.unit}</td><td><NumInput value={coef} onCommit={v=>updateAhsp({comps:current.comps.map((x,j)=>j===i?[x[0],Math.max(0,v)]:x)},"Ubah koefisien AHSP")}/></td><td><button className="xbtn" onClick={()=>{const last=current.comps.length===1;updateAhsp({comps:current.comps.filter((_,j)=>j!==i)},"Hapus komponen AHSP");if(last)toast("Komponen terakhir dihapus — AHSP kini kosong (galat; final diblokir). Ctrl+Z untuk memulihkan.");}}><Trash2/></button></td></tr>})}
          </tbody></table><AhspTable code={current.code} pct={pc} priceOv={p.priceOv}/>
        </div>:<AhspTable code={current.code} pct={pc} priceOv={p.priceOv}/>}
        <div className="sub-h pad-x">Satu AHSP dipakai {usage.length} pekerjaan</div>
        <table className="tbl hover"><tbody>{usage.map(u=><tr key={u.id} className={cls(u.id===sel&&"sel")} onClick={()=>{openPanel("doc.rab");selectItem(u.id,true);}}><td className="code">{u.path}</td><td>{u.name}</td><td className="num">{fmt(u.volume,2)} {u.unit}</td><td className="num">{fmt(u.total,0)}</td></tr>)}</tbody></table>
      </>}</div>
    </div>}
  </div>;
}

export function BbsPanel({panelId}:PanelProps){
  const {p,c,row}=useCtxRow(panelId);
  if(!p||!c)return null;
  if(!row||row.type!=="item")return <div className="pan"><ContextBar panelId={panelId} row={row}/><Empty title="Pilih pekerjaan pembesian untuk membuat Bar Bending Schedule"/></div>;
  const rows=(p.bbs??[]).filter(r=>r.itemId===row.id), total=bbsTotal(rows);
  const update=(id:string,patch:Partial<BbsRow>)=>mutate("Ubah BBS",pp=>({...pp,bbs:(pp.bbs??[]).map(r=>r.id===id?{...r,...patch}:r)}),row.id);
  const add=(preset?:Partial<BbsRow>)=>mutate("Tambah batang BBS",pp=>({...pp,bbs:[...(pp.bbs??[]),{id:uid("BBS"),itemId:row.id,mark:`B${rows.length+1}`,diameter:16,shape:"Lurus + kait",a:6,b:0,c:0,hook:.3,lap:0,qty:4,...preset}]}),row.id);
  return <div className="pan"><ContextBar panelId={panelId} row={row} extra={<button className="btn sm" onClick={()=>add()}><Plus/> Batang</button>}/>
    <div className="ptool wrap"><button className="btn sm" onClick={()=>add({mark:"Sengkang",diameter:8,shape:"Sengkang tertutup",a:.26,b:.46,c:.26,hook:.12,qty:31})}>Preset sengkang</button><button className="btn sm" onClick={()=>add({mark:"Tulangan utama",diameter:16,shape:"Lurus + kait",a:6,hook:.3,qty:6})}>Preset utama</button><span className="muted">Berat = panjang × jumlah × 0,006165 × d²</span><span className="grow"/><b>{fmt(total,2)} kg</b>
    <button className="btn sm primary" data-act="apply-bbs" disabled={!rows.length} onClick={()=>mutate("Terapkan total BBS ke volume",pp=>{const rs=(pp.bbs??[]).filter(r=>r.itemId===row.id);if(!rs.length)return pp;const t=bbsTotal(rs);return {...pp,items:pp.items.map(it=>it.id!==row.id?it:applyBbsVolume(it,rs.length,t))};},row.id)}>Terapkan ke volume</button></div>
    <div className="pan-body">{rows.length?<table className="tbl"><thead><tr><th>Mark</th><th className="num">Ø mm</th><th>Bentuk</th>{["A","B","C","Kait","Lap"].map(x=><th className="num" key={x}>{x} m</th>)}<th className="num">Jml</th><th className="num">Panjang/btg</th><th className="num">Berat kg</th><th/></tr></thead><tbody>
      {rows.map(r=><tr key={r.id}><td><TextInput value={r.mark} onCommit={v=>update(r.id,{mark:v})}/></td><td><NumInput value={r.diameter} onCommit={v=>update(r.id,{diameter:Math.max(1,v)})}/></td><td><select className="ni" value={r.shape} onChange={e=>update(r.id,{shape:e.target.value})}>{["Lurus","Lurus + kait","Tekuk L","Tekuk U","Sengkang tertutup","Crank"].map(x=><option key={x}>{x}</option>)}</select></td>
      {(["a","b","c","hook","lap","qty"] as const).map(k=><td key={k}><NumInput value={r[k]} onCommit={v=>update(r.id,{[k]:Math.max(0,v)})}/></td>)}
      <td className="num">{fmt(bbsLength(r),2)}</td><td className="num b">{fmt(bbsWeight(r),2)}</td><td><button className="xbtn" onClick={()=>mutate("Hapus batang BBS",pp=>({...pp,bbs:(pp.bbs??[]).filter(x=>x.id!==r.id)}),row.id)}><Trash2/></button></td></tr>)}
      </tbody><tfoot><tr className="grand"><td colSpan={11}>Total pembesian</td><td className="num">{fmt(total,2)} kg</td><td/></tr></tfoot></table>:<Empty title="Belum ada Bar Bending Schedule">Tambahkan batang atau gunakan preset. Total baru masuk RAB setelah Anda menekan Terapkan.</Empty>}</div>
  </div>;
}

export function ResourcePanel({panelId}:PanelProps){
  const {p,c,row}=useCtxRow(panelId); const [q,setQ]=useState(""); const [kind,setKind]=useState("semua");
  const needs=useMemo(()=>p?resourceNeeds(p):[],[p]);
  if(!p||!c)return null;
  const technical=row?activityResources(p,c,row.id):null;
  const crew=row?(p.schedule?.crew?.[row.id]??8):8;
  return <div className="pan"><ContextBar panelId={panelId} row={row}/>
    {row&&technical&&<div className="kpi-grid">
      <div><span>Pekerjaan turunan</span><b>{technical.items}</b></div><div><span>Tenaga kerja</span><b>{fmt(technical.laborOH,1)} OH</b></div>
      <div><span>Material</span><b>Rp {rp(technical.material)}</b></div><div><span>Peralatan</span><b>Rp {rp(technical.equipment)}</b></div>
      <div><span>Regu</span><NumInput value={crew} onCommit={v=>mutate("Ubah regu kerja",pp=>({...pp,schedule:{...(pp.schedule??{}),crew:{...(pp.schedule?.crew??{}),[row.id]:Math.max(1,v)}}}),row.id)}/></div>
      <div><span>Durasi teknis</span><b>{suggestedDurationWeeks(p,c,row.id,crew)?`${fmt(suggestedDurationWeeks(p,c,row.id,crew)!,2)} minggu`:"—"}</b></div>
    </div>}
    <div className="ptool"><label className="srch"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari kebutuhan…"/></label><select value={kind} onChange={e=>setKind(e.target.value)}><option value="semua">Semua</option><option value="upah">Tenaga kerja</option><option value="bahan">Material</option><option value="alat">Peralatan</option></select><span className="muted">Σ volume RAB × koefisien AHSP</span></div>
    <div className="pan-body"><table className="tbl"><thead><tr><th>Kode</th><th>Sumber daya</th><th>Jenis</th><th>Sat</th><th className="num">Kebutuhan</th><th className="num">Harga efektif</th><th className="num">Nilai</th></tr></thead><tbody>
    {needs.filter(n=>(kind==="semua"||n.r.kind===kind)&&(!q||n.r.name.toLowerCase().includes(q.toLowerCase())||n.r.id.toLowerCase().includes(q.toLowerCase()))).map(n=><tr key={n.r.id}><td className="code">{n.r.id}</td><td>{n.r.name}</td><td>{n.r.kind}</td><td>{n.r.unit}</td><td className="num b">{fmt(n.qty,3)}</td><td className="num">{fmt(n.qty?n.amount/n.qty:0,0)}</td><td className="num">{fmt(n.amount,0)}</td></tr>)}
    </tbody><tfoot><tr className="grand"><td colSpan={6}>Nilai kebutuhan dari AHSP</td><td className="num">Rp {rp(needs.reduce((s,n)=>s+n.amount,0))}</td></tr></tfoot></table></div>
  </div>;
}
