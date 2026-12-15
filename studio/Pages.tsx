import Sheet from './Sheet'
import BoqRab from './BoqRab'
import RabWorkspace from './RabWorkspace'
import {createRabHistory} from './RabEdit'
import {rabLoadUiState,rabSaveUiState} from './RabStorage'
import CostMethod from './CostMethod'
import {matcher,accepts,category,groupOf} from './search'
import Find,{Hint} from './Find'
import Library from './Library'
import {invoke} from '@tauri-apps/api/core'
import {nilaiUangIsian,formatRupiah,formatSelisihRupiah,siapSimpanHarga} from './money'
import {halamanPaging} from './WbsModel'
import {priceHealth,pekerjaanTerdampakHarga,cacheFilterRab,kunciProyekFilter,tujuanEditRab} from './priceHealth'
import React,{useState,useEffect,useMemo,useRef} from 'react'
import {Search,ArrowUpRight,FolderOpen,RefreshCw,FileSpreadsheet,FileText,ChevronLeft,ChevronRight,LockKeyhole,PenLine,Check,X,ExternalLink} from 'lucide-react'
import './pages.css'

const fmt=(n:number)=>n==null?'—':n.toLocaleString('id-ID',{maximumFractionDigits:4})
const money=(n:number)=>formatRupiah(n)
const title=['','Volume & pemetaan','Harga & AHSP','Rencana anggaran','Jadwal & progres','Pusat dokumen','Daftar proyek','Integrasi Revit']
const sub=['','Telusuri sumber volume dan hubungan tiap pekerjaan dengan model.','Kelola harga dasar dan telusuri komponen analisis pekerjaan.','Periksa volume, harga satuan dan biaya pekerjaan per WBS.','Pantau distribusi volume dan capaian mingguan proyek.','Ekspor laporan dan periksa kesiapan data sebelum cetak.','Kelola identitas proyek aktif atau buka berkas proyek lainnya.','Periksa sumber model dan perbarui hasil pengukuran.']
const editor=[0,10,4,2,6,8,1,3]
const action=['','Pemetaan AHSP','Kelola harga','Edit RAB','Kelola jadwal','Atur cetak','Pengaturan proyek','Buka panel Revit']
const dataLabels:any={name:'Nama proyek',code:'Kode proyek',address:'Alamat pekerjaan',owner:'Pemilik',consultant:'Konsultan',contractor:'Kontraktor',reviewer:'Pemeriksa'}
function source(i:any){return i.override_qty!=null?'Koreksi':i.bars.length?'Pembesian':i.readings.length?(i.details.length?'Campuran':'Revit'):i.details.some((d:any)=>d.note.includes(' = '))?'Rumus':'Manual'}
export default function Pages({p,c,page,go,open,exportFile,sync,advanced,save,route,session,file}:any){
 const [tab,setTab]=useState(0),[search,setSearch]=useState(''),[group,setGroup]=useState(''),[used,setUsed]=useState(false)
 const [edit,setEdit]=useState<any>(null),[draft,setDraft]=useState<any>({}),[busy,setBusy]=useState(false)
 const [masalah,setMasalah]=useState(''),[hanyaMasalah,setHanyaMasalah]=useState(false)
 const [previewHarga,setPreviewHarga]=useState<any>(null),[previewError,setPreviewError]=useState(''),[konfirmasiHarga,setKonfirmasiHarga]=useState(false)
 const [fokusId,setFokusId]=useState(''),[tolakTutup,setTolakTutup]=useState(false)
 const [halRab,setHalRab]=useState(1)
 const [rabMode,setRabMode]=useState(()=>rabLoadUiState().mode)
 const rabHistoryRef=useRef(createRabHistory())
 const gulirRab=useRef(0),fokusHalRef=useRef('')
 const [filters,F]=useState({});const reset=()=>{F({});setSearch('');setGroup('');setEdit(null);setUsed(false);setMasalah('');setHanyaMasalah(false);setHalRab(1)}
 useEffect(()=>{reset();setTab(0);setDraft({...p});
  // Pulihkan filter RAB proyek ini dari cache memori (kembali sesudah edit/batal), tanpa bocor lintas proyek.
  if(page===3){const c=cacheFilterRab.pulihkan(kunciProyekFilter(p));if(c){setSearch(c.search);setGroup(c.group);setTab(c.tab||0);setUsed(c.used);setMasalah(c.masalah);setHanyaMasalah(c.hanyaMasalah);if(c.itemId)setFokusId(c.itemId);gulirRab.current=c.gulir||0}}
 },[page,p])
 // Route dari A3 (opsional, default kosong): terapkan sekali per tujuan baru agar filter/tab tujuan tidak tertimpa reset.
 const routeKey=route?JSON.stringify(route):''
 const routeDiterapkan=useRef('')
 useEffect(()=>{
  if(!routeKey||routeDiterapkan.current===routeKey)return
  routeDiterapkan.current=routeKey
  const r=JSON.parse(routeKey)
  if(typeof r.tab==='number'&&tabs[page]?.[r.tab])setTab(r.tab)
  if(typeof r.search==='string')setSearch(r.search)
  if(typeof r.group==='string')setGroup(r.group)
  if(typeof r.itemId==='string')setFokusId(r.itemId)
 },[routeKey,page])
 useEffect(()=>{ // sorot + gulir ke baris RAB tujuan (route atau cache) setelah kembali dari editor
  if(page!==3)return
  const target=route?.itemId||fokusId
  fokusHalRef.current=target||''
  const t=setTimeout(()=>{
   const el=target?document.querySelector(`[data-item-id="${target}"]`):null
   if(el){el.scrollIntoView({block:'center'});return}
   const sc=document.querySelector('.ws-scroll');if(sc&&gulirRab.current)sc.scrollTop=gulirRab.current
  },60)
  return ()=>clearTimeout(t)
 },[page,route?.itemId,fokusId])
 useEffect(()=>{ // simpan filter RAB terkini ke cache ber-kunci proyek setiap berubah
  if(page!==3)return
  cacheFilterRab.simpan(kunciProyekFilter(p),{search,group,tab,used,masalah,hanyaMasalah,itemId:route?.itemId||fokusId,gulir:gulirRab.current})
 },[page,p,search,group,tab,used,masalah,hanyaMasalah,route?.itemId,fokusId])
 const items=p.items,rows=c.items,resources=p.resources,analyses=p.analyses
 const links=new Set(items.map((x:any)=>x.analysis).filter(Boolean))
 const sehat=useMemo(()=>priceHealth(resources,analyses),[resources,analyses])
 const sehatPakai=useMemo(()=>priceHealth(resources,analyses.filter((a:any)=>links.has(a.code))),[resources,analyses,items])
 const kodeMasalah=new Set(sehat.masalahSumberDaya.map(m=>m.code))
 const readings=items.flatMap((i:any)=>i.readings.map((r:any)=>({...r,wbs:i.code,work:i.name})))
 const tabs:any={1:['Pekerjaan','Sumber Revit'],2:['Harga dasar','Analisis AHSP'],3:['Rincian biaya','Rekap kelompok'],4:['Jadwal pekerjaan','Progres mingguan'],5:['Ekspor','Pemeriksaan'],6:['Proyek aktif'],7:['Sumber Revit']}
 const meta=(a:string,b:any)=><div key={a}><span>{a}</span><strong title={String(b)}>{b}</strong></div>
 const info=(name:string,value:any)=><div key={name} className="ws-fact"><span>{name}</span><b>{value||'—'}</b></div>
 const adv=(idx:number,name:string,r?:any)=><button key={idx} className="sbtn" onClick={()=>advanced(idx,r)}>{name}<ArrowUpRight size={14}/></button>
 const submit=async(next:any)=>{setBusy(true);try{const result=await save(next);if(result!==false)setEdit(null)}finally{setBusy(false)}}
 // Edit harga dasar: teks dibaca ketat (140.000 = Rp140.000), dampak dipratinjau resmi via cost_preview sebelum konfirmasi.
 const bukaEditHarga=(k:number)=>{const r=resources[k];setPreviewHarga(null);setPreviewError('');setKonfirmasiHarga(false);setTolakTutup(false);setEdit({index:k,price:String(r.price),source:r.source,hargaAwal:r.price,sumberAwal:r.source,hargaDiubah:false})}
 const hargaBaru=edit&&!edit.analysis?nilaiUangIsian(edit.price,edit.hargaAwal,edit.hargaDiubah):null
 const previewKunci=edit&&!edit.analysis&&hargaBaru!==null?`${edit.index}|${hargaBaru}|${edit.source.trim()}|${p.revision}`:''
 const dampakHarga=edit&&!edit.analysis?pekerjaanTerdampakHarga(analyses,items,resources[edit.index]?.code??''): {kodeAnalisis:[],jumlahPekerjaan:0,kodePekerjaan:[]}
 useEffect(()=>{
  if(!previewKunci){setPreviewHarga(null);setPreviewError('');return}
  let live=true
  setPreviewHarga(null);setPreviewError('');setKonfirmasiHarga(false)
  const target=resources[edit.index]
  const nextRes=resources.slice();nextRes[edit.index]={...target,price:hargaBaru,source:edit.source.trim()}
  const timer=setTimeout(()=>{
   invoke('cost_preview',{p:{...p,resources:nextRes}}).then((amount:any)=>{if(live&&typeof amount==='number')setPreviewHarga({amount,kunci:previewKunci})}).catch((e:any)=>{if(live)setPreviewError(String(e))})
  },220)
  return ()=>{live=false;clearTimeout(timer)}
 },[previewKunci])
 const pratinjauSiap=!!previewHarga&&previewHarga.kunci===previewKunci&&!previewError
 const bolehSimpanHarga=siapSimpanHarga({harga:hargaBaru,sumber:edit?.source??'',terkunci:!!p.rates_locked,pratinjauSiap})&&!busy
 const commitRate=()=>{if(!bolehSimpanHarga||hargaBaru===null)return;const next=p.resources.slice();next[edit.index]={...next[edit.index],price:hargaBaru,source:edit.source.trim()};submit({...p,resources:next})}
 const lompatHsd=(code:string)=>{setEdit(null);setTab(0);setSearch(code);setGroup('');F({});setMasalah('');setHanyaMasalah(false)}
 const hargaModalDirty=!!edit&&!edit.analysis&&(edit.hargaDiubah||edit.source!==edit.sumberAwal)
 const mintaTutupHarga=()=>{if(busy)return;if(hargaModalDirty){setTolakTutup(true);return}setEdit(null)}
 const pill=(txt:string,bad=false)=><span className={'ws-tag'+(bad?' warn':'')}>{txt}</span>
 const sums=new Map<string,any>()
 items.forEach((i:any,k:number)=>{const group=i.group||'Tanpa kelompok',g=sums.get(group)||{group,count:0,cost:0};g.count++;g.cost+=rows[k]?.amount||0;sums.set(group,g)})
 const columns=(headers:string[],values:any[],render:(v:any,i:number)=>any[],category?:string)=>{
   const byCode=new Map(resources.map(x=>[x.code,x]));const q=search.trim().toLowerCase(),isAh=page===2&&tab===1,match=matcher(q)
   const filtered=values.map((v,i)=>({v,i})).filter(({v})=>(!group||v[category!]===group)&&(!isAh||accepts(v,filters))&&(!isAh||!masalah||sehat.byKodeAnalisis.get(v.code)?.status===masalah)&&(!(page===2&&tab===0)||!hanyaMasalah||kodeMasalah.has(v.code))&&(!q||match({...v,more:Object.values(v).filter(t=>typeof t==='string').join(' ')})||isAh&&filters.parts&&v.components.some(c=>byCode.has(c.code)&&match(byCode.get(c.code)))))
   // Paging RAB: render hanya 100 baris per halaman (total tetap dari seluruh filtered).
   const PER_RAB=100
   let halEfektif=Math.min(Math.max(1,halRab),Math.max(1,Math.ceil(filtered.length/PER_RAB))),totalHalRab=Math.max(1,Math.ceil(filtered.length/PER_RAB)),visible=filtered
   if(page===3){
     const target=route?.itemId||fokusId
     const fi=target?filtered.findIndex(({v}:any)=>v?.id===target):-1
     const pakaiFokus=fi>=0&&fokusHalRef.current!==target
     const pg=halamanPaging(filtered.length,PER_RAB,halRab,pakaiFokus?fi:-1)
     halEfektif=pg.page;totalHalRab=pg.totalPages;visible=filtered.slice(pg.start,pg.end)
   }
   const categories=category?[...new Set(values.map(v=>v[category]).filter(Boolean))]:[]
   return <><div className="ws-controls"><label className="ws-search"><Search size={15}/><input aria-label="Cari dalam tabel" placeholder="Cari kode atau uraian…" value={search} onChange={e=>{setSearch(e.target.value);setHalRab(1)}}/></label>
   {!isAh&&categories.length>0&&<select aria-label="Filter kelompok" value={group} onChange={e=>{setGroup(e.target.value);setHalRab(1)}}><option value="">Semua kelompok</option>{categories.map(k=><option key={k}>{k}</option>)}</select>}
   {page===2&&tab===1&&<label className="ws-check"><input type="checkbox" checked={used} onChange={e=>{F({});setUsed(e.target.checked);setGroup('')}}/> Hanya terpakai</label>}
   {page===2&&tab===1&&<select aria-label="Filter masalah harga" value={masalah} onChange={e=>setMasalah(e.target.value)}><option value="">Semua status harga</option><option value="parsial">Parsial — campuran nol</option><option value="nol">Semua komponen aktif nol</option><option value="bermasalah">Bermasalah</option><option value="lengkap">Lengkap</option></select>}
   {page===2&&tab===0&&<label className="ws-check"><input type="checkbox" checked={hanyaMasalah} onChange={e=>setHanyaMasalah(e.target.checked)}/> Hanya bermasalah</label>}
   <small>{fmt(filtered.length)} baris</small></div>{page===2&&<p>{tab===0?`${sehat.total.sumberDayaNol} HSD berharga nol dari ${sehat.totalSumberDaya}; ${sehat.total.sumberDayaSumberKosong} sumber kosong.`:`Kelengkapan AHSP proyek: ${sehatPakai.total.analisisParsial} parsial · ${sehatPakai.total.analisisNol} harga nol · ${sehatPakai.total.analisisBermasalah} bermasalah dari ${sehatPakai.totalAnalisis} AHSP terpakai.`}</p>}{isAh?<Find parts items={values} q={q} value={filters} onChange={(v,r)=>{F(v);if(r)setSearch('')}}/>:<Hint q={q}/>}<div className="ws-scroll" onScroll={e=>{if(page===3){gulirRab.current=e.currentTarget.scrollTop;cacheFilterRab.simpan(kunciProyekFilter(p),{search,group,tab,used,masalah,hanyaMasalah,itemId:route?.itemId||fokusId,gulir:gulirRab.current})}}}><Sheet><thead><tr>{headers.map(h=><th key={h} className={h.startsWith('#')?'num':''}>{h.replace(/^#/,'')}</th>)}</tr></thead><tbody>
   {visible.map(({v,i})=><tr key={i} {...(page===3&&v?.id?{'data-item-id':v.id,className:(route?.itemId||fokusId)===v.id?'route-target':undefined}:{})}>{render(v,i).map((cell,k)=><td key={k} className={headers[k]?.startsWith('#')?'num':''}>{cell??'—'}</td>)}</tr>)}
   </tbody></Sheet></div>{page===3&&filtered.length>PER_RAB&&<div className="ws-controls"><button className="sbtn" disabled={halEfektif<=1} onClick={()=>setHalRab(halEfektif-1)}>Sebelumnya</button><span>Hal {halEfektif} dari {totalHalRab} · {PER_RAB} per halaman</span><button className="sbtn" disabled={halEfektif>=totalHalRab} onClick={()=>setHalRab(halEfektif+1)}>Berikutnya</button></div>}{!filtered.length&&<p className="ws-empty">{values.length?'Tidak ada hasil yang cocok.':'Belum ada data untuk bagian ini.'}</p>}
   </>
 }
 const line=(i:any)=><div className="ws-line">{i.name}<small>{i.group||i.location}</small></div>
 const getBody=()=>{
   if(page===7||(page===1&&tab===1))return columns(['WBS','Elemen / sumber','Level','Metode','#Terbaca','Sat.','Status'],readings,r=>[r.wbs,<div className="ws-line">{r.label||r.family||r.work}<small>{r.element_id}</small></div>,r.level,r.method,fmt(r.qty),r.unit,pill(r.stale?'Periksa':'Terhubung',r.stale)],'level')
   if(page===1)return columns(['WBS','Uraian pekerjaan','Sumber','Kode AHSP','#Volume','Sat.'],items,(i,k)=>[i.code,line(i),pill(source(i)),i.analysis||'Langsung',fmt(rows[k].qty),i.unit],'group')
   if(page===2&&tab===0)return columns(['Kode','Sumber daya','Jenis','Sat.','#Harga dasar','Sumber','Ubah'],resources,(r,k)=>[r.code,r.name,r.kind,r.unit,r.price===0?<>{money(r.price)}<small className="matchgroup"> nol — belum terverifikasi</small></>:money(r.price),r.source||<small className="matchgroup">sumber kosong</small>,<button className="sbtn" disabled={p.rates_locked} aria-label={'Edit '+r.name} onClick={()=>bukaEditHarga(k)}>{p.rates_locked?<LockKeyhole size={13}/>:<PenLine size={13}/>}</button>],'kind')
   if(page===2)return columns(['Kode','Analisis harga satuan','Sat.','#Komponen','Pemakaian','Rincian'],used?analyses.filter((a:any)=>links.has(a.code)):analyses,a=>[a.code,line(a),a.unit,<>{a.components.length}{(()=>{const h=sehat.byKodeAnalisis.get(a.code);return h&&h.status!=='lengkap'?<small className="matchgroup"> {h.status==='parsial'?'parsial':h.status==='nol'?'semua nol':'bermasalah'} · {h.komponenHargaNol} nol{h.kodeHargaNol.length?': '+h.kodeHargaNol.join(', '):''}</small>:null})()}</>,links.has(a.code)?pill('Terpakai'):'—',<button className="sbtn" onClick={()=>setEdit({analysis:a})}>Lihat<ChevronRight size={13}/></button>],'group')
   if(page===3&&tab===1)return columns(['Kelompok pekerjaan','#Item','#Bobot biaya langsung','#Jumlah'],Array.from(sums.values()),g=>[g.group,g.count,c.direct?fmt(100*g.cost/c.direct)+'%':'—',money(g.cost)])
    if(page===3)return rabMode==='utama'?<RabWorkspace project={p} computed={c} session={session||null} targetId={route?.itemId||fokusId} focusRef={{token:route?.focusId||'',seq:route?.focusSeq||0}} modelId={p.model||''} projectKey={file||undefined} onOpenLegacy={(pg:number,rt?:any)=>go(pg,rt||{})} onAdvanced={(idx:number,rt?:any)=>advanced(idx,rt)} onSave={save} onExport={exportFile} history={rabHistoryRef.current} onModeLama={()=>{setRabMode('lama');rabSaveUiState({...rabLoadUiState(),mode:'lama'})}} />:<><BoqRab items={items} rows={rows} analyses={analyses} resources={resources} search={search} setSearch={(v:string)=>{setSearch(v);setHalRab(1)}} group={group} setGroup={(v:string)=>{setGroup(v);setHalRab(1)}} halRab={halRab} setHalRab={setHalRab} targetId={route?.itemId||fokusId} focusRef={{token:route?.focusId||'',seq:route?.focusSeq||0}} modelId={p.model||''} project={p} labelSumber={source} onEdit={(i:any)=>advanced(tujuanEditRab(i)==='pembesian'?11:2,{itemId:i.id,kembali:'rab'})} onVolume={(i:any)=>go(1,{itemId:i.id})} onGulir={(y:number)=>{gulirRab.current=y;cacheFilterRab.simpan(kunciProyekFilter(p),{search,group,tab,used,masalah,hanyaMasalah,itemId:route?.itemId||fokusId,gulir:y})}} /><div className="ws-controls">{adv(12,'Kontrol 5D')}<small>Selisih terhadap baseline dan penyebab perubahan harga tampil di Kontrol 5D.</small></div></>
   if(page===4&&tab===1){const b=p.baselines?.at(-1);return <><p className="ws-pad">{b?<>Baseline aktif: <b>{b.name}</b>{b.date?' · '+b.date:''}</>:'Belum ada baseline aktif.'} Deviasi memakai <b>pp</b> (poin persentase): selisih persen kumulatif aktual terhadap rencana.</p>{columns(['Minggu','#Rencana kumulatif','#Aktual kumulatif','#Deviasi'],c.curve.map(([w,a,b]:any)=>({week:'Minggu '+w,a,b})),r=>[r.week,fmt(r.a)+'%',r.b==null?'—':fmt(r.b)+'%',r.b==null?'—':fmt(r.b-r.a)+' pp'])}</>}
   if(page===4){const n=items.reduce((m:number,i:any)=>Math.max(m,i.weekly.length),0);return columns(['WBS','Pekerjaan','Pendahulu','Sat.',...Array.from({length:n},(_,k)=>'#M'+(k+1))],items,i=>[i.code,line(i),i.predecessor||'—',i.unit,...Array.from({length:n},(_,k)=>i.weekly[k]?fmt(i.weekly[k]):'—')],'group')}
   if(page===5&&tab===1)return <div className="ws-pad"><h2>{c.issues.length+p.warnings.length} temuan pemeriksaan</h2><h3>Kesehatan harga pekerjaan terpakai</h3><p>{sehatPakai.total.analisisParsial} AHSP parsial · {sehatPakai.total.analisisNol} harga nol · {sehatPakai.total.analisisBermasalah} bermasalah dari {sehatPakai.totalAnalisis} AHSP terpakai. Hanya AHSP yang dipakai proyek yang diperiksa di sini — HSD nol pada master yang tidak dipakai tidak memblokir proyek valid.</p>{sehatPakai.kesehatanAnalisis.filter(h=>h.status!=='lengkap').slice(0,20).map(h=><div className="ws-line" key={h.code}><span><b>{h.code}</b> · {h.nama}<small>{h.pesan.join(' ')}</small></span><span className="ws-actions"><button className="sbtn" onClick={()=>go(2,{tab:1,search:h.code})}>Harga &amp; AHSP</button>{h.kodeHargaNol[0]&&<button className="sbtn" onClick={()=>go(2,{tab:0,search:h.kodeHargaNol[0]})}>HSD {h.kodeHargaNol[0]}</button>}</span></div>)}{sehatPakai.kesehatanAnalisis.filter(h=>h.status!=='lengkap').length>20&&<p>…dan {fmt(sehatPakai.kesehatanAnalisis.filter(h=>h.status!=='lengkap').length-20)} AHSP bermasalah lain — saring di Harga &amp; AHSP.</p>}<h3>Temuan mesin ({c.issues.length})</h3>{c.issues.map((v,k)=><p key={'i'+k} className="ws-issue">{v}</p>)}<h3>Peringatan proyek ({p.warnings.length})</h3>{p.warnings.map((v,k)=><p key={'w'+k} className="ws-issue">{v}</p>)}{!c.issues.length&&!p.warnings.length&&<p>Tidak ada catatan validasi dari mesin; kesehatan harga di atas tetap berlaku.</p>}<div className="ws-controls">{adv(12,'Kontrol 5D')}</div></div>
   if(page===5)return <div className="ws-pad">{[['xlsx','Buku kerja Excel','Semua lembar laporan dalam satu berkas.'],['pdf','Laporan PDF ringkas','Untuk cetak jilid, pilih dan urutkan dokumen di editor.' ],['ahsp','AHSP terpakai','Analisis yang terhubung ke pekerjaan dalam format PDF.']].map(([ext,label,desc])=><div className="ws-doc" key={ext}>{ext==='xlsx'?<FileSpreadsheet/>:<FileText/>}<div><h2>{label}</h2><small>{desc}</small></div><button className="sbtn" onClick={()=>exportFile(ext)}>Ekspor {ext.toUpperCase()}</button></div>)}<div className="ws-controls">{adv(8,'Pilih dan urutkan dokumen')}{adv(7,'Kebutuhan konstruksi')}{adv(12,'Kontrol 5D')}</div></div>
   return <form className="ws-pad ws-form" onSubmit={e=>{e.preventDefault();submit(draft)}}>{Object.keys(dataLabels).map(k=><label key={k}>{dataLabels[k]}<input required={k==='name'} value={draft[k]||''} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></label>)}<div className="ws-controls"><button className="sbtn orange" disabled={busy||!draft.name?.trim()||!Object.keys(dataLabels).some(k=>draft[k]!==p[k])}><Check size={14}/>Simpan perubahan</button><button type="button" className="sbtn" onClick={()=>advanced(9)}>Riwayat revisi</button></div></form>
 }
 return <div className={page===3&&rabMode==='utama'?'ws rab13-utama':'ws'}><div className="overview-heading"><div><h1>{title[page]}</h1><p>{sub[page]}</p></div><div className="ws-actions">
 {page===6?<button className="sbtn" onClick={()=>open()}><FolderOpen size={14}/>Buka proyek</button>:page===1||page===7?<button className="sbtn" onClick={()=>sync()}><RefreshCw size={14}/>Sinkronkan</button>:<button className="sbtn" onClick={()=>go(0)}>Ringkasan</button>}
 {page===3&&rabMode==='lama'&&<button type="button" className="sbtn" data-action="mode-utama" title="Kembali ke mode utama satu layar (tersimpan untuk sesi berikutnya)" onClick={()=>{setRabMode('utama');rabSaveUiState({...rabLoadUiState(),mode:'utama'})}}>Mode utama</button>}
 <button className="sbtn orange" onClick={()=>advanced(page===2&&tab===1?5:editor[page])}>{page===2&&tab===1?'Edit AHSP':action[page]}<ExternalLink size={14}/></button></div></div>
 {page===2&&<CostMethod key={p.revision+":"+p.name} p={p} total={c.total} save={save}/> }
 <div className="ws-summary panel">{meta('Proyek aktif',p.name)}{page===2?<>{meta('Harga dasar',fmt(resources.length))}{meta('AHSP terpakai',fmt(links.size))}{meta('AHSP parsial/nol terpakai',fmt(sehatPakai.total.analisisParsial+sehatPakai.total.analisisNol))}{meta('Harga',p.rates_locked?'Terkunci':'Dapat diedit')}</>:page===7||page===1?<>{meta('Baris pengukuran',fmt(readings.length))}{meta('Perlu diperiksa',fmt(readings.filter((r:any)=>r.stale).length))}{meta('Pekerjaan',fmt(items.length))}</>:<>{meta('Pekerjaan',fmt(items.length))}{meta('Biaya langsung',money(c.direct))}{meta('Total RAB',money(c.total))}</>}</div>
 {page===7&&<div className="ws-pad panel ws-model">{info('Model Revit',p.model)}{info('Lokasi model',p.model_path)}{info('Sinkronisasi terakhir',p.last_sync)}<div className="ws-actions">{adv(10,'Aturan pemetaan')}{adv(11,'Pembesian')}</div></div>}
 <section className="panel ws-content"><div className="ws-tabs">{tabs[page].map((label:string,i:number)=><button key={label} className={tab===i?'active':''} onClick={()=>{reset();setTab(i)}}>{label}{page===5&&i===1?' ('+(c.issues.length+p.warnings.length)+')':''}</button>)}{page===1&&adv(2,'Edit volume manual')}</div>{getBody()}</section>
 {edit?.supplement?<Library project={p} selected={edit.analysis} save={save} close={code=>{setEdit(null);if(code){setSearch(code);setUsed(false);setGroup('')}}}/>:edit&&<div className="ws-overlay" onClick={mintaTutupHarga}><div role="dialog" aria-modal="true" className="panel ws-pad ws-modal" {...(!edit.analysis&&hargaModalDirty?{'data-tr-dirty':'true'}:{})} onClick={e=>e.stopPropagation()}><div className="ws-actions"><h2>{edit.analysis?'Komponen AHSP':'Edit harga dasar'}</h2><button className="sbtn" aria-label="Tutup" disabled={busy} onClick={mintaTutupHarga}><X size={15}/></button></div>{tolakTutup&&hargaModalDirty&&<p role="alert">Perubahan harga belum disimpan. <button type="button" className="sbtn" onClick={()=>setEdit(null)}>Buang perubahan</button> <button type="button" className="sbtn" onClick={()=>setTolakTutup(false)}>Tetap mengedit</button></p>}
 {edit.analysis?<><p>{edit.analysis.code} · {edit.analysis.name}</p>{edit.analysis.components.map((v:any,i:number)=>{const r=resources.find((x:any)=>x.code===v.code);return <div key={i} className="ws-fact"><span>{v.code} · {r?.name||'Belum dipetakan'}</span><b>{fmt(v.coef)}{v.divisor>0&&v.divisor!==1?' ÷ '+fmt(v.divisor):''} × {money(r?.price)}{r&&r.price===0?' · harga nol':''}</b></div>})}{info('Biaya umum dan keuntungan',fmt(edit.analysis.overhead)+'%'+(p.overhead||p.profit?' (nonaktif)':''))}{(()=>{const h=sehat.byKodeAnalisis.get(edit.analysis.code);return h?<div><p>Status harga: <b>{h.status}</b></p>{h.pesan.map((m,k)=><p key={k} className="ws-issue">{m}</p>)}{(h.kodeHargaNol.length>0||h.kodeHilang.length>0)&&<div className="ws-actions">{[...h.kodeHargaNol,...h.kodeHilang].map(code=><button key={code} className="sbtn" onClick={()=>lompatHsd(code)}>HSD {code}</button>)}</div>}</div>:null})()}<button disabled={p.rates_locked} className="sbtn orange" onClick={()=>setEdit({...edit,supplement:true})}>Buat suplemen</button>{adv(5,'Edit koefisien',{analysisCode:edit.analysis.code})}</>:<form onSubmit={e=>{e.preventDefault();if(konfirmasiHarga)commitRate();else if(bolehSimpanHarga)setKonfirmasiHarga(true)}}><p>{resources[edit.index].name} · per {resources[edit.index].unit}</p><p>Harga lama: <b>{formatRupiah(edit.hargaAwal)}</b>{hargaBaru!==null&&<> · Harga baru: <b>{formatRupiah(hargaBaru)}</b></>}</p><label>Harga dasar (Rp)<input autoFocus inputMode="decimal" value={edit.price} onChange={e=>{setEdit({...edit,price:e.target.value,hargaDiubah:true});setKonfirmasiHarga(false)}}/><small>{edit.price===''?'Contoh: 140.000 = Rp140.000; sen dengan koma, mis. 1.234.567,89':hargaBaru!==null?'Terbaca: '+formatRupiah(hargaBaru)+(hargaBaru===0?' — harga nol: HSD aktif akan ditandai belum terverifikasi':''):'Format uang tidak valid. Gunakan 140.000 atau 140000,50 — titik adalah pemisah ribuan.'}</small></label><label>Sumber harga<input required value={edit.source} onChange={e=>{setEdit({...edit,source:e.target.value});setKonfirmasiHarga(false)}}/></label><div className="ws-fact"><span>Pekerjaan terdampak</span><b>{dampakHarga.jumlahPekerjaan} pekerjaan · {dampakHarga.kodeAnalisis.length} AHSP{dampakHarga.kodePekerjaan.length?' ('+dampakHarga.kodePekerjaan.join(', ')+')':''}</b></div><div className="ws-fact"><span>Total sebelum</span><b>{money(c.total)}</b></div><div className="ws-fact"><span>Total setelah</span><b>{pratinjauSiap?money(previewHarga.amount):previewError?'Pratinjau gagal':'Menghitung…'}</b></div>{pratinjauSiap&&<div className="ws-fact"><span>Selisih</span><b>{formatSelisihRupiah(previewHarga.amount-(c.total||0))}</b></div>}{previewError&&<p role="alert">Pratinjau tidak tersedia: {previewError} — simpan dinonaktifkan sampai pratinjau berhasil.</p>}{hargaBaru===0&&<p role="alert">Harga nol akan disimpan sebagai HSD aktif berharga nol dan ditandai di daftar harga.</p>}{konfirmasiHarga&&pratinjauSiap&&<p>Simpan harga {formatRupiah(hargaBaru)} dan hitung ulang total menjadi {money(previewHarga.amount)}?</p>}<div className="ws-actions"><button type="button" className="sbtn" disabled={busy} onClick={()=>setEdit(null)}>Batal</button>{!konfirmasiHarga?<button className="sbtn orange" disabled={!bolehSimpanHarga}>Periksa dampak lalu simpan</button>:<><button className="sbtn orange" disabled={!bolehSimpanHarga||busy}>Ya, simpan dan hitung ulang</button><button type="button" className="sbtn" disabled={busy} onClick={()=>setKonfirmasiHarga(false)}>Kembali</button></>}</div></form>}</div></div>}
 </div>
}


