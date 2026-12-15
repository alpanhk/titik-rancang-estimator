import Sheet from './Sheet'
import React,{useState,useEffect} from 'react'
import {invoke} from '@tauri-apps/api/core'
import Editor from './Editor'
import Schedule from './Schedule'
import Bim from './Bim'
import QuickTakeoff from './QuickTakeoff'
import {assessExport,exportSnapshot,printChanged} from './shellExport'
const labels=['Alat proyek','Pengaturan proyek','Pekerjaan & volume','Koneksi Revit','Harga dasar','Analisis harga satuan','Jadwal & opname','Kebutuhan konstruksi','Cetak jilid','Riwayat revisi','Pemetaan volume','Pembesian','Kontrol 5D','Database master','Proyek baru','Ambil dari Revit']
function Print({data,call,go}){
 const [order,pick]=useState(data.pages.slice(0,6).filter(x=>!x[1]).map(x=>x[0])),[a3,size]=useState(false),[busy,set]=useState(false),[confirmPrint,setConfirmPrint]=useState(null),[note,setNote]=useState('')
 function invalidate(){if(confirmPrint){setConfirmPrint(null);setNote('Konfirmasi cetak dibatalkan karena ukuran kertas atau pilihan lembar berubah. Periksa kembali lalu cetak ulang.')}}
 function move(i,n){invalidate();let v=order.slice();v.splice(i+n,0,...v.splice(i,1));pick(v)}
 function requestPrint(){if(busy||!order.length)return;setNote('');setConfirmPrint({assessment:assessExport({kind:'print',p:data.p,issues:data.c?.issues,warnings:data.p?.warnings}),snapshot:exportSnapshot(data.p,data.c,data.path),pages:order.slice(),a3})}
 async function runPrint(){if(!confirmPrint||busy)return;if(printChanged(confirmPrint,{snapshot:exportSnapshot(data.p,data.c,data.path),pages:order,a3})){setConfirmPrint(null);setNote('Proyek, ukuran kertas, atau urutan lembar berubah sejak pemeriksaan cetak dibuka. Persetujuan dibatalkan — periksa kembali lalu cetak ulang.');return}set(true);try{await call('print_book',{p:data.p,pages:confirmPrint.pages,a3:confirmPrint.a3,draftConfirmed:undefined});setConfirmPrint(null)}finally{set(false)}}
 return <>{note&&<p className="ws-issue" role="alert">{note}</p>}{confirmPrint&&<div className="panel ws-pad print-confirm" role="group" aria-label="Konfirmasi cetak jilid"><h3>{confirmPrint.assessment.level==='blocked'?'Cetak jilid diblokir':'Periksa sebelum cetak jilid'}</h3><p><strong>{data.p.name||'—'}</strong> · Revisi R{String(data.p.revision).padStart(2,'0')} · Periode {data.p.period||'—'} · Profil {data.p.profile||'—'}</p><p>Total RAB: {'Rp'+Number(data.c?.total||0).toLocaleString('id-ID',{maximumFractionDigits:0})} · Masalah aktif: {confirmPrint.assessment.problems.length} · Ukuran kertas: {confirmPrint.a3?'A3':'A4'} · {confirmPrint.pages.length} bagian</p><div className="print-order"><h4>Urutan cetak</h4><ol>{confirmPrint.pages.map((n,i)=><li key={i}>{n}</li>)}</ol></div>{confirmPrint.assessment.blockers.map((b,i)=><p className="ws-issue" key={i}>{b}</p>)}{confirmPrint.assessment.problems.map((v,i)=><p className="ws-issue" key={i}>{v}</p>)}<div className="ws-actions">{confirmPrint.assessment.level!=='clean'&&go&&<button type="button" className="sbtn" disabled={busy} onClick={()=>{setConfirmPrint(null);go(5,{tab:1})}}>Buka pemeriksaan</button>}<button type="button" className="sbtn" disabled={busy} onClick={()=>setConfirmPrint(null)}>Batal</button>{confirmPrint.assessment.level==='clean'&&<button type="button" className="sbtn orange" disabled={busy} onClick={runPrint}>{busy?'Menyiapkan lewat Excel…':'Cetak PDF · '+confirmPrint.pages.length+' bagian'}</button>}</div></div>}<div className="ws-controls"><select aria-label="Ukuran kertas cetak" value={a3?'A3':'A4'} onChange={e=>{invalidate();size(e.target.value==='A3')}}><option>A4</option><option>A3</option></select><button onClick={()=>{invalidate();pick(data.pages.filter(x=>!x[1]).map(x=>x[0]))}}>Pilih tersedia</button><button onClick={()=>{invalidate();pick([])}}>Kosongkan</button><button className="sbtn orange" disabled={busy||!order.length} onClick={requestPrint}>{busy?'Menyiapkan lewat Excel…':'Cetak PDF · '+order.length+' bagian'}</button></div><div className="split"><div>{data.pages.map(([n,why])=><label className="pickline" key={n}><input type="checkbox" disabled={!!why} checked={order.includes(n)} onChange={e=>{invalidate();pick(e.target.checked?[...order,n]:order.filter(x=>x!==n))}}/>{n}<small>{why}</small></label>)}</div><div><h3>Urutan cetak</h3>{order.map((n,i)=><div className="ws-line" key={n}>{i+1}. {n}<span><button className="sbtn" disabled={!i} onClick={()=>move(i,-1)}>↑</button><button className="sbtn" disabled={i===order.length-1} onClick={()=>move(i,1)}>↓</button></span></div>)}</div></div></>
}
function History({data,set}){
 const [rows,list]=useState([]),[error,msg]=useState('')
 const path=data.path
 useEffect(()=>{if(path)invoke('revision',{path,rev:null}).then(list).catch(e=>msg(String(e)))},[path])
 return <><p>{error||(!path?'Simpan proyek untuk memulai riwayat.':'Buka revisi sebagai salinan. Gunakan Simpan sebagai untuk membuat berkas baru.')}</p>{rows.map(([rev,date,note])=><div className="ws-line" key={rev}>#{rev} · {date} · {note}<button className="sbtn" onClick={()=>invoke('revision',{path,rev}).then(set).catch(e=>msg(String(e)))}>Buka salinan</button></div>)}</>
}
export default function Tools({data,tool,advanced,go,save,action,call,set,close,route,blankForRevit}){
 const {p,c}=data
 const fmt=n=>n.toLocaleString('id-ID',{maximumFractionDigits:4})
 const table=(cols,rows)=>rows.length?<Sheet><thead><tr>{cols.map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,k)=><td key={k}>{v}</td>)}</tr>)}</tbody></Sheet>:<p>Belum ada data untuk bagian ini.</p>
 return <div className="ws extras"><div className="overview-heading"><h1>{labels[tool]}</h1><button className="sbtn" onClick={close}>Kembali</button></div><div className="panel ws-pad">
 {tool===0&&<div className="split">{labels.slice(1).map((x,i)=><button className="sbtn" key={x} onClick={()=>advanced(i+1,route||{})}>{x}</button>)}</div>}
 {tool===1&&<><p>Tarif dan susunan pekerjaan {p.rates_locked?'terkunci':'dapat diedit'}. Volume dan progres tetap dapat berubah.</p><button className="sbtn" onClick={()=>save({...p,rates_locked:!p.rates_locked})}>{p.rates_locked?'Buka kunci harga':'Kunci harga'}</button><button className="sbtn" onClick={()=>go(6)}>Data proyek</button></>}
 {tool===4&&<><button className="sbtn" onClick={()=>go(2)}>Tabel harga dasar</button><button className="sbtn" onClick={()=>advanced(5)}>Ubah analisis</button></>}
 {[2,5,11].includes(tool)&&<Editor {...{p,c,save,page:tool,route}}/>}
 {[3,10].includes(tool)&&<Bim {...{p,c,save,initialPath:data.session}}/>}
 {tool===6&&<Schedule {...{p,c,save,action,route}}/>}
 {tool===7&&table(['Kode','Sumber daya','Kebutuhan','Sat.','Jadwal'],data.demand.map(([k,v,b])=>{const r=p.resources.find(x=>x.code===k);return [k,r?.name,fmt(v),r?.unit,b?'Belum lengkap':'Lengkap']}))}
 {tool===8&&<Print {...{data,call,go}}/>}
 {tool===9&&<History {...{data,set}}/>}
 {tool===12&&<>{p.baselines?.at(-1)?<p className="dialog-sub">Baseline pembobotan/perbandingan: <strong>{p.baselines.at(-1).name||'Tanpa nama'}</strong>{p.baselines.at(-1).date?' · '+p.baselines.at(-1).date:''}. Selisih di bawah adalah nilai saat ini terhadap baseline tersebut.</p>:<p>Belum ada baseline. Buat baseline di Jadwal &amp; opname untuk mengaktifkan perbandingan.</p>}{table(['WBS','Uraian','Baseline','Saat ini','Selisih','Status'],data.delta.map(([k,n,b,v,s])=>[k,n,fmt(b),fmt(v),fmt(v-b),s]))}</>}
 {tool===15&&<>{p.code==='DEMO-01'&&<div className="panel ws-pad quick-demo-strip" role="note"><p><strong>Mode simulasi.</strong> Volume Revit tidak digabung ke data demo. Buat proyek kosong khusus Revit untuk mulai nyata, atau tetap berlatih di simulasi.</p><div className="ws-actions"><button type="button" className="sbtn orange" onClick={blankForRevit}>Proyek kosong untuk Revit</button></div></div>}<QuickTakeoff {...{data,save,advanced,go,close,route}}/></>}
 </div></div>
}
