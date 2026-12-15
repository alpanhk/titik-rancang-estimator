from pathlib import Path
p=Path("studio/main.tsx")
s=p.read_text()
s="import Tools from './Tools'\n"+s
s=s.replace('[page,go]=useState(0)','[page,select]=useState(0),[tool,show]=useState(null)')
s=s.replace('const call=async',"""const advanced=i=>{show(i);window.scrollTo(0,0)}
const go=i=>{show(null);select(i);window.scrollTo(0,0)}
const call=async""")
s=s.replace('set(value);request','if(!data&&value.session)show(3);set(value);request')
s=s.replace("advanced=page=>call('advanced',{path:file,page})","action=(kind,args)=>call('action',{path:file,p,kind,args})")
s=s.replace('{page?<Pages','{tool!==null?<Tools key={tool} {...{data,tool,advanced,go,save,action,call,set:v=>{set(v);go(0)},close:()=>go(page)}}/>:page?<Pages')
s=s.replace('Editor lanjutan ↗','Alat proyek').replace('Setelah mengubah data di editor lanjutan, simpan lalu pilih Muat ulang. Sinkronkan membuka alat Revit di editor.','Gunakan Alat proyek untuk mengatur volume, analisis, jadwal, dan cetak jilid. Sinkronkan menampilkan pratinjau data Revit sebelum disimpan.').replace('Buka alat sinkronisasi Revit di editor','Periksa pembaruan volume dari Revit')
s=s.replace("onClick={()=>call('load',{path:file})}","disabled={!file} onClick={()=>call('load',{path:file})}")
s=s.replace("let {p,c,path:file}=data","let {p,c,path:file}=data")
s=s.replace("open=()=>call('pick')","open=async()=>{if(await call('pick'))go(0)}")
s=s.replace('<button onClick={()=>advanced(0)}>Alat proyek','<button onClick={()=>call("advanced",{path:file,page:0})}>Klasik</button><button onClick={()=>advanced(0)}>Alat proyek')
p.write_text(s)
p=Path('studio/pages.css')
p.write_text(p.read_text()+"""
.extras .split{display:grid;grid-template-columns:1fr 1fr;gap:14px;padding:12px}.pickline{display:flex;align-items:center;gap:12px;padding:10px;border-bottom:1px solid #edf1f4}.extras .split .sbtn{justify-content:flex-start}.extras label{font-size:13px;color:#435569}.extras input[type=checkbox]{width:auto;accent-color:#e8763c}.extras .ws-form{grid-template-columns:repeat(auto-fit,minmax(160px,1fr))}.extras .ws-form label{min-width:0}.extras textarea{width:100%;border:1px solid #ddd;border-radius:8px;padding:10px}.extras .ws-fact{display:flex;gap:14px;justify-content:space-between}.extras .ws-controls{gap:12px;padding:14px 0}.extras .ws-scroll input{min-width:84px}.ws-fact span{margin-right:14px}.extras .panel{overflow:visible}.ws-form input{min-width:0}.extras button{white-space:normal}.extras .ws-line{gap:14px}.extras h3{font-size:16px}.extras .ws-pad{min-width:0}.extras input,.extras select{max-width:100%}
""")
p=Path('revit/Session.cs')
s=p.read_text().replace('if (!File.Exists(exe)) throw','var studio = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Titik Rancang Studio", "tr_studio.exe");\n        if (File.Exists(studio)) exe = studio;\n        if (!File.Exists(exe)) throw')
p.write_text(s)

