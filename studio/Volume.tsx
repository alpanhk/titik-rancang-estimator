import Sheet from './Sheet'
import React,{useState,useEffect,useRef,useMemo} from 'react'
import {ChevronDown,ChevronRight,Plus,RefreshCw,Link2,Search,ArrowUp,ArrowDown} from 'lucide-react'
import {matcher} from './search'
import {invoke} from '@tauri-apps/api/core'
import {overlapPairs,newOverlapPairs} from './bimHelpers'
import Editor from './Editor'
import Bim from './Bim'
import WbsTree from './Wbs'
import WbsAudit from './WbsAudit'
import {isInBranch,parseItemBadges,isPaketPerluDipecah,buatAntiHilangQ} from './WbsModel'
import RevitSchedule from './RevitSchedule'
import {itemsForModelRef} from './ModelRows'
import './volume.css'

const fmt=n=>Number.isFinite(n)?n.toLocaleString('id-ID',{maximumFractionDigits:6}):'—'
const sum=values=>values.reduce((a,b)=>a+b,0)
const qty=s=>/^[+-]?(?:\d+[.,]?\d*|[.,]\d+)$/.test(String(s).trim())?Number(String(s).trim().replace(',','.')):NaN
function Manual({item,save,cancel}){
 const [lines,set]=useState(item.details.length?item.details:[{location:'',note:'',qty:''}])
 const [busy,wait]=useState(false)
 const total=sum(lines.map(d=>qty(d.qty)))
 const change=(i,k,v)=>set(lines.map((d,j)=>j===i?{...d,[k]:v}:d))
 return <tr><td colSpan={10}><form onSubmit={async e=>{
  e.preventDefault()
  if(!(total>0&&Number.isFinite(total))||busy)return
  wait(true)
  try{await save({...item,details:lines.map(d=>({...d,qty:qty(d.qty)})),weekly:item.weekly.map(v=>item.total>0?v*total/item.total:v)})}finally{wait(false)}
 }}><fieldset disabled={busy}>
 <strong>{item.code} · {item.name}</strong> — Masukkan volume per lokasi. Gunakan koma untuk desimal, tanpa pemisah ribuan.
 {lines.map((d,i)=><div className="vline" key={i}>
 {['location','note','qty'].map((k,j)=>{const label=['Lokasi','Keterangan','Volume'][j];return <input key={k} aria-label={label+' '+(i+1)} placeholder={label} value={d[k]} onChange={e=>change(i,k,e.target.value)}/>})}
 <button type="button" disabled={lines.length===1} onClick={()=>set(lines.filter((_,j)=>i!==j))}>Hapus</button>
 </div>)}
 <div className="vbar"><button type="button" className="sbtn" onClick={()=>set([...lines,{location:'',note:'',qty:''}])}>+ Rincian</button>
 <b>Total {fmt(item.total)} → {fmt(total)} {item.unit}</b>
 <button className="sbtn orange" disabled={!(total>0&&Number.isFinite(total))}>Simpan volume</button><button type="button" className="sbtn" onClick={cancel}>Batal</button></div>
 {item.weekly.length>0&&<p>Volume mingguan ikut berubah secara proporsional.</p>}
 </fieldset></form></td></tr>
}

export default function Volume({p,c,save,advanced,session,route}){
 const [q,Q]=useState(''),[group,G]=useState(''),[filter,F]=useState(''),[selected,S]=useState<number[]>([]),[dest,D]=useState(''),[open,O]=useState<number[]>([]),[panel,P]=useState(''),[index,I]=useState(-1),[busy,B]=useState(false),[notice,N]=useState('')
 const [pending,stage]=useState(null)
 const [choicePreview,setChoicePreview]=useState(null)
 const [linkTarget,setLinkTarget]=useState('')
 const [paketOnly,setPaketOnly]=useState(false),[cekOnly,setCekOnly]=useState(false),[sumberQ,setSumberQ]=useState(''),[halaman,setHalaman]=useState(1)
 const [panelModelOpen,setPanelModelOpen]=useState(false),[panelHasil,setPanelHasil]=useState<any>(null),[panelBusy,setPanelBusy]=useState(false),[panelError,setPanelError]=useState('')
 const panelSeqRef=useRef(-1),panelAutoRef=useRef(''),panelBusyRef=useRef(false)
 const schedQ=useRef<any>(null);if(!schedQ.current)schedQ.current=buatAntiHilangQ((v:string)=>Q(v))
 useEffect(()=>{schedQ.current?.sinkronEksternal(q)},[q])
 const items=p.items
 const groups=Array.from(new Set<string>(items.map(x=>x.group).filter(Boolean)))
 const rows=useMemo(()=>items.map((x,i)=>{
  const total=c.items[i].qty,manual=sum(x.details.map(d=>d.qty)),linked=x.readings.length>0
  const revit=sum(c.items[i].sources.map(r=>r.value))
  const corrected=x.override_qty!=null
  const mixed=linked&&x.details.length>0
  const ov=overlapPairs(x.readings)
  const warn=corrected||mixed||total<=0||ov.length>0||x.readings.some((r,j)=>r.stale||c.items[i].sources[j].pending)||x.bars.some(b=>b.stale)
  const status=corrected?'Koreksi':mixed?'Campuran':x.bars.length?'BBS':linked?'Revit':x.details.length?'Manual':'Kosong'
  return {x,i,total,manual,revit,linked,corrected,warn,status,ov}
 }),[items,c.items])
 const amounts=useMemo(()=>items.map((x,i)=>c.items?.[i]?.amount??((c.items?.[i]?.qty??0)*(c.items?.[i]?.hsp??0))),[items,c.items])
 const shown=useMemo(()=>{const match=matcher(q);return rows.filter(({x,status,warn})=>isInBranch(x.group,group)&&(!paketOnly||isPaketPerluDipecah(x))&&(!cekOnly||(x.source||'').includes('[PERLU VERIFIKASI]'))&&(!sumberQ.trim()||(x.source||'').toLowerCase().includes(sumberQ.trim().toLowerCase()))&&(!filter||(filter==='Periksa'?warn:status===filter))&&match({...x,more:[x.analysis,x.source,...x.details.map(d=>d.location+' '+d.note),...x.readings.map(r=>r.element_id+' '+r.level+' '+r.label)].join(' ')}))},[rows,q,group,filter,paketOnly,cekOnly,sumberQ])
 useEffect(()=>{setHalaman(1)},[q,group,filter,paketOnly,cekOnly,sumberQ])
 const PER_HALAMAN=100,totalHal=Math.max(1,Math.ceil(shown.length/PER_HALAMAN)),hal=Math.min(halaman,totalHal),shownPage=shown.slice((hal-1)*PER_HALAMAN,hal*PER_HALAMAN)
 const reset=()=>{S([]);D('');N('')}
 useEffect(()=>{S([]);D('');O([]);P('');stage(null);setChoicePreview(null);Q('');G('');F('');setPaketOnly(false);setCekOnly(false);setSumberQ('');setPanelHasil(null);setPanelError('')},[p])
 async function muatPanel(){
  if(panelBusyRef.current)return
  setPanelModelOpen(true)
  if(!session){setPanelError('Sesi snapshot Revit tidak tersedia pada proyek ini. Ambil data dari Revit dahulu (tombol Ambil dari Revit), lalu buka panel ini lagi.');return}
  panelBusyRef.current=true;setPanelBusy(true);setPanelError('')
  try{const res:any=await invoke('quick_groups',{source:'read',file:session,p});if(!res||!Array.isArray(res.schedule))throw new Error('Hasil pembacaan Revit tidak dikenal.');setPanelHasil(res)}
  catch(e){setPanelHasil(null);setPanelError('Panel Kuantitas Model tidak dapat dimuat: '+String(e)+' — proyek/model tidak diganti.')}
  finally{panelBusyRef.current=false;setPanelBusy(false)}
 }
 // Tab Model BIM (halaman ini) membuka panel baru bila snapshot sesi tersedia.
 useEffect(()=>{
  const kunci=`${session||''}|${p?.code||''}`
  if(session&&panelAutoRef.current!==kunci){panelAutoRef.current=kunci;muatPanel()}
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[session,p?.code])
 useEffect(()=>{
  if(!route)return
  if(route.itemId){const idx=items.findIndex(x=>x.id===route.itemId);if(idx>=0){Q('');G('');F('');setPaketOnly(false);setCekOnly(false);setSumberQ('');O([idx]);I(idx);setTimeout(()=>setHalaman(Math.floor(idx/PER_HALAMAN)+1),60);return}}
  if(route.focusId){
   const seq=typeof route.focusSeq==='number'?route.focusSeq:0
   if(panelSeqRef.current!==seq){
    panelSeqRef.current=seq
    const res=itemsForModelRef(items,route.focusId)
    if(res.found){
     Q('');G('');F('');setPaketOnly(false);setCekOnly(false);setSumberQ('')
     O(res.indices);I(res.indices[0])
     const pg=Math.floor(res.indices[0]/PER_HALAMAN)+1
     setTimeout(()=>setHalaman(pg),60)
     N(res.multi?`Elemen ${route.focusId} tertaut pada ${res.indices.length} pekerjaan (${res.codes.join(', ')||'—'}) — semuanya dibuka. Periksa juga panel Kuantitas Model.`:`Elemen ${route.focusId} dibuka pada pekerjaan ${res.codes[0]||items[res.indices[0]]?.code||''}.`)
    }else{
     N(`Elemen ${route.focusId} tidak ditemukan pada bacaan (readings) pekerjaan proyek ini. Periksa panel Kuantitas Model di bawah — panel tidak mengganti proyek/model.`)
    }
    setPanelModelOpen(true);muatPanel()
    return
   }
  }
  if(route.group)G(route.group)
 },[route?.group,route?.itemId,route?.focusId,route?.focusSeq])
 const toggle=(arr,i)=>arr.includes(i)?arr.filter(v=>v!==i):[...arr,i]
 async function persist(next,msg){
  if(busy)return false
  B(true)
  try{const ok=await save(next);if(ok){P('');N(msg)}return ok}finally{B(false)}
 }
 const apply=(list,msg)=>persist({...p,items:list,approved:false},msg)
 async function stageChange(next,label){
  const fresh=newOverlapPairs(items,next.items)
  if(fresh.length){N(`Konflik tumpang tindih baru pada ${next.items[fresh[0].itemIndex]?.code||''} · ID ${fresh[0].id} metode ${fresh[0].methodA} dan ${fresh[0].methodB}. Pilih satu dasar ukur sebelum menyimpan.`);return}
  try{const total=await invoke('cost_preview',{p:next});setChoicePreview({next,total,label})}
  catch(e){N('Pratinjau dampak gagal: '+String(e))}
 }
 function chooseValue(itemIdx,readingIdx,choice){
  const it=items[itemIdx],r=it.readings[readingIdx]
  const next={...p,approved:false,items:items.map((x,k)=>k!==itemIdx?x:{...x,readings:x.readings.map((v,j)=>j!==readingIdx?v:{...v,choice})})}
  stageChange(next,`Keputusan ${it.code} · ID ${r.element_id||r.uid||r.key}: ${choice===2?'pakai dimensi':'pakai Revit bersih'} (${r.label})`)
 }
 function detachReading(itemIdx,readingIdx){
  const it=items[itemIdx],r=it.readings[readingIdx]
  const next={...p,approved:false,items:items.map((x,k)=>k!==itemIdx?x:{...x,readings:x.readings.filter((v,j)=>j!==readingIdx)})}
  stageChange(next,`Lepas tautan ID ${r.element_id||r.uid||r.key} metode ${r.method} dari ${it.code} (${fmt(r.qty)} ${r.unit})`)
 }
 async function highlight(key){
  if(!session)return
  try{
   const snap=await invoke('snapshot',{source:'read',file:session,model:p.model||''})
   await invoke('revit_action',{file:snap.file,model:snap.model,stamp:snap.stamp,p,op:'highlight',index:0,keys:[key],targetId:null})
   N('Permintaan sorot dikirim. Periksa tampilan Revit aktif.')
  }catch(e){N('Sorot gagal: '+String(e))}
 }
 function move(dir){
  const order=items.map((x,i)=>i)
  for(const i of dir<0?[...order]:[...order].reverse()){
   const j=i+dir
   if(j>=0&&j<items.length&&selected.includes(order[i])&&!selected.includes(order[j]))[order[i],order[j]]=[order[j],order[i]]
  }
  return apply(order.map(i=>items[i]),'Urutan tersimpan.')
 }
 const all=shown.length>0&&selected.length===shown.length
 if(panel==='new'||panel==='model'||panel==='link')return <div className="ws" data-tr-dirty={pending?'true':undefined}>
 <div className="vbar"><button className="sbtn" onClick={()=>{stage(null);P('')}}>← Lembar volume</button>
 <strong>{panel==='link'?'Pilih sumber Revit':panel==='model'?'Buat pekerjaan tanpa volume manual':'Tambah pekerjaan manual'}</strong></div>
 {panel==='link'?<Bim staging={!!pending} p={pending||p} c={pending?{...c,items:[...c.items,{qty:0}]}:c} save={next=>persist(next,'Volume Revit tersimpan.')} initialPath={session} initialIndex={index} route={route} targetId={linkTarget||undefined}/>:
 <Editor p={p} c={c} page={2} adding fromModel={panel==='model'} save={async next=>{
 if(panel==='model'){stage(next);I(next.items.length-1);setLinkTarget(next.items[next.items.length-1]?.id||'');P('link');return true}
 return persist(next,'Pekerjaan tersimpan.')
 }}/>}</div>
 const edit=panel==='manual'
 return <div className="ws vpage" data-tr-dirty={(edit||choicePreview||pending)?'true':undefined}>
 <div className="overview-heading"><div><h1>Volume & pemetaan</h1><p>Klik uraian untuk melihat rincian. Klik angka di kolom Manual untuk mengubahnya.</p></div>
 <div className="ws-actions"><button className="sbtn orange" disabled={edit} onClick={()=>advanced(15)}><RefreshCw size={14}/>Ambil dari Revit</button><button className="sbtn" disabled={edit||panelBusy} onClick={()=>panelModelOpen&&panelHasil?setPanelModelOpen(false):muatPanel()}>{panelBusy?'Memuat panel…':panelModelOpen?'Tutup panel model':'Panel Kuantitas Model'}</button><button className="sbtn" disabled={edit} onClick={()=>{I(0);setLinkTarget(items[0]?.id||'');P('link')}}><RefreshCw size={14}/>Sinkronkan</button>
 <button className="sbtn orange" disabled={edit||p.rates_locked} onClick={()=>P('new')}><Plus size={15}/>Manual</button>
 <button className="sbtn" disabled={edit||p.rates_locked} onClick={()=>P('model')}><Plus size={15}/>Dari Revit</button></div></div>
 {panelModelOpen&&<section className="panel ws-pad" aria-label="Panel Kuantitas Model"><div className="panel-kicker"><span className="orange-rule"/>KUANTITAS MODEL</div><h2>Panel Kuantitas Model</h2>{panelBusy&&<p role="status">Memuat snapshot sesi…</p>}{panelError&&<p className="ws-issue" role="alert">{panelError}</p>}{!panelBusy&&!panelError&&panelHasil&&<RevitSchedule source={panelHasil.schedule||[]} groups={panelHasil.groups||[]} material={false} focusRef={{token:route?.focusId||'',seq:route?.focusSeq||0}} snapshotRows={panelHasil.schedule||[]} sourceInfo={{title:panelHasil.title||'',model:panelHasil.model||'',stamp:panelHasil.stamp||'',scope:panelHasil.scope||'',file:panelHasil.file||''}} open={(g:any)=>N(`Kelompok ${g?.id||''} dipilih di panel. Kirim ke RAB lewat alur Ambil dari Revit agar divalidasi backend.`)} />}</section>}
 <section className="panel vsheet">
 <fieldset disabled={edit||busy} className="vbar">
 <label><Search size={15}/><input ref={el=>{schedQ.current?.attach(el)}} type="search" aria-label="Cari volume" placeholder="Cari WBS, uraian, ID Revit…" defaultValue="" onChange={e=>{reset();schedQ.current?.ketik()}} onCompositionStart={()=>schedQ.current?.mulaiKomposisi()} onCompositionEnd={()=>schedQ.current?.selesaiKomposisi()}/></label>
 <select aria-label="Kelompok pekerjaan" value={group} onChange={e=>{reset();G(e.target.value)}}><option value="">Semua kelompok</option>{group&&!groups.includes(group)&&<option value={group}>{group}</option>}{groups.map(g=><option key={g}>{g}</option>)}</select>
 <select aria-label="Sumber volume" value={filter} onChange={e=>{reset();F(e.target.value)}}><option value="">Semua sumber</option>{['Manual','Revit','Campuran','Koreksi','BBS','Kosong','Periksa'].map(g=><option key={g}>{g}</option>)}</select>
 <button className="sbtn" onClick={()=>O(open.length?[]:shown.map(r=>r.i))}>{open.length?'Tutup rincian':'Buka rincian'}</button>
 <button className="sbtn" onClick={()=>advanced(2)}>Edit pekerjaan</button>
 {(q||filter||group||paketOnly||cekOnly||sumberQ)&&<button className="sbtn" onClick={()=>{reset();Q('');F('');G('');setPaketOnly(false);setCekOnly(false);setSumberQ('')}}>Hapus filter</button>}
 </fieldset>
 <WbsTree items={items} amounts={amounts} selected={group} busy={busy||edit||p.rates_locked} onSelect={(path:string)=>{reset();G(path)}} onDuplicate={async(list:any[],newPath:string,count:number)=>{const ok=await apply(list,`${count} pekerjaan diduplikasi ke ${newPath}. Tautan Revit direset — periksa kembali rincian manual salinan.`);if(ok)G(newPath);return ok}}/>
 <WbsAudit items={items} computed={c.items||[]} fin={{profit:p.profit||0,overhead:p.overhead||0,smkk:p.smkk||0,tax:p.tax||0,rounding:p.rounding||0,roundDown:!!p.round_down}} totalState={typeof c.total==='number'?c.total:undefined} onSelectWilayah={(w:string)=>{reset();G(w)}} paketAktif={paketOnly} onTogglePaket={()=>setPaketOnly(v=>!v)} paketCount={items.filter(isPaketPerluDipecah).length} cekAktif={cekOnly} onToggleCek={()=>setCekOnly(v=>!v)} sumberQ={sumberQ} onSumberQ={setSumberQ}/>
 {p.rates_locked&&<p>Susunan dikunci. Buka kunci harga di pengaturan proyek untuk menambah atau mengatur pekerjaan.</p>}
 {choicePreview&&<div className="vbar vsel"><strong>{choicePreview.label}</strong><span>Total Rp{fmt(c.total)} → Rp{fmt(choicePreview.total)}</span><button className="sbtn orange" disabled={busy} onClick={async()=>{if(await persist(choicePreview.next,'Keputusan tersimpan. Nilai sumber tidak diubah.'))setChoicePreview(null)}}>Simpan keputusan</button><button className="sbtn" onClick={()=>setChoicePreview(null)}>Batal</button></div>}
 {selected.length>0&&<fieldset disabled={busy||edit||p.rates_locked} className="vbar vsel">
 <strong>{selected.length} dipilih</strong><input list="vgroups" aria-label="Kelompok tujuan" placeholder="Pilih atau ketik kelompok baru" value={dest} onChange={e=>D(e.target.value)}/><datalist id="vgroups">{groups.map(g=><option key={g} value={g}/>)}</datalist>
 <button className="sbtn orange" disabled={!dest.trim()} onClick={()=>apply(items.map((x,i)=>selected.includes(i)?{...x,group:dest.trim()}:x),'Kelompok tersimpan.')}>Pindahkan</button>
 {q||group||filter?<span>Hapus filter untuk mengurutkan.</span>:<><button className="sbtn" disabled={selected.every(i=>i<selected.length)} onClick={()=>move(-1)}><ArrowUp size={14}/>Naik</button><button className="sbtn" disabled={selected.every(i=>i>=items.length-selected.length)} onClick={()=>move(1)}><ArrowDown size={14}/>Turun</button></>}
 <button className="sbtn" onClick={reset}>Batal</button></fieldset>}
 <div className="vgrid"><Sheet><thead><tr><th><input type="checkbox" aria-label="Pilih semua hasil" checked={all} disabled={edit||busy||p.rates_locked||!shown.length} onChange={()=>S(all?[]:shown.map(r=>r.i))}/></th>
 {['WBS','Kelompok','Uraian pekerjaan','Sat.','Manual','Revit','Volume RAB','Sumber','AHSP'].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{shownPage.map(({x,i,total,manual,revit,linked,corrected,warn,status,ov})=>{
 const expanded=open.includes(i),canEdit=!linked&&!corrected&&!x.bars.length&&!x.details.some(d=>d.note.includes(' = '))
 const Icon=expanded?ChevronDown:ChevronRight,bd=parseItemBadges(x)
 return <React.Fragment key={x.id||i}><tr className={selected.includes(i)?'vpicked':''}>
 <td><input aria-label={'Pilih '+x.code} type="checkbox" checked={selected.includes(i)} disabled={edit||busy||p.rates_locked} onChange={()=>S(toggle(selected,i))}/></td>
 <td>{x.code}</td><td>{x.group||'—'}</td><td><button className="vname" aria-expanded={expanded} onClick={()=>O(toggle(open,i))}><Icon size={14}/>{x.name}</button>{bd.hargaLangsung&&<small className="wbadge">Harga langsung</small>}{bd.nonppn&&<small className="wbadge wbad-warn">[NONPPN]</small>}</td><td>{x.unit}</td>
 <td>{canEdit?<button className="vqty" aria-label={'Edit volume '+x.code} disabled={edit||busy} onClick={()=>{I(i);P('manual');reset()}}>{x.details.length?fmt(manual):'+ Isi'}</button>:x.details.length?fmt(manual):'—'}</td>
 <td><button className="vlink" aria-label={'Tautkan Revit '+x.code} disabled={edit||busy||!!x.bars.length||corrected} onClick={()=>{I(i);setLinkTarget(x.id||'');P('link')}}>{linked?fmt(revit):x.bars.length||corrected?'—':<><Link2 size={13}/> Tautkan</>}</button></td>
 <td>{fmt(total)}</td><td><button className={warn?'vwarning':''} onClick={()=>O(toggle(open,i))}>{status}{warn?' !':''}</button></td><td>{x.analysis||'Langsung'}</td></tr>
 {edit&&index===i&&<Manual item={{...x,total}} cancel={()=>P('')} save={({total:old,...next})=>apply(items.map((v,k)=>i===k?next:v),'Volume tersimpan.')}/>}
 {expanded&&<><tr className="vdetail"><td/><td colSpan={9}><strong>{x.code} · </strong>{corrected?'Koreksi menggantikan jumlah sumber. '+x.reason:linked&&x.details.length?'Manual + Revit. Pastikan lokasi yang sama tidak dihitung dua kali.':x.bars.length?'Volume berasal dari daftar pembesian.':linked?'Nilai berasal dari elemen tertaut. Klik volume Revit untuk memperbarui.':'Total merupakan jumlah rincian manual.'} {warn&&'Periksa sebelum mencetak.'} Wilayah: {bd.wilayah||'—'}. Sumber: {bd.sumber||'—'}.{bd.ahspSumber&&` Kode AHSP di sumber: ${bd.ahspSumber}.`} {ov.length>0&&<span className="voverlap">Tumpang tindih: {ov.map(([a,b])=>`ID ${x.readings[a].element_id||x.readings[a].uid} metode ${x.readings[a].method} + ${x.readings[b].method}`).join(' · ')}. Lepas salah satu tautan di bawah atau pisahkan pekerjaan. Bila sumber muncul lagi dari aturan otomatis, nonaktifkan aturan pekerjaan ini lebih dulu.</span>}</td></tr>
 {x.details.map((d,j)=><tr key={'d'+j} className="vdetail"><td/><td colSpan={2}>{d.location||'Rincian '+(j+1)}</td><td>{d.note||'—'}</td><td>{x.unit}</td><td>{fmt(d.qty)}</td><td colSpan={4}/></tr>)}
 {x.readings.map((r,j)=>{const dims=r.dimensions?.filter(n=>n>0),calc=dims?.length?dims.reduce((a,b)=>a*b,1):null,inOv=ov.some(([a,b])=>a===j||b===j);return <tr key={r.key} className="vdetail"><td/><td colSpan={2}>ID {r.element_id||r.uid} · {r.level} · {r.unit}</td><td>{r.label} · {r.method}<small>{r.source}</small></td><td>{r.unit}</td><td/><td>{fmt(c.items[i].sources[j].value)}</td><td colSpan={3}>{r.stale?'Data lama':c.items[i].sources[j].pending?'Periksa dimensi':r.choice===2?'Dimensi':r.choice===1?'Revit bersih':'Revit'} {dims?.map(fmt).join(' × ')}
  {calc!=null&&<small>Revit bersih {fmt(r.qty)} · Dimensi {fmt(calc)} · Selisih {fmt(calc-r.qty)} {r.unit}</small>}
  <span className="vchoice">{calc!=null&&<><button className="sbtn" disabled={busy} onClick={()=>chooseValue(i,j,1)}>Pakai Revit bersih</button><button className="sbtn" disabled={busy} onClick={()=>chooseValue(i,j,2)}>Pakai dimensi</button></>}{session&&<button className="sbtn" disabled={busy} onClick={()=>highlight(r.key)}>Sorot</button>}{inOv&&<button className="sbtn" disabled={busy} onClick={()=>detachReading(i,j)}>Lepas tautan ini</button>}</span></td></tr>})}</>}
 </React.Fragment>})}</tbody></Sheet>
 {!shown.length&&<p>{items.length?'Tidak ada hasil. Ubah kata kunci atau filter.':'Mulai dari Ambil dari Revit untuk jalur cepat, + Manual untuk mengetik volume, atau + Dari Revit untuk memilih elemen model.'}</p>}</div>
 <div className="vbar vfoot"><strong>{shown.length} dari {items.length} pekerjaan</strong>{totalHal>1&&<><button className="sbtn" disabled={edit||hal<=1} onClick={()=>setHalaman(hal-1)}>Sebelumnya</button><span>Hal {hal} dari {totalHal} · {PER_HALAMAN} per halaman</span><button className="sbtn" disabled={edit||hal>=totalHal} onClick={()=>setHalaman(hal+1)}>Berikutnya</button></>}<button disabled={edit} onClick={()=>{reset();F(filter==='Periksa'?'':'Periksa')}}>{rows.filter(r=>r.warn).length} perlu diperiksa</button><span>{notice||'Centang baris untuk memindahkan kelompok atau mengatur urutan.'}</span></div>
 </section></div>
}
