import Sheet from './Sheet'
import {matcher,accepts,category,groupOf} from './search'
import Find,{Hint} from './Find'
import React,{useState,useEffect,useRef} from 'react'
import {invoke} from '@tauri-apps/api/core'
import {filterRows,selectedOverlaps,summarizeSelection,disabledReason,canonUnit,resolveTarget,newOverlapPairs} from './bimHelpers'
const number=(v:number)=>v?.toLocaleString('id-ID',{maximumFractionDigits:4})??'—'
export default function Bim({p,c,save,initialPath,initialIndex=0,staging=false,route,targetId}:any){
 const [s,set]=useState<any>(null),[msg,note]=useState(''),[busy,lock]=useState(false),[keys,choose]=useState<string[]>([]),[selId,setSelId]=useState(''),[previewTarget,setPreviewTarget]=useState<any>(null),[q,filter]=useState(''),[preview,show]=useState<any>(null),[cat,setCat]=useState(''),[lev,setLev]=useState(''),[met,setMet]=useState(''),[unitF,setUnitF]=useState('')
 const tgt=resolveTarget(p.items||[],{explicitId:selId||undefined,targetId:targetId||undefined,routeId:route?.itemId,initialIndex}),index=tgt.index,item=index>=0?p.items[index]:undefined
 const read=async(source:string,file=null as string|null)=>invoke<any>('snapshot',{source,file,model:p.model||''})
 function accept(v:any){set(v);choose([]);clearPreview();setCat('');setLev('');setMet('');setUnitF('');}
 function clearPreview(){show(null);setPreviewTarget(null)}
 async function run(fn:any){if(busy)return;lock(true);note('');try{await fn()}catch(e){if(String(e)!=='Dibatalkan')note(String(e))}finally{lock(false)}}
 const open=(source:string,file?:any)=>run(async()=>accept(await read(source,file||null)))
 useEffect(()=>{if(initialPath)open('read',initialPath)},[initialPath])
 useEffect(()=>{clearPreview();setPreviewTarget(null);choose([])},[p])
 const seenRoute=useRef(route?.itemId),seenTarget=useRef(targetId)
 useEffect(()=>{if(route?.itemId!==seenRoute.current){seenRoute.current=route?.itemId;setSelId('');choose([]);clearPreview();setPreviewTarget(null)}},[route?.itemId])
 useEffect(()=>{if(targetId!==seenTarget.current){seenTarget.current=targetId;setSelId('');choose([]);clearPreview();setPreviewTarget(null)}},[targetId])
 const action=(op:string,selection=keys)=>run(async()=>{
 if(op==='attach'){
  if(tgt.missing||index<0||!item)throw Error(`Pekerjaan tujuan${tgt.id?` (${tgt.id})`:''} tidak ditemukan. Pilih pekerjaan tujuan secara manual.`)
  setPreviewTarget({id:tgt.id,code:item.code,name:item.name,unit:item.unit})
 }
 const result=await invoke('revit_action',{file:s.file,model:s.model,stamp:s.stamp,p,op,index:Math.max(index,0),keys:selection,targetId:tgt.id||null})
 if(op==='highlight'){note('Permintaan sorot dikirim. Periksa tampilan Revit aktif.');return}
 if(op==='refresh'){
 note('Menunggu pembacaan ulang dari Revit…')
 for(let i=0;i<15;i++){await new Promise(r=>setTimeout(r,800));let next=await read('read',s.file);if(next.model===s.model&&next.stamp!==s.stamp&&!next.stale){accept(next);note('Data baru tersedia. Tinjau sinkronisasi untuk memperbarui RAB.');return}}
 note('Belum ada respons. Aktifkan dokumen di Revit, lalu baca ulang.');return}
 show(result)
 })
 const match=matcher(q),searched=(s?.rows||[]).filter((r:any)=>match({...r,code:String(r.id)})),rows=filterRows(searched,{category:cat,level:lev,method:met,unit:unitF})
 const summary=s?summarizeSelection(s.rows,rows,keys):null,selOverlap=s?selectedOverlaps(s.rows,keys):[],filterActive=!!(cat||lev||met||unitF)
 const distinct=(f:string)=>[...new Set((s?.rows||[]).map((r:any)=>f==='unit'?canonUnit(r.unit):r[f]).filter(Boolean))] as string[]
 const overlapIssues:string[]=preview?(preview.c.issues||[]).filter((x:string)=>/tumpang tindih/i.test(x)):[],otherIssues:string[]=preview?(preview.c.issues||[]).filter((x:string)=>!/tumpang tindih/i.test(x)):[]
 return <section className="panel ws ws-pad" style={{marginBottom:18}} data-tr-dirty={(keys.length>0||preview)?'true':undefined}>
 <h2>Hubungkan volume Revit</h2>
 <p>Di Revit 2027 pilih Ambil volume, lalu buka sesi terbaru atau pilih berkas snapshot.json. Pastikan lingkup model sesuai sebelum menyimpan.</p>
 <fieldset disabled={busy} style={{border:0,padding:0,minWidth:0}}>
 <div className="ws-actions"><button className="sbtn orange" onClick={()=>open('live')}>Sesi terbaru</button><button className="sbtn" onClick={()=>open('pick')}>Buka data Revit</button>{s&&<button className="sbtn" onClick={()=>open('read',s.file)}>Baca ulang</button>}{s?.live&&<button className="sbtn" onClick={()=>action('refresh',[])}>Minta pembaruan</button>}</div>
 {msg&&<p role="status">{msg}</p>}
 {s&&<>
 <div className="ws-fact"><strong>{s.title} · {s.scope}</strong><p style={{overflowWrap:'anywhere'}}>{s.path} · {s.stamp} · {s.rows.length} baris</p>
 {s.stale&&<p>Data model kedaluwarsa.</p>}{s.warnings.map((w:string,i:number)=><small key={i}>{w}</small>)}</div>
 <div className="ws-controls"><input placeholder="Cari elemen, zona, level…" value={q} onChange={e=>{filter(e.target.value);}}/>
 <select aria-label="Filter kategori" value={cat} onChange={e=>{setCat(e.target.value);clearPreview()}}><option value="">Semua kategori</option>{distinct('category').map(v=><option key={v} value={v}>{v}</option>)}</select>
 <select aria-label="Filter level" value={lev} onChange={e=>{setLev(e.target.value);clearPreview()}}><option value="">Semua level</option>{distinct('level').map(v=><option key={v} value={v}>{v}</option>)}</select>
 <select aria-label="Filter metode ukur" value={met} onChange={e=>{setMet(e.target.value);clearPreview()}}><option value="">Semua metode</option>{distinct('method').map(v=><option key={v} value={v}>{v}</option>)}</select>
 <select aria-label="Filter satuan kompatibel" value={unitF} onChange={e=>{setUnitF(e.target.value);clearPreview()}}><option value="">Semua satuan</option>{distinct('unit').map(v=><option key={v} value={v}>{v}</option>)}</select>
 {filterActive&&<button className="sbtn" onClick={()=>{setCat('');setLev('');setMet('');setUnitF('')}}>Hapus filter</button>}
 <select aria-label="Pekerjaan tujuan" disabled={staging} style={{maxWidth:'55%'}} value={index>=0?index:''} onChange={e=>{const v=p.items[+e.target.value];setSelId(v?.id||'');choose([]);clearPreview();setPreviewTarget(null)}}>{index<0&&<option value="">Pekerjaan tujuan tidak ditemukan</option>}{p.items.map((v:any,i:number)=><option key={v.id||i} value={i}>{v.code} · {v.name} ({v.unit})</option>)}</select>
 {item?<small>Tujuan: {item.code} · {item.name}</small>:<small role="alert">Pekerjaan tujuan tidak ditemukan. Pilih pekerjaan tujuan secara manual.</small>}
 <button className="sbtn" disabled={!keys.length||s.stale||tgt.missing||!item} onClick={()=>action('attach')}>Tinjau tautan ({keys.length})</button>
 <button className="sbtn orange" disabled={staging||s.stale} onClick={()=>action('sync',[])}>Tinjau sinkronisasi</button></div>
 <div className="ws-controls"><small>{rows.length} hasil filter · {s.rows.length} pengukuran · {summary?.uniqueAll} elemen unik{keys.length?` · ${keys.length} terpilih`:''}{summary&&keys.length?` · subtotal terpilih ${Object.entries(summary.byUnit).map(([u,v])=>`${number(v)} ${u}`).join(' · ')||'—'}`:''}{summary?.hiddenSelected?` · ${summary.hiddenSelected} pilihan tersembunyi oleh filter`:''}</small></div>
 {selOverlap.length>0&&<div role="alert"><strong>Tumpang tindih dalam pilihan. </strong>{selOverlap.map((o,i)=><small key={i}>ID {o.id}: metode {o.methodA} dan {o.methodB} pada elemen yang sama. Penyimpanan akan ditolak — pilih satu dasar ukur atau pisahkan ke pekerjaan berbeda.</small>)}</div>}
 {preview&&<div className="ws-pad" style={{background:'#f6f8fa'}}><strong>Pratinjau RAB · Rp{number(c.total)} → Rp{number(preview.c.total)}</strong>
 {previewTarget&&<p>Tujuan: <strong>{previewTarget.code} · {previewTarget.name}</strong> ({previewTarget.unit})</p>}
 <p>{staging?'Tanpa volume manual. Periksa elemen dan jumlah sebelum menyimpan.':'Volume manual tetap dihitung bersama sumber Revit. Pastikan tidak ada perhitungan ganda.'}</p>
 {preview.c.items.map((v:any,i:number)=>v.qty!==c.items[i].qty&&<div key={i}>{p.items[i].name} · {number(c.items[i].qty)} → {number(v.qty)} {p.items[i].unit}</div>)}
 <p>{preview.c.issues.length} catatan pemeriksaan</p>
 {overlapIssues.length>0&&<div role="alert"><strong>Konflik tumpang tindih pengukuran</strong>{overlapIssues.map((x:string,i:number)=><small key={'ov'+i}>{x}</small>)}</div>}
 {otherIssues.slice(0,6).map((x:string,i:number)=><small key={i}>{x}</small>)}
 <div className="ws-actions"><button className="sbtn orange" onClick={()=>run(async()=>{
 const latest=await read('read',s.file);if(latest.stamp!==s.stamp||latest.model!==s.model)throw Error('Baca ulang sumber dan tinjau kembali.');
 if(previewTarget){
  const cur=p.items.findIndex((x:any)=>x.id===previewTarget.id)
  if(cur<0||preview.p.items[cur]?.id!==previewTarget.id)throw Error(`Pekerjaan tujuan ${previewTarget.code} · ${previewTarget.name} tidak ditemukan. Baca ulang dan tinjau kembali.`)
  const mine=newOverlapPairs(p.items,preview.p.items).filter(f=>f.itemId===previewTarget.id)
  if(mine.length)throw Error(`Konflik tumpang tindih baru pada ${previewTarget.code} · ID ${mine[0].id} metode ${mine[0].methodA} dan ${mine[0].methodB}. Pilih satu dasar ukur sebelum menyimpan.`)
 }
 if(await save(preview.p)!==false){clearPreview();setPreviewTarget(null);choose([]);note('Revisi tersimpan.')}})}>Simpan revisi</button><button className="sbtn" onClick={()=>{clearPreview();setPreviewTarget(null)}}>Batal</button></div></div>}
 <div className="ws-scroll"><Sheet><thead><tr>{['Pilih','Elemen','Level / zona','Volume',''].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
 {rows.map((r:any)=>{const used=item?.readings.some((v:any)=>v.key===r.key),reason=disabledReason(r,item?.unit,!!used);return <tr key={r.key}><td><input type="checkbox" aria-label={r.label} disabled={!!reason} checked={!!used||keys.includes(r.key)} onChange={e=>{clearPreview();choose(e.target.checked?[...keys,r.key]:keys.filter(k=>k!==r.key))}}/></td><td>{r.label}<small>{r.id}{reason?` · ${reason}`:''}{r.derived?' · Bekisting turunan':''}</small></td><td>{r.level} {r.zone}<small>{r.method}</small></td><td>{number(r.qty)} {r.unit}</td><td>{s.live&&<button className="sbtn" onClick={()=>action('highlight',[r.key])}>Sorot</button>}</td></tr>})}
 </tbody></Sheet></div>
 <div className="ws-controls"><small>{rows.length} hasil · satuan kompatibel dapat ditautkan (m2 = m², m3 = m³); dua metode untuk elemen yang sama dalam satu pekerjaan ditolak</small></div>
 </>}</fieldset></section>
}
