"use client";
import { useState } from "react";
import { Archive, Download, FileSpreadsheet, Gauge, RotateCcw, ShieldCheck, Trash2, Upload } from "lucide-react";
import { fmt, rp } from "@/core/format";
import { activities, projectAhsp, resourceNeeds, summarize } from "@/domain/compute";
import { bbsWeight, cashFlow, criticalPath, earnedValue, projectHealth } from "@/domain/integration";
import type { Project } from "@/domain/types";
import { appStore, toast } from "@/state/app";
import { SCHEMA, exportProjectFile, loadBenchProject, projectStore, runBench, saveProjectNow, useComputed, useProject, validateImported, verifyProjectPersisted } from "@/state/project";
import { openPanel } from "@/state/layout";
import { analyzePaste } from "./gridIO";
import type { PanelProps } from "./common";

const esc=(v:unknown)=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function sheet(name:string,rows:(string|number)[][]){
  return `<Worksheet ss:Name="${esc(name).slice(0,31)}"><Table>${rows.map((r,i)=>`<Row>${r.map(v=>`<Cell${i===0?' ss:StyleID="h"':""}><Data ss:Type="${typeof v==="number"?"Number":"String"}">${esc(v)}</Data></Cell>`).join("")}</Row>`).join("")}</Table></Worksheet>`;
}
function downloadExcel(p:Project,computed:NonNullable<ReturnType<typeof useComputed>>):boolean{
  try{
  const sum=summarize(p),ev=earnedValue(p),cpm=criticalPath(p);
  const sheets=[
    sheet("RAB",[["No","WBS","Kode","Uraian","AHSP","Satuan","Volume","Harga satuan","Jumlah","Sumber volume","Pajak"],...computed.rows.map(r=>[r.no,r.path,r.item.code??"",r.name,r.ahsp,r.unit,r.type==="item"?r.volume:"",r.type==="item"?r.price:"",r.total,r.src,/NONPPN/.test(r.item.name)?"NONPPN":"PPN"]),[],["Jumlah",sum.a],["DPP",sum.dpp],["PPN",sum.pajak],["Total akhir",sum.totalAkhir]]),
    sheet("AHSP",[["Kode","Uraian","Satuan","Komponen","Koefisien"],...projectAhsp(p).flatMap(a=>a.comps.map(([id,k])=>[a.code,a.name,a.unit,id,k]))]),
    sheet("Kebutuhan",[["Kode","Sumber daya","Jenis","Satuan","Kebutuhan","Nilai"],...resourceNeeds(p).map(n=>[n.r.id,n.r.name,n.r.kind,n.r.unit,n.qty,n.amount])]),
    sheet("BBS",[["Pekerjaan","Mark","Diameter","Bentuk","A","B","C","Kait","Lap","Jumlah","Berat kg"],...(p.bbs??[]).map(r=>[computed.byId.get(r.itemId)?.name??r.itemId,r.mark,r.diameter,r.shape,r.a,r.b,r.c,r.hook,r.lap,r.qty,bbsWeight(r)])]),
    sheet("Jadwal",[["WBS","Aktivitas","Mulai","Selesai","Progres %","Float","Kritis","RAP","Aktual"],...activities(p).map(a=>[a.row.no,a.row.name,a.start,a.end,a.prog,cpm.nodes.get(a.id)?.float??"",cpm.nodes.get(a.id)?.critical?"Ya":"",a.row.totalDirect,a.actual])]),
    sheet("Cash flow",[["Minggu","Rencana","Aktual","Tagihan","Pembayaran","Bersih","Kumulatif"],...cashFlow(p).map(w=>[w.week+1,w.planned,w.actual,w.billing,w.payment,w.net,w.cumulative])]),
    sheet("EVM",[["Indikator","Nilai"],["BAC",ev.bac],["PV",ev.pv],["EV",ev.ev],["AC",ev.ac],["CPI",ev.cpi],["SPI",ev.spi],["EAC",ev.eac],["ETC",ev.etc],["VAC",ev.vac]]),
  ];
  const xml=`<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#DCE6F1" ss:Pattern="Solid"/></Style></Styles>${sheets.join("")}</Workbook>`;
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([xml],{type:"application/vnd.ms-excel"}));a.download=`${p.info.name}.xls`;document.body.appendChild(a);try{a.click();}finally{a.remove();}setTimeout(()=>URL.revokeObjectURL(a.href),2000);return true;
  }catch{return false;}
}

/** Menulis snapshot proyek lalu memverifikasi isi terbaca persis; bila gagal kunci snapshot dibersihkan. */
export function writeSnapshotVerified(p:Project):{ok:boolean;message:string;key?:string}{
  let key=`tr.snapshot.${Date.now()}`;
  try{
    // Dua snapshot pada milidetik yang sama tidak boleh saling menimpa.
    while(localStorage.getItem(key)!==null)key=`tr.snapshot.${Number(key.split(".").pop())+1}`;
    const payload=JSON.stringify({schema:SCHEMA,savedAt:Date.now(),project:p});
    localStorage.setItem(key,payload);
    if(localStorage.getItem(key)!==payload){try{localStorage.removeItem(key);}catch{/* abaikan */}return{ok:false,message:"Snapshot gagal terverifikasi: isi tersimpan tidak cocok"};}
    return{ok:true,message:"Snapshot proyek tersimpan dan terverifikasi di browser",key};
  }catch(e){
    try{localStorage.removeItem(key);}catch{/* abaikan */}
    return{ok:false,message:`Snapshot gagal${e instanceof Error?`: ${e.message}`:""} — bila kuota penuh, hapus snapshot lama lalu coba lagi`};
  }
}

/** Memulihkan snapshot sebagai proyek BARU melalui validasi impor yang sama; sukses hanya bila hasil persist terverifikasi, selain itu di-rollback. */
export function restoreSnapshotJson(raw:string|null):{ok:boolean;message:string}{
  let parsed:unknown;
  try{parsed=JSON.parse(raw??"");}catch{return{ok:false,message:"Snapshot rusak dan tidak dipulihkan"};}
  const v=validateImported(parsed);
  if(typeof v==="string")return{ok:false,message:`Snapshot tidak dipulihkan: ${v}`};
  const s0=projectStore.get();
  const np:Project={...v.project,info:{...v.project.info,name:`${v.project.info.name} (pemulihan)`}};
  projectStore.set({projects:{...s0.projects,[np.id]:np},order:[np.id,...s0.order],activeId:np.id,undo:[],redo:[],savedAt:{...s0.savedAt,[np.id]:Date.now()}});
  projectStore.flush();
  if(projectStore.persistState().status!=="ok"||!verifyProjectPersisted()){
    const err=projectStore.persistState().error;
    projectStore.set({projects:s0.projects,order:s0.order,activeId:s0.activeId,savedAt:s0.savedAt,dirty:s0.dirty,undo:[],redo:[]});
    projectStore.flush();
    return{ok:false,message:`Pemulihan dibatalkan: hasil tidak dapat disimpan terverifikasi${err?` (${err})`:""}`};
  }
  return{ok:true,message:`Snapshot "${np.info.name}" dipulihkan sebagai proyek baru`};
}

export function DataCenterDoc(_:PanelProps){
  const p=useProject(),c=useComputed(); const [tick,setTick]=useState(0); const [bench,setBench]=useState<string>("");
  if(!p||!c)return null;
  const health=projectHealth(p),sum=summarize(p);
  const snaps=(()=>{try{return Object.keys(localStorage).filter(k=>k.startsWith("tr.snapshot.")).sort().reverse();}catch{return[] as string[];}})();
  const snapSize=(k:string)=>{try{return localStorage.getItem(k)?.length??0;}catch{return 0;}};
  void tick;
  const snapshot=()=>{const r=writeSnapshotVerified(p);if(r.ok)setTick(x=>x+1);toast(r.message);};
  const restore=(k:string)=>{let raw:string|null=null;try{raw=localStorage.getItem(k);}catch{/* dilaporkan oleh restoreSnapshotJson */}const r=restoreSnapshotJson(raw);if(r.ok)setTick(x=>x+1);toast(r.message);};
  const importCsv=async(file:File)=>{let text=await file.text();if(!text.includes("\t")&&text.includes(";"))text=text.replace(/;/g,"\t");const a=analyzePaste(text);appStore.set({paste:a});openPanel("doc.rab");};
  return <div className="pan"><div className="pan-body pad">
    <div className="kpi-grid">
      <div><span>Integritas</span><b className={health.errors?"bad":"good"}>{health.errors} galat · {health.warnings} peringatan</b></div>
      <div><span>Pekerjaan</span><b>{health.items}</b></div><div><span>Total akhir</span><b>Rp {rp(sum.totalAkhir)}</b></div>
      <div><span>CPM</span><b>{health.critical} kritis · {health.deps} dependensi</b></div><div><span>CPI / SPI</span><b>{fmt(health.cpi,2)} / {fmt(health.spi,2)}</b></div><div><span>Selesai</span><b>{fmt(health.complete,1)}%</b></div>
    </div>
    <div className="data-grid">
      <section><h3><ShieldCheck/> Penyimpanan dan pemulihan</h3><p>Simpan memverifikasi penulisan. Snapshot adalah salinan mandiri; pemulihan selalu membuat proyek baru agar data aktif tidak tertimpa.</p>
        <div className="acts"><button className="btn" onClick={()=>{const r=saveProjectNow();toast(r.message);}}>Simpan & verifikasi</button><button className="btn" onClick={snapshot}><Archive/> Buat snapshot</button><button className="btn" onClick={()=>toast(exportProjectFile()?"Berkas proyek (.trnext.json) diekspor sebagai cadangan offline":"Ekspor gagal: berkas tidak dapat dibuat/diunduh browser")}><Download/> Ekspor proyek JSON</button>
        <label className="btn"><Upload/> Impor proyek<input hidden type="file" accept=".json" onChange={e=>{const input=document.getElementById("tr-import-file") as HTMLInputElement;if(e.target.files?.[0]&&input){const dt=new DataTransfer();dt.items.add(e.target.files[0]);input.files=dt.files;input.dispatchEvent(new Event("change",{bubbles:true}));}}}/></label></div>
        <table className="tbl"><tbody>{snaps.map(k=><tr key={k}><td>{new Date(Number(k.split(".").pop())).toLocaleString("id-ID")}</td><td className="num">{Math.round(snapSize(k)/1024)} KB</td><td><button className="btn sm" onClick={()=>restore(k)}><RotateCcw/> Pulihkan</button></td><td><button className="xbtn" onClick={()=>{localStorage.removeItem(k);setTick(x=>x+1);}}><Trash2/></button></td></tr>)}</tbody></table>
      </section>
      <section><h3><FileSpreadsheet/> Excel dan laporan</h3><p>Workbook berisi RAB, AHSP, kebutuhan, BBS, jadwal, cash flow, dan EVM dengan angka numerik. Impor CSV/TSV melewati pratinjau validasi yang sama dengan tempel Excel.</p>
        <div className="acts"><button className="btn primary" onClick={()=>toast(downloadExcel(p,c)?"Workbook Excel diekspor":"Ekspor Excel gagal — coba lagi")}><FileSpreadsheet/> Workbook Excel</button><label className="btn"><Upload/> Impor CSV/TSV<input hidden type="file" accept=".csv,.tsv,.txt" onChange={e=>e.target.files?.[0]&&importCsv(e.target.files[0])}/></label><button className="btn" onClick={()=>openPanel("doc.laporan")}>Pratinjau PDF / cetak</button></div>
      </section>
      <section><h3><Gauge/> Performa proyek besar</h3><p>Benchmark membuat dan menghitung proyek sintetis nyata di browser ini. Muat 25.000 untuk menguji virtualisasi, gulir, dan edit; proyek uji terpisah dari data Anda.</p>
        <div className="acts">{[1000,5000,10000,25000].map(n=><button key={n} className="btn" onClick={()=>{const t=performance.now();const r=runBench(n);setBench(`${n.toLocaleString("id-ID")} pekerjaan · ${r.items} baris · bangun ${r.buildMs} ms · hitung ${r.firstComputeMs} ms · hitung ulang ${r.recomputeMs} ms · ${r.sizeKB} KB · total ${Math.round(performance.now()-t)} ms`);}}>{n.toLocaleString("id-ID")}</button>)}
        <button className="btn primary" onClick={()=>{loadBenchProject(25000);openPanel("doc.rab");}}>Muat 25.000 pekerjaan</button></div>
        {bench&&<div className="notice" data-bench-result>{bench}</div>}
      </section>
      <section><h3>Batas jujur versi browser</h3><p>Revit langsung, triangulasi IFC, dan berkas biner XLSX/PDF native memerlukan adapter desktop. Aplikasi ini menerima JSON konektor dan metadata IFC STEP, lalu menjalankan QTO/CPM/EVM yang sama di atas elemen yang terhubung.</p></section>
    </div>
  </div></div>;
}
