from pathlib import Path
p=Path('studio/Library.tsx')
s=p.read_text().replace('export default function Library({all,reload}){',"""const parent=a=>/^Suplemen dari ([^|]+) \\| /.exec(a.source||'')?.[1]
function supplement(x,list){
 const base=parent(x)||x.code,used=new Set(list.map(a=>a.code.trim().toUpperCase()))
 let n=0,suffix=''
 do{let j=++n;suffix='';while(j){j--;suffix=String.fromCharCode(65+j%26)+suffix;j=Math.floor(j/26)}}while(used.has((base+suffix).toUpperCase()))
 return {...structuredClone(x),code:base+suffix,name:x.name.replace(/ · Suplemen [A-Z]+$/,'')+' · Suplemen '+suffix,source:'Suplemen dari '+base+' | '+x.source.replace(/^Suplemen dari [^|]+ \\| /,'')}
}
export default function Library({all=[],reload,project,selected,save,close}:any){
 const standalone=!!project""")
s=s.replace('const m=all.find','const m=standalone?{id:"project",name:project.name}:all.find').replace('useEffect(()=>{if(!key)return;',"""useEffect(()=>{if(standalone){P(project);E({op:'Buat suplemen',item:supplement(selected,project.analyses),index:-1});return}if(!key)return;""")
s=s.replace("E({op,item,index:list.indexOf(x)})","E({op,item:op==='Buat suplemen'?supplement(x,list):item,index:list.indexOf(x)})")
s=s.replace("const refs=d&&!ah", """const baseCode=d&&ah?parent(d):''
 const children=d&&ah?p.analyses.filter(a=>parent(a)===d.code):[]
 const refs=d&&!ah""")
s=s.replace("if(!del){","""if(del&&children.length)throw Error('Hapus suplemen terlebih dahulu.')
 if(!del){
 if(baseCode&&(!item.code.startsWith(baseCode)||!/^[A-Z]+$/.test(item.code.slice(baseCode.length))))throw Error('Pertahankan kode induk dan tambahkan huruf A sampai Z.')
 """)
s=s.replace('const saved=await invoke',"""if(standalone){if(await save({...next,approved:false}))close(d.code);else H('Belum tersimpan. Periksa kunci harga, revisi atau lokasi berkas.');return}
 const saved=await invoke""")
s=s.replace('I(saved.id);E(null);N(', "I(saved.id);if(!copy&&!del){Q(d.code);O(0)}E(null);N(")
s=s.replace('<div className="ws-line"><label>Database aktif','{!standalone&&<><div className="ws-line"><label>Database aktif').replace('{edit&&<div className="ws-overlay">','</>}{edit&&<div className="ws-overlay">')
s=s.replace("{['Edit','Duplikat','Hapus'].map","{(ah?['Edit','Buat suplemen','Duplikat','Hapus']:['Edit','Duplikat','Hapus']).map")
s=s.replace("if(op==='Duplikat'){item.code='';",r"if(op==='Duplikat'){item.source=(item.source||'').replace(/^Suplemen dari [^|]+ \| /,'');item.code='';")
s=s.replace("{field('code','Kode',op==='Edit')}","""{baseCode?<label>Induk {baseCode} · Akhiran huruf<input aria-label="Akhiran huruf" disabled={op==='Edit'} value={d.code.slice(baseCode.length)} onChange={e=>patch('code',baseCode+e.target.value.toUpperCase().replace(/[^A-Z]/g,''))}/><b>Kode suplemen {d.code}</b></label>:field('code','Kode',op==='Edit')}""").replace("field('source','Sumber / pemasok')","field('source','Sumber / pemasok',!!baseCode)")
s=s.replace('<h3>Simpan sebagai versi baru</h3>',""" {!!children.length&&<p>Turunan yang masih terhubung — {children.map(a=>a.code).join(', ')}</p>}
 {!standalone&&<><h3>Simpan sebagai versi baru</h3>""").replace('{err&&<p role="alert">','</>}{err&&<p role="alert">')
s=s.replace('onClick={()=>E(null)}>Batal','onClick={()=>standalone?close(null):E(null)}>Batal').replace("disabled={busy||del&&!!refs.length}","disabled={busy||del&&!!(refs.length+children.length)}").replace("del?'Hapus di versi baru':'Simpan versi baru'","standalone?'Simpan suplemen':del?'Hapus di versi baru':'Simpan versi baru'")
p.write_text(s)
p=Path('studio/Pages.tsx')
s="import Library from './Library'\n"+p.read_text()
s=s.replace(" {edit&&<div className=",""" {edit?.supplement?<Library project={p} selected={edit.analysis} save={save} close={code=>{setEdit(null);if(code){setSearch(code);setUsed(false);setOffset(0);setGroup('')}}}/>:edit&&<div className=""").replace("{adv(5,'Edit koefisien')}","""<button disabled={p.rates_locked} className="sbtn orange" onClick={()=>setEdit({...edit,supplement:true})}>Buat suplemen</button>{adv(5,'Edit koefisien')}""")
p.write_text(s)
p=Path('studio/pages.css')
p.write_text(p.read_text()+'.lib td:last-child{width:326px}.lib .component label{font-size:12px}.lib .component input{width:100%}.lib .ws-modal label b{display:block;color:#b5501a}.lib .component small{display:block}.lib .ws-modal{box-shadow:0 22px 70px #0c213340}.lib .ws-modal .ws-form{display:grid;grid-template-columns:1fr 1fr}')

