from pathlib import Path
a=Path('../arena-src/src')
sh=(a/'components/StudioShell.tsx').read_text().splitlines()
d=(a/'app/proyek/[id]/page.tsx').read_text().splitlines()
chart=(a/'components/ProgressChart.tsx').read_text().splitlines()
shell=sh[12].split('<header')[0]
css=Path('studio.css').read_text().replace("url('/fonts/dm-sans.ttf')","url('/fonts/dm.woff2')").replace('struktur-gedung.jpg','struktur-gedung.svg')
Path('studio.css').write_text(css)
Path('public/fonts/dm.woff2').write_bytes(Path('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2').read_bytes())
s="""import React,{useState,useEffect,useRef} from 'react'
import {invoke} from '@tauri-apps/api/core'
import Pages from './Pages'
import {createRoot} from 'react-dom/client'
import './globals.css'
import './studio.css'
import './pages.css'
import {ChevronDown,RefreshCw,Download} from 'lucide-react'
"""+sh[4]+'\n'+d[1].replace('ArrowUpRight,','').replace('ChevronRight,','')+'\n'+sh[6]+'\n'+sh[7]+'\n'+sh[9]+'\n'+d[4]+'\n'+"\n".join(chart[6:])+"""
const formatNumber=(v,n=2)=>Number(v).toLocaleString('id-ID',{maximumFractionDigits:n})
const percent=(v,n=2)=>formatNumber(v,n)+'%'
const rupiah=v=>'Rp'+formatNumber(v,0)
let navigate
function Link({href,children,onClick,...props}){return <a {...props} href="#" onClick={e=>{e.preventDefault();onClick?.(e);navigate(href)}}>{children}</a>}
function App(){
const [data,set]=useState(null),[page,go]=useState(0),[modal,setModal]=useState(''),[err,msg]=useState(''),[compact,setCompact]=useState(false),[mobile,setMobile]=useState(false)
const call=async(name,args={})=>{try{msg('');let value=await invoke(name,args);if(value?.p){set(value);if(value.path)localStorage.setItem('path',value.path)}else if(value)msg('Tersimpan di '+value);return true}catch(e){if(String(e)!=='Dibatalkan')msg(String(e));return false}}
useEffect(()=>{call('load',{path:localStorage.getItem('path')}).then(ok=>{if(!ok)call('load',{path:null})})},[])
if(!data)return <p>{err||'Membuka Studio…'}</p>
let {p,c,path:file}=data
const open=()=>call('pick'),save=p=>call('save',{p,path:file}),advanced=page=>call('advanced',{path:file,page}),exportFile=kind=>call('export_file',{p,kind}),sync=()=>advanced(3)
const base='',id=1,path=nav[page]?.p??(page===6?'/kelola':'/addin')
navigate=h=>{setModal('');const v=h.split('?')[0];if(v==='/panduan')return setModal('info');go(v==='/kelola'?6:v==='/addin'?7:Math.max(0,nav.findIndex(n=>n.p===v)));window.scrollTo(0,0)}
const r={items:p.items,rab:c,schedule:{totalBase:c.curve.length?c.direct:0,weeks:c.curve.map(([index,planCum,actualCum,actualValue])=>{const date=n=>{let d=new Date(p.date);return isNaN(+d)?'':new Date(+d+(7*(index-1)+n)*86400000).toISOString().slice(0,10)};return {index,planCum,actualCum,actualValue,reported:actualCum!=null,deviation:actualCum-planCum,start:date(0),end:date(6)}})}}
const last=r.schedule.weeks.filter(x=>x.reported).at(-1),dev=last?.deviation??0
const groups=Array.from(new Set(p.items.map(i=>i.group))).map(key=>({key,label:key||'Umum',subtotal:p.items.reduce((s,i,k)=>s+(i.group===key?c.items[k].amount:0),0)})).sort((a,b)=>b.subtotal-a.subtotal)
let cumulative=0
"""+shell+"""<main className="studio-main"><div className="tools"><button className="icon-btn" onClick={()=>setCompact(!compact)}><PanelLeft size={17}/></button><span>{file?.split('\\\\').pop()||'Simulasi lokal'}</span><button onClick={()=>call('load',{path:file})}>Muat ulang</button><button onClick={()=>call('save',{p,path:null})}>Simpan sebagai</button><button onClick={()=>advanced(0)}>Editor lanjutan ↗</button></div>
{err&&<p role="alert" onClick={()=>msg('')}>{err} ×</p>}
{page?<Pages {...{p,c,page,go,open,exportFile,sync,advanced,save}}/>:"""+d[6].replace('return ','').replace('<DashboardControls id={id}/>','<div className="ws-actions"><button className="sbtn" onClick={sync}><RefreshCw size={14}/>Sinkronkan</button><button className="sbtn orange" onClick={()=>go(5)}><Download size={15}/>Ekspor laporan</button></div>')+d[7].split('<ModelPreview')[0].replace("p.dataStatus==='simulasi'","!file").replace('p.location','p.address').replace('p.pricePeriod','p.period').replace('p.modelName',"p.model_path.split(/[\\\\\\\\/]/).pop()").replace('p.revNo','p.revision')+'</section>'+d[8].replace('percent(last?.actualCum??0)',"last?percent(last.actualCum):'—'").replace("note:'Realisasi minggu ke-'+(last?.index??0)","note:last?'Realisasi minggu ke-'+last.index:'Belum ada laporan'").replace("value:(dev","value:!last?'—':(dev").replace("note:dev<","note:!last?'Belum ada laporan':dev<")+d[9]+"""
<section className="panel ws-pad"><div className="panel-kicker">WORK BREAKDOWN STRUCTURE</div><h2>Ringkasan pekerjaan</h2><div className="ws"><table><thead><tr>{['Kode WBS','Uraian pekerjaan','Satuan','Volume','Nilai pekerjaan'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{p.items.slice(0,6).map((i,k)=><tr key={i.id}><td>{i.code}</td><td>{i.name}</td><td>{i.unit}</td><td>{formatNumber(c.items[k].qty,4)}</td><td>{rupiah(c.items[k].amount)}</td></tr>)}</tbody></table></div><button className="sbtn" onClick={()=>go(3)}>Lihat semua</button></section></div>}</main></div>
{modal&&<Modal title={modal==='projects'?'Pilih proyek':'Panduan penggunaan'} onClose={()=>setModal('')}><p>Buka proyek .tre3 atau simpan simulasi sebagai proyek terpisah. Setelah mengubah data di editor lanjutan, simpan lalu pilih Muat ulang. Sinkronkan membuka alat Revit di editor.</p><button className="sbtn orange" onClick={()=>{setModal('');open()}}>Buka proyek</button></Modal>}</div>}
createRoot(document.getElementById('root')).render(<App/>)
"""
Path('main.tsx').write_text(s)
Path('index.html').write_text('<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><div id="root"></div><script type="module" src="/main.tsx"></script></html>')
