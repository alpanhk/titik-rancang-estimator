import Sheet from './Sheet'
import {matcher,accepts,category,groupOf} from './search'
import Find,{Hint} from './Find'
import Library from './Library'
import React,{useState,useEffect} from 'react'
import {invoke} from '@tauri-apps/api/core'
const rp=v=>'Rp'+v.toLocaleString('id-ID',{maximumFractionDigits:2})
const labels={name:'Nama master',province:'Provinsi',city:'Kabupaten / kota',year:'Tahun harga',period:'Periode',source:'Sumber harga',url:'URL CSV publik · opsional'}
const dims=['province','city','year','period']
const title=m=>[m.name,...dims.map(k=>m[k])].filter(Boolean).join(' · ')
const unique=a=>[...new Set(a.filter(Boolean))]
export default function Master({data,create,go,call}){
 const {p,path}=data
 const [catalog,store]=useState([])
 const [tab,T]=useState(create?0:3),[all,A]=useState([]),[id,I]=useState(''),[filter,F]=useState({}),[meta,M]=useState({year:String(new Date().getFullYear())}),[v,V]=useState(null),[chosen,C]=useState(null),[busy,B]=useState(false),[msg,N]=useState(''),[central,setCentral]=useState(false),[project,P]=useState({name:'',address:'',overhead:0,profit:0,tax:0}),[query,Q]=useState(''),[confirm,K]=useState(false)
 const list=all.filter(m=>dims.every(k=>!filter[k]||m[k]===filter[k]))
 const current=list.find(m=>m.id===id)||list[0]
 const key=current?.id
 const [basis,D]=useState(''),[mix,X]=useState(null)
 useEffect(()=>{let live=true;X(null);if(tab===0&&basis&&key&&basis!==key){
 invoke('from_master',{id:basis,name:'Pratinjau',address:'',tax:0,profit:0,overhead:0}).then(a=>invoke('price_preview',{p:a.p,id:key,selected:null})).then(v=>{if(live)X({...v,key,basis})}).catch(e=>{if(live)N(String(e))})
 }return()=>{live=false}},[tab,basis,key])
 const combined=!!basis&&basis!==key
 const ready=!combined||mix?.key===key&&mix?.basis===basis&&(mix.same+mix.applied)>0
 const load=async(prefer='')=>{const raw=await invoke('catalog');store(raw);const a=raw.filter(x=>!x.archived);A(a);I(prefer||(!create&&a.find(m=>m.city&&dims.map(k=>m[k]).join(' · ')===p.period.replace(/^Campuran · /,''))?.id)||localStorage.getItem('preferred-master')||a.find(m=>m.id==='ck')?.id||a[0]?.id)}
 useEffect(()=>{load().catch(e=>N(String(e)))},[])
 const reset=()=>{K(false);C(null);V(null);N('');Q('')}
 useEffect(()=>{let live=true;K(false);V(null)
 if(tab!==1||!key||!p.resources.length||p.rates_locked)return
 const timer=setTimeout(()=>invoke('price_preview',{p,id:key,selected:chosen}).then(r=>{if(live)V(r)}).catch(e=>{if(live)N(String(e))}),130)
 return ()=>{live=false;clearTimeout(timer)}},[tab,key,chosen,p])
 const run=async fn=>{B(true);N('');try{await fn()}catch(e){if(String(e)!=='Dibatalkan')N(String(e))}finally{B(false)}}
 const add=cmd=>run(async()=>{const m=await invoke(cmd,{meta,...(cmd==='register_master'?{p}:{})});F({});reset();await load(m.id);T(1);N('Versi baru tersimpan. Periksa harga sebelum menerapkan.')})
 const change=(k,val)=>{reset();F({...Object.fromEntries(dims.slice(0,dims.indexOf(k)).map(n=>[n,filter[n]])),[k]:val});I('')}
 const field=(label,val,set,type='text')=><label key={label}>{label}<input type={type} min={type==='number'?0:undefined} max={type==='number'?100:undefined} step="any" value={val??''} onChange={e=>set(e.target.value)}/></label>
 const checked=chosen===null?null:new Set(chosen)
 const rows=v?.changes.filter(matcher(query))||[]
 const choose=a=>{C(a);K(false)}
 return <div className="ws master"><div className="overview-heading"><div><h1>Pusat database master</h1><p>Kelola pustaka AHSP dan harga dasar berdasarkan wilayah dan periode.</p></div><button className="sbtn" onClick={()=>go(2)}>Harga proyek</button></div>
 <div className="panel ws-pad"><div className="ws-tabs">{['Proyek baru','Pembaruan harga','Tambah master','Kelola database'].map((x,i)=><button key={i} className={tab===i?'chosen':''} onClick={()=>{reset();T(i)}}>{x}</button>)}</div>
 {msg&&<p role="alert">{msg}</p>}
 {tab===3?<Library all={catalog} reload={load}/>:tab===2?<><h3>Daftarkan versi harga</h3><p>Isi wilayah berlaku dan sumber sesuai dokumen. Setiap impor disimpan terpisah. Data pekerjaan dan volume tidak ikut disalin.</p><div className="ws-form">{Object.entries(labels).map(([k,l])=>field(l,meta[k],val=>M({...meta,[k]:val})))}</div>
 <div className="ws-actions"><button className="sbtn orange" disabled={busy} onClick={()=>add('import_master')}>Impor Excel, CSV atau TRE3</button><button className="sbtn" disabled={busy||!p.resources.length} onClick={()=>add('register_master')}>Salin pustaka proyek aktif</button><button className="sbtn" disabled={!meta.url||busy} onClick={()=>add('fetch_master')}>Unduh versi CSV</button></div>
 <p>Kolom CSV atau Excel harga dasar — Kode, Nama, Jenis, Satuan, Harga. Gunakan alamat HTTPS publik berakhiran .csv tanpa token.</p></>:<>
 <div className="ws-form filters">{dims.map((k,i)=><label key={k}>{labels[k]}<select value={filter[k]||''} onChange={e=>change(k,e.target.value)}><option value="">Semua</option>{unique(all.filter(m=>dims.slice(0,i).every(n=>!filter[n]||m[n]===filter[n])).map(m=>m[k])).sort().reverse().map(x=><option key={x}>{x}</option>)}</select></label>)}</div>
 <label>Master sumber<select value={key||''} onChange={e=>{reset();I(e.target.value)}}>{list.map(m=><option key={m.id} value={m.id}>{title(m)} · {m.analyses} AHSP · {m.prices} harga {m.added||''}</option>)}</select></label>
 {current&&<div className="ws-line"><span>{current.source} {current.year?'':' · Periode belum terverifikasi'}</span>{current.url&&<button className="sbtn" onClick={()=>{M(current);T(2)}}>Periksa sumber daring</button>}</div>}
 {tab===0?<><label>Pustaka AHSP untuk proyek<select value={basis} onChange={e=>D(e.target.value)}><option value="">Ikuti master sumber ({current?.analyses||0} analisis)</option>{all.filter(x=>x.analyses).map(x=><option key={x.id} value={x.id}>{title(x)} · {x.analyses} analisis</option>)}</select></label>
 {combined&&mix&&<p>{mix.applied} harga diperbarui · {mix.same} sama · {mix.missing.length} harga asal dipertahankan karena tidak cocok. {ready?'':'Pilih sumber dengan kode, nama, jenis dan satuan yang cocok.'}</p>}
 {!combined&&!current?.analyses&&<p>Master ini hanya berisi harga. Pilih pustaka tambahan bila memerlukan AHSP.</p>}<label className="ws-check"><input type="checkbox" checked={central} onChange={e=>{setCentral(e.target.checked);P({...project,overhead:0,profit:0})}}/>B · Hitung biaya umum dan keuntungan di rekap</label><p>{central?'Tarif AHSP dinonaktifkan. Masukkan tarif rekap positif.':'A · Bawaan mengikuti tarif gabungan tiap AHSP. Rekap 0%.'}</p><div className="ws-form">{Object.entries({name:'Nama proyek' ,address:'Lokasi proyek',...(central?{overhead:'Biaya umum (%)',profit:'Keuntungan (%)'}:{}),tax:'Pajak (%)'}).map(([k,l],i)=>field(l,project[k],val=>P({...project,[k]:i>1?Number(val):val}),i>1?'number':'text'))}</div>
 <div className="ws-actions"><button className="sbtn orange" disabled={!key||!ready||!project.name.trim()||busy||(central&&project.overhead+project.profit<=0)} onClick={()=>run(async()=>{if(await call('from_master',{id:key,basis:basis||null,...project})){localStorage.setItem('preferred-master',key);go(6)}})}>Buat dari master</button><button className="sbtn" onClick={async()=>{if(await call('blank'))go(6)}}>Mulai kosong</button></div><p>Master terakhir dipilih otomatis. Proyek baru menggunakan salinan sendiri. Pilih Simpan sebagai untuk membuat berkas .tre3.</p></>:<>
 <h3>{p.name}</h3><p>{p.rates_locked?'Buka kunci harga di Pengaturan proyek.':!p.resources.length?'Proyek belum memiliki harga dasar. Gunakan Proyek baru untuk menyalin master.':!path?'Simpan sebagai berkas proyek sebelum menerapkan perubahan.':'Harga langsung dan koefisien AHSP tetap. Baseline tidak diubah.'}</p>
 {v&&<><div className="ws-summary">{[['RAB saat ini',rp(v.before)],['Setelah pilihan',rp(v.after)],['Selisih',rp(v.after-v.before)],['Harga dipilih',v.applied+' / '+v.changes.length]].map(([k,x])=><div key={k}><span>{k}</span><strong>{x}</strong></div>)}</div>
 <details><summary>{v.missing.length} tidak cocok atau tidak valid · {v.same} tetap</summary><div className="ws-scroll">{v.missing.map((x,i)=><p key={i}>{x.code} · {x.name} — {x.reason}</p>)}</div></details>
 <div className="ws-controls"><input placeholder="Cari kode atau uraian" value={query} onChange={e=>Q(e.target.value)}/><button onClick={()=>choose(null)}>Pilih semua</button><button onClick={()=>choose([])}>Hapus pilihan</button></div>
 <div className="ws-scroll"><Sheet><thead><tr>{['Pilih','Kode','Sumber daya','Sat.','Lama','Baru'].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{rows.map(x=><tr key={x.code}><td><input type="checkbox" checked={!checked||checked.has(x.code)} onChange={e=>{const s=checked||new Set(v.changes.map(a=>a.code));if(e.target.checked)s.add(x.code);else s.delete(x.code);choose([...s])}}/></td><td>{x.code}</td><td>{x.name}</td><td>{x.unit}</td><td>{rp(x.old)}</td><td>{rp(x.new)}</td></tr>)}</tbody></Sheet></div>
 <div className="ws-actions">{!confirm?<button className="sbtn orange" disabled={!path||!v.applied} onClick={()=>K(true)}>Tinjau penerapan</button>:<><p>Cadangkan revisi {p.revision} dan simpan {v.applied} perubahan?</p><button className="sbtn orange" disabled={busy} onClick={()=>run(async()=>{if(await call('apply_rates',{path,id:key,selected:chosen||v.changes.map(x=>x.code),revision:p.revision,expected:v.after})){reset();N('Harga tersimpan. Salinan sebelumnya ada di Cadangan-5D.')}})}>Setujui dan simpan</button><button className="sbtn" onClick={()=>K(false)}>Batal</button></>}</div></>}
 </>}</>}</div></div>
}
