import Sheet from './Sheet'
import React,{useState,useEffect} from 'react'
import {invoke} from '@tauri-apps/api/core'
import Editor from './Editor'
import Schedule from './Schedule'
import Bim from './Bim'
const labels=['Alat proyek','Pengaturan proyek','Pekerjaan & volume','Koneksi Revit','Harga dasar','Analisis harga satuan','Jadwal & opname','Kebutuhan konstruksi','Cetak jilid','Riwayat revisi','Pemetaan volume','Pembesian','Kontrol 5D']
function Print({data,call}){
 const [order,pick]=useState(data.pages.slice(0,6).filter(x=>!x[1]).map(x=>x[0])),[a3,size]=useState(false),[busy,set]=useState(false)
 function move(i,n){let v=order.slice();v.splice(i+n,0,...v.splice(i,1));pick(v)}
 return <><div className="ws-controls"><select onChange={e=>size(e.target.value==='A3')}><option>A4</option><option>A3</option></select><button onClick={()=>pick(data.pages.filter(x=>!x[1]).map(x=>x[0]))}>Pilih tersedia</button><button onClick={()=>pick([])}>Kosongkan</button><button className="sbtn orange" disabled={busy||!order.length} onClick={async()=>{set(true);try{await call('print_book',{p:data.p,pages:order,a3})}finally{set(false)}}}>{busy?'Menyiapkan lewat Excel…':'Cetak PDF · '+order.length+' bagian'}</button></div><div className="split"><div>{data.pages.map(([n,why])=><label className="pickline" key={n}><input type="checkbox" disabled={!!why} checked={order.includes(n)} onChange={e=>pick(e.target.checked?[...order,n]:order.filter(x=>x!==n))}/>{n}<small>{why}</small></label>)}</div><div><h3>Urutan cetak</h3>{order.map((n,i)=><div className="ws-line" key={n}>{i+1}. {n}<span><button className="sbtn" disabled={!i} onClick={()=>move(i,-1)}>↑</button><button className="sbtn" disabled={i===order.length-1} onClick={()=>move(i,1)}>↓</button></span></div>)}</div></div></>
}
function History({data,set}){
 const [rows,list]=useState([]),[error,msg]=useState('')
 const path=data.path
 useEffect(()=>{if(path)invoke('revision',{path,rev:null}).then(list).catch(e=>msg(String(e)))},[path])
 return <><p>{error||(!path?'Simpan proyek untuk memulai riwayat.':'Buka revisi sebagai salinan. Gunakan Simpan sebagai untuk membuat berkas baru.')}</p>{rows.map(([rev,date,note])=><div className="ws-line" key={rev}>#{rev} · {date} · {note}<button className="sbtn" onClick={()=>invoke('revision',{path,rev}).then(set).catch(e=>msg(String(e)))}>Buka salinan</button></div>)}</>
}
export default function Tools({data,tool,advanced,go,save,action,call,set,close}){
 const {p,c}=data
 const fmt=n=>n.toLocaleString('id-ID',{maximumFractionDigits:4})
 const table=(cols,rows)=>rows.length?<Sheet><thead><tr>{cols.map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,k)=><td key={k}>{v}</td>)}</tr>)}</tbody></Sheet>:<p>Belum ada data untuk bagian ini.</p>
 return <div className="ws extras"><div className="overview-heading"><h1>{labels[tool]}</h1><button className="sbtn" onClick={close}>Kembali</button></div><div className="panel ws-pad">
 {tool===0&&<div className="split">{labels.slice(1).map((x,i)=><button className="sbtn" key={x} onClick={()=>advanced(i+1)}>{x}</button>)}</div>}
 {tool===1&&<><p>Tarif dan susunan pekerjaan {p.rates_locked?'terkunci':'dapat diedit'}. Volume dan progres tetap dapat berubah.</p><button className="sbtn" onClick={()=>save({...p,rates_locked:!p.rates_locked})}>{p.rates_locked?'Buka kunci harga':'Kunci harga'}</button><button className="sbtn" onClick={()=>go(6)}>Data proyek</button></>}
 {tool===4&&<><button className="sbtn" onClick={()=>go(2)}>Tabel harga dasar</button><button className="sbtn" onClick={()=>advanced(5)}>Ubah analisis</button></>}
 {[2,5,11].includes(tool)&&<Editor {...{p,c,save,page:tool}}/>}
 {[3,10].includes(tool)&&<Bim {...{p,c,save,initialPath:data.session}}/>}
 {tool===6&&<Schedule {...{p,c,save,action}}/>}
 {tool===7&&table(['Kode','Sumber daya','Kebutuhan','Sat.','Jadwal'],data.demand.map(([k,v,b])=>{const r=p.resources.find(x=>x.code===k);return [k,r?.name,fmt(v),r?.unit,b?'Belum lengkap':'Lengkap']}))}
 {tool===8&&<Print {...{data,call}}/>}
 {tool===9&&<History {...{data,set}}/>}
 {tool===12&&table(['WBS','Uraian','Baseline','Saat ini','Selisih','Status'],data.delta.map(([k,n,b,v,s])=>[k,n,fmt(b),fmt(v),fmt(v-b),s]))}
 </div></div>
}
