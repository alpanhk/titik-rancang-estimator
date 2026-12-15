import React,{useEffect,useMemo,useRef,useState} from 'react'
import {schedule,fields,saringanAktif,csvBukti,metodeTersedia,rowKey,nilaiPilihan,pilihanSubset} from './revitQuantities'
import ModelTree from './ModelTree'
import ModelProperties from './ModelProperties'
import ModelSpatial from './ModelSpatial'
import {elemIdOf,infoGeometri,rawRowsFromProps,resolveModelRef,rowsForElement,sourceInfoFromProps,teks} from './ModelRows'
import './RevitSchedule.css'
const fmt=(x:any)=>typeof x==='number'?x.toLocaleString('id-ID',{maximumFractionDigits:4}):x||'—'
const quantity=['count','area','volume','length','weight','exterior']
const materials=['count','material_area','material_volume']
export default function RevitSchedule(props:any){
 const {source,material,groups,open,useSelection,useSelectionSubset}=props
 const [filters,set]=useState<any>({}),[sort,order]=useState(material?'material':'category'),[dir,flip]=useState(1),[itemize,split]=useState(false),[idx,page]=useState(0),[detail,expand]=useState('')
 const [groupBy,group]=useState('')
 const [hitung,setHitung]=useState('')
 const [tampil,setTampil]=useState<any>({})
 const [pilih,setPilih]=useState<any>(new Set<string>())
 const [pesanSebagian,setPesanSebagian]=useState(false)
 const reset=()=>{page(0);expand('')}
 const change=(k:string,v:string)=>{set({...filters,[k]:v});reset()}
 // --- Panel Kuantitas Model (R11): seleksi inspeksi terpisah dari centang RAB.
 // selectedId adalah ID elemen string; pilih (Set rowKey) tetap alur RAB lama.
 const [selectedId,setSelectedId]=useState('')
 const [panelModel,setPanelModel]=useState(true),[panelTree,setPanelTree]=useState(true),[panelSpatial,setPanelSpatial]=useState(true),[panelProps,setPanelProps]=useState(true)
 const [jejak,setJejak]=useState(''),[pesanJejak,setPesanJejak]=useState('')
 const modelRef=useRef<HTMLElement>(null)
 // Viewer hanya dari baris snapshot eksternal yang diteruskan eksplisit (snapshotRows/rawRows/modelRows/snapshot.rows) — prop source jadwal/QTO tidak pernah menjadi sumber gambar, termasuk readings dari .tre3.
 const rawRows=useMemo(()=>rawRowsFromProps(props),[props.snapshotRows,props.rawRows,props.modelRows,props.snapshot])
 const srcInfo=useMemo(()=>sourceInfoFromProps(props,rawRows.length),[props.sourceInfo,props.info,props.snapshot,props.hasil,rawRows.length])
 const barisElemen=useMemo(()=>rowsForElement(source||[],selectedId),[source,selectedId])
 const barisPohon=useMemo(()=>(source||[]).filter((r:any)=>String(r.method||'').startsWith('material_')===material&&!r.stale),[source,material])
 const groupsById=useMemo(()=>new Map((groups||[]).map((g:any)=>[String(g.id),g])),[groups])
 const geo=useMemo(()=>infoGeometri(rawRows,selectedId,teks(barisElemen[0]?.uid),teks(barisElemen[0]?.link)),[rawRows,selectedId,barisElemen])
 const pilihElemen=(id:unknown)=>{const s=String(id??'');setSelectedId(s);setJejak('');setPesanJejak('')}
 // Viewer mengirim identitas kanonis "link|uid" (Viewer-kontrak.md); panel
 // menerjemahkannya ke element_id string agar pohon/tabel/properti cocok.
 const pilihDariSpatial=(id:string)=>{
  const s=String(id??'').trim();if(!s){pilihElemen('');return}
  const semua:any[]=[...(source||[]),...(rawRows||[])]
  const lulus=(pred:(r:any)=>boolean)=>semua.find(pred)
  const cocok=lulus((r:any)=>s===`${teks(r.link)}|${teks(r.uid)}`)
   ||lulus((r:any)=>s===teks(r.key))
   ||lulus((r:any)=>s===rowKey(r))
   ||lulus((r:any)=>s===teks(r.uid))
   ||lulus((r:any)=>s===elemIdOf(r))
  pilihElemen(cocok?elemIdOf(cocok)||s:s)
 }
 const telusuriKeRab=()=>{if(!selectedId)return;const h:any=barisElemen[0]||{};const m=props.sourceInfo?.model||props.hasil?.model||'';window.dispatchEvent(new CustomEvent('r11:show-boq',{detail:{v:1,elementId:selectedId,uid:teks(h.uid)||undefined,link:teks(h.link),key:teks(h.key)||undefined,modelId:m||undefined}}))}
 // R11 Integrasi: telusur masuk lewat prop focusRef {token,seq} dari route
 // shell (satu pemilik navigasi di main) — berlaku juga saat panel baru
 // terpasang sesudah mount. Seq yang sama tidak diterapkan dua kali;
 // sumber kosong belum mengonsumsi seq.
 const fokusSeqRef=useRef(-1)
 useEffect(()=>{
  const token=typeof props.focusRef?.token==='string'?props.focusRef.token.trim():''
  const seq=typeof props.focusRef?.seq==='number'?props.focusRef.seq:0
  if(!token||fokusSeqRef.current===seq||!(source||[]).length)return
  fokusSeqRef.current=seq
  set({});page(0);expand('')
  pilihDariSpatial(token)
  setJejak(token)
  setPanelModel(true);setPanelTree(true);setPanelSpatial(true);setPanelProps(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[props.focusRef?.token,props.focusRef?.seq,source])
 useEffect(()=>{
  if(!jejak)return
  const res=resolveModelRef(jejak,source||[])
  if(res.ambiguous)setPesanJejak(`Elemen ${jejak} cocok pada ${res.identities.length} elemen lintas tautan/model — semuanya disorot. Periksa UID/link pada properti untuk memastikan elemen yang dimaksud.`)
  else if(res.found)setPesanJejak(`Elemen ${jejak} ditemukan pada sumber panel ini.`)
  else setPesanJejak(`Elemen ${jejak} tidak ditemukan pada sumber panel ini. Proyek/model tidak diganti otomatis — periksa sumber yang dimuat.`)
  if(res.found)modelRef.current?.scrollIntoView({block:'nearest'})
 },[jejak,source])
 const dims=[...(material?['material']:[]),'category','family','type','level',...(source.some((r:any)=>r.zone)?['zone']:[])]
 const {items,total,missing}=useMemo(()=>schedule(source,material,filters,itemize,sort,dir,groupBy,hitung),[source,material,filters,itemize,sort,dir,groupBy,hitung])
 const penilaian=useMemo(()=>nilaiPilihan(source,pilih),[source,pilih])
 const subsetPilihan=useMemo(()=>pilihanSubset(source,pilih),[source,pilih])
 const metodeOpts=useMemo(()=>metodeTersedia(source,material),[source,material])
 const filtered=saringanAktif(filters)
 const togPilih=(k:string,on:boolean)=>setPilih((prev:any)=>{const next=new Set(prev);on?next.add(k):next.delete(k);return next})
 const pilihHasilFilter=()=>setPilih((prev:any)=>{const next=new Set(prev);for(const g of items)for(const r of (g.details||[]))next.add(rowKey(r));return next})
 const gunakanKeRab=()=>{
  if(penilaian.mode==='penuh'){
   setPesanSebagian(false)
   if(useSelection)useSelection(penilaian.groupIds)
   else{const g=(groups||[]).find((v:any)=>v.id===penilaian.groupIds[0]);if(g)open(g)}
   return
  }
  if(penilaian.mode==='sebagian'){
   // Subset per kunci baris: hanya baris tercentang yang dikirim sebagai
   // draf ke kartu RAB (backend memvalidasi kunci terhadap snapshot).
   const subset=pilihanSubset(source,pilih)
   if(subset.valid&&useSelectionSubset){setPesanSebagian(false);useSelectionSubset(subset.choices);return}
   setPesanSebagian(true)
  }
 }
 const downloadCsv=(rows:any[],isMaterial:boolean)=>{const blob=new Blob(['\ufeff'+csvBukti(rows,pilih)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=isMaterial?'bukti-material-takeoff.csv':'bukti-schedule-quantities.csv';a.click();URL.revokeObjectURL(url)}
 const metrics=(hitung?[hitung]:(material?materials:quantity)).filter(k=>(k==='count'||total[k]!==undefined)&&tampil[k]!==false)
 const kolomKandidat=[...new Set([...dims,...(itemize?['id']:[]),...(material?materials:quantity).filter(k=>k==='count'||source.some((r:any)=>r.method===k))])]
 const cols=[...(groupBy&&!itemize?[groupBy]:dims),...(itemize?['id']:[]),...metrics].filter((k,i,a)=>a.indexOf(k)===i&&tampil[k]!==false)
 const values=useMemo(()=>Object.fromEntries(dims.map(k=>[k,Array.from(new Set<string>(source.filter((r:any)=>r.method.startsWith('material_')===material).map((r:any)=>r[k]).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'id',{numeric:true}))])),[source,material])
 const limit=30,from=idx*limit
 return <section className="rv-sheet">
  <div className="rv-filter">
   <label>Cari di tabel<input placeholder="Tipe, famili, ID…" value={filters.search||''} onChange={e=>change('search',e.target.value)}/></label>
   {dims.filter(k=>['category','level','material','type','zone'].includes(k)).map(k=><label key={k}>{fields[k]}<select value={filters[k]||''} onChange={e=>change(k,e.target.value)}><option value="">Semua</option>{values[k].map(v=><option key={v}>{v}</option>)}</select></label>)}
   <button className="sbtn" onClick={()=>{set({});reset()}}>Hapus filter</button>
  </div>
  <section className="rv-model" ref={modelRef} aria-label="Kuantitas Model">
    <div className="rv-model-head">
     <h3>Kuantitas Model</h3>
     <span>Pohon struktur · inspeksi parameter · status hubungan · pratinjau pemetaan (OBQ-06/08/09/20/26)</span>
     <button type="button" className="sbtn" aria-expanded={panelModel} onClick={()=>setPanelModel(!panelModel)}>{panelModel?'Lipat panel model':'Buka panel model'}</button>
    </div>
    {srcInfo?<p className="rv-model-src" role="status">Sumber model: <b>{srcInfo.title||srcInfo.model||'—'}</b>{srcInfo.model&&srcInfo.title?<>{' · ID model '}{srcInfo.model}</>:null}{srcInfo.scope?<>{' · Lingkup '}{srcInfo.scope}</>:null}{srcInfo.stamp?<>{' · '}{srcInfo.stamp}</>:null}{srcInfo.path?<>{' · '}{srcInfo.path}</>:null} · {srcInfo.barisMentah} baris mentah{srcInfo.stale?<>{' · '}<b>kedaluwarsa</b></>:null}</p>
    :<p className="rv-model-src" role="status">Sumber model: baris pengukuran sesi/petik saat ini ({(source||[]).length} baris). Judul, ID model, lingkup, dan waktu tidak diteruskan pemanggil ke panel ini — tidak ada proyek/model yang dihubungkan otomatis.</p>}
    {pesanJejak&&<p className="rv-model-src" role="alert">{pesanJejak}</p>}
    {panelModel&&<div className="rv-model-grid">
     <section className="rv-mpanel" aria-label="Pohon struktur model">
      <div className="rv-mpanel-head"><h4>Pohon struktur model</h4><button type="button" className="sbtn" aria-expanded={panelTree} onClick={()=>setPanelTree(!panelTree)}>{panelTree?'Lipat':'Buka'}</button></div>
      {panelTree&&<ModelTree rows={barisPohon} selectedId={selectedId} onSelect={pilihElemen} onFilterNode={(dim,val)=>change(dim,val)}/>}
     </section>
     <section className="rv-mpanel" aria-label="Pratinjau spasial model">
      <div className="rv-mpanel-head"><h4>Pratinjau spasial</h4><button type="button" className="sbtn" aria-expanded={panelSpatial} onClick={()=>setPanelSpatial(!panelSpatial)}>{panelSpatial?'Lipat':'Buka'}</button></div>
      {panelSpatial&&<>
       <ModelSpatial rows={rawRows} selectedId={selectedId} onSelect={pilihDariSpatial}/>
       {!rawRows.length?<p className="qnote" role="status">Geometri tidak tersedia pada data yang diteruskan ke panel ini (baris schedule tidak memuat edges/dimensions), jadi pratinjau spasial tidak digambar dari tebakan. Teruskan baris snapshot mentah lewat prop snapshotRows agar Viewer dapat membaca edges.</p>
       :selectedId&&geo.ruasEdges===0?<p className="qnote" role="status">Elemen {selectedId} tidak memiliki edges pada {geo.barisCocok} baris mentah yang cocok{geo.adaDimensions?' (dimensions tersedia, edges kosong)':''}. Geometri tidak ditampilkan untuk elemen ini.</p>
       :<p className="qnote" role="status">{geo.ruasEdges} ruas edges pada baris mentah elemen terpilih.</p>}
      </>}
     </section>
     <section className="rv-mpanel" aria-label="Properti elemen terpilih">
      <div className="rv-mpanel-head"><h4>Properti &amp; kuantitas elemen</h4><button type="button" className="sbtn" aria-expanded={panelProps} onClick={()=>setPanelProps(!panelProps)}>{panelProps?'Lipat':'Buka'}</button></div>
      {panelProps&&<ModelProperties rows={barisElemen} elementId={selectedId} groupsById={groupsById} pickedRowKeys={pilih} perGroup={penilaian.perGroup} onTraceBoq={telusuriKeRab}/>}
     </section>
    </div>}
   </section>
   <div className="rv-tools"><b>{items.length} baris · {total.count} elemen unik</b>{filtered&&<span className="rv-flag">Subset tersaring — bukan kelompok penuh</span>}<button className="sbtn" disabled={!pilih.size} onClick={()=>downloadCsv(items,material)}>Unduh CSV pilihan ({pilih.size})</button>
   <label>Kelompokkan
    <select value={groupBy} disabled={itemize} onChange={e=>{group(e.target.value);order(e.target.value||dims[0]);flip(1);reset()}}>
      <option value="">Rincian lengkap</option>{dims.map(k=><option value={k} key={k}>{fields[k]}</option>)}
    </select></label>
   <label><input type="checkbox" checked={itemize} onChange={e=>{split(e.target.checked);order(e.target.checked?'id':groupBy||dims[0]);reset()}}/> Per elemen</label>
   <label><input type="checkbox" checked={!!filters.review} onChange={e=>{set({...filters,review:e.target.checked});reset()}}/> Hanya perlu diperiksa</label>
   <label>Kolom hitung<select aria-label="Kolom hitung" value={hitung} onChange={e=>{setHitung(e.target.value);reset()}}><option value="">Semua</option>{metodeOpts.map((m:any)=><option key={m.method} value={m.method}>{fields[m.method]||m.method} ({m.unit})</option>)}</select></label>
   <button className="sbtn" disabled={!items.length} onClick={pilihHasilFilter}>Pilih hasil filter</button>
   <button className="sbtn" disabled={!pilih.size} onClick={()=>setPilih(new Set())}>Bersihkan pilihan</button>
   {pilih.size>0&&<span className="rv-picked-tag">{pilih.size} elemen dipilih</span>}
   <button className="sbtn orange" disabled={!pilih.size} onClick={gunakanKeRab}>Gunakan pilihan ke RAB</button>
   <span>Klik judul untuk mengurutkan. Buka baris untuk memeriksa sumber.</span>
  </div>
  <div className="rv-kolom" aria-label="Kolom tampil"><span>Kolom tampil:</span>{kolomKandidat.map((k:string)=><label key={k}><input type="checkbox" checked={tampil[k]!==false} onChange={e=>setTampil({...tampil,[k]:e.target.checked})}/>{fields[k]||k}</label>)}</div>
  {pesanSebagian&&penilaian.mode==='sebagian'&&<div className="rv-audit" role="alert">Pilihan sebagian ({penilaian.selected} elemen) tidak dikirim karena ada baris terpilih tanpa kunci server/kelompok yang valid. Periksa pilihan atau bersihkan pilihan — subset yang valid dikirim persis per kunci baris tanpa melebar ke kelompok penuh.</div>}
  {material&&<p className="rv-explain">Satu elemen dapat memiliki beberapa bahan. Jumlah elemen unik dihitung sekali. Luas lapisan tidak sama dengan luas lantai.</p>}
  {!!total.review&&<div className="rv-audit" role="status">{total.review} pengukuran belum memiliki nilai. Subtotal hanya mencakup angka yang tersedia. Buka baris bertanda Periksa untuk melihat penyebabnya.</div>}
  {missing>0&&<p className="qnote">{missing} pengukuran kedaluwarsa dikeluarkan. Ambil ulang di Revit.</p>}
  <div className="rv-scroll"><table aria-label={material?'Material Takeoff':'Schedule/Quantities'}>
   <thead><tr>{cols.map(k=><th key={k} aria-sort={sort===k?dir===1?'ascending':'descending':'none'}><button onClick={()=>{flip(sort===k?-dir:1);order(k);reset()}}>{fields[k]} {sort===k?(dir===1?'↑':'↓'):'↕'}</button></th>)}</tr></thead>
   <tbody>{items.slice(from,from+limit).map((g:any)=><React.Fragment key={g.key}>
    <tr className={detail===g.key?'rv-on':''} onClick={()=>{const buka=detail!==g.key;expand(buka?g.key:'');if(buka&&g.details?.[0])pilihElemen(g.details[0].id)}}>{cols.map((k,i)=><td className={metrics.includes(k)?'rv-num':''} key={k}>{i===0?<button aria-expanded={detail===g.key}>{detail===g.key?'▾':'▸'} {fmt(g[k])}{!!g.review&&<small className="rv-flag">Periksa · {g.review}</small>}</button>:fmt(g[k])}</td>)}</tr>
    {detail===g.key&&<tr><td colSpan={cols.length}><div className="rv-detail">
     <strong>Rincian pengukuran · {g.count} elemen</strong>
     {penilaian.mode==='sebagian'?<p className="rv-audit" role="status">Pilihan pada tampilan ini adalah sebagian dari kelompok penuh. Yang tercentang dikirim persis sebagai subset per kunci baris ke kartu RAB (ditinjau di Tinjau RAB), tidak melebar ke kelompok penuh. Centang seluruh elemen kelompok untuk mengirim kelompok penuh.</p>:<p>Detail ini adalah kelompok penuh RAB. Membuka kelompok mengambil seluruh elemennya.</p>}
     <div className="rv-lines">{g.details.map((r:any,i:number)=>{const rk=rowKey(r);return <div key={i} className={(pilih.has(rk)?'rv-picked ':'')+(selectedId&&String(r.id)===selectedId?'rv-elem-on':'')} onClick={()=>pilihElemen(r.id)}>
      <label className="rv-pick"><input type="checkbox" aria-label={'Pilih elemen '+r.id+' '+(fields[r.method]||r.method)} checked={pilih.has(rk)} onChange={e=>togPilih(rk,e.target.checked)}/></label>
      <b title={r.uid}>ID {r.id}{r.link?' · tautan '+r.link:''}</b><span>{fields[r.method]||r.method}</span><b>{Number.isFinite(r.qty)?fmt(r.qty)+' '+r.unit:'Periksa'}</b><span>{r.type} · {r.level} · {r.basis||'Dasar ukur tidak tersedia'}</span>
     </div>})}</div>
     <div className="rv-tools">{Array.from(new Set(g.details.map((r:any)=>r.group).filter(Boolean))).map(id=>{
       const group=(groups||[]).find((v:any)=>v.id===id)
       if(!group)return null
       const st=penilaian.perGroup.find((x:any)=>x.id===id)
       const label=`${group.typeName} · ${group.level} · ${fields[group.method]||group.method} · ${fmt(group.qty)} ${group.unit} (${group.count} elemen)`
       if(group.linked)return <span key={group.id} className="rv-flag">Sudah di RAB · {label}</span>
       if(st?.full)return <button key={group.id} className="sbtn orange" onClick={()=>{if(useSelection)useSelection([group.id]);else open(group)}}>Gunakan kelompok ini ke RAB · {label}</button>
       const subGrup=subsetPilihan.choices.find((c:any)=>c.id===id)
       if(subGrup&&useSelectionSubset)return <button key={group.id} className="sbtn orange" onClick={()=>useSelectionSubset([subGrup])}>Gunakan subset {st?.selected||0} elemen ini ke RAB · {label}</button>
       return <span key={group.id} className="rv-flag">Sebagian terpilih ({st?.selected||0}/{st?.total||0}) — kunci subset tidak valid · {label}</span>
     })}</div>
    </div></td></tr>}
   </React.Fragment>)}</tbody>
   <tfoot><tr><td colSpan={Math.max(cols.length-metrics.length,0)}>Subtotal sumber penuh sesuai filter & kolom hitung (bukan hanya pilihan)</td>{metrics.map(k=><td className="rv-num" key={k}>{fmt(total[k])}</td>)}</tr></tfoot>
  </table></div>
  {!items.length&&<p className="qnote">Tidak ada pengukuran yang sesuai. Hapus filter atau periksa lingkup di Revit.</p>}
  <div className="rv-tools"><span>— berarti data tidak tersedia. Nilai nol tetap ditampilkan.</span>
   {items.length>limit&&<><button className="sbtn" disabled={!idx} onClick={()=>{page(idx-1);expand('')}}>Sebelumnya</button>{idx+1} / {Math.ceil(items.length/limit)}<button className="sbtn" disabled={from+limit>=items.length} onClick={()=>{page(idx+1);expand('')}}>Berikutnya</button></>}
  </div>
 </section>
}

