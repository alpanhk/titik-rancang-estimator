import Sheet from './Sheet'
import {matcher,accepts,category,groupOf} from './search'
import Find,{Hint} from './Find'
import React,{useState,useEffect,useMemo} from 'react'
import {invoke} from '@tauri-apps/api/core'
import {parseAngka,nilaiUangIsian,formatRupiah} from './money'
import {priceHealth} from './priceHealth'
const money=(n:any)=>formatRupiah(n)
// Koefisien/pembagi/tarif adalah angka pengukuran (koma/titik desimal); harga memakai parser rupiah terpisah di commit().
const num=(v:any)=>{const x=parseAngka(v);return x??NaN}
const label=m=>[m.name,m.city,m.year,m.period,m.added].filter(Boolean).join(' · ')
const modes=['AHSP','Bahan','Upah','Alat','Pemasok','Perbandingan','Riwayat']
const parent=a=>/^Suplemen dari ([^|]+) \| /.exec(a.source||'')?.[1]
function supplement(x,list){
 const base=parent(x)||x.code,used=new Set(list.map(a=>a.code.trim().toUpperCase()))
 let n=0,suffix=''
 do{let j=++n;suffix='';while(j){j--;suffix=String.fromCharCode(65+j%26)+suffix;j=Math.floor(j/26)}}while(used.has((base+suffix).toUpperCase()))
 return {...structuredClone(x),code:base+suffix,name:x.name.replace(/ · Suplemen [A-Z]+$/,'')+' · Suplemen '+suffix,source:'Suplemen dari '+base+' | '+x.source.replace(/^Suplemen dari [^|]+ \| /,'')}
}
export default function Library({all=[],reload,project,selected,save,close}:any){
 const standalone=!!project;const [filters,F]=useState({})
 const [id,I]=useState(localStorage.getItem('library')||'ck'),[p,P]=useState(null),[mode,T]=useState(0),[query,Q]=useState(''),[edit,E]=useState(null),[awalItem,setAwalItem]=useState(''),[meta,M]=useState({}),[msg,N]=useState(''),[busy,B]=useState(false),[other,D]=useState(''),[diff,V]=useState(null),[err,H]=useState(''),[masalah,Masalah]=useState('')
 const m=standalone?{id:"project",name:project.name}:all.find(x=>x.id===id&&!x.archived)||all.find(x=>!x.archived)
 const key=m?.id
 const sehat=useMemo(()=>priceHealth(p?.resources??[],p?.analyses??[]),[p]) // satu hitungan untuk seluruh daftar, tanpa permintaan per baris
 const run=async fn=>{B(true);H('');N('');try{await fn()}catch(e){if(String(e)!=='Dibatalkan')(edit?H:N)(String(e))}finally{B(false)}}
 useEffect(()=>{if(standalone){P(project);{const supr=supplement(selected,project.analyses);E({op:'Buat suplemen',item:supr,index:-1});setAwalItem(JSON.stringify(supr))};return}if(!key)return;let live=true;P(null);F({});D('');localStorage.setItem('library',key);invoke('library',{id:key}).then(x=>{if(live)P(x.p)}).catch(e=>N(String(e)));return()=>{live=false}},[key])
 useEffect(()=>{V(null);if(!p||!other||other===key)return;let live=true;invoke('price_preview',{id:other,p,selected:null}).then(x=>{if(live)V(x)}).catch(e=>{if(live)N(String(e))});return()=>{live=false}},[other,p,key])
 if(!p||!m)return <p>{msg||'Memuat pustaka…'}</p>
 const ah=mode===0,supplier=mode===4
 const suppliers=m.suppliers||[],list=ah?p.analyses:supplier?suppliers:p.resources
 const map=new Map(p.resources.map(x=>[x.code,x]))
 const part=x=>num(x.coef)*map.get(x.code)?.price/(num(x.divisor)>0?num(x.divisor):1)
 const cost=a=>a.components.reduce((s,x)=>s+(a.round_components?Math.round(part(x)*100)/100:part(x)),0)*(1+(standalone&&(p.overhead||p.profit)?0:num(a.overhead))/100)
 const nav=i=>{F({});T(i);Q('');N('')}
 const match=matcher(query);const rows=list.filter(x=>(ah||supplier||x.kind===modes[mode])&&(!ah||accepts(x,filters))&&(!ah||!masalah||sehat.byKodeAnalisis.get(x.code)?.status===masalah)&&(match(x)||ah&&filters.parts&&x.components.some(c=>{const r=map.get(c.code);return r&&match(r)})))
 function start(op,x){
 H('');M({...m,name:m.name.replace(/ · revisi \d+$/,'')+' · revisi '+((m.sequence||0)+1),sequence:(m.sequence||0)+1})
 const item=x?structuredClone(x):{name:'',code:'',unit:'',source:'',...(ah?{group:'',components:[],overhead:0,round_components:false}:supplier?{contact:'',address:''}:{price:0,kind:modes[mode]})}
 if(op==='Duplikat'){item.source=(item.source||'').replace(/^Suplemen dari [^|]+ \| /,'');item.code='';item.name+=' (salinan)'}
 {const finalItem=op==='Buat suplemen'?supplement(x,list):item;E({op,item:finalItem,index:list.indexOf(x)});setAwalItem(JSON.stringify(finalItem))}
 }
 const d=edit?.item,op=edit?.op,del=op==='Hapus',copy=op==='Salin master'
 const hargaIsian=d&&!ah&&!supplier?nilaiUangIsian(d.price,op==='Edit'?list[edit.index]?.price:undefined,typeof d.price==='string'):null
 const dirtyLib=!!edit&&awalItem!==''&&JSON.stringify(d??null)!==awalItem
 const hargaTerbaca=!d||ah||supplier?'':d.price===''||d.price==null?'Contoh: 140.000 = Rp140.000; sen dengan koma, mis. 1.234.567,89':hargaIsian!==null?'Terbaca: '+formatRupiah(hargaIsian)+(hargaIsian===0?' — harga nol ditandai':''):'Format uang tidak valid. Gunakan 140.000 atau 140000,50.'
 const baseCode=d&&ah?parent(d):''
 const children=d&&ah?p.analyses.filter(a=>parent(a)===d.code):[]
 const refs=d&&!ah&&!supplier?p.analyses.filter(a=>a.components.some(x=>x.code===d.code)):[]
 const patch=(k,v)=>E({...edit,item:{...d,[k]:v}})
 const component=(i,k,v)=>patch('components',d.components.map((x,j)=>j===i?{...x,[k]:v}:x))
 const field=(k,l,lock=false)=><label key={k}>{l}<input disabled={lock} value={d[k]??''} onChange={e=>patch(k,e.target.value)}/></label>
 async function commit(){
 let next={...p},info={...meta}
 if(!copy){
 const item={...d,name:d.name.trim(),code:d.code.trim()}
 if(del&&children.length)throw Error('Hapus suplemen terlebih dahulu.')
 if(!del){
 if(baseCode&&(!item.code.startsWith(baseCode)||!/^[A-Z]+$/.test(item.code.slice(baseCode.length))))throw Error('Pertahankan kode induk dan tambahkan huruf A sampai Z.')
 
 if(!item.code||!item.name||(!supplier&&!item.unit.trim()))throw Error('Lengkapi kode, nama dan satuan.')
 if(list.some((x,i)=>x.code.toLowerCase()===item.code.toLowerCase()&&(op!=='Edit'||i!==edit.index)))throw Error('Kode sudah digunakan.')
 if(ah){
 item.overhead=num(item.overhead)
 item.components=item.components.map(x=>({...x,coef:num(x.coef),divisor:num(x.divisor)}))
 if(!item.components.length||!Number.isFinite(cost(item))||item.overhead<0||item.overhead>100||item.components.some(x=>!map.has(x.code)||!Number.isFinite(x.divisor)||x.divisor<0||x.coef<0))throw Error('Periksa komponen, koefisien, pembagi dan biaya umum.')
 }else if(!supplier){item.price=nilaiUangIsian(item.price,op==='Edit'?list[edit.index]?.price:undefined,typeof item.price==='string')??NaN;if(!Number.isFinite(item.price)||item.price<0)throw Error('Gunakan format rupiah Indonesia, misalnya 140.000 atau 140000,50.')}
 }
 if(del&&refs.length)throw Error('Sumber daya ini masih dipakai AHSP.')
 const result=list.slice()
 if(del)result.splice(edit.index,1)
 else if(op==='Edit')result[edit.index]=item
 else result.push(item)
 if(supplier)info.suppliers=result
 else next[ah?'analyses':'resources']=result
 }
 if(standalone){if(await save({...next,approved:false}))close(d.code);else H('Belum tersimpan. Periksa kunci harga, revisi atau lokasi berkas.');return}
 const saved=await invoke('save_library',{parent:key,meta:info,p:next})
 await reload(saved.id);I(saved.id);if(!copy&&!del){F({});Q(d.code);}E(null);N('Versi tersimpan. Proyek lama tetap menggunakan data sebelumnya.')
 }
 const opts=all.filter(a=>!a.archived).map(a=><option key={a.id} value={a.id}>{label(a)}</option>)
 const page=(values,heads,render)=><><div className="ws-scroll"><Sheet><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{values.map((x,i)=><tr key={i}>{render(x).map((y,j)=><td key={j}>{y}</td>)}</tr>)}</tbody></Sheet>{!values.length&&<p>Tidak ada baris yang cocok.</p>}</div></>
 return <div className="lib" {...(dirtyLib?{'data-tr-dirty':'true'}:{})}>
 {!standalone&&<><div className="ws-line"><label>Database aktif<select value={key} onChange={e=>{I(e.target.value);Q('');N('')}}>{opts}</select></label><button className="sbtn" onClick={()=>start('Salin master',null)}>Salin master</button><button className="sbtn" disabled={busy} onClick={()=>run(async()=>N('Tersimpan di '+await invoke('export_file',{p:{...p,name:m.name},kind:'xlsx'})))}>Ekspor Excel</button></div>
 <p>{m.source} · {m.year||'Tahun belum diverifikasi'} · {m.city||'Wilayah belum diverifikasi'}</p>
 <div className="ws-tabs">{modes.map((x,i)=><button key={x} className={mode===i?'chosen':''} onClick={()=>nav(i)}>{x} {i===0?p.analyses.length:i<4?p.resources.filter(r=>r.kind===x).length:''}</button>)}</div>
 {msg&&<p role="alert">{msg}</p>}
 {mode<5?<><div className="ws-controls"><input aria-label="Cari pustaka" value={query} placeholder="Cari kode, istilah atau satuan…" onChange={e=>{Q(e.target.value);}}/>{ah&&<select aria-label="Filter masalah harga" value={masalah} onChange={e=>Masalah(e.target.value)}><option value="">Semua status harga</option><option value="parsial">Parsial — campuran nol</option><option value="nol">Semua komponen aktif nol</option><option value="bermasalah">Bermasalah</option><option value="lengkap">Lengkap</option></select>}<button className="sbtn orange" onClick={()=>start('Tambah',null)}>Tambah {modes[mode]}</button></div>{ah&&<p>Kelengkapan harga: {sehat.total.analisisParsial} parsial · {sehat.total.analisisNol} harga nol · {sehat.total.analisisBermasalah} bermasalah dari {sehat.totalAnalisis} AHSP; {sehat.total.sumberDayaNol} HSD berharga nol dari {sehat.totalSumberDaya}.</p>}
 {ah?<Find parts items={list} value={filters} q={query} onChange={(v,r)=>{F(v);if(r)Q('')}}/>:<Hint q={query}/>}
 {page(rows,['Kode',ah?'Analisis pekerjaan':modes[mode],supplier?'Kontak':'Sat.',supplier?'Alamat':ah?'Harga pekerjaan':'Harga dasar','Tindakan'],x=>[x.code,ah?<>{x.name}<small className="matchgroup">{category(x)} › {groupOf(x)}</small>{(()=>{const h=sehat.byKodeAnalisis.get(x.code);return h&&h.status!=='lengkap'?<small className="matchgroup">Harga {h.status==='parsial'?'parsial':h.status==='nol'?'semua nol':'bermasalah'} — {h.komponenHargaNol} komponen nol{h.kodeHargaNol.length?': '+h.kodeHargaNol.join(', '):''}{h.kodeHilang.length?' · hilang: '+h.kodeHilang.join(', '):''}{h.tarifBermasalah?' · tarif di luar 0–100%':''}</small>:null})()}</>:x.name,supplier?x.contact:x.unit,supplier?x.address:ah?money(cost(x)):x.price===0?<>{money(x.price)}<small className="matchgroup"> harga nol — belum terverifikasi</small>{!String(x.source||'').trim()&&<small className="matchgroup"> sumber kosong</small>}</>:!String(x.source||'').trim()?<>{money(x.price)}<small className="matchgroup"> sumber kosong</small></>:money(x.price),<div className="ws-actions">{(ah?['Edit','Buat suplemen','Duplikat','Hapus']:['Edit','Duplikat','Hapus']).map(k=><button className="sbtn" key={k} onClick={()=>start(k,x)}>{k}</button>)}</div>])}</>:mode===5?<><label>Bandingkan dengan<select value={other} onChange={e=>{D(e.target.value);}}><option value="">Pilih database lain</option>{opts}</select></label>{diff&&<><p>{diff.changes.length} berubah · {diff.same} sama · {diff.missing.length} dilewati</p>{page(diff.changes,['Kode','Uraian','Aktif','Pembanding','Selisih'],x=>[x.code,x.name,money(x.old),money(x.new),money(x.new-x.old)])}<details><summary>Baris yang dilewati</summary>{diff.missing.map(x=><p key={x.code}>{x.code} · {x.reason}</p>)}</details></>}</>:<>
 <p>Arsip menyembunyikan versi dari pilihan proyek. Master bawaan tetap tersedia.</p>
 {all.map(a=><div key={a.id} className="ws-line"><details><summary>{label(a)} {a.archived?'• Arsip':''}</summary><p>{a.source} · {a.changes?.length||0} perubahan harga dan analisis</p>{a.changes?.map(([k,n,b,v],i)=><p key={i}>{k} · {n} · {b??'Baru'} → {v??'Dihapus'}</p>)}</details>{a.id.length===36&&<button className="sbtn" disabled={busy} onClick={()=>run(async()=>{await invoke('archive_master',{id:a.id,archive:!a.archived});await reload('')})}>{a.archived?'Pulihkan':'Arsipkan'}</button>}</div>)}</>}
 </>}{edit&&<div className="ws-overlay"><div role="dialog" className="panel ws-modal ws-pad"><h2>{op} {copy?'':modes[mode]}</h2>
 {del?<p>Hapus {d.code} · {d.name} dari versi baru?</p>:!copy&&<><div className="ws-form">{baseCode?<label>Induk {baseCode} · Akhiran huruf<input aria-label="Akhiran huruf" disabled={op==='Edit'} value={d.code.slice(baseCode.length)} onChange={e=>patch('code',baseCode+e.target.value.toUpperCase().replace(/[^A-Z]/g,''))}/><b>Kode suplemen {d.code}</b></label>:field('code','Kode',op==='Edit')}{field('name','Nama')}{supplier?<>{field('contact','Kontak')}{field('address','Alamat')}</>:<>{field('unit','Satuan',op==='Edit'&&refs.length>0)}{ah?<>{field('group','Kelompok')}{field('overhead','Biaya umum dan keuntungan (%)')}</>:<label>Harga dasar (Rp)<input value={d.price??''} onChange={e=>patch('price',e.target.value)}/><small>{hargaTerbaca}</small></label>}{field('source','Sumber / pemasok',!!baseCode)}</>}</div>
 {ah&&<><h3>Komponen · {money(cost(d))}</h3><p>Pilih kode sumber daya. Pembagi 0 atau 1 menggunakan koefisien langsung.</p><datalist id="resources">{p.resources.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</datalist>
 {d.components.map((x,i)=><div className="component" key={i}><label>Kode<input list="resources" value={x.code} onChange={e=>component(i,'code',e.target.value)}/></label><span>{map.get(x.code)?.name||'Kode belum cocok'}<small>{money(map.get(x.code)?.price)} / {map.get(x.code)?.unit}{map.get(x.code)?.price===0?' · harga nol':''}</small></span><label>Koefisien<input value={x.coef} onChange={e=>component(i,'coef',e.target.value)}/></label><label>Pembagi<input value={x.divisor} onChange={e=>component(i,'divisor',e.target.value)}/></label><span>{money(part(x))}</span><button className="sbtn" onClick={()=>patch('components',d.components.filter((_,j)=>i!==j))}>Hapus</button></div>)}
 <button className="sbtn" onClick={()=>patch('components',[...d.components,{code:'',coef:1,divisor:1}])}>Tambah komponen</button></>}</>}
 {!!refs.length&&<details open={del}><summary>Dipakai oleh {refs.length} AHSP {del?'· penghapusan diblokir':''}</summary>{refs.map(a=><p key={a.code}>{a.code} · {a.name}</p>)}</details>}
  {!!children.length&&<p>Turunan yang masih terhubung — {children.map(a=>a.code).join(', ')}</p>}
 {!standalone&&<><h3>Simpan sebagai versi baru</h3><div className="ws-form">{Object.entries({name:'Nama versi',source:'Sumber data',province:'Provinsi',city:'Kabupaten / kota',year:'Tahun harga',period:'Periode'}).map(([k,l])=><label key={k}>{l}<input value={meta[k]||''} onChange={e=>M({...meta,[k]:e.target.value})}/></label>)}</div>
 </>}{err&&<p role="alert">{err}</p>}<div className="ws-actions"><button className="sbtn" disabled={busy} onClick={()=>standalone?close(null):E(null)}>Batal</button><button className="sbtn orange" disabled={busy||del&&!!(refs.length+children.length)} onClick={()=>run(commit)}>{busy?'Menyimpan…':standalone?'Simpan suplemen':del?'Hapus di versi baru':'Simpan versi baru'}</button></div>
 </div></div>}</div>
}
