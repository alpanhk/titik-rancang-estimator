from pathlib import Path
def sub(f,a,b):
 p=Path(f);s=p.read_text();assert a in s,a;p.write_text(s.replace(a,b))
f='studio/src-tauri/src/main.rs'
sub(f,'fn pick()->R{let f=rfd::FileDialog::new().add_filter("Proyek",&["tre3"]).pick_file().ok_or("Dibatalkan")?;load(Some(f.display().to_string()))}', '''fn pick()->R{
 let f=rfd::FileDialog::new().add_filter("Proyek atau referensi Excel",&["tre3","xlsx"]).pick_file().ok_or("Dibatalkan")?;
 if f.extension().is_some_and(|e|e.eq_ignore_ascii_case("xlsx")){return state(tr_estimator::import::load(&f).map_err(err)?,None)}
 load(Some(f.display().to_string()))
}
#[tauri::command]
fn blank()->R{state(Project{name:"Proyek baru".into(),date:engine::today(),profile:"Konsultan".into(),..Default::default()},None)}''')
sub(f,'![load,pick,save','![load,pick,blank,save')
sub(f,' engine::save(&f',' p.approved=false;\n engine::save(&f')
sub(f,'let mut p:Project=serde_json::from_value(p).map_err(|e|e.to_string())?;','let mut p:Project=serde_json::from_value(p).map_err(|e|e.to_string())?;\n for item in &p.items {for bar in &item.bars{bar.check().map_err(err)?;}}')
sub('studio/main.tsx',"<button onClick={()=>call('save',{p,path:null})}>","<button onClick={async()=>{if(await call('blank'))go(6)}}>Proyek baru</button><button onClick={()=>call('save',{p,path:null})}>")
sub('studio/main.tsx',"||'Simulasi lokal'","||'Belum disimpan'")
sub('studio/main.tsx',"{!file&&<b className=\"sim-tag\">","{p.code==='DEMO-01'&&<b className=\"sim-tag\">")
sub('studio/main.tsx',"Buka proyek .tre3","Buka proyek .tre3 atau impor referensi Excel .xlsx")
sub('studio/main.tsx',"if(value.path)localStorage.setItem('path',value.path)","if(value.path)localStorage.setItem('path',value.path);else localStorage.removeItem('path')")
sub('studio/Editor.tsx','<h1>','<h3>')
sub('studio/Editor.tsx','</h1>','</h3>')
sub('studio/Editor.tsx','if(!Number.isFinite(hsp)','if(!Number.isFinite(hsp)')
sub('studio/Pages.tsx',"Pilihan laporan","Pilihan laporan") if False else None
sub('studio/Pages.tsx',"const commitRate=()=>{const next","const commitRate=()=>{if(!/^[0-9]+([.,][0-9]+)?$/.test(edit.price.trim())||!Number.isFinite(Number(edit.price.replace(',','.')))){return}const next")
sub('studio/Pages.tsx','inputMode="decimal" required','inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" required')
sub('revit/Session.cs','var studio = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Titik Rancang Studio", "tr_studio.exe");','var studio = Path.Combine(Path.GetDirectoryName(exe)!, "tr_studio.exe");')
sub('revit/TitikRancang.Revit.csproj','<Version>4.0.0','<Version>5.0.0')

