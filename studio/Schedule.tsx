import React,{useState} from 'react'
import {parseAngka} from './money'

const fmt=(v:number)=>v.toLocaleString('id-ID',{maximumFractionDigits:6})
// Volume adalah angka pengukuran: 1,25 dan 1.25 sama-sama 1.25 (bukan uang, tanpa pemisah ribuan).
const num=(s:string)=>parseAngka(s)??NaN
const qtyOk=(v:number)=>Number.isFinite(v)&&v>=0
const list=(items:any[])=>items.map((i,k)=><option key={i.id} value={k}>{i.code} · {i.name}</option>)
const validWeek=(v:number)=>Number.isInteger(v)&&v>=1&&v<=520

export default function Schedule(props:any){
 return <Plan key={props.p.code+'-'+props.p.revision+'-'+props.p.name} {...props}/>
}

function Plan({p,c,save,action,route}:any){
 const [tab,select]=useState(route?.tab===1||route?.tab===2?route.tab:0),[busy,setBusy]=useState(false)
 const [index,setIndex]=useState(0),[alloc,setAlloc]=useState<string[]>(()=>p.items[0]?.weekly.map(String)||[])
 const [start,setStart]=useState(1),[duration,setDuration]=useState(1)
 const [label,setLabel]=useState('Rencana '+(p.baselines.length+1))
 const [note,setNote]=useState(''),[reviewer,setReviewer]=useState(p.reviewer||'')
 const [row,setRow]=useState(0)
 const b=p.baselines.at(-1),i=p.items[index],fixed=b?.items[row]
 const [week,setWeek]=useState(()=>Math.min(520,(b?.progress.reduce((m:number,v:any)=>Math.max(m,v.week),0)||0)+1))
 const [amount,setAmount]=useState('')
 const actual=b?.progress.filter((x:any)=>x.id===fixed?.id)||[]
 const remain=(fixed?.qty||0)-actual.reduce((s:number,x:any)=>s+x.qty,0)
 const duplicated=actual.some((x:any)=>x.week===week)
 const target=c.items[index]?.qty||0
 const values=alloc.map(num),valid=values.every(qtyOk),sum=values.reduce((s:number,q:number)=>s+q,0)
 const ready=valid&&alloc.length>0&&alloc.length<=520&&target>0&&Math.abs(sum-target)<=1e-6
 const missing=p.items.filter((v:any)=>!v.weekly.length).length
 async function run(fn:()=>Promise<any>){if(busy)return;setBusy(true);try{await fn()}finally{setBusy(false)}}
 function choose(k:number){setIndex(k);setAlloc(p.items[k].weekly.map(String));setStart(1);setDuration(1)}
 function spread(){
  const next=Array(start-1).fill('0')
  for(let k=0;k<duration;k++)next.push(String(k===duration-1?target-(target/duration)*(duration-1):target/duration))
  setAlloc(next)
 }
 const numeric=(name:string,value:number,update:(v:number)=>void)=><label>{name} <input type="number" min={1} max={520} value={value||''} onChange={e=>update(+e.target.value)} style={{width:85}}/></label>
 return <section className="ws panel ws-pad" style={{marginBottom:18}}>
 <div className="ws-actions">{['Alokasi mingguan','Baseline','Opname pekerjaan'].map((t,k)=><button type="button" key={t} className={tab===k?'sbtn orange':'sbtn'} onClick={()=>select(k)}>{t}</button>)}</div>
 <fieldset disabled={busy} style={{border:0,padding:0,margin:'18px 0 0',minWidth:0}}>
 {tab===0&&(i?<><label>Pekerjaan <select style={{maxWidth:'75%'}} value={index} onChange={e=>choose(+e.target.value)}>{list(p.items)}</select></label>
 <p>Volume RAB <strong>{fmt(target)} {i.unit}</strong> · {missing} pekerjaan belum dijadwalkan</p>
 <div className="ws-actions">{numeric('Mulai minggu',start,setStart)}{numeric('Durasi (minggu)',duration,setDuration)}
 <button type="button" className="sbtn" disabled={!validWeek(start)||!validWeek(duration)||start+duration>521||!(target>0)} onClick={spread}>Bagi rata</button>
 <button type="button" className="sbtn" disabled={alloc.length>=520} onClick={()=>setAlloc([...alloc,'0'])}>+ Minggu</button>
 <button type="button" className="sbtn" disabled={!alloc.length} onClick={()=>setAlloc(alloc.slice(0,-1))}>Hapus minggu terakhir</button></div>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(120px,1fr))',maxHeight:240,overflow:'auto',gap:12,margin:'14px 0'}}>
 {alloc.map((v,k)=><label key={k}>Minggu {k+1}<input style={{width:'100%'}} inputMode="decimal" value={v} onChange={e=>setAlloc(alloc.map((x,j)=>j===k?e.target.value:x))}/></label>)}</div>
 <div className="ws-actions"><button className="sbtn orange" disabled={!ready} onClick={()=>run(()=>save({...p,items:p.items.map((item:any,k:number)=>k===index?{...item,weekly:values}:item)}))}>Simpan alokasi</button>
 <button className="sbtn" onClick={()=>choose(index)}>Pulihkan alokasi</button>
 <span>{valid?'Terjadwal '+fmt(sum)+' '+i.unit+' · Selisih '+fmt(target-sum):'Gunakan desimal koma atau titik (mis. 1,25); pemisah ribuan tidak dipakai untuk volume.'}</span></div>
 {b&&<p>Perubahan jadwal tidak mengubah baseline aktif. Simpan baseline baru jika rencana resmi telah berubah.</p>}</>:<p>Tambahkan pekerjaan RAB terlebih dahulu.</p>)}
 {tab===1&&<><p>{b?'Baseline aktif '+b.name+(b.date?' · '+b.date:'')+' · '+b.progress.length+' catatan opname':'Belum ada baseline.'} Rencana baru akan memulai riwayat progres terpisah.</p>
 <div className="ws-actions"><label>Nama baseline <input value={label} onChange={e=>setLabel(e.target.value)}/></label>
 <button className="sbtn orange" disabled={!label.trim()||!p.reviewer.trim()||missing>0||c.issues.length>0||!p.items.length} onClick={()=>run(()=>action('freeze',{label:label.trim()}))}>Tetapkan baseline</button></div>
 <p>{!p.reviewer.trim()?'Isi nama pemeriksa di Daftar proyek.':'Pemeriksa · '+p.reviewer} {missing>0&&missing+' pekerjaan belum dijadwalkan.'} {c.issues.length>0&&'Periksa '+c.issues.length+' temuan di Pusat dokumen.'}</p>
 {p.baselines.slice().reverse().map((x:any,k:number)=><div className="ws-line" key={k}><strong>{x.name}</strong><span>{x.date} · {x.items.length} pekerjaan · {x.progress.length} opname</span></div>)}</>}
 {tab===2&&(fixed?<><p>Baseline aktif · {b.name}</p><label>Pekerjaan <select style={{maxWidth:'75%'}} value={row} onChange={e=>{setRow(+e.target.value);setAmount('');setNote('')}}>{list(b.items)}</select></label>
 <p>Volume tersisa <strong>{fmt(remain)} {fixed.unit}</strong> dari {fmt(fixed.qty)} {fixed.unit}. Catat tambahan minggu ini, tanpa menjumlahkan minggu sebelumnya.</p>
 <div className="ws-actions">{numeric('Minggu',week,setWeek)}<label>Volume ({fixed.unit}) <input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
 <label>Bukti opname <input placeholder="Nomor berita acara" value={note} onChange={e=>setNote(e.target.value)}/></label>
 <label>Pemeriksa <input value={reviewer} onChange={e=>setReviewer(e.target.value)}/></label>
 <button className="sbtn orange" disabled={!validWeek(week)||duplicated||!qtyOk(num(amount))||num(amount)>remain+1e-7||!note.trim()||!reviewer.trim()} onClick={()=>run(()=>action('record',{index:row,week,qty:num(amount),note:note.trim(),reviewer:reviewer.trim()}))}>Simpan opname</button></div>
 {duplicated&&<p>Minggu ini sudah dicatat untuk pekerjaan yang dipilih.</p>}
 {actual.sort((x:any,y:any)=>x.week-y.week).map((v:any)=><div key={v.week} className="ws-line"><strong>Minggu {v.week} · {fmt(v.qty)} {fixed.unit}</strong><span>{v.note} · {v.reviewer}</span></div>)}</>:<p>Tetapkan baseline terlebih dahulu.</p>)}</fieldset></section>
}
