"use client";
import { useMemo, useState } from "react";
import { CalendarDays, Camera, Coins, Plus, RefreshCw, Trash2 } from "lucide-react";
import { cls } from "@/core/cls";
import { fmt, rp } from "@/core/format";
import { activities, compute, progressSnapshotAt, withProgressAt, type Row } from "@/domain/compute";
import { canonicalTotalsForRevision } from "@/domain/catalogProject";
import { activityResources, calendarOf, cashFlow, criticalPath, cumulativeOpname, earnedValue, fmtDate, makeTerm, resourceHistogram, suggestedDurationWeeks, weekDate, workdaysBetween } from "@/domain/integration";
import type { DepType, Project } from "@/domain/types";
import { snapshotTermBasis } from "@/domain/revisionGuard";
import { mutate, revisionBlockStore, setProgress, useComputed, useProject } from "@/state/project";
import { selectItem, useSel, useUi } from "@/state/ui";
import { toast } from "@/state/app";
import { Empty, type PanelProps } from "./common";
import { checkCost, checkCrew, checkDuration, checkLag, checkProgressPct, checkStartWeek, checkWeek, cyclicDependencyIds, dependencyCycle, horizonOf, indexStatus } from "./controlValidation";
import { NumInput, TextInput } from "./estimasi";

const uid=(p:string)=>`${p}-${Date.now().toString(36)}-${Math.floor(Math.random()*999)}`;
const schedule=(p:Project,patch:object)=>({...p,schedule:{...(p.schedule??{}),...patch}});
const commercial=(p:Project,patch:object)=>({...p,commercial:{...(p.commercial??{}),...patch}});

export function createSchedule(p:Project):Project{
  const c=compute(p); const groups=c.rows.filter(r=>r.type==="group");
  const leaves=groups.filter(g=>!groups.some(x=>x.parent===g.id));
  const sched:Project["sched"]={}; let cursor=0;
  leaves.forEach((g,i)=>{const dur=Math.max(1,Math.min(6,Math.ceil(Math.sqrt(Math.max(1,g.nItems)))));sched[g.id]={start:Math.max(0,cursor-(i?1:0)),dur};cursor=sched[g.id].start+dur;});
  const deps=leaves.slice(1).map((g,i)=>({id:uid("DEP"),from:leaves[i].id,to:g.id,type:"FS" as DepType,lag:-1}));
  return {...p,sched,info:{...p.info,durasi:Math.max(p.info.durasi,cursor)},schedule:{...(p.schedule??{}),dependencies:deps,calendar:p.schedule?.calendar??{startDate:"2026-08-03",workdays:[1,2,3,4,5,6],holidays:[]}}};
}

export function PlanningDoc(_:PanelProps){
  const p=useProject(),c=useComputed(),sel=useSel();
  const [tab,setTab]=useUi("planning.tab","aktivitas");
  const [from,setFrom]=useState(""),[to,setTo]=useState(""),[type,setType]=useState<DepType>("FS"),[lag,setLag]=useState(0);
  if(!p||!c)return null;
  const acts=activities(p), leaves=acts.filter(a=>!a.summary), cpm=criticalPath(p), cal=calendarOf(p), hist=resourceHistogram(p);
  if(!leaves.length)return <div className="pan"><Empty icon={CalendarDays} title="Jadwal dibuat langsung dari WBS RAB">Aktivitas memakai bab/subbab daun, lalu Anda dapat mengubah durasi, regu, kalender, dan dependensi.<button className="btn primary" disabled={!c.rows.some(r=>r.type==="group")} onClick={()=>mutate("Buat jadwal dari WBS",pp=>createSchedule(pp))}>Buat jadwal dari WBS</button></Empty></div>;
  const deps=p.schedule?.dependencies??[];
  const horizon=horizonOf(p.info.durasi, leaves.map(a=>a.end));
  const cyclic=cyclicDependencyIds(deps);
  const actLabel=(id:string)=>{const r=c.byId.get(id);return r?`${r.no} ${r.name}`:id;};
  const cycleText=(ids:string[])=>ids.map(actLabel).join(" → ");
  const applyCpm=()=>mutate("Hitung ulang jadwal CPM",pp=>({...pp,sched:Object.fromEntries(Object.entries(pp.sched).map(([id,s])=>[id,cpm.nodes.has(id)?{...s,start:cpm.nodes.get(id)!.es}:s]))}));
  return <div className="pan">
    <div className="ptool wrap"><div className="seg">{[["aktivitas","Aktivitas & CPM"],["dependensi",`Dependensi (${deps.length})`],["kalender","Kalender"],["sumber","Sumber daya"]].map(([k,t])=><button key={k} className={cls(tab===k&&"on")} onClick={()=>setTab(k)}>{t}</button>)}</div>
      <span className="chip err">{cpm.critical.length} kritis</span><span className="chip">Selesai minggu {fmt(cpm.finish,1)}</span>{p.schedule?.baseline&&<span className="chip">Baseline {new Date(p.schedule.baseline.createdAt).toLocaleDateString("id-ID")}</span>}
      <span className="grow"/><button className="btn sm" onClick={()=>mutate("Simpan baseline",pp=>schedule(pp,{baseline:{createdAt:Date.now(),total:compute(pp).total,sched:structuredClone(pp.sched),prog:progressSnapshotAt(pp)}}))}><Camera/> Baseline</button>
      <button className="btn sm primary" onClick={applyCpm}><RefreshCw/> Hitung CPM</button></div>
    {cpm.errors.map(x=><div key={x} className="notice bad">{x}</div>)}
    {cyclic.length>0&&<div className="notice bad">Ada {cyclic.length} dependensi dalam siklus. <button className="btn sm" onClick={()=>mutate("Hapus dependensi siklus",pp=>schedule(pp,{dependencies:(pp.schedule?.dependencies??[]).filter(x=>!cyclic.includes(x.id))}))}>Hapus dependensi siklus</button></div>}
    {tab==="aktivitas"?<div className="pan-body"><table className="tbl hover"><thead><tr><th>WBS</th><th>Aktivitas</th><th>Mulai</th><th>Selesai</th><th className="num">Start mg</th><th className="num">Durasi</th><th className="num">Hari kerja</th><th className="num">Regu</th><th className="num">OH</th><th className="num">Saran durasi</th><th className="num">Float</th><th>Jalur</th><th className="num">Δ baseline</th></tr></thead><tbody>
      {leaves.map(a=>{const n=cpm.nodes.get(a.id),res=activityResources(p,c,a.id),crew=p.schedule?.crew?.[a.id]??8,base=p.schedule?.baseline?.sched[a.id];
      return <tr key={a.id} className={cls(a.id===sel&&"sel",n?.critical&&"critical-row")} onClick={()=>selectItem(a.id,true)}><td className="code">{a.row.no}</td><td>{a.row.name}</td><td>{fmtDate(weekDate(p,a.start))}</td><td>{fmtDate(weekDate(p,a.end,true))}</td>
      <td><NumInput value={a.start} onCommit={v=>{const g=checkStartWeek(v);if(!g.ok)return toast(g.message??"Nilai tidak sah");mutate("Ubah mulai aktivitas",pp=>({...pp,sched:{...pp.sched,[a.id]:{...pp.sched[a.id],start:v}}}),a.id);}}/></td>
      <td><NumInput value={a.end-a.start} onCommit={v=>{const g=checkDuration(v);if(!g.ok)return toast(g.message??"Nilai tidak sah");mutate("Ubah durasi aktivitas",pp=>({...pp,sched:{...pp.sched,[a.id]:{...pp.sched[a.id],dur:v}}}),a.id);}}/></td>
      <td className="num">{workdaysBetween(p,a.start,a.end)}</td><td><NumInput value={crew} onCommit={v=>{const g=checkCrew(v);if(!g.ok)return toast(g.message??"Nilai tidak sah");mutate("Ubah regu",pp=>schedule(pp,{crew:{...(pp.schedule?.crew??{}),[a.id]:v}}),a.id);}}/></td>
      <td className="num">{fmt(res.laborOH,0)}</td><td className="num">{suggestedDurationWeeks(p,c,a.id,crew)?fmt(suggestedDurationWeeks(p,c,a.id,crew)!,2):"—"}</td><td className="num">{n?fmt(n.float,1):"—"}</td><td>{n?.critical?<span className="chip err">kritis</span>:""}</td><td className="num">{base?fmt(a.start-base.start,1):"—"}</td></tr>})}
    </tbody></table></div>
    :tab==="dependensi"?<div className="pan-body pad">
      <div className="addbar wrap"><select value={from||leaves[0]?.id} onChange={e=>setFrom(e.target.value)}>{leaves.map(a=><option key={a.id} value={a.id}>{a.row.no} {a.row.name}</option>)}</select><span>→</span>
      <select value={to||leaves[1]?.id} onChange={e=>setTo(e.target.value)}>{leaves.map(a=><option key={a.id} value={a.id}>{a.row.no} {a.row.name}</option>)}</select>
      <select value={type} onChange={e=>setType(e.target.value as DepType)}>{["FS","SS","FF","SF"].map(x=><option key={x}>{x}</option>)}</select><label>Lag <input type="number" step=".25" value={lag} onChange={e=>setLag(Number(e.target.value))} style={{width:64}}/></label>
      <button className="btn primary sm" onClick={()=>{const a=from||leaves[0]?.id,b=to||leaves[1]?.id;if(!a||!b||a===b)return toast("Pilih dua aktivitas berbeda");const gl=checkLag(lag,horizon);if(!gl.ok)return toast(gl.message??"Lag tidak sah");if(deps.some(d=>d.from===a&&d.to===b&&d.type===type))return toast("Dependensi sudah ada");const cyc=dependencyCycle(deps,a,b);if(cyc)return toast(`Dependensi tidak ditambahkan: membentuk siklus ${cycleText(cyc)}. Hapus salah satu dependensi siklus dulu.`);mutate("Tambah dependensi",pp=>schedule(pp,{dependencies:[...(pp.schedule?.dependencies??[]),{id:uid("DEP"),from:a,to:b,type,lag}]}));}}><Plus/> Dependensi</button></div>
      <table className="tbl"><thead><tr><th>Dari</th><th>Jenis</th><th>Ke</th><th className="num">Lag minggu</th><th/></tr></thead><tbody>{deps.map(d=><tr key={d.id}><td>{c.byId.get(d.from)?.no} {c.byId.get(d.from)?.name}</td><td><b>{d.type}</b></td><td>{c.byId.get(d.to)?.no} {c.byId.get(d.to)?.name}</td><td><NumInput value={d.lag} onCommit={v=>{const g=checkLag(v,horizon);if(!g.ok)return toast(g.message??"Lag tidak sah");mutate("Ubah lag",pp=>schedule(pp,{dependencies:(pp.schedule?.dependencies??[]).map(x=>x.id===d.id?{...x,lag:v}:x)}));}}/></td><td><button className="xbtn" onClick={()=>mutate("Hapus dependensi",pp=>schedule(pp,{dependencies:(pp.schedule?.dependencies??[]).filter(x=>x.id!==d.id)}))}><Trash2/></button></td></tr>)}</tbody></table>
      {!deps.length&&<div className="notice">Belum ada dependensi. Jadwal manual tetap dapat dipakai; CPM akan aktif setelah hubungan ditambahkan.</div>}
    </div>
    :tab==="kalender"?<div className="pan-body pad">
      <div className="frm wide"><label>Tanggal mulai proyek</label><input type="date" value={cal.startDate} onChange={e=>mutate("Ubah kalender",pp=>schedule(pp,{calendar:{...cal,startDate:e.target.value}}))}/>
      <label>Hari kerja</label><div className="seg">{["Min","Sen","Sel","Rab","Kam","Jum","Sab"].map((d,i)=><button key={d} className={cls(cal.workdays.includes(i)&&"on")} onClick={()=>mutate("Ubah hari kerja",pp=>schedule(pp,{calendar:{...cal,workdays:cal.workdays.includes(i)?cal.workdays.filter(x=>x!==i):[...cal.workdays,i].sort()}}))}>{d}</button>)}</div>
      <label>Hari libur</label><textarea defaultValue={cal.holidays.join("\n")} rows={6} placeholder="Satu tanggal per baris: 2026-08-17" onBlur={e=>mutate("Ubah hari libur",pp=>schedule(pp,{calendar:{...cal,holidays:e.target.value.split(/\s+/).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x))}}))}/></div>
      <div className="notice">Durasi disimpan dalam minggu proyek. Kalender menentukan tanggal tampil, hari kerja aktual, dan saran durasi teknis; CPM tidak mengubah tanggal manual sampai tombol Hitung CPM ditekan.</div>
      <div className="kpi-grid">{leaves.slice(0,8).map(a=><div key={a.id}><span>{a.row.no} {a.row.name}</span><b>{fmtDate(weekDate(p,a.start))} – {fmtDate(weekDate(p,a.end,true))}</b></div>)}</div>
    </div>
    :<div className="pan-body pad"><div className="sub-h">Histogram tenaga kerja dan biaya rencana</div>
      <div className="histogram">{hist.map(w=>{const max=Math.max(1,...hist.map(x=>x.crew));return <div key={w.week} title={`Minggu ${w.week+1}: ${fmt(w.crew,1)} orang · ${fmt(w.laborOH,0)} OH · Rp ${rp(w.plannedCost)}`}><i style={{height:`${Math.max(2,w.crew/max*100)}%`}}/><span>{w.week+1}</span></div>})}</div>
      <table className="tbl"><thead><tr><th>Minggu</th><th>Tanggal</th><th className="num">OH</th><th className="num">Regu rata-rata</th><th className="num">Biaya langsung rencana</th><th className="num">Nilai RAB rencana</th></tr></thead><tbody>{hist.map(w=><tr key={w.week}><td>{w.week+1}</td><td>{fmtDate(weekDate(p,w.week))}</td><td className="num">{fmt(w.laborOH,0)}</td><td className="num">{fmt(w.crew,1)}</td><td className="num">{rp(w.plannedCost)}</td><td className="num">{rp(w.plannedValue)}</td></tr>)}</tbody></table>
    </div>}
  </div>;
}

export function CommercialDoc(_:PanelProps){
  const p=useProject(),c=useComputed(); const [tab,setTab]=useUi("commercial.tab","evm");
  const [form,setForm]=useState({week:p?.info.minggu??0,activityId:"",amount:0,pct:0,note:"",category:"Material"});
  if(!p||!c)return null;
  const leaves=activities(p,p.info.minggu).filter(a=>!a.summary), ev=earnedValue(p,p.info.minggu), flow=cashFlow(p), com=p.commercial??{};
  const horizon=horizonOf(p.info.durasi, leaves.map(a=>a.end));
  const activityId=form.activityId||leaves[0]?.id||"";
  // J-OPEN-04 / I-PF-08: KPI opname memakai basis kanonis (A) yang sama dengan laporan 35
  // dan makeTerm, bukan basis legacy pra-markup. Bila DTO gagal, tampil jujur "tidak tersedia".
  const totals = canonicalTotalsForRevision(p);
  const markupFactor = totals ? 1 + totals.markupPct / 100 : 1;
  const canonOpname = (week: number): number | null => totals
    ? cumulativeOpname(p, week, { totalOf: (r: Row) => { const cr = totals.byId.get(r.id); return cr ? cr.amount * markupFactor : r.total; } })
    : null;
  const kpiOpname = canonOpname(p.info.minggu);
  const belumDitagih = kpiOpname === null ? null
    : Math.max(0, kpiOpname - (com.terms ?? []).filter(x => x.week <= p.info.minggu).reduce((s, x) => s + x.gross, 0));
  const addActual=()=>{if(!activityId)return toast("Pilih aktivitas untuk biaya aktual");const ga=checkCost(form.amount);if(!ga.ok)return toast(ga.message??"Biaya aktual tidak sah");const gw=checkWeek(form.week,horizon,"Minggu biaya aktual");if(!gw.ok)return toast(gw.message??"Minggu tidak sah");mutate("Catat biaya aktual",pp=>commercial(pp,{actualEntries:[...(pp.commercial?.actualEntries??[]),{id:uid("AC"),week:form.week,activityId,category:form.category,amount:form.amount,note:form.note}]}));setForm({...form,amount:0,note:""});};
  const addOpname=()=>{if(!activityId)return toast("Pilih aktivitas untuk opname");const gp=checkProgressPct(form.pct,"Opname kumulatif");if(!gp.ok)return toast(gp.message??"Opname tidak sah");const gw=checkWeek(form.week,horizon,"Minggu opname");if(!gw.ok)return toast(gw.message??"Minggu tidak sah");mutate("Catat opname",pp=>withProgressAt(pp,activityId,form.pct,form.week,form.note,uid("OP")));};
  return <div className="pan">
    <div className="ptool wrap"><Coins/><b>Cost Control 5D</b><div className="seg">{[["evm","EVM & forecast"],["aktual","Biaya aktual"],["opname","Opname & termin"],["cash","Cash flow"]].map(([k,t])=><button key={k} className={cls(tab===k&&"on")} onClick={()=>setTab(k)}>{t}</button>)}</div>
    <label className="inline-lab">Status minggu <NumInput value={p.info.minggu} onCommit={v=>{const g=checkWeek(v,horizon,"Status minggu");if(!g.ok)return toast(g.message??"Minggu tidak sah");mutate("Ubah minggu status",pp=>({...pp,info:{...pp.info,minggu:v}}));}}/></label><span className="muted">EVM memakai RAP agar EV/AC sebanding</span></div>
    {tab==="evm"?<div className="pan-body pad">
      <div className="kpi-grid">{[["BAC (RAP)",`Rp ${rp(ev.bac)}`],["PV",`Rp ${rp(ev.pv)}`],["EV",`Rp ${rp(ev.ev)}`],["AC",`Rp ${rp(ev.ac)}`],["CPI",fmt(ev.cpi,2)],["SPI",fmt(ev.spi,2)],["CV",`Rp ${rp(ev.cv)}`],["SV",`Rp ${rp(ev.sv)}`],["EAC",`Rp ${rp(ev.eac)}`],["ETC",`Rp ${rp(ev.etc)}`],["VAC",`Rp ${rp(ev.vac)}`],["TCPI",fmt(ev.tcpi,2)],["Selesai",`${fmt(ev.pctComplete,1)}%`],["Terpakai",`${fmt(ev.pctSpent,1)}%`],["Forecast durasi",`${fmt(ev.forecastWeeks,1)} minggu`]].map(([k,v])=>{const idx=k==="CPI"?ev.cpi:k==="SPI"?ev.spi:null;return <div key={k}><span>{k}</span><b className={cls(idx!==null&&indexStatus(idx))}>{v}</b></div>})}</div>
      <table className="tbl hover"><thead><tr><th>WBS</th><th>Aktivitas</th><th className="num">RAP</th><th className="num">Rencana</th><th className="num">Progres</th><th className="num">EV</th><th className="num">AC</th><th className="num">Varian</th><th className="num">Opname</th></tr></thead><tbody>
      {leaves.map(a=>{const op=a.progSource==="opname"?a.prog:null;return <tr key={a.id} onClick={()=>selectItem(a.id,true)}><td className="code">{a.row.no}</td><td>{a.row.name}</td><td className="num">{rp(a.row.totalDirect)}</td><td className="num">{fmt(a.plan,0)}%</td><td><NumInput value={a.prog} onCommit={v=>{const g=checkProgressPct(v,"Progres");if(!g.ok)return toast(g.message??"Progres tidak sah");setProgress(a.id,v);}}/></td><td className="num">{rp(a.row.totalDirect*a.prog/100)}</td><td className="num">{rp(a.actual)}</td><td className={cls("num",a.row.totalDirect*a.prog/100-a.actual<0?"bad":"good")}>{rp(a.row.totalDirect*a.prog/100-a.actual)}</td><td className="num" title={op===null?"Belum ada opname <= minggu laporan; progres memakai data lama":"Opname terpilih pada minggu laporan"}>{op===null?"—":`${fmt(op,0)}%`}</td></tr>})}
      </tbody></table></div>
    :tab==="aktual"||tab==="opname"?<div className="pan-body pad">
      <div className="addbar wrap"><label>Minggu <input type="number" min={0} max={horizon} value={form.week} onChange={e=>setForm({...form,week:Number(e.target.value)})}/></label>
      <select value={activityId} onChange={e=>setForm({...form,activityId:e.target.value})}>{leaves.map(a=><option key={a.id} value={a.id}>{a.row.no} {a.row.name}</option>)}</select>
      {tab==="aktual"?<><select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{["Tenaga kerja","Material","Peralatan","Subkontraktor","Preliminaries"].map(x=><option key={x}>{x}</option>)}</select><input type="number" placeholder="Biaya aktual" value={form.amount||""} onChange={e=>setForm({...form,amount:Number(e.target.value)})}/><button className="btn primary sm" onClick={addActual}><Plus/> Biaya aktual</button></>
      :<><label>Opname kumulatif <input type="number" min={0} max={100} value={form.pct} onChange={e=>setForm({...form,pct:Number(e.target.value)})}/>%</label><button className="btn primary sm" onClick={addOpname}><Plus/> Opname</button></>}
      <input placeholder="Catatan / nomor bukti" value={form.note} onChange={e=>setForm({...form,note:e.target.value})}/></div>
      {tab==="aktual"?<table className="tbl"><thead><tr><th>Minggu</th><th>Aktivitas</th><th>Kategori</th><th className="num">Biaya</th><th>Catatan</th><th/></tr></thead><tbody>{(com.actualEntries??[]).map(x=><tr key={x.id}><td>{x.week}</td><td>{c.byId.get(x.activityId)?.name}</td><td>{x.category}</td><td className={cls("num",x.amount<0&&"bad")} title={x.amount<0?"Entri lama bernilai negatif; data tidak diubah otomatis":undefined}>{rp(x.amount)}</td><td>{x.note}</td><td><button className="xbtn" onClick={()=>mutate("Hapus biaya aktual",pp=>commercial(pp,{actualEntries:(pp.commercial?.actualEntries??[]).filter(z=>z.id!==x.id)}))}><Trash2/></button></td></tr>)}</tbody></table>
      :<><div className="kpi-grid"><div><span>Opname kumulatif (minggu {p.info.minggu})</span><b>{kpiOpname === null ? "basis kanonis tidak tersedia" : `Rp ${rp(kpiOpname)}`}</b></div><div><span>Retensi %</span><NumInput value={com.retentionPct??5} onCommit={v=>mutate("Ubah retensi",pp=>commercial(pp,{retentionPct:v}))}/></div><div><span>Pengembalian DP %</span><NumInput value={com.downPaymentPct??0} onCommit={v=>mutate("Ubah DP",pp=>commercial(pp,{downPaymentPct:v}))}/></div><div><span>Belum ditagih</span><b>{belumDitagih === null ? "basis kanonis tidak tersedia" : `Rp ${rp(belumDitagih)}`}</b></div></div>
      <div className="addbar"><button className="btn primary sm" onClick={()=>{const gw=checkWeek(form.week,horizon,"Minggu termin");if(!gw.ok)return toast(gw.message??"Minggu tidak sah");const t=makeTerm(p,`Termin ${(com.terms??[]).length+1}`,form.week);if(t.blockers.length)return toast(t.blockers[0]);if(t.gross<=0)return toast("Belum ada opname baru untuk ditagih");const applied=mutate("Terbitkan termin",pp=>commercial(pp,{terms:[...(pp.commercial?.terms??[]),{id:t.id,name:t.name,week:t.week,gross:t.gross,retention:t.retention,downPayment:t.downPayment,previous:t.previous,net:t.net,basis:snapshotTermBasis(pp,t.week)}]}));if(!applied)toast(revisionBlockStore.get().reason??"Termin tidak terbit — tidak ada perubahan");}}>Terbitkan termin dari opname</button></div>
      <table className="tbl"><thead><tr><th>Minggu</th><th>Aktivitas opname</th><th className="num">Kumulatif</th><th>Catatan</th></tr></thead><tbody>{(com.opname??[]).map(x=><tr key={x.id}><td>{x.week}</td><td>{c.byId.get(x.activityId)?.name}</td><td className="num">{fmt(x.pct,1)}%</td><td>{x.note}</td></tr>)}</tbody></table>
      <div className="sub-h">Termin dan pembayaran</div><table className="tbl"><thead><tr><th>Termin</th><th>Minggu</th><th className="num">Bruto</th><th className="num">Retensi</th><th className="num">DP</th><th className="num">Neto</th><th className="num">Dibayar</th><th/></tr></thead><tbody>
      {(com.terms??[]).map(t=>{const paid=(com.payments??[]).filter(x=>x.termId===t.id).reduce((s,x)=>s+x.amount,0);return <tr key={t.id}><td>{t.name}</td><td>{t.week}</td><td className="num">{rp(t.gross)}</td><td className="num">{rp(t.retention)}</td><td className="num">{rp(t.downPayment)}</td><td className="num b">{rp(t.net)}</td><td className="num">{rp(paid)}</td><td><button className="btn sm" disabled={paid>=t.net} onClick={()=>{const gw=checkWeek(form.week,horizon,"Minggu pembayaran");if(!gw.ok)return toast(gw.message??"Minggu tidak sah");const applied=mutate("Catat pembayaran",pp=>commercial(pp,{payments:[...(pp.commercial?.payments??[]),{id:uid("PAY"),week:form.week,termId:t.id,amount:t.net-paid,note:"Pembayaran termin"}]}));if(!applied)toast(revisionBlockStore.get().reason??"Pembayaran tidak dicatat — tidak ada perubahan");}}>Bayar sisa</button></td></tr>})}
      </tbody></table></>}
    </div>
    :<div className="pan-body pad"><div className="sub-h">Arus kas proyek — aktual hanya berasal dari entri biaya, bukan angka turunan</div>
      <div className="histogram">{flow.map(w=>{const max=Math.max(1,...flow.map(x=>Math.max(Math.abs(x.cumulative),x.planned)));return <div key={w.week} title={`Minggu ${w.week+1} · kumulatif Rp ${rp(w.cumulative)}`}><i className={w.cumulative<0?"negbar":""} style={{height:`${Math.max(2,Math.abs(w.cumulative)/max*100)}%`}}/><span>{w.week+1}</span></div>})}</div>
      <table className="tbl"><thead><tr><th>Minggu</th><th className="num">Biaya rencana</th><th className="num">Aktual</th><th className="num">Tagihan neto</th><th className="num">Pembayaran</th><th className="num">Bersih</th><th className="num">Kumulatif</th></tr></thead><tbody>{flow.map(w=><tr key={w.week}><td>{w.week+1}</td><td className="num">{rp(w.planned)}</td><td className="num">{rp(w.actual)}</td><td className="num">{rp(w.billing)}</td><td className="num">{rp(w.payment)}</td><td className={cls("num",w.net<0?"bad":"good")}>{rp(w.net)}</td><td className={cls("num b",w.cumulative<0?"bad":"good")}>{rp(w.cumulative)}</td></tr>)}</tbody></table>
    </div>}
  </div>;
}
