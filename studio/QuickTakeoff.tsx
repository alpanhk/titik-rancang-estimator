import RevitSchedule from './RevitSchedule'
import RuleDesk from './RuleDesk.tsx'
import {gabungPilihanAturan} from './RuleDesk.ts'
import React,{useState,useEffect,useMemo,useRef} from 'react'
import {invoke} from '@tauri-apps/api/core'
import {RefreshCw,FolderOpen,Check,ChevronLeft,ChevronRight,ArrowUpRight,Ruler} from 'lucide-react'
import {formatRupiah,formatSelisihRupiah} from './money'
import {saringGrup,daftarNilaiGrup,bangunChoices,ringkasPilihan,grupAmanUtama,idPilihanOtomatis,jumlahTersembunyi,halamanGrup,labelMetode,pratinjauSama,saranMemori,simpanMemori,bacaMemori,storageMemori,unitKompatibel,sumberPadanan,saranTeratas,cariPadanan,FILTER_KOSONG,kuantitasPilihan,terapkanPilihanJadwalLama,terapkanSubsetJadwal} from './quickState'
import './quick.css'

const fmtQty=(n:any)=>Number.isFinite(n)?Number(n).toLocaleString('id-ID',{maximumFractionDigits:4}):'—'
const PER_HALAMAN=12
function kataPadanan(g:any){
 const nama=[g.typeName,g.material,...(g.layers||[])].join(' ').toLowerCase()
 const terms:string[]=[]
 if(/keramik/.test(nama)&&['Dinding','Lantai'].includes(g.category))terms.push(g.category+' keramik uk.')
 if(/batu bata|bata merah/.test(nama))terms.push('dinding bata merah')
 if(/plaster|plester/.test(nama))terms.push('plesteran')
 if(/acian/.test(nama))terms.push('acian')
 if(/ppr|pvc/.test(nama))terms.push('pipa '+(nama.includes('ppr')?'PPR':'PVC'))
 if(/kaca|glass|tempered/.test(nama))terms.push('kaca tempered')
 if(/batu alam/.test(nama))terms.push('dinding batu')
 if(/shower/.test(nama))terms.push('shower')
 return terms
}



export default function QuickTakeoff({data,save,advanced,go,close,route}:any){
 const p=data?.p,session=data?.session
 const demo=p?.code==='DEMO-01'
 const [statusMuat,setStatusMuat]=useState('idle'),[hasil,setHasil]=useState<any>(null),[error,setError]=useState('')
 const [peta,setPeta]=useState<any>({}),[petaAwal,setPetaAwal]=useState('{}'),[ingatan,setIngatan]=useState<Set<string>>(new Set())
 const [filter,setFilter]=useState(FILTER_KOSONG),[halaman,setHalaman]=useState(1)
 const [sibuk,setSibuk]=useState(false),[preview,setPreview]=useState<any>(null),[previewError,setPreviewError]=useState('')
 const [persetujuan,setPersetujuan]=useState(false),[sukses,setSukses]=useState(false),[cari,setCari]=useState<any>({})
 const [tampilAturan,setTampilAturan]=useState(false)
 const sibukRef=useRef(false),sesiTerakhir=useRef<any>(undefined),sudahDimuat=useRef(false)
 const groups:any[]=hasil?.groups??[]
 const sumberAHSP=useMemo(()=>sumberPadanan([...(p?.analyses||[]),...(hasil?.catalog||[])],[]),[p,hasil])
 const modeCatalog=(hasil?.catalog?.length>0)
 const dirty=!!preview||(!sukses&&JSON.stringify(peta)!==petaAwal)

 const mapKey=(g:any)=>g&&({...g,typeName:[g.typeName,g.name,g.method,g.material].join(' / ')})
 function bangunAwal(list:any[],catalog?:any[]){
  const memori=bacaMemori(storageMemori()),analyses=sumberPadanan(p?.analyses,catalog),auto=new Set(list.filter((g:any)=>g.primary).length<=5?idPilihanOtomatis(list):[]),ing=new Set<string>(),map:any={}
  for(const g of list){
   const mem=saranMemori(memori,p?.code??'',mapKey(g),analyses);if(mem)ing.add(g.id)
   map[g.id]={dipilih:auto.has(g.id)&&!g.linked,analysis:mem?.analysis||'',price:mem&&!mem.analysis?mem.price.toLocaleString('id-ID',{maximumFractionDigits:2}):''}
  }
  return {map,ing}
 }
 async function muat(sumber:string){
  if(sibukRef.current)return
  if(!p){setStatusMuat('gagal');setError('Proyek belum dimuat.');return}
  sibukRef.current=true;setSibuk(true);setStatusMuat('memuat');setError('');setSukses(false)
  try{
   const file=sumber==='read'?(session??null):null
   const res:any=await invoke('quick_groups',{source:sumber,file,p})
   if(!res||!Array.isArray(res.groups))throw new Error('Hasil pembacaan Revit tidak dikenal.')
   clean();if(!res.groups.some((v:any)=>v.primary))setMode('lain');setHasil(res);setPreview(null);setPreviewError('');setFilter(FILTER_KOSONG);setHalaman(1)
   const awal=bangunAwal(res.groups,res.catalog);setPeta(awal.map);setPetaAwal(JSON.stringify(awal.map));setIngatan(awal.ing)
   setStatusMuat(res.groups.length?'siap':'kosong')
  }catch(e){ if(String(e).includes('Dibatalkan')&&hasil){setStatusMuat('siap');return}setStatusMuat('gagal');setError(String(e));setHasil(null);setPeta({});setPetaAwal('{}');setPreview(null) }
  finally{ sibukRef.current=false;setSibuk(false) }
 }
 useEffect(()=>{
  if(!sudahDimuat.current){ sudahDimuat.current=true;sesiTerakhir.current=p;muat(session?'read':'live');return }
  if(sesiTerakhir.current!==p){sesiTerakhir.current=p;if(!sukses&&!sibukRef.current){setPersetujuan(false);muat(session?'read':'live')}}
 },[p,session])
 useEffect(()=>{ if(preview)setPreview(null) },[p?.revision])

 const terfilter=useMemo(()=>saringGrup(groups,filter),[hasil,filter])
 
 const ringkas=useMemo(()=>ringkasPilihan(groups,peta),[hasil,peta])
 
 const dibangun=useMemo(()=>bangunChoices(groups,peta),[hasil,peta])
 const ubahPilihan=(id:string,patch:any)=>{ setPeta((prev:any)=>({...prev,[id]:{dipilih:false,analysis:'',price:'',...(prev[id]||{}),...patch}}));setPreview(null);setPreviewError('');setSukses(false) }
 // Panel Aturan ukur (R11): hanya mencentang pilihan hasil pratinjau panel.
 // Kunci subset per elemen lama dipertahankan (gabungPilihanAturan); simpan
 // ke RAB tetap lewat Tinjau RAB backend yang ada.
 const terapkanAturanPanel=(pilihan:any[])=>{
  if(sibukRef.current||!pilihan?.length)return
  setPeta((prev:any)=>gabungPilihanAturan(prev,pilihan))
  setPreview(null);setPreviewError('');setSukses(false);setFilter(FILTER_KOSONG);setMode('pilihan');setHalaman(1);setView('rab');jump()
 }
 const daftarWbs=useMemo(()=>[...new Set((p?.items||[]).map((i:any)=>String(i.group||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b)),[p])
 const pilihSemuaAman=()=>{ const aman=terfilter.filter(grupAmanUtama);if(!aman.length)return;setPeta((prev:any)=>{const next={...prev};for(const g of aman)next[g.id]={dipilih:true,analysis:prev[g.id]?.analysis||'',price:prev[g.id]?.price??''};return next});setPreview(null);setPreviewError('') }
 // Dari jadwal Revit: hanya kelompok yang terpilih PENUH yang boleh masuk.
 // Tanpa AHSP/harga otomatis — pilihan dikirim sebagai draf bervolume dan dilengkapi di kartu RAB.
 const gunakanDariJadwal=(groupIds:string[])=>{
  if(!groupIds?.length)return
  // Hanya grup dari jadwal yang terpilih; grup auto-terpilih lain dimatikan
  // dan kunci subset lama dibersihkan (helper murni teruji di quickState).
  setPeta((prev:any)=>terapkanPilihanJadwalLama(prev,groupIds))
  setPreview(null);setPreviewError('');setSukses(false);setFilter(FILTER_KOSONG);setMode('pilihan');setHalaman(1);setView('rab');jump()
 }
 // Subset per elemen dari jadwal: kunci baris persis yang dicentang dibawa
 // ke kartu RAB sebagai draf (AHSP/harga dilengkapi di kartu), lalu alur
 // Tinjau RAB → Simpan ke RAB yang ada memvalidasi ulang di backend.
 const gunakanSubsetDariJadwal=(subset:{id:string,keys:string[],qty?:number}[])=>{
  if(!subset?.length)return
  setPeta((prev:any)=>terapkanSubsetJadwal(prev,subset))
  setPreview(null);setPreviewError('');setSukses(false);setFilter(FILTER_KOSONG);setMode('pilihan');setHalaman(1);setView('rab');jump()
 }
 const bersihkan=()=>{ setPeta((prev:any)=>{const next:any={};for(const k of Object.keys(prev))next[k]={...prev[k],dipilih:false};return next});setPreview(null);setPreviewError('') }
 const analisisCocok=(g:any)=>{ const seen=new Set<string>(),out:any[]=[];const tambah=(code:string,label:string)=>{if(code&&!seen.has(code)){seen.add(code);out.push({code,label})}};(g.suggestions||[]).forEach((c:string)=>{const s=sumberAHSP.find(x=>x.code===c);if(s&&unitKompatibel(s.unit,g.unit))tambah(c,`Saran · ${c}`)});[...sumberAHSP].filter(a=>unitKompatibel(a.unit,g.unit)).sort((a,b)=>a.code.localeCompare(b.code)).forEach(a=>tambah(a.code,a.code));const kini=peta[g.id]?.analysis;const dibatasi=out.slice(0,60);if(kini&&!dibatasi.some(o=>o.code===kini))dibatasi.push({code:kini,label:kini});return dibatasi }

 const tinjau=async()=>{
  if(sibukRef.current||!hasil||!dibangun.choices.length||dibangun.kesalahan.length)return
  if(demo&&!persetujuan){setPreviewError('Centang persetujuan simulasi terlebih dahulu.');return}
  sibukRef.current=true;setSibuk(true);setPreviewError('')
  try{
   const st:any=await invoke('quick_preview',{file:hasil.file,model:hasil.model,stamp:hasil.stamp,p,choices:dibangun.choices})
   if(!st?.p)throw new Error('Pratinjau tidak dikenal.')
   jump();setPreview({state:st,kunci:JSON.stringify(dibangun.choices)})
  }catch(e){ setPreviewError(String(e));jump() }
  finally{ sibukRef.current=false;setSibuk(false) }
 }
 const simpanKeRab=async()=>{
  if(sibukRef.current||!preview||!hasil)return
  const kini=bangunChoices(groups,peta)
  if(kini.kesalahan.length||JSON.stringify(kini.choices)!==preview.kunci){ setPreview(null);setPreviewError('Pilihan berubah sejak pratinjau. Tinjau RAB kembali.');return }
  sibukRef.current=true;setSibuk(true);setPreviewError('')
  try{
   const ulang:any=await invoke('quick_preview',{file:hasil.file,model:hasil.model,stamp:hasil.stamp,p,choices:kini.choices})
   if(!ulang?.p)throw new Error('Pratinjau ulang tidak dikenal.')
   if(!pratinjauSama(p,preview.state,ulang)){ setPreview({state:ulang,kunci:preview.kunci});setPreviewError('Hasil berubah sejak ditinjau. Periksa pratinjau terbaru lalu simpan kembali.');return }
   if(!ulang.p.items?.length||ulang.p.items.length<=p.items.length)throw Error('Semua pekerjaan sudah ada di RAB. Baca ulang sumber.');
   const ok=await save(ulang.p)
   if(ok===false)throw new Error('Simpan ke proyek gagal. Pratinjau dipertahankan.')
   simpanMemori(storageMemori(),p?.code??'',kini.choices.map((c:any)=>({grup:mapKey(groups.find((g:any)=>g.id===c.id)),analysis:c.analysis,price:c.price})).filter((d:any)=>d.grup))
   setResultCount(added.length);setPeta({});setPetaAwal('{}');setPreview(null);setSukses(true);jump()
  }catch(e){ setPreviewError(String(e));jump() }
  finally{ sibukRef.current=false;setSibuk(false) }
 }

 
 
 const totalSesudah=Number(preview?.state?.c?.total??0)
 const filterSelect=(label:string,nilai:string,set:(v:string)=>void,opsi:string[])=>(
  <label key={label}>{label}<select aria-label={label} value={nilai} onChange={e=>{set(e.target.value);setHalaman(1)}}><option value="">Semua</option>{opsi.map(o=><option key={o} value={o}>{o}</option>)}</select></label>
 )
 const [view,setView]=useState('rab')
 const [extra,setExtra]=useState(false),[mode,setMode]=useState('utama')
 const jenis=groups.filter(g=>g.primary)
 const rows=terfilter.filter((g:any)=>mode==='pilihan'?peta[g.id]?.dipilih:mode==='lain'?!g.primary:g.primary)
 const page=halamanGrup(rows,halaman,PER_HALAMAN)
 const hidden=jumlahTersembunyi(page.items,groups,peta)
 const rawScope=hasil?.scope||''
 const scope=rawScope.startsWith('Pilihan')?'Elemen terpilih':rawScope.startsWith('Tampilan')?'Tampilan Revit':rawScope.split(' · ')[0]
 const stamp=new Date(hasil?.stamp)
 const waktu=isNaN(stamp.getTime())?hasil?.stamp:stamp.toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 const jump=()=>requestAnimationFrame(()=>document.querySelector('.quick')?.scrollIntoView({block:'start'}))
 const changeMode=(name:string)=>{if(name==='pilihan')setFilter(FILTER_KOSONG);setMode(name);setHalaman(1)}
 const opsi=(g:any)=>analisisCocok(g)
 const [replace,setReplace]=useState('')
 const readSource=(s:string)=>{if(dirty||preview){setReplace(s);return}muat(s)}
 const unitLine=ringkas.perUnit.map(u=>fmtQty(u.qty)+' '+u.unit).join('   ·   ')
 const active=Boolean(Object.values(filter).some(Boolean))
 const prices=new Map(sumberAHSP.map(a=>[a.code,a.name]))
 const kodeTerpilih=new Map(dibangun.choices.map(c=>[c.id,c]))
 const heading=preview?'Periksa sebelum menyimpan':sukses?'Volume masuk ke RAB':hasil?.title||'Hubungkan model Revit'
 const compact=groups.length>0&&jenis.length<=1&&groups.length<=20
 const clean=()=>{setFilter(FILTER_KOSONG);setHalaman(1);setMode('utama')}
 const accept=(g:any)=>saranTeratas(g,sumberAHSP)
 const before=Number(data.c?.total||0)
 const [resultCount,setResultCount]=useState(0)
 const added=preview?.state?.p?.items?.map((it:any,k:number)=>({...it,...preview.state.c.items[k]})).slice(p.items.length)||[]
 const alerts=preview?.state?.c?.issues||[]
 const zero=added.filter((it:any)=>!(it.hsp>0)).length
 return <div className="quick" data-testid="quick-takeoff" {...(dirty?{'data-tr-dirty':'true'}:{})}>
  <div className="quick-head">
   <div><h2>{heading}</h2>
    {hasil&&<p title={rawScope}>{scope}{rawScope.includes('+ tautan')?' + tautan':''} · {fmtQty(hasil.elementCount)} elemen · {waktu}</p>}
    <p>Tujuan RAB · <strong>{p.name||'Proyek baru'}</strong></p>
   </div>
   {!preview&&!sukses&&<div className="quick-actions">
    <button className="sbtn" aria-expanded={tampilAturan} disabled={sibuk} onClick={()=>setTampilAturan(v=>!v)}><Ruler size={14}/> Aturan ukur</button>
    <button className="sbtn" disabled={sibuk} onClick={()=>readSource(session?'read':'live')}><RefreshCw size={14}/> {session?'Baca ulang':'Sesi terbaru'}</button>
    <details className="quick-source"><summary className="sbtn">Sumber lain ▾</summary><div>
     {session&&<button className="sbtn" disabled={sibuk} onClick={()=>readSource('live')}>Sesi terbaru</button>}
     <button className="sbtn" disabled={sibuk} onClick={()=>readSource('pick')}><FolderOpen size={14}/> Buka data Revit…</button>
     <button className="sbtn" disabled={sibuk} onClick={()=>advanced?.(3)}>Mode lanjutan <ArrowUpRight size={14}/></button>
    </div></details>
   </div>}
  </div>
  {tampilAturan&&!preview&&!sukses&&<RuleDesk groups={groups} peta={peta} sumberAHSP={sumberAHSP} kodeProyek={p?.code||''} daftarWbs={daftarWbs} sibuk={sibuk} onTerapkan={terapkanAturanPanel} onTutup={()=>setTampilAturan(false)}/>}
  {replace&&<div className="qnote" role="alert">Baca ulang dan buang pilihan yang belum disimpan? <button className="sbtn" onClick={()=>setReplace('')}>Tetap di sini</button> <button className="sbtn" onClick={()=>{setReplace('');muat(replace)}}>Buang dan baca ulang</button></div>}
  {demo&&!sukses&&!preview&&<label className="qnote"><input type="checkbox" checked={persetujuan} onChange={e=>setPersetujuan(e.target.checked)}/> SIMULASI · Izinkan penambahan ke proyek contoh ini.</label>}
  {hasil?.warnings?.length>0&&<details className="qnote"><summary>{hasil.warnings.length} catatan dari Revit</summary>{hasil.warnings.map((w:string,i:number)=><p key={i}>{w}</p>)}</details>}
  {sibuk&&<div className="qstatus" role="status">{statusMuat==='memuat'?'Membaca dan mengelompokkan volume…':'Memeriksa data…'}</div>}
  {(statusMuat==='kosong'||statusMuat==='gagal')&&<section className="qempty">
   <h3>{hasil?.stale?'Data model perlu diperbarui':'Belum ada volume yang bisa diambil'}</h3>
   <p role="alert">{error}</p>
   <p>Di Revit, buka <b>Titik Rancang → Panel volume</b>. Pilih elemen, tampilan aktif, atau seluruh proyek. Klik <b>Ambil volume</b> lalu kembali ke sini.</p>
   <button className="sbtn orange" onClick={()=>muat('live')}>Sesi terbaru</button> <button className="sbtn" onClick={()=>muat('pick')}>Buka data Revit…</button> <button className="sbtn" onClick={()=>advanced?.(3)}>Mode lanjutan</button>
  </section>}
  {previewError&&<p className="qnote" role="alert">{previewError}</p>}
  {sukses?<section className="qempty" role="status">
   <h3><Check size={18}/> {resultCount} pekerjaan tersimpan</h3>
   <p>Periksa volume dan harga satuan pada rincian biaya.</p>
   <button className="sbtn orange" onClick={()=>go?.(3)}>Lihat RAB</button> <button className="sbtn" onClick={()=>muat(session?'read':'live')}>Ambil lagi</button>
  </section>:preview?<section className="quick-preview" aria-label="Pratinjau RAB">
   <div className="qbar">
    <div><b>{added.length} pekerjaan baru · {unitLine}</b><p>{formatRupiah(before)} → {formatRupiah(totalSesudah)} &nbsp; ({formatSelisihRupiah(totalSesudah-before)})</p></div>
    <div className="quick-actions"><button className="sbtn" disabled={sibuk} onClick={()=>{setPreview(null);setPreviewError('');jump()}}>Batal</button>
    <button className="sbtn orange" disabled={sibuk||!added.length||(demo&&!persetujuan)} onClick={simpanKeRab}>Simpan ke RAB</button></div>
   </div>
   {zero>0&&<div className="qnote">{zero} pekerjaan belum memiliki harga. Volume akan disimpan sebagai draf. Lengkapi harga sebelum menggunakan total RAB.</div>}
   {added.some((i:any)=>i.analysis)&&<p className="qnote">Periksa uraian AHSP, dimensi, bahan dan harga satuan di bawah sebelum menyimpan. Tarif CK merupakan referensi.</p>}
   {alerts.length>0&&<details className="qnote"><summary>{alerts.length} temuan pemeriksaan proyek</summary>{alerts.map((x:string,k:number)=><p key={k}>{x}</p>)}</details>}
   {!data.path&&<p>Pilih nama dan lokasi berkas proyek saat menyimpan pertama kali.</p>}
   {added.map((i:any)=><div className="qline" key={i.id}><span><b>{i.name}</b><small>{[i.group,i.code,i.location,i.analysis,prices.get(i.analysis)].filter(Boolean).join(' · ')}</small></span>
    <strong>{fmtQty(i.qty)} {i.unit}</strong><span>{i.hsp>0?formatRupiah(i.amount):'Belum ada harga'}<small>{i.hsp>0&&formatRupiah(i.hsp)+' / '+i.unit}</small></span></div>)}
  </section>:statusMuat==='siap'&&<>
   <nav className="rv-tabs" aria-label="Tampilan pengukuran">
    {[['rab','Pekerjaan RAB'],['schedule','Schedule/Quantities'],['material','Material Takeoff']].map(([id,label])=><button key={id} aria-pressed={view===id} onClick={()=>setView(id)}>{label}</button>)}
   </nav>
   {view!=='rab'?<RevitSchedule key={view+hasil.stamp} source={hasil.schedule||[]} material={view==='material'} groups={groups} focusRef={{token:route?.focusId||'',seq:route?.focusSeq||0}} snapshotRows={hasil.schedule||[]} sourceInfo={{title:hasil.title||'',model:hasil.model||'',stamp:hasil.stamp||'',scope:hasil.scope||'',file:hasil.file||''}} useSelection={gunakanDariJadwal} useSelectionSubset={gunakanSubsetDariJadwal} open={(g:any)=>{
     const subset=groups.filter((v:any)=>v.primary===g.primary)
     setFilter(FILTER_KOSONG);setMode(g.primary?'utama':'lain')
     setHalaman(1+Math.floor(subset.findIndex((v:any)=>v.id===g.id)/PER_HALAMAN))
     setView('rab')
     requestAnimationFrame(()=>{const el=document.getElementById('rv-'+g.id);el?.scrollIntoView({block:'center'});el?.focus()})
   }}/>:<>
   <div className="qbar">
    <div aria-live="polite"><b>{ringkas.grup?ringkas.grup+' kelompok dipilih':'Pilih pekerjaan untuk RAB'}</b>
     <p>{unitLine||'Pilih kategori atau centang pekerjaan di daftar.'}{ringkas.draf>0&&' · '+ringkas.draf+' tanpa harga'}</p>
     {hidden>0&&<small>{hidden} pilihan di luar halaman ini juga akan ditinjau.</small>}
    </div>
    <div className="quick-actions">
     {ringkas.grup>0&&<button className="sbtn" disabled={sibuk} onClick={bersihkan}>Bersihkan pilihan</button>}
     <button className="sbtn orange" disabled={sibuk||!ringkas.grup||!!dibangun.kesalahan.length||(demo&&!persetujuan)} onClick={tinjau}>Tinjau RAB</button>
    </div>
   </div>
   {dibangun.kesalahan.length>0&&<div className="qnote" role="alert">{dibangun.kesalahan.join(' ')} Gunakan format 100.000 atau 100000,50.</div>}
   {!compact&&<div className="qfilters">
    <label>Cari pekerjaan<input aria-label="Cari kelompok" placeholder="Misalnya keramik" value={filter.teks} onChange={e=>{setFilter({...filter,teks:e.target.value});setHalaman(1)}}/></label>
    {filterSelect('Kategori',filter.kategori,v=>setFilter({...filter,kategori:v}),daftarNilaiGrup(groups,'category'))}
    {filterSelect('Lantai',filter.level,v=>setFilter({...filter,level:v}),daftarNilaiGrup(groups,'level'))}
    <button className="sbtn" aria-expanded={extra} onClick={()=>setExtra(!extra)}>{extra?'Tutup filter':'Filter lain'}</button>
    {extra&&<>
     {filterSelect('Zona',filter.zona,v=>setFilter({...filter,zona:v}),daftarNilaiGrup(groups,'zone'))}
     {filterSelect('Tipe',filter.tipe,v=>setFilter({...filter,tipe:v}),daftarNilaiGrup(groups,'typeName'))}
     {filterSelect('Material',filter.material,v=>setFilter({...filter,material:v}),daftarNilaiGrup(groups,'material'))}
    </>}
    {active&&<button className="sbtn" onClick={clean}>Hapus filter</button>}
   </div>}
   <div className="qtabs">
    <button aria-pressed={mode==='utama'} onClick={()=>changeMode('utama')}>Utama ({terfilter.filter((g:any)=>g.primary).length})</button>
    <button aria-pressed={mode==='lain'} onClick={()=>changeMode('lain')}>Alternatif ({terfilter.filter((g:any)=>!g.primary).length})</button>
    {!compact&&<button aria-pressed={mode==='pilihan'} onClick={()=>changeMode('pilihan')}>Dipilih ({ringkas.grup})</button>}
    {mode==='utama'&&!compact&&<button className="qselect" disabled={sibuk||!terfilter.some(grupAmanUtama)} onClick={pilihSemuaAman}>Pilih semua utama yang aman</button>}
   </div>
   {mode==='lain'&&<p className="qnote">Gunakan hanya bila diperlukan. Hindari memasukkan luas lapisan dan luas lantai untuk pekerjaan yang sama.</p>}
   {!rows.length&&<p className="qnote">Tidak ada kelompok yang cocok. Periksa filter atau buka Alternatif.</p>}
   <div className="quick-grid">
    {page.items.map((g:any)=>{
     const chosen=peta[g.id]?.dipilih,choice=kodeTerpilih.get(g.id),saran=accept(g),efektif=kuantitasPilihan(g,peta[g.id])
     return <article id={"rv-"+g.id} tabIndex={-1} key={g.id} className={'quick-card'+(chosen?' on':'')+(g.linked?' linked':'')}>
      <label className="quick-cardtop">
       <input type="checkbox" data-testid="quick-group" disabled={g.linked||sibuk} checked={!!chosen} onChange={e=>ubahPilihan(g.id,{dipilih:e.target.checked,keys:undefined,qtySubset:undefined,countSubset:undefined})}/>
       <span><b>{g.name}</b><small>{[g.category,g.level,g.zone,g.material].filter(Boolean).join(' · ')}</small></span>
       <span className="qmeasure">{g.linked?'Sudah di RAB':labelMetode(g.method)}<small>{efektif.count} elemen</small></span>
       <strong>{fmtQty(efektif.qty)} {g.unit}</strong>
      </label>
      {g.issues?.length>0&&<p className="qwarn">{g.issues.join(' ')}</p>}
      {chosen&&g.layers?.length>0&&<div className="rv-evidence"><b>Material model</b> · {g.layers.join(' / ')}
        {g.typeName?.toLowerCase().includes('keramik')&&g.layers.some((m:string)=>/kayu|oak|poplar/i.test(m))&&<strong> Nama tipe menyebut keramik, tetapi lapisan memuat kayu. Periksa finishing sebelum memilih AHSP.</strong>}</div>}
      {chosen&&<div className="qprices">
       {sumberAHSP.length>0&&<label>Analisis harga<select disabled={sibuk} aria-label={'AHSP '+g.name} value={peta[g.id].analysis} onChange={e=>ubahPilihan(g.id,{analysis:e.target.value})}>
        <option value="">Harga langsung atau draf</option>
        {opsi(g).map((o:any)=><option key={o.code} value={o.code}>{o.label} · {String(prices.get(o.code)||'')}</option>)}
       </select></label>}
       {!peta[g.id].analysis&&<label>Harga langsung (Rp/{g.unit})<input disabled={sibuk} inputMode="decimal" placeholder="Opsional" aria-label={'Harga '+g.name} value={peta[g.id].price} onChange={e=>ubahPilihan(g.id,{price:e.target.value})}/></label>}
       <label>Cari padanan manual<input disabled={sibuk} placeholder="Kode atau uraian, mis. keramik lantai" aria-label={'Cari padanan '+g.name} value={cari[g.id]||''} onChange={e=>setCari({...cari,[g.id]:e.target.value})}/></label>
       {sumberAHSP.length>0&&<div className="rv-tools">{kataPadanan(g).filter(k=>cariPadanan(sumberAHSP,g.unit,k,1).total>0).map(k=><button type="button" className="sbtn" key={k} onClick={()=>setCari({...cari,[g.id]:k})}>Cari {k}</button>)}</div>}
       {cari[g.id]&&(()=>{const h=cariPadanan(sumberAHSP,g.unit,cari[g.id]);return <div className="qmatch">{h.items.map((o:any)=><button type="button" key={o.code} className="sbtn" disabled={sibuk} onClick={()=>{ubahPilihan(g.id,{analysis:o.code});setCari({...cari,[g.id]:''})}}>{o.code} · {o.name} · {o.unit}</button>)}{!h.items.length&&<small>Tidak ada padanan bersatuan {g.unit} yang cocok.</small>}{h.total>h.items.length&&<small>Menampilkan {h.items.length} dari {h.total} cocok — persempit pencarian.</small>}</div>})()}
       {peta[g.id].analysis&&<button type="button" className="sbtn" disabled={sibuk} onClick={()=>ubahPilihan(g.id,{analysis:''})}>Kembali ke harga langsung</button>}
       {modeCatalog&&<p className="qnote">Referensi CK · periksa tarif lokasi dan periode. Padanan terkonfirmasi akan disalin beserta tarifnya ke proyek saat simpan.</p>}
       <div>{choice?.analysis?'Mengikuti AHSP '+choice.analysis:choice?.price?formatRupiah(choice.price*efektif.qty):'Kosongkan harga untuk mengambil volume saja.'}{ingatan.has(g.id)&&<small>Cek kembali pemetaan tersimpan.</small>}</div>
       {saran.length>0?<div className="qsuggest"><span>Kandidat untuk diperiksa</span>{saran.map((s:any)=><span className="qsuggest-item" key={s.code}><button type="button" className="sbtn" onClick={()=>ubahPilihan(g.id,{analysis:s.code})} disabled={sibuk}>{s.code} · {s.name} · {s.unit}</button><small>Perlu verifikasi — {s.alasan}</small></span>)}</div>:<p className="qnosuggest">Belum ada padanan terverifikasi. Cari uraian yang sesuai dengan spesifikasi dan satuan, atau gunakan harga langsung.</p>}
      </div>}
     </article>
    })}
   </div>
   {page.totalHalaman>1&&<div className="quick-pager">
    <span>{page.awal}–{page.akhir} dari {rows.length} kelompok</span>
    <button className="sbtn" disabled={halaman<=1} onClick={()=>{setHalaman(page.halaman-1);jump()}}>Sebelumnya</button>
    <button className="sbtn" disabled={page.halaman>=page.totalHalaman} onClick={()=>{setHalaman(page.halaman+1);jump()}}>Berikutnya</button>
   </div>}
   </>}
  </>}
 </div>
}


