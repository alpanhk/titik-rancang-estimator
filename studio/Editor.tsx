import Sheet from './Sheet'
import {matcher,accepts,category,groupOf} from './search'
import Find,{Hint} from './Find'
import React,{useState,useEffect,useRef} from 'react'
import {parseAngka,nilaiUangIsian,formatRupiah} from './money'
import {cariIndeksById,cariIndeksByCode,barsUntukSimpan} from './priceHealth'
// Angka pengukuran/koefisien/volume: koma atau titik desimal (parseAngka). Uang memakai parser rupiah terpisah.
const num=(n:any)=>{const v=parseAngka(n);return v??NaN}
const fmt=(n:number)=>Number.isFinite(n)?n.toLocaleString('id-ID',{maximumFractionDigits:5}):'—'
const detail=()=>({qty:1,location:'',note:''})
const bar=()=>({mark:'',shape:'Lurus',diameter:10,count:1,segments:[1],segmentText:'1',profile:{name:'Teoretis · proyek',density:7850,stock:12,extra:0},kg_m:0,key:'',element:'',stale:false})
const unit=(s:string)=>s.toLowerCase().replace('²','2').replace('³','3').trim()
export default function Editor({p,c,save,page,adding=false,fromModel=false,route}:any){
 const [filters,F]=useState({}),[aq,AQ]=useState('');const ah=page===5,steel=page===11
 const list=ah?p.analyses:p.items
 const candidates=list.map((v:any,i:number)=>({v,i})).filter(({v}:any)=>ah||Boolean(v.bars.length)===steel)
 const [idx,select]=useState(-1),[q,search]=useState(''),[draft,set]=useState<any>(null),[err,msg]=useState(''),[busy,wait]=useState(false),[routeMiss,setRouteMiss]=useState(''),[dirty,setDirty]=useState(false),[tunda,setTunda]=useState<any>(null)
 const tengahSimpan=useRef(false)
 function terapkanPilihan(i:number){
  select(i);msg('');setTunda(null);setDirty(false)
  const a=i>=0?list[i]:{id:crypto.randomUUID(),name:'',code:'',group:steel?'Pembesian':'',unit:steel?'kg':'',location:'',analysis:'',price:0,source:steel?'BBS · berat bersih':fromModel?'Revit':'Manual',details:fromModel?[]:[detail()],readings:[],override_qty:null,reason:'',weekly:[],predecessor:'',rap:0,rules:[],bars:steel?[bar()]:[]}
  set({...a,bars:a.bars?.map((b:any)=>({...b,segmentText:b.segments.join(' + ')}))})
 }
 // Perpindahan pilihan tidak membuang draf kotor diam-diam: tawarkan buang eksplisit atau tetap di draf.
 function choose(i:number,sadari=false){
  if(dirty&&!sadari&&!tengahSimpan.current){setTunda(i);return}
  terapkanPilihan(i)
 }
 useEffect(()=>{F({});AQ('');search('');
  // Route: pilih berdasarkan id/kode stabil. Bila sasaran hilang, tampilkan alasan — jangan beralih diam-diam ke baru/baris pertama.
  const byId=route?.itemId?cariIndeksById(p.items??[],route.itemId):-1
  const byCode=route?.analysisCode?cariIndeksByCode(p.analyses??[],route.analysisCode):-1
  if(ah&&route?.analysisCode){
   if(byCode>=0){setRouteMiss('');choose(byCode)}else{setRouteMiss('Analisis '+route.analysisCode+' tidak ditemukan pada data saat ini. Pilih analisis secara manual.');select(-1);set(null)}
  }else if(!ah&&route?.itemId){
   if(byId>=0){setRouteMiss('');choose(byId)}else{setRouteMiss('Pekerjaan tujuan (id '+route.itemId+') tidak ditemukan pada data saat ini. Pilih pekerjaan secara manual.');select(-1);set(null)}
  }else{setRouteMiss('');choose(ah?(candidates[0]?.i??-1):-1)}
 },[p,page,route?.itemId,route?.analysisCode])
 if(routeMiss&&!draft)return <div className="ws-pad"><p role="alert">{routeMiss}</p><button type="button" className="sbtn" onClick={()=>{setRouteMiss('');choose(ah?(candidates[0]?.i??-1):-1)}}>Pilih data secara manual</button></div>
 if(!draft||ah&&idx<0)return <div className="ws-pad">Belum ada analisis untuk disunting.</div>
 const locked=p.rates_locked
 const protectedVolume=!ah&&(draft.readings.length>0||draft.override_qty!=null||draft.details.some((d:any)=>d.note.includes(' = '))||draft.bars.some((b:any)=>b.key||b.stale))
 const patch=(key:string,v:any)=>{setDirty(true);set({...draft,[key]:v})}
 const update=(key:string,i:number,values:any)=>patch(key,draft[key].map((d:any,k:number)=>k===i?{...d,...values}:d))
 const field=(label:string,k:string,disable=false)=><label>{label}<input disabled={disable} value={draft[k]} onChange={e=>{if(k==='unit')F({});patch(k,e.target.value)}}/></label>
 const change=(key:string,i:number,k:string,v:any)=> <input style={{width:'100%',minWidth:80}} aria-label={k+' '+(i+1)} value={v} onChange={e=>update(key,i,{[k]:e.target.value})}/>
 const remove=(key:string,i:number)=><button type="button" className="sbtn" disabled={draft[key].length===1} onClick={()=>patch(key,draft[key].filter((_:any,k:number)=>i!==k))}>Hapus</button>
 const match=matcher(q),pick=matcher(aq);const filtered=candidates.filter(({v}:any)=>match(v)&&(!ah||accepts(v,filters)));const found=new Set(filtered.map(x=>x.i))
 const barsKonversi=steel?draft.bars.map(({segmentText,...b}:any)=>({...b,diameter:num(b.diameter),count:num(b.count),segments:segmentText.split('+').map(num)})):[]
 // Editor umum tidak pernah menghapus bars: draf dipertahankan apa adanya (R2#2). AHSP tidak menyentuh items.
 const bars=barsUntukSimpan(ah?'ahsp':steel?'pembesian':'umum',draft.bars,barsKonversi)??[]
 const details=ah?[]:steel?bars.map((b:any)=>{
  const len=b.segments.reduce((a:number,x:number)=>a+x,0),kg=b.kg_m||b.profile.density*Math.PI*(b.diameter/2000)**2
  return {qty:len*b.count*kg,location:b.element,note:'BBS '+b.mark+' · Ø'+b.diameter+' mm · '+b.count+' × '+fmt(len)+' m · '+fmt(kg)+' kg/m'}
 }):draft.details.map((d:any)=>({...d,qty:num(d.qty)}))
 const qty=details.reduce((a:number,d:any)=>a+d.qty,0)
 const resources=new Map<string,any>(p.resources.map((r:any)=>[r.code,r]))
 const components=ah?draft.components.map((x:any)=>({...x,coef:num(x.coef)})):[]
 const amount=(v:any)=>{const x=v.coef*(resources.get(v.code)?.price??NaN)/(v.divisor>0?v.divisor:1);return draft.round_components?Math.round(x*100)/100:x}
 const hsp=ah?components.reduce((s:number,v:any)=>s+amount(v),0)*(1+(p.overhead||p.profit?0:draft.overhead)/100):0
 const hargaLangsung=nilaiUangIsian(draft.price,idx>=0?p.items[idx]?.price:undefined,typeof draft.price==='string')
 async function submit(e:any){
  e.preventDefault();msg('')
  if(busy||protectedVolume||locked&&(ah||idx<0))return
  const next={...p,approved:false}
  if(ah){
   if(!Number.isFinite(hsp)||components.some((v:any)=>!(v.coef>=0)))return msg('Periksa koefisien dan ketersediaan harga dasar.')
   next.analyses=p.analyses.map((v:any,i:number)=>i===idx?{...v,components}:v)
  }else{
   const code=draft.code.trim(),price=nilaiUangIsian(draft.price,idx>=0?p.items[idx]?.price:undefined,typeof draft.price==='string')??NaN
   if(!code||!draft.name.trim()||!draft.unit.trim()||!draft.group.trim()||p.items.some((x:any,i:number)=>i!==idx&&x.code.toLowerCase()===code.toLowerCase()))return msg('Lengkapi isian dan gunakan kode WBS unik.')
   if(!(price>=0&&Number.isFinite(price))||draft.analysis&&!p.analyses.some((a:any)=>a.code===draft.analysis&&unit(a.unit)===unit(draft.unit)))return msg('Periksa harga dan satuan AHSP.')
   const marks=new Set(p.items.flatMap((v:any,i:number)=>i===idx?[]:v.bars.map((b:any)=>b.mark.trim().toLowerCase())))
   for(const b of steel?bars:[]){
    const mark=b.mark.trim().toLowerCase()
    if(!mark||marks.has(mark)||!b.shape.trim()||!(b.diameter>0)||!Number.isInteger(b.count)||b.count<1||b.count>100000||b.segments.some((n:number)=>!(n>0))||b.segments.reduce((a:number,v:number)=>a+v,0)>b.profile.stock+1e-8)return msg('Periksa tanda unik, bentuk, diameter, jumlah dan batas panjang stok.')
    marks.add(mark)
   }
   if(!fromModel&&!(qty>0&&Number.isFinite(qty)))return msg('Jumlah volume harus positif.')
   const old=idx>=0?c.items[idx].qty:0
   const weekly=old>0&&draft.weekly.length&&old!==qty?draft.weekly.map((x:number)=>x*qty/old):draft.weekly
   const item={...draft,code,unit:draft.unit.trim(),details,bars,price,weekly}
   next.items=idx<0?[...p.items,item]:p.items.map((v:any,i:number)=>idx===i?item:v)
  }
  wait(true);tengahSimpan.current=true;try{if(await save(next)){setDirty(false);setTunda(null);msg('Tersimpan.')}}finally{tengahSimpan.current=false;wait(false)}
 }
 return <div className="ws" {...(dirty?{'data-tr-dirty':'true'}:{})}><div className="overview-heading"><h3>{ah?'Koefisien AHSP':steel?'Daftar potong pembesian':'Pekerjaan dan rincian volume'}</h3></div>
 <div className="panel ws-pad">{!adding&&<><div className="ws-controls"><input aria-label="Cari kode atau uraian" placeholder="Cari kode atau uraian" value={q} onChange={e=>search(e.target.value)}/><small>{filtered.length} hasil</small><select aria-label="Pilih data" style={{maxWidth:'55%'}} value={idx} onChange={e=>choose(+e.target.value)}>{!ah&&<option value={-1}>+ Pekerjaan baru</option>}{candidates.filter((x:any)=>x.i===idx||found.has(x.i)).map(({i,v}:any)=><option value={i} key={i}>{v.code} · {v.name}</option>)}</select>{!ah&&<button className="sbtn" onClick={()=>choose(-1)}>Tambah baru</button>}</div>
 {ah?<Find items={list} value={filters} q={q} onChange={(v,r)=>{F(v);if(r)search('')}}/>:<Hint q={q}/>}</>}
 {locked&&<p>Harga dan komposisi terkunci. Hanya volume manual yang dapat diperbarui.</p>}{protectedVolume&&<p>Perbarui volume dari sumber Revit, rumus, atau koreksi asal agar hubungan data tetap terjaga. Untuk pekerjaan bersumber Revit, koreksi sumbernya melalui Volume &amp; pemetaan.</p>}{!ah&&!steel&&draft.bars.length>0&&<p>Pekerjaan ini memuat daftar potong besi ({draft.bars.map((b:any)=>b.mark).join(', ')}). Editor umum mempertahankan daftar potong apa adanya — ubah batang hanya di Pembesian.</p>}{tunda!==null&&<p role="alert">Ada perubahan belum disimpan. Pindah pilihan akan membuang perubahan itu. <button type="button" className="sbtn" onClick={()=>terapkanPilihan(tunda)}>Buang perubahan</button> <button type="button" className="sbtn" onClick={()=>setTunda(null)}>Tetap di draf</button></p>}
 <form onSubmit={submit}><fieldset style={{border:0,minWidth:0,padding:0}} disabled={busy||protectedVolume||locked&&(ah||idx<0)}>
 {ah?<><h2>{draft.name}</h2><p>{p.items.filter((i:any)=>i.analysis===draft.code).length} pekerjaan terhubung · Harga satuan {formatRupiah(hsp)} / {draft.unit}</p><div className="ws-scroll"><Sheet><thead><tr><th>Komponen</th><th>Harga dasar</th><th>Koefisien</th><th>Pembagi</th><th>Jumlah</th></tr></thead><tbody>{components.map((x:any,i:number)=><tr key={i}><td>{x.code} · {resources.get(x.code)?.name}</td><td>{resources.get(x.code)?formatRupiah(resources.get(x.code)?.price)+(resources.get(x.code)?.price===0?' (nol)':''):'—'}</td><td>{change('components',i,'coef',draft.components[i].coef)}</td><td>{x.divisor||1}</td><td>{fmt(amount(x))}</td></tr>)}</tbody></Sheet></div></>:<>
 <Find items={p.analyses.filter(a=>!draft.unit||unit(a.unit)===unit(draft.unit))} value={filters} q={aq} onChange={(v,r)=>{F(v);if(r)AQ('')}}/>
 <div className="ws-form">{field('Kode WBS','code',idx>=0)}{field('Kelompok','group',locked)}{field('Uraian','name',locked)}{field('Satuan','unit',steel||idx>=0)}<label>Cari AHSP<input placeholder="Kode atau istilah pekerjaan" value={aq} onChange={e=>AQ(e.target.value)}/></label><label>Harga satuan<select style={{display:'block',width:'100%',marginTop:6}} disabled={locked} value={draft.analysis} onChange={e=>patch('analysis',e.target.value)}><option value="">Harga langsung</option>{p.analyses.filter((a:any)=>unit(a.unit)===unit(draft.unit)&&(a.code===draft.analysis||accepts(a,filters)&&pick(a))).map((a:any)=><option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select></label>{!draft.analysis&&<label>Harga langsung (Rp)<input disabled={locked} inputMode="decimal" value={draft.price??''} onChange={e=>patch('price',e.target.value)}/><small>{draft.price===''||draft.price==null?'Contoh: 140.000 = Rp140.000; sen dengan koma, mis. 1.234.567,89':hargaLangsung!==null?'Terbaca: '+formatRupiah(hargaLangsung)+(hargaLangsung===0?' — harga nol ditandai':''):'Format uang tidak valid. Gunakan 140.000 atau 140000,50.'}</small></label>}</div>
 {fromModel?<p>Langkah berikutnya, pilih elemen Revit. Pekerjaan baru disimpan setelah tautan dikonfirmasi.</p>:<><div className="ws-scroll"><Sheet><thead><tr>{(steel?['Tanda','Bentuk','Ø mm','Jumlah','Segmen (m) dipisah +','Stok (m)','Berat (kg)','']:['Lokasi','Keterangan','Volume','']).map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{steel?draft.bars.map((b:any,i:number)=><tr key={i}>{['mark','shape','diameter','count','segmentText'].map(k=><td key={k}>{change('bars',i,k,b[k])}</td>)}<td>{b.profile.stock}</td><td>{fmt(details[i].qty)}</td><td>{remove('bars',i)}</td></tr>):draft.details.map((d:any,i:number)=><tr key={i}>{['location','note','qty'].map(k=><td key={k}>{change('details',i,k,d[k])}</td>)}<td>{remove('details',i)}</td></tr>)}</tbody></Sheet></div>
 <div className="ws-controls"><button className="sbtn" type="button" onClick={()=>steel?patch('bars',[...draft.bars,bar()]):patch('details',[...draft.details,detail()])}>Tambah rincian</button><strong>Total {fmt(protectedVolume?c.items[idx].qty:qty)} {draft.unit}</strong></div></>}
 {draft.weekly.length>0&&<p>Perubahan volume menyesuaikan distribusi mingguan secara proporsional. Baseline tetap tersimpan.</p>}</>}
 <div className="ws-controls"><button className="sbtn orange" type="submit">{fromModel?'Pilih elemen Revit →':'Simpan perubahan'}</button><button className="sbtn" type="button" onClick={()=>choose(idx,true)}>Atur ulang</button></div></fieldset>{err&&<p role="alert">{err}</p>}</form></div></div>
}
