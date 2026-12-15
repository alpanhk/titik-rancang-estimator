import React,{useState,useEffect} from 'react'
import {invoke} from '@tauri-apps/api/core'
import {parseAngka,formatRupiah} from './money'

const rupiah=(n:number)=>formatRupiah(n)
const recap=p=>p.overhead>0||p.profit>0
export default function CostMethod({p,total,save}) {
 const [open,setOpen]=useState(false)
 const [mode,setMode]=useState(recap(p)?'B':'A')
 const [rates,setRates]=useState([String(p.overhead),String(p.profit),''])
 const [preview,setPreview]=useState<any>(null)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const valid=(s:string)=>{const v=parseAngka(s);return v!==null&&v>=0&&v<=100}
 const ok=mode==='A'||(mode==='B'?rates.slice(0,2).every(valid)&&(parseAngka(rates[0])??0)+(parseAngka(rates[1])??0)>0:valid(rates[2])&&p.analyses.length>0)
 const draft=()=>({...p,approved:false,overhead:mode==='B'?(parseAngka(rates[0])??0):0,profit:mode==='B'?(parseAngka(rates[1])??0):0,
   analyses:mode==='C'?p.analyses.map(a=>({...a,overhead:parseAngka(rates[2])??0})):p.analyses})
 useEffect(()=>{
   let live=true
   setError('')
   if(!open||!ok)return
   const timer=setTimeout(()=>invoke('cost_preview',{p:draft()}).then(amount=>{if(live)setPreview({amount,p,mode,rates})}).catch(e=>{if(live)setError(String(e))}),220)
   return ()=>{live=false;clearTimeout(timer)}
 },[open,p,mode,rates])
 const ready=ok&&preview?.p===p&&preview.mode===mode&&preview.rates===rates
 const input=(i,label)=><label>{label}<input type="number" min="0" max="100" step="any" value={rates[i]} onChange={e=>setRates(rates.map((s,k)=>i===k?e.target.value:s))}/></label>
 return <section className="panel ws-pad">
 <div className="ws-actions"><strong title="Tambahan atas biaya tenaga kerja, bahan dan alat. Hanya satu tingkat yang aktif.">Biaya umum dan keuntungan</strong>
 <span>{recap(p)?'B · Rekap '+p.overhead+'% + '+p.profit+'% · Tarif AHSP nonaktif':'A · Sesuai masing-masing AHSP · Rekap 0%'}</span>
 <button className="sbtn" disabled={p.rates_locked||busy} onClick={()=>setOpen(!open)}>{open?'Tutup':p.rates_locked?'Harga terkunci':'Atur metode'}</button></div>
 {open&&<fieldset disabled={busy||p.rates_locked} style={{border:0,padding:0,marginTop:12}}>
 <div className="ws-form"><label>Metode<select value={mode} onChange={e=>setMode(e.target.value)}>
 <option value="A">A · Tarif per AHSP (bawaan)</option><option value="B">B · Terpusat di rekap</option><option value="C">C · Kustom massal per AHSP</option></select></label>
 {mode==='B'&&<>{input(0,'Biaya umum (%)')}{input(1,'Keuntungan (%)')}</>}
 {mode==='C'&&input(2,'Tarif gabungan (%)')}</div>
 <p>{mode==='A'?'Tarif masing-masing AHSP aktif. Harga manual digunakan apa adanya.':mode==='B'?'Tarif AHSP disimpan dan dinonaktifkan. Rekap berlaku untuk seluruh pekerjaan termasuk harga manual. Pastikan harga manual belum memuat tambahan.':'Mengganti tarif seluruh '+p.analyses.length+' AHSP proyek, termasuk suplemen. Rekap menjadi 0%. Setelah disimpan, metode A memakai tarif baru. Master tetap utuh.'}</p>
 <div className="ws-actions"><strong>{error||(!ok?'Isi tarif 0–100%. Metode B memerlukan tambahan positif.':ready?'RAB '+rupiah(total)+' → '+rupiah(preview.amount)+' · Selisih '+rupiah(preview.amount-total):'Menghitung…')}</strong>
 <button className="sbtn orange" disabled={!ready||busy} onClick={async()=>{setBusy(true);try{if(await save(draft()))setOpen(false)}finally{setBusy(false)}}}>{mode==='C'?'Ganti semua tarif dan simpan':'Terapkan dan simpan'}</button></div>
 </fieldset>}
 </section>
}
