import Sheet from './Sheet'
import React,{useState,useEffect} from 'react'
import {ChevronDown,ChevronRight,Plus,RefreshCw,Link2,Search,ArrowUp,ArrowDown} from 'lucide-react'
import {matcher} from './search'
import Editor from './Editor'
import Bim from './Bim'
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

export default function Volume({p,c,save,advanced,session}){
 const [q,Q]=useState(''),[group,G]=useState(''),[filter,F]=useState(''),[selected,S]=useState<number[]>([]),[dest,D]=useState(''),[open,O]=useState<number[]>([]),[panel,P]=useState(''),[index,I]=useState(-1),[busy,B]=useState(false),[notice,N]=useState('')
 const [pending,stage]=useState(null)
 const items=p.items
 const groups=Array.from(new Set<string>(items.map(x=>x.group).filter(Boolean)))
 const rows=items.map((x,i)=>{
  const total=c.items[i].qty,manual=sum(x.details.map(d=>d.qty)),linked=x.readings.length>0
  const revit=sum(c.items[i].sources.map(r=>r.value))
  const corrected=x.override_qty!=null
  const mixed=linked&&x.details.length>0
  const warn=corrected||mixed||total<=0||x.readings.some((r,j)=>r.stale||c.items[i].sources[j].pending)||x.bars.some(b=>b.stale)
  const status=corrected?'Koreksi':mixed?'Campuran':x.bars.length?'BBS':linked?'Revit':x.details.length?'Manual':'Kosong'
  return {x,i,total,manual,revit,linked,corrected,warn,status}
 })
 const match=matcher(q)
 const shown=rows.filter(({x,status,warn})=>(!group||x.group===group)&&(!filter||(filter==='Periksa'?warn:status===filter))&&match({...x,more:[x.analysis,...x.details.map(d=>d.location+' '+d.note),...x.readings.map(r=>r.element_id+' '+r.level+' '+r.label)].join(' ')}))
 const reset=()=>{S([]);D('');N('')}
 useEffect(()=>{S([]);D('');O([]);P('');stage(null);Q('');G('');F('')},[p])
 const toggle=(arr,i)=>arr.includes(i)?arr.filter(v=>v!==i):[...arr,i]
 async function persist(next,msg){
  if(busy)return false
  B(true)
  try{const ok=await save(next);if(ok){P('');N(msg)}return ok}finally{B(false)}
 }
 const apply=(list,msg)=>persist({...p,items:list,approved:false},msg)
 function move(dir){
  const order=items.map((x,i)=>i)
  for(const i of dir<0?[...order]:[...order].reverse()){
   const j=i+dir
   if(j>=0&&j<items.length&&selected.includes(order[i])&&!selected.includes(order[j]))[order[i],order[j]]=[order[j],order[i]]
  }
  return apply(order.map(i=>items[i]),'Urutan tersimpan.')
 }
 const all=shown.length>0&&selected.length===shown.length
 if(panel==='new'||panel==='model'||panel==='link')return <div className="ws">
 <div className="vbar"><button className="sbtn" onClick={()=>{stage(null);P('')}}>← Lembar volume</button>
 <strong>{panel==='link'?'Pilih sumber Revit':panel==='model'?'Buat pekerjaan tanpa volume manual':'Tambah pekerjaan manual'}</strong></div>
 {panel==='link'?<Bim staging={!!pending} p={pending||p} c={pending?{...c,items:[...c.items,{qty:0}]}:c} save={next=>persist(next,'Volume Revit tersimpan.')} initialPath={session} initialIndex={index}/>:
 <Editor p={p} c={c} page={2} adding fromModel={panel==='model'} save={async next=>{
 if(panel==='model'){stage(next);I(next.items.length-1);P('link');return true}
 return persist(next,'Pekerjaan tersimpan.')
 }}/>}</div>
 const edit=panel==='manual'
 return <div className="ws vpage">
 <div className="overview-heading"><div><h1>Volume & pemetaan</h1><p>Klik uraian untuk melihat rincian. Klik angka di kolom Manual untuk mengubahnya.</p></div>
 <div className="ws-actions"><button className="sbtn" disabled={edit} onClick={()=>{I(0);P('link')}}><RefreshCw size={14}/>Sinkronkan</button>
 <button className="sbtn orange" disabled={edit||p.rates_locked} onClick={()=>P('new')}><Plus size={15}/>Manual</button>
 <button className="sbtn" disabled={edit||p.rates_locked} onClick={()=>P('model')}><Plus size={15}/>Dari Revit</button></div></div>
 <section className="panel vsheet">
 <fieldset disabled={edit||busy} className="vbar">
 <label><Search size={15}/><input type="search" aria-label="Cari volume" placeholder="Cari WBS, uraian, ID Revit…" value={q} onChange={e=>{reset();Q(e.target.value)}}/></label>
 <select aria-label="Kelompok pekerjaan" value={group} onChange={e=>{reset();G(e.target.value)}}><option value="">Semua kelompok</option>{groups.map(g=><option key={g}>{g}</option>)}</select>
 <select aria-label="Sumber volume" value={filter} onChange={e=>{reset();F(e.target.value)}}><option value="">Semua sumber</option>{['Manual','Revit','Campuran','Koreksi','BBS','Kosong','Periksa'].map(g=><option key={g}>{g}</option>)}</select>
 <button className="sbtn" onClick={()=>O(open.length?[]:shown.map(r=>r.i))}>{open.length?'Tutup rincian':'Buka rincian'}</button>
 <button className="sbtn" onClick={()=>advanced(2)}>Edit pekerjaan</button>
 {(q||filter||group)&&<button className="sbtn" onClick={()=>{reset();Q('');F('');G('')}}>Hapus filter</button>}
 </fieldset>
 {p.rates_locked&&<p>Susunan dikunci. Buka kunci harga di pengaturan proyek untuk menambah atau mengatur pekerjaan.</p>}
 {selected.length>0&&<fieldset disabled={busy||edit||p.rates_locked} className="vbar vsel">
 <strong>{selected.length} dipilih</strong><input list="vgroups" aria-label="Kelompok tujuan" placeholder="Pilih atau ketik kelompok baru" value={dest} onChange={e=>D(e.target.value)}/><datalist id="vgroups">{groups.map(g=><option key={g} value={g}/>)}</datalist>
 <button className="sbtn orange" disabled={!dest.trim()} onClick={()=>apply(items.map((x,i)=>selected.includes(i)?{...x,group:dest.trim()}:x),'Kelompok tersimpan.')}>Pindahkan</button>
 {q||group||filter?<span>Hapus filter untuk mengurutkan.</span>:<><button className="sbtn" disabled={selected.every(i=>i<selected.length)} onClick={()=>move(-1)}><ArrowUp size={14}/>Naik</button><button className="sbtn" disabled={selected.every(i=>i>=items.length-selected.length)} onClick={()=>move(1)}><ArrowDown size={14}/>Turun</button></>}
 <button className="sbtn" onClick={reset}>Batal</button></fieldset>}
 <div className="vgrid"><Sheet><thead><tr><th><input type="checkbox" aria-label="Pilih semua hasil" checked={all} disabled={edit||busy||p.rates_locked||!shown.length} onChange={()=>S(all?[]:shown.map(r=>r.i))}/></th>
 {['WBS','Kelompok','Uraian pekerjaan','Sat.','Manual','Revit','Volume RAB','Sumber','AHSP'].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{shown.map(({x,i,total,manual,revit,linked,corrected,warn,status})=>{
 const expanded=open.includes(i),canEdit=!linked&&!corrected&&!x.bars.length&&!x.details.some(d=>d.note.includes(' = '))
 const Icon=expanded?ChevronDown:ChevronRight
 return <React.Fragment key={x.id||i}><tr className={selected.includes(i)?'vpicked':''}>
 <td><input aria-label={'Pilih '+x.code} type="checkbox" checked={selected.includes(i)} disabled={edit||busy||p.rates_locked} onChange={()=>S(toggle(selected,i))}/></td>
 <td>{x.code}</td><td>{x.group||'—'}</td><td><button className="vname" aria-expanded={expanded} onClick={()=>O(toggle(open,i))}><Icon size={14}/>{x.name}</button></td><td>{x.unit}</td>
 <td>{canEdit?<button className="vqty" aria-label={'Edit volume '+x.code} disabled={edit||busy} onClick={()=>{I(i);P('manual');reset()}}>{x.details.length?fmt(manual):'+ Isi'}</button>:x.details.length?fmt(manual):'—'}</td>
 <td><button className="vlink" aria-label={'Tautkan Revit '+x.code} disabled={edit||busy||!!x.bars.length||corrected} onClick={()=>{I(i);P('link')}}>{linked?fmt(revit):x.bars.length||corrected?'—':<><Link2 size={13}/> Tautkan</>}</button></td>
 <td>{fmt(total)}</td><td><button className={warn?'vwarning':''} onClick={()=>O(toggle(open,i))}>{status}{warn?' !':''}</button></td><td>{x.analysis||'Langsung'}</td></tr>
 {edit&&index===i&&<Manual item={{...x,total}} cancel={()=>P('')} save={({total:old,...next})=>apply(items.map((v,k)=>i===k?next:v),'Volume tersimpan.')}/>}
 {expanded&&<><tr className="vdetail"><td/><td colSpan={9}><strong>{x.code} · </strong>{corrected?'Koreksi menggantikan jumlah sumber. '+x.reason:linked&&x.details.length?'Manual + Revit. Pastikan lokasi yang sama tidak dihitung dua kali.':x.bars.length?'Volume berasal dari daftar pembesian.':linked?'Nilai berasal dari elemen tertaut. Klik volume Revit untuk memperbarui.':'Total merupakan jumlah rincian manual.'} {warn&&'Periksa sebelum mencetak.'}</td></tr>
 {x.details.map((d,j)=><tr key={'d'+j} className="vdetail"><td/><td colSpan={2}>{d.location||'Rincian '+(j+1)}</td><td>{d.note||'—'}</td><td>{x.unit}</td><td>{fmt(d.qty)}</td><td colSpan={4}/></tr>)}
 {x.readings.map((r,j)=><tr key={r.key} className="vdetail"><td/><td colSpan={2}>ID {r.element_id} · {r.level}</td><td>{r.label} · {r.method}</td><td>{r.unit}</td><td/><td>{fmt(c.items[i].sources[j].value)}</td><td colSpan={3}>{r.stale?'Data lama':c.items[i].sources[j].pending?'Periksa dimensi':r.choice===2?'Dimensi':'Revit'} {r.dimensions?.filter(n=>n>0).map(fmt).join(' × ')}</td></tr>)}</>}
 </React.Fragment>})}</tbody></Sheet>
 {!shown.length&&<p>{items.length?'Tidak ada hasil. Ubah kata kunci atau filter.':'Mulai dari + Manual untuk mengetik volume, atau + Dari Revit untuk memilih elemen model.'}</p>}</div>
 <div className="vbar vfoot"><strong>{shown.length} dari {items.length} pekerjaan</strong><button disabled={edit} onClick={()=>{reset();F(filter==='Periksa'?'':'Periksa')}}>{rows.filter(r=>r.warn).length} perlu diperiksa</button><span>{notice||'Centang baris untuk memindahkan kelompok atau mengatur urutan.'}</span></div>
 </section></div>
}
