import Sheet from './Sheet'
import CostMethod from './CostMethod'
import {matcher,accepts,category,groupOf} from './search'
import Find,{Hint} from './Find'
import Library from './Library'
import React,{useState,useEffect} from 'react'
import {Search,ArrowUpRight,FolderOpen,RefreshCw,FileSpreadsheet,FileText,ChevronLeft,ChevronRight,LockKeyhole,PenLine,Check,X,ExternalLink} from 'lucide-react'
import './pages.css'

const fmt=(n:number)=>n==null?'—':n.toLocaleString('id-ID',{maximumFractionDigits:4})
const money=(n:number)=>n==null?'—':'Rp'+n.toLocaleString('id-ID',{maximumFractionDigits:2})
const title=['','Volume & pemetaan','Harga & AHSP','Rencana anggaran','Jadwal & progres','Pusat dokumen','Daftar proyek','Integrasi Revit']
const sub=['','Telusuri sumber volume dan hubungan tiap pekerjaan dengan model.','Kelola harga dasar dan telusuri komponen analisis pekerjaan.','Periksa volume, harga satuan dan biaya pekerjaan per WBS.','Pantau distribusi volume dan capaian mingguan proyek.','Ekspor laporan dan periksa kesiapan data sebelum cetak.','Kelola identitas proyek aktif atau buka berkas proyek lainnya.','Periksa sumber model dan perbarui hasil pengukuran.']
const editor=[0,10,4,2,6,8,1,3]
const action=['','Pemetaan AHSP','Kelola harga','Edit RAB','Kelola jadwal','Atur cetak','Pengaturan proyek','Buka panel Revit']
const dataLabels:any={name:'Nama proyek',code:'Kode proyek',address:'Alamat pekerjaan',owner:'Pemilik',consultant:'Konsultan',contractor:'Kontraktor',reviewer:'Pemeriksa'}
function source(i:any){return i.override_qty!=null?'Koreksi':i.bars.length?'Pembesian':i.readings.length?(i.details.length?'Campuran':'Revit'):i.details.some((d:any)=>d.note.includes(' = '))?'Rumus':'Manual'}
export default function Pages({p,c,page,go,open,exportFile,sync,advanced,save}:any){
 const [tab,setTab]=useState(0),[search,setSearch]=useState(''),[group,setGroup]=useState(''),[used,setUsed]=useState(false)
 const [edit,setEdit]=useState<any>(null),[draft,setDraft]=useState<any>({}),[busy,setBusy]=useState(false)
 const [filters,F]=useState({});const reset=()=>{F({});setSearch('');setGroup('');setEdit(null);setUsed(false)}
 useEffect(()=>{reset();setTab(0);setDraft({...p})},[page,p])
 const items=p.items,rows=c.items,resources=p.resources,analyses=p.analyses
 const links=new Set(items.map((x:any)=>x.analysis).filter(Boolean))
 const readings=items.flatMap((i:any)=>i.readings.map((r:any)=>({...r,wbs:i.code,work:i.name})))
 const tabs:any={1:['Pekerjaan','Sumber Revit'],2:['Harga dasar','Analisis AHSP'],3:['Rincian biaya','Rekap kelompok'],4:['Jadwal pekerjaan','Progres mingguan'],5:['Ekspor','Pemeriksaan'],6:['Proyek aktif'],7:['Sumber Revit']}
 const meta=(a:string,b:any)=><div key={a}><span>{a}</span><strong title={String(b)}>{b}</strong></div>
 const info=(name:string,value:any)=><div key={name} className="ws-fact"><span>{name}</span><b>{value||'—'}</b></div>
 const adv=(idx:number,name:string)=><button key={idx} className="sbtn" onClick={()=>advanced(idx)}>{name}<ArrowUpRight size={14}/></button>
 const submit=async(next:any)=>{setBusy(true);try{const result=await save(next);if(result!==false)setEdit(null)}finally{setBusy(false)}}
 const commitRate=()=>{if(!/^[0-9]+([.,][0-9]+)?$/.test(edit.price.trim())||!Number.isFinite(Number(edit.price.replace(',','.')))){return}const next=p.resources.slice();next[edit.index]={...next[edit.index],price:Number(edit.price.replace(',','.')),source:edit.source.trim()};submit({...p,resources:next})}
 const pill=(txt:string,bad=false)=><span className={'ws-tag'+(bad?' warn':'')}>{txt}</span>
 const sums=new Map<string,any>()
 items.forEach((i:any,k:number)=>{const group=i.group||'Tanpa kelompok',g=sums.get(group)||{group,count:0,cost:0};g.count++;g.cost+=rows[k]?.amount||0;sums.set(group,g)})
 const columns=(headers:string[],values:any[],render:(v:any,i:number)=>any[],category?:string)=>{
   const byCode=new Map(resources.map(x=>[x.code,x]));const q=search.trim().toLowerCase(),isAh=page===2&&tab===1,match=matcher(q)
   const filtered=values.map((v,i)=>({v,i})).filter(({v})=>(!group||v[category!]===group)&&(!isAh||accepts(v,filters))&&(!q||match({...v,more:Object.values(v).filter(t=>typeof t==='string').join(' ')})||isAh&&filters.parts&&v.components.some(c=>byCode.has(c.code)&&match(byCode.get(c.code)))))
   const categories=category?[...new Set(values.map(v=>v[category]).filter(Boolean))]:[]
   return <><div className="ws-controls"><label className="ws-search"><Search size={15}/><input aria-label="Cari dalam tabel" placeholder="Cari kode atau uraian…" value={search} onChange={e=>{setSearch(e.target.value);}}/></label>
   {!isAh&&categories.length>0&&<select aria-label="Filter kelompok" value={group} onChange={e=>{setGroup(e.target.value);}}><option value="">Semua kelompok</option>{categories.map(k=><option key={k}>{k}</option>)}</select>}
   {page===2&&tab===1&&<label className="ws-check"><input type="checkbox" checked={used} onChange={e=>{F({});setUsed(e.target.checked);setGroup('')}}/> Hanya terpakai</label>}
   <small>{fmt(filtered.length)} baris</small></div>{isAh?<Find parts items={values} q={q} value={filters} onChange={(v,r)=>{F(v);if(r)setSearch('')}}/>:<Hint q={q}/>}<div className="ws-scroll"><Sheet><thead><tr>{headers.map(h=><th key={h} className={h.startsWith('#')?'num':''}>{h.replace(/^#/,'')}</th>)}</tr></thead><tbody>
   {filtered.map(({v,i})=><tr key={i}>{render(v,i).map((cell,k)=><td key={k} className={headers[k]?.startsWith('#')?'num':''}>{cell??'—'}</td>)}</tr>)}
   </tbody></Sheet></div>{!filtered.length&&<p className="ws-empty">{values.length?'Tidak ada hasil yang cocok.':'Belum ada data untuk bagian ini.'}</p>}
   </>
 }
 const line=(i:any)=><div className="ws-line">{i.name}<small>{i.group||i.location}</small></div>
 const getBody=()=>{
   if(page===7||(page===1&&tab===1))return columns(['WBS','Elemen / sumber','Level','Metode','#Terbaca','Sat.','Status'],readings,r=>[r.wbs,<div className="ws-line">{r.label||r.family||r.work}<small>{r.element_id}</small></div>,r.level,r.method,fmt(r.qty),r.unit,pill(r.stale?'Periksa':'Terhubung',r.stale)],'level')
   if(page===1)return columns(['WBS','Uraian pekerjaan','Sumber','Kode AHSP','#Volume','Sat.'],items,(i,k)=>[i.code,line(i),pill(source(i)),i.analysis||'Langsung',fmt(rows[k].qty),i.unit],'group')
   if(page===2&&tab===0)return columns(['Kode','Sumber daya','Jenis','Sat.','#Harga dasar','Sumber','Ubah'],resources,(r,k)=>[r.code,r.name,r.kind,r.unit,money(r.price),r.source,<button className="sbtn" disabled={p.rates_locked} aria-label={'Edit '+r.name} onClick={()=>setEdit({index:k,price:String(r.price),source:r.source})}>{p.rates_locked?<LockKeyhole size={13}/>:<PenLine size={13}/>}</button>],'kind')
   if(page===2)return columns(['Kode','Analisis harga satuan','Sat.','#Komponen','Pemakaian','Rincian'],used?analyses.filter((a:any)=>links.has(a.code)):analyses,a=>[a.code,line(a),a.unit,a.components.length,links.has(a.code)?pill('Terpakai'):'—',<button className="sbtn" onClick={()=>setEdit({analysis:a})}>Lihat<ChevronRight size={13}/></button>],'group')
   if(page===3&&tab===1)return columns(['Kelompok pekerjaan','#Item','#Bobot biaya langsung','#Jumlah'],Array.from(sums.values()),g=>[g.group,g.count,c.direct?fmt(100*g.cost/c.direct)+'%':'—',money(g.cost)])
   if(page===3)return columns(['WBS','Uraian pekerjaan','Sat.','#Volume','#Harga satuan','#Jumlah'],items,(i,k)=>[i.code,line(i),i.unit,fmt(rows[k].qty),money(rows[k].hsp),<b>{money(rows[k].amount)}</b>],'group')
   if(page===4&&tab===1)return columns(['Minggu','#Rencana kumulatif','#Aktual kumulatif','#Deviasi'],c.curve.map(([w,a,b]:any)=>({week:'Minggu '+w,a,b})),r=>[r.week,fmt(r.a)+'%',r.b==null?'—':fmt(r.b)+'%',r.b==null?'—':fmt(r.b-r.a)+' pp'])
   if(page===4){const n=items.reduce((m:number,i:any)=>Math.max(m,i.weekly.length),0);return columns(['WBS','Pekerjaan','Pendahulu','Sat.',...Array.from({length:n},(_,k)=>'#M'+(k+1))],items,i=>[i.code,line(i),i.predecessor||'—',i.unit,...Array.from({length:n},(_,k)=>i.weekly[k]?fmt(i.weekly[k]):'—')],'group')}
   if(page===5&&tab===1)return <div className="ws-pad">{[...c.issues,...p.warnings].map((v,k)=><p key={k} className="ws-issue">{v}</p>)}{!c.issues.length&&!p.warnings.length&&<p>Tidak ada catatan validasi.</p>}</div>
   if(page===5)return <div className="ws-pad">{[['xlsx','Buku kerja Excel','Semua lembar laporan dalam satu berkas.'],['pdf','Laporan PDF ringkas','Untuk cetak jilid, pilih dan urutkan dokumen di editor.' ],['ahsp','AHSP terpakai','Analisis yang terhubung ke pekerjaan dalam format PDF.']].map(([ext,label,desc])=><div className="ws-doc" key={ext}>{ext==='xlsx'?<FileSpreadsheet/>:<FileText/>}<div><h2>{label}</h2><small>{desc}</small></div><button className="sbtn" onClick={()=>exportFile(ext)}>Ekspor {ext.toUpperCase()}</button></div>)}<div className="ws-controls">{adv(8,'Pilih dan urutkan dokumen')}{adv(7,'Kebutuhan konstruksi')}{adv(12,'Kontrol 5D')}</div></div>
   return <form className="ws-pad ws-form" onSubmit={e=>{e.preventDefault();submit(draft)}}>{Object.keys(dataLabels).map(k=><label key={k}>{dataLabels[k]}<input required={k==='name'} value={draft[k]||''} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></label>)}<div className="ws-controls"><button className="sbtn orange" disabled={busy||!draft.name?.trim()||!Object.keys(dataLabels).some(k=>draft[k]!==p[k])}><Check size={14}/>Simpan perubahan</button><button type="button" className="sbtn" onClick={()=>advanced(9)}>Riwayat revisi</button></div></form>
 }
 return <div className="ws"><div className="overview-heading"><div><h1>{title[page]}</h1><p>{sub[page]}</p></div><div className="ws-actions">
 {page===6?<button className="sbtn" onClick={()=>open()}><FolderOpen size={14}/>Buka proyek</button>:page===1||page===7?<button className="sbtn" onClick={()=>sync()}><RefreshCw size={14}/>Sinkronkan</button>:<button className="sbtn" onClick={()=>go(0)}>Ringkasan</button>}
 <button className="sbtn orange" onClick={()=>advanced(page===2&&tab===1?5:editor[page])}>{page===2&&tab===1?'Edit AHSP':action[page]}<ExternalLink size={14}/></button></div></div>
 {page===2&&<CostMethod key={p.revision+":"+p.name} p={p} total={c.total} save={save}/> }
 <div className="ws-summary panel">{meta('Proyek aktif',p.name)}{page===2?<>{meta('Harga dasar',fmt(resources.length))}{meta('AHSP terpakai',fmt(links.size))}{meta('Harga',p.rates_locked?'Terkunci':'Dapat diedit')}</>:page===7||page===1?<>{meta('Baris pengukuran',fmt(readings.length))}{meta('Perlu diperiksa',fmt(readings.filter((r:any)=>r.stale).length))}{meta('Pekerjaan',fmt(items.length))}</>:<>{meta('Pekerjaan',fmt(items.length))}{meta('Biaya langsung',money(c.direct))}{meta('Total RAB',money(c.total))}</>}</div>
 {page===7&&<div className="ws-pad panel ws-model">{info('Model Revit',p.model)}{info('Lokasi model',p.model_path)}{info('Sinkronisasi terakhir',p.last_sync)}<div className="ws-actions">{adv(10,'Aturan pemetaan')}{adv(11,'Pembesian')}</div></div>}
 <section className="panel ws-content"><div className="ws-tabs">{tabs[page].map((label:string,i:number)=><button key={label} className={tab===i?'active':''} onClick={()=>{reset();setTab(i)}}>{label}{page===5&&i===1?' ('+(c.issues.length+p.warnings.length)+')':''}</button>)}{page===1&&adv(2,'Edit volume manual')}</div>{getBody()}</section>
 {edit?.supplement?<Library project={p} selected={edit.analysis} save={save} close={code=>{setEdit(null);if(code){setSearch(code);setUsed(false);setGroup('')}}}/>:edit&&<div className="ws-overlay" onClick={()=>!busy&&setEdit(null)}><div role="dialog" aria-modal="true" className="panel ws-pad ws-modal" onClick={e=>e.stopPropagation()}><div className="ws-actions"><h2>{edit.analysis?'Komponen AHSP':'Edit harga dasar'}</h2><button className="sbtn" aria-label="Tutup" disabled={busy} onClick={()=>setEdit(null)}><X size={15}/></button></div>
 {edit.analysis?<><p>{edit.analysis.code} · {edit.analysis.name}</p>{edit.analysis.components.map((v:any,i:number)=>{const r=resources.find((x:any)=>x.code===v.code);return <div key={i} className="ws-fact"><span>{v.code} · {r?.name||'Belum dipetakan'}</span><b>{fmt(v.coef)}{v.divisor>0&&v.divisor!==1?' ÷ '+fmt(v.divisor):''} × {money(r?.price)}</b></div>})}{info('Biaya umum dan keuntungan',fmt(edit.analysis.overhead)+'%'+(p.overhead||p.profit?' (nonaktif)':''))}<button disabled={p.rates_locked} className="sbtn orange" onClick={()=>setEdit({...edit,supplement:true})}>Buat suplemen</button>{adv(5,'Edit koefisien')}</>:<form onSubmit={e=>{e.preventDefault();commitRate()}}><p>{resources[edit.index].name} · per {resources[edit.index].unit}</p><label>Harga dasar (Rp)<input autoFocus inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" required value={edit.price} onChange={e=>setEdit({...edit,price:e.target.value})}/></label><label>Sumber harga<input required value={edit.source} onChange={e=>setEdit({...edit,source:e.target.value})}/></label><button className="sbtn orange" disabled={busy||!edit.source.trim()||!/^\d+([,.]\d+)?$/.test(edit.price)||!(Number(edit.price.replace(',','.'))>0)||!Number.isFinite(Number(edit.price.replace(',','.')))}>Simpan dan hitung ulang</button></form>}</div></div>}
 </div>
}


