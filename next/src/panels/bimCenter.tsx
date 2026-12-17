"use client";
import { useMemo, useState } from "react";
import { Box, Camera, Check, FileUp, Link2, RefreshCw, Search, TriangleAlert } from "lucide-react";
import { cls } from "@/core/cls";
import { fmt } from "@/core/format";
import { validateAndApplySnapshot } from "@/adapters/n5Snapshot";
import { BIM_CATS, RULES, diffModel, elementSignature, matchEls, measureEl, modelForProject, parseIfcStep, ruleFor, validateConnector, volRowsFor } from "@/domain/bim";
import { classifyImport, exactSignature, findCandidates, planBimSync, type SyncMode } from "@/adapters/bim";
import { projectAhsp } from "@/domain/compute";
import type { ElFilter, Project, WorkItem } from "@/domain/types";
import { mutate, newItemId, useComputed, useProject } from "@/state/project";
import { openPanel } from "@/state/layout";
import { selectEl, selectItem, useSel, useSelEl, useUi } from "@/state/ui";
import { toast } from "@/state/app";
import { Empty, SimTag, type PanelProps } from "./common";
import { NumInput } from "./estimasi";

function blockEnd(items:WorkItem[],i:number){let j=i+1;while(j<items.length&&items[j].level>items[i].level)j++;return j}
function setBim(p:Project,patch:Partial<NonNullable<Project["bim"]>>){return {...p,bim:{source:"simulated" as const,revision:1,...(p.bim??{}),...patch}}}

export function BimCenterDoc(_:PanelProps){
  const p=useProject(),c=useComputed(),sel=useSel(),selEl=useSelEl();
  const [tab,setTab]=useUi("bimcenter.tab","qto");
  const [cat,setCat]=useState("Semua"),[level,setLevel]=useState("Semua"),[q,setQ]=useState("");
  const [target,setTarget]=useState("");
  const model=useMemo(()=>modelForProject(p),[p]);
  const items=p?.items;
  const rules=p?.bim?.rules;
  const proposals=useMemo(()=>{
    if(!items)return [];
    const dims=new Map<string,ElFilter>();
    model.forEach(e=>{if((cat==="Semua"||e.cat===cat)&&(level==="Semua"||e.level===level))dims.set(`${e.cat}|${e.type}|${e.level}`,{cat:e.cat,type:e.type,level:e.level})});
    return [...dims.values()].flatMap(f=>RULES.filter(r=>r.cat===f.cat).filter(r=>rules?.find(x=>x.id===r.id)?.enabled!==false).map(rule=>{
      const ov=rules?.find(x=>x.id===rule.id), els=matchEls(f,model), qty=els.reduce((s,e)=>s+measureEl(e,rule.measure,ov?.steelRatio),0), sig=exactSignature(f,rule.measure);
      return {key:sig,f,rule,ov,els,qty,existing:findCandidates(items,f,rule.measure),measure:rule.measure,ahsp:ov?.ahsp||rule.ahsp,unit:rule.unit,steelRatio:ov?.steelRatio};
    }));
  },[model,cat,level,items,rules]);
  if(!p||!c)return null;
  const state=p.bim??{source:"simulated" as const,revision:1};
  const groups=c.rows.filter(r=>r.type==="group");
  const targetId=target||groups[0]?.id||"";
  const levels=[...new Set(model.map(e=>e.level))];
  const existing=new Map<string,WorkItem[]>();
  p.items.forEach(it=>{const k=exactSignature(it.el,it.measure);if(k)existing.set(k,[...(existing.get(k)??[]),it])});
  const duplicates=[...existing.entries()].filter(([,v])=>v.length>1);
  const syncPreview=planBimSync(p.items,proposals,"upsert");
  const ambiguousKeys=new Set(syncPreview.skipped.filter(s=>s.reason==="ambiguous").map(s=>s.proposal.key));
  const protectedKeys=new Set(syncPreview.skipped.filter(s=>s.reason==="protected").map(s=>s.proposal.key));
  const apply=(mode:SyncMode,onlyKey?:string)=>{
    const chosen=proposals.filter(x=>!onlyKey||x.key===onlyKey);
    if(!chosen.length)return;
    const plan=planBimSync(p.items,chosen,mode);
    if(!plan.updates.length&&!plan.creates.length){
      const skipped=plan.skipped.map(s=>s.reason==="protected"?"volume BBS/manual terlindungi":s.reason==="ambiguous"?"pemetaan ambigu dilewati":"belum terpetakan");
      toast(skipped.length?`Tidak ada perubahan; ${[...new Set(skipped)].join(", ")}`:"Tidak ada kuantitas yang diterapkan");
      return;
    }
    mutate(mode==="update-only"?"Perbarui kuantitas terpetakan":`Ambil kuantitas BIM (${chosen.length} aturan)`,pp=>{
      const fresh=planBimSync(pp.items,chosen,mode);
      if(!fresh.updates.length&&!fresh.creates.length)return pp;
      let items=[...pp.items];
      const updById=new Map(fresh.updates.map(u=>[u.item.id,u.proposal]));
      items=items.map(it=>{const x=updById.get(it.id);return x?{...it,el:x.f,measure:x.measure,ahsp:x.ahsp,unit:x.unit,vol:volRowsFor(x.f,x.measure,it.id,model,x.steelRatio)}:it;});
      for(const x of fresh.creates){
        const name=`${x.measure==="beton"?"Beton":x.measure==="bekisting"?"Bekisting":"Pembesian"} ${x.f.type} ${x.f.level}`;
        const id=newItemId(); const item:WorkItem={id,level:1,type:"item",name,unit:x.unit,ahsp:x.ahsp,el:x.f,measure:x.measure,vol:volRowsFor(x.f,x.measure,id,model,x.steelRatio)};
        const gi=items.findIndex(it=>it.id===targetId);
        if(gi>=0){item.level=items[gi].level+1;const end=blockEnd(items,gi);items=[...items.slice(0,end),item,...items.slice(end)];}
        else items=[...items,{id:newItemId(),level:0,type:"group",name:"PEKERJAAN BIM"},item];
      }
      return {...pp,items,bim:{...(pp.bim??state),lastSync:Date.now()}};
    });
    toast(`${plan.updates.length} diperbarui, ${plan.creates.length} dibuat, ${plan.skipped.length} dilewati aman`);
  };
  const snapshot=()=>mutate("Simpan snapshot model",pp=>setBim(pp,{snapshot:{revision:state.revision,signatures:Object.fromEntries(model.map(e=>[e.id,elementSignature(e)])),takenAt:Date.now()}}));
  const changes=state.snapshot?diffModel(state.snapshot.signatures,model):[];
  const importFile=async(file:File)=>{
    const text=await file.text();
    const kind=classifyImport(file.name,text);
    if(kind==="step"){const ents=parseIfcStep(text);if(!ents.length)return toast("Berkas STEP/IFC tidak memuat entitas model yang dikenali; impor dibatalkan");mutate("Impor metadata IFC STEP",pp=>({...setBim(pp,{source:"ifc-step",fileName:file.name,ifcEntities:ents,revision:(pp.bim?.revision??1)+1}),hasModel:true}));toast(`${ents.length} entitas IFC dikenali; geometri IFC memerlukan adapter desktop`);return;}
    if(kind==="json"){
      let parsed:unknown; try{parsed=JSON.parse(text);}catch{return toast("Berkas JSON konektor tidak valid");}
      const isSnap=!!parsed&&typeof parsed==="object"&&!Array.isArray(parsed)&&("rows" in (parsed as Record<string,unknown>)||"model_id" in (parsed as Record<string,unknown>));
      if(isSnap){
        const ahspFor=(cat:string,m:WorkItem["measure"])=>(m?ruleFor(cat,m)?.ahsp??null:null);
        const applied=validateAndApplySnapshot(parsed,p.items,{mode:"upsert",ahspFor:(cat,m)=>ahspFor(cat,m)});
        if(!applied.ok)return toast(`Snapshot Revit ditolak (${applied.errors.length} galat): ${applied.errors.slice(0,2).map(e=>e.message).join("; ")} — tidak ada bacaan diterapkan`);
        const {validation,result}=applied;
        const periksa=validation.readings.filter(r=>r.quantity===null).length;
        mutate("Terapkan bacaan snapshot Revit (tervalidasi N5)",pp=>{
          const again=validateAndApplySnapshot(parsed,pp.items,{mode:"upsert",ahspFor:(cat,m)=>ahspFor(cat,m)});
          if(!again.ok)return pp;
          let items=again.result.items;
          for(const prop of again.result.creates){
            const name=`${prop.measure==="beton"?"Beton":prop.measure==="bekisting"?"Bekisting":"Pembesian"} ${prop.f.type??""} ${prop.f.level??""}`.trim();
            const id=newItemId(); const item:WorkItem={id,level:1,type:"item",name,unit:prop.unit,ahsp:prop.ahsp,el:prop.f,measure:prop.measure,vol:[{id:`${id}-snap`,ket:`Snapshot Revit · ${prop.f.cat}`,kind:"n",n:prop.quantity,src:"bim"}]};
            const gi=items.findIndex(x=>x.id===targetId);
            if(gi>=0){item.level=items[gi].level+1;const end=blockEnd(items,gi);items=[...items.slice(0,end),item,...items.slice(end)];}
            else items=[...items,{id:newItemId(),level:0,type:"group",name:"PEKERJAAN BIM"},item];
          }
          const rev=(pp.bim?.revision??1)+1;
          return {...pp,items,bim:{...(pp.bim??state),source:"revit-json" as const,fileName:file.name,revision:rev,lastSync:Date.now(),snapshot:{revision:rev,signatures:Object.fromEntries(validation.readings.map(r=>[r.uid,r.key])),takenAt:Date.now()}}};
        });
        toast(`Snapshot tervalidasi N5: ${validation.readings.length} bacaan aktif (${validation.staleRows.length} stale dikecualikan, ${periksa} Periksa tidak diterapkan) · ${result.applied.length} diperbarui, ${result.creates.length} dibuat, ${result.skipped.length} dilewati aman`);
        return;
      }
      try{const v=validateConnector(parsed);if(typeof v==="string")return toast(v);mutate("Impor model konektor",pp=>({...setBim(pp,{source:"revit-json",fileName:file.name,elements:v,revision:(pp.bim?.revision??1)+1}),hasModel:true}));toast(`${v.length} elemen konektor terhubung`);}catch{toast("Berkas JSON konektor tidak valid")}return;
    }
    toast("Berkas bukan JSON konektor ({/[) atau IFC STEP (ISO-10303-21) yang valid");
  };
  return <div className="pan">
    <div className="ptool wrap"><Box/><b>BIM Quantity Takeoff</b><span className="chip">{state.source} · revisi {state.revision}</span><span className="chip">{model.length} elemen</span>
      {state.source==="simulated"&&<label className="inline-lab">Revisi simulasi <select data-bim-revision value={state.revision} onChange={e=>mutate("Ganti revisi model simulasi",pp=>({...setBim(pp,{revision:Number(e.target.value)}),hasModel:true}))}>{[1,2,3].map(x=><option key={x} value={x}>R{x}</option>)}</select></label>}
      <label className="btn sm"><FileUp/> Revit JSON / IFC<input hidden type="file" accept=".json,.ifc" onChange={e=>e.target.files?.[0]&&importFile(e.target.files[0])}/></label>
      <button className="btn sm" onClick={snapshot}><Camera/> Snapshot</button><span className="grow"/><SimTag>{state.source==="simulated"?"ADAPTER SIMULASI":"KONEKTOR BERKAS"}</SimTag>
    </div>
    <div className="ptool"><div className="seg">{[["browser","Model browser"],["qto","Ambil kuantitas"],["rules","Measurement rules"],["changes",`Perubahan (${changes.length})`]].map(([k,t])=><button key={k} className={cls(tab===k&&"on")} onClick={()=>setTab(k)}>{t}</button>)}</div>
      <select value={cat} onChange={e=>setCat(e.target.value)}><option>Semua</option>{BIM_CATS.map(x=><option key={x}>{x}</option>)}</select>
      <select value={level} onChange={e=>setLevel(e.target.value)}><option>Semua</option>{levels.map(x=><option key={x}>{x}</option>)}</select>
      <label className="srch"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Mark / tipe / ID…"/></label>
      <button className="tbtn" onClick={()=>openPanel("tool.bim")}><Link2/><span className="lbl">Viewer 3D</span></button>
    </div>
    {!p.hasModel?<Empty icon={Box} title="BIM opsional dan belum ditautkan">RAB manual tetap penuh. Tautkan model simulasi atau impor berkas konektor.<button className="btn primary" onClick={()=>mutate("Tautkan model simulasi",pp=>({...setBim(pp,{}),hasModel:true}))}>Tautkan model simulasi</button></Empty>
    :tab==="browser"?<div className="two"><div className="two-a">
      {BIM_CATS.map(k=><div key={k}><button className="nav-row l0" onClick={()=>setCat(k)}><span className="nm">{k}</span><span className="pc">{model.filter(e=>e.cat===k).length}</span></button>
      {[...new Set(model.filter(e=>e.cat===k).map(e=>`${e.level} · ${e.type}`))].map(x=><button key={x} className="nav-row" style={{paddingLeft:22}} onClick={()=>{setCat(k);setLevel(x.split(" · ")[0]);setQ(x.split(" · ")[1]);}}><span className="nm">{x}</span></button>)}</div>)}
    </div><div className="two-b"><table className="tbl hover"><thead><tr><th>ID</th><th>Mark</th><th>Kategori</th><th>Tipe</th><th>Level</th><th className="num">b×h×L</th><th>Pekerjaan terkait</th></tr></thead><tbody>
      {model.filter(e=>(cat==="Semua"||e.cat===cat)&&(level==="Semua"||e.level===level)&&(!q||`${e.id} ${e.mark} ${e.type}`.toLowerCase().includes(q.toLowerCase()))).slice(0,500).map(e=>{
        const rel=c.rows.filter(r=>r.type==="item"&&r.item.el&&matchEls(r.item.el,model).some(x=>x.id===e.id));
        return <tr key={e.id} className={cls(e.id===selEl&&"sel")} onClick={()=>{selectEl(e.id);if(rel[0])selectItem(rel[0].id,true);openPanel("tool.bim");}}><td className="code">{e.id}</td><td>{e.mark}</td><td>{e.cat}</td><td>{e.type}</td><td>{e.level}</td><td className="num">{fmt(e.b,2)}×{fmt(e.h,2)}×{fmt(e.len,2)}</td><td>{rel.map(r=>r.path).join(", ")||<span className="muted">belum dipetakan</span>}</td></tr>})}
    </tbody></table>{state.ifcEntities?.length?<div className="notice">IFC STEP: {state.ifcEntities.length} entitas metadata dikenali. Triangulasi geometri dan property set lengkap disiapkan untuk adapter desktop Windows.</div>:null}</div></div>
    :tab==="rules"?<div className="pan-body"><table className="tbl"><thead><tr><th>Aktif</th><th>Aturan</th><th>Kondisi seleksi</th><th>Besaran</th><th>Sat</th><th>AHSP tujuan</th><th className="num">Rasio besi kg/m³</th></tr></thead><tbody>
      {RULES.map(r=>{const ov=state.rules?.find(x=>x.id===r.id);const patch=(x:object)=>mutate(`Ubah ${r.id}`,pp=>setBim(pp,{rules:[...(pp.bim?.rules??[]).filter(z=>z.id!==r.id),{id:r.id,...ov,...x}]}));
      return <tr key={r.id}><td><input type="checkbox" checked={ov?.enabled!==false} onChange={e=>patch({enabled:e.target.checked})}/></td><td className="code">{r.id}</td><td>{r.cat} · semua tipe/level yang dipilih</td><td>{r.besaran}</td><td>{r.unit}</td><td><select className="ni" value={ov?.ahsp||r.ahsp} onChange={e=>patch({ahsp:e.target.value})}>{projectAhsp(p).map(a=><option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select></td><td>{r.measure==="besi"?<NumInput value={ov?.steelRatio??Number(r.besaran.match(/× (\\d+)/)?.[1]??120)} onCommit={v=>patch({steelRatio:v})}/>:"—"}</td></tr>})}
    </tbody></table></div>
    :tab==="changes"?<div className="pan-body pad">
      {!state.snapshot?<Empty title="Belum ada snapshot pembanding">Simpan snapshot, ganti revisi atau impor model baru, lalu perubahan elemen terdaftar di sini.<button className="btn" onClick={snapshot}>Simpan snapshot sekarang</button></Empty>
      :<><div className="kpi-grid"><div><span>Snapshot</span><b>R{state.snapshot.revision}</b></div><div><span>Aktif</span><b>R{state.revision}</b></div><div><span>Berubah</span><b>{changes.filter(x=>x.kind==="berubah").length}</b></div><div><span>Baru / hilang</span><b>{changes.filter(x=>x.kind==="baru").length} / {changes.filter(x=>x.kind==="hilang").length}</b></div><div><span>Pemetaan duplikat</span><b>{duplicates.length}</b></div></div>
      {duplicates.length>0&&<div className="notice bad"><TriangleAlert/> {duplicates.map(([k,v])=>`${k}: ${v.length} baris`).join("; ")}</div>}
      <div className="addbar"><button className="btn primary sm" disabled={!changes.length} onClick={()=>apply("update-only")}><RefreshCw/> Perbarui kuantitas terpetakan</button><span className="muted">Baris lama diperbarui berdasarkan kategori + tipe + level + besaran; volume BBS/manual terlindungi, pemetaan ambigu dilewati, dan tidak ada baris baru dibuat.</span></div>
      <table className="tbl"><thead><tr><th>Jenis</th><th>ID</th><th>Elemen</th></tr></thead><tbody>{changes.map(x=><tr key={`${x.kind}${x.id}`}><td><span className={cls("chip",x.kind!=="berubah"&&"warn")}>{x.kind}</span></td><td className="code">{x.id}</td><td>{x.label}</td></tr>)}</tbody></table></>}
    </div>
    :<>
      <div className="ptool wrap"><label className="inline-lab">Bab tujuan <select value={targetId} onChange={e=>setTarget(e.target.value)}>{groups.map(g=><option key={g.id} value={g.id}>{g.no} {g.name}</option>)}</select></label>
      <span className="muted">{proposals.length} kombinasi · {proposals.filter(x=>x.existing.length).length} sudah terpetakan · {duplicates.length} duplikat terdeteksi · {protectedKeys.size} terlindungi · {ambiguousKeys.size} ambigu</span><span className="grow"/><button className="btn primary sm" onClick={()=>apply("upsert")}><Check/> Sinkronkan hasil filter</button></div>
      <div className="pan-body"><table className="tbl hover"><thead><tr><th>Kategori</th><th>Tipe</th><th>Level</th><th>Besaran</th><th className="num">Elemen</th><th className="num">Kuantitas</th><th>Sat</th><th>AHSP</th><th>Status</th><th/></tr></thead><tbody>
      {proposals.map(x=><tr key={x.key} className={cls(x.existing.some(it=>it.id===sel)&&"sel")}><td>{x.f.cat}</td><td>{x.f.type}</td><td>{x.f.level}</td><td>{x.rule.measure} · {x.rule.besaran}</td><td className="num">{x.els.length}</td><td className="num b">{fmt(x.qty,3)}</td><td>{x.rule.unit}</td><td className="code">{x.ov?.ahsp||x.rule.ahsp}</td><td>{x.existing.length>1?<span className="chip err">duplikat {x.existing.length}</span>:ambiguousKeys.has(x.key)?<span className="chip err">ambigu — dilewati</span>:protectedKeys.has(x.key)?<span className="chip warn">terlindungi (BBS/manual)</span>:x.existing.length?<span className="chip ok">terpetakan</span>:<span className="chip warn">baru</span>}</td><td><button className="btn sm" onClick={()=>apply("upsert",x.key)}>{x.existing.length?"Perbarui":"Ambil"}</button></td></tr>)}
      </tbody></table></div>
    </>}
  </div>;
}
