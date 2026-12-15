import Sheet from './Sheet'
import {matcher,accepts,category,groupOf} from './search'
import Find,{Hint} from './Find'
import React,{useState,useEffect} from 'react'
import {invoke} from '@tauri-apps/api/core'
const number=(v:number)=>v?.toLocaleString('id-ID',{maximumFractionDigits:4})??'—'
export default function Bim({p,c,save,initialPath,initialIndex=0,staging=false}:any){
 const [s,set]=useState<any>(null),[msg,note]=useState(''),[busy,lock]=useState(false),[keys,choose]=useState<string[]>([]),[index,target]=useState(0),[q,filter]=useState(''),[preview,show]=useState<any>(null)
 const read=async(source:string,file=null as string|null)=>invoke<any>('snapshot',{source,file,model:p.model||''})
 function accept(v:any){set(v);choose([]);show(null);}
 async function run(fn:any){if(busy)return;lock(true);note('');try{await fn()}catch(e){if(String(e)!=='Dibatalkan')note(String(e))}finally{lock(false)}}
 const open=(source:string,file?:any)=>run(async()=>accept(await read(source,file||null)))
 useEffect(()=>{if(initialPath)open('read',initialPath)},[initialPath])
 useEffect(()=>{show(null);choose([]);target(initialIndex)},[p,initialIndex])
 const action=(op:string,selection=keys)=>run(async()=>{
 const result=await invoke('revit_action',{file:s.file,model:s.model,stamp:s.stamp,p,op,index,keys:selection})
 if(op==='highlight'){note('Permintaan sorot dikirim. Periksa tampilan Revit aktif.');return}
 if(op==='refresh'){
 note('Menunggu pembacaan ulang dari Revit…')
 for(let i=0;i<15;i++){await new Promise(r=>setTimeout(r,800));let next=await read('read',s.file);if(next.model===s.model&&next.stamp!==s.stamp&&!next.stale){accept(next);note('Data baru tersedia. Tinjau sinkronisasi untuk memperbarui RAB.');return}}
 note('Belum ada respons. Aktifkan dokumen di Revit, lalu baca ulang.');return}
 show(result)
 })
 const match=matcher(q),item=p.items[index],rows=(s?.rows||[]).filter((r:any)=>match({...r,code:String(r.id)}))
 return <section className="panel ws ws-pad" style={{marginBottom:18}}>
 <h2>Hubungkan volume Revit</h2>
 <p>Di Revit 2027 pilih Ambil volume, lalu buka sesi terbaru atau pilih berkas snapshot.json. Pastikan lingkup model sesuai sebelum menyimpan.</p>
 <fieldset disabled={busy} style={{border:0,padding:0,minWidth:0}}>
 <div className="ws-actions"><button className="sbtn orange" onClick={()=>open('live')}>Sesi terbaru</button><button className="sbtn" onClick={()=>open('pick')}>Buka data Revit</button>{s&&<button className="sbtn" onClick={()=>open('read',s.file)}>Baca ulang</button>}{s?.live&&<button className="sbtn" onClick={()=>action('refresh',[])}>Minta pembaruan</button>}</div>
 {msg&&<p role="status">{msg}</p>}
 {s&&<>
 <div className="ws-fact"><strong>{s.title} · {s.scope}</strong><p style={{overflowWrap:'anywhere'}}>{s.path} · {s.stamp} · {s.rows.length} baris</p>
 {s.stale&&<p>Data model kedaluwarsa.</p>}{s.warnings.map((w:string,i:number)=><small key={i}>{w}</small>)}</div>
 <div className="ws-controls"><input placeholder="Cari elemen, zona, level…" value={q} onChange={e=>{filter(e.target.value);}}/>
 <select disabled={staging} style={{maxWidth:'55%'}} value={index} onChange={e=>{target(+e.target.value);choose([]);show(null)}}>{p.items.map((v:any,i:number)=><option key={i} value={i}>{v.code} · {v.name} ({v.unit})</option>)}</select>
 <button className="sbtn" disabled={!keys.length||s.stale} onClick={()=>action('attach')}>Tinjau tautan ({keys.length})</button>
 <button className="sbtn orange" disabled={staging||s.stale} onClick={()=>action('sync',[])}>Tinjau sinkronisasi</button></div>
 {preview&&<div className="ws-pad" style={{background:'#f6f8fa'}}><strong>Pratinjau RAB · Rp{number(c.total)} → Rp{number(preview.c.total)}</strong>
 <p>{staging?'Tanpa volume manual. Periksa elemen dan jumlah sebelum menyimpan.':'Volume manual tetap dihitung bersama sumber Revit. Pastikan tidak ada perhitungan ganda.'}</p>
 {preview.c.items.map((v:any,i:number)=>v.qty!==c.items[i].qty&&<div key={i}>{p.items[i].name} · {number(c.items[i].qty)} → {number(v.qty)} {p.items[i].unit}</div>)}
 <p>{preview.c.issues.length} catatan pemeriksaan</p>{preview.c.issues.slice(0,6).map((x:string,i:number)=><small key={i}>{x}</small>)}
 <div className="ws-actions"><button className="sbtn orange" onClick={()=>run(async()=>{const latest=await read('read',s.file);if(latest.stamp!==s.stamp||latest.model!==s.model)throw Error('Baca ulang sumber dan tinjau kembali.');if(await save(preview.p)!==false){show(null);note('Revisi tersimpan.')}})}>Simpan revisi</button><button className="sbtn" onClick={()=>show(null)}>Batal</button></div></div>}
 <div className="ws-scroll"><Sheet><thead><tr>{['Pilih','Elemen','Level / zona','Volume',''].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
 {rows.map((r:any)=>{const used=item?.readings.some((v:any)=>v.key===r.key);return <tr key={r.key}><td><input type="checkbox" aria-label={r.label} disabled={used||r.stale||r.qty==null||item?.unit!==r.unit} checked={!!used||keys.includes(r.key)} onChange={e=>{show(null);choose(e.target.checked?[...keys,r.key]:keys.filter(k=>k!==r.key))}}/></td><td>{r.label}<small>{r.id}{used?' · Sudah tertaut':''}</small></td><td>{r.level} {r.zone}</td><td>{number(r.qty)} {r.unit}</td><td>{s.live&&<button className="sbtn" onClick={()=>action('highlight',[r.key])}>Sorot</button>}</td></tr>})}
 </tbody></Sheet></div>
 <div className="ws-controls"><small>{rows.length} hasil · hanya satuan yang sama dapat ditautkan</small></div>
 </>}</fieldset></section>
}
