from pathlib import Path
p=Path('studio/Master.tsx')
s=p.read_text().replace('const key=current?.id',"""const key=current?.id
 const [basis,D]=useState(''),[mix,X]=useState(null)
 useEffect(()=>{let live=true;X(null);if(tab===0&&basis&&key&&basis!==key){
 invoke('from_master',{id:basis,name:'Pratinjau',address:'',tax:0,profit:0,overhead:0}).then(a=>invoke('price_preview',{p:a.p,id:key,selected:null})).then(v=>{if(live)X({...v,key,basis})}).catch(e=>{if(live)N(String(e))})
 }return()=>{live=false}},[tab,basis,key])
 const combined=!!basis&&basis!==key
 const ready=!combined||mix?.key===key&&mix?.basis===basis&&(mix.same+mix.applied)>0""")
s=s.replace("I(prefer||localStorage", "I(prefer||(!create&&a.find(m=>m.city&&dims.map(k=>m[k]).join(' · ')===p.period.replace(/^Campuran · /,''))?.id)||localStorage")
s=s.replace("{tab===0?<><div", """{tab===0?<><label>Pustaka AHSP untuk proyek<select value={basis} onChange={e=>D(e.target.value)}><option value="">Ikuti master sumber ({current?.analyses||0} analisis)</option>{all.filter(x=>x.analyses).map(x=><option key={x.id} value={x.id}>{title(x)} · {x.analyses} analisis</option>)}</select></label>
 {combined&&mix&&<p>{mix.applied} harga diperbarui · {mix.same} sama · {mix.missing.length} harga asal dipertahankan karena tidak cocok. {ready?'':'Pilih sumber dengan kode, nama, jenis dan satuan yang cocok.'}</p>}
 {!combined&&!current?.analyses&&<p>Master ini hanya berisi harga. Pilih pustaka tambahan bila memerlukan AHSP.</p>}<div""")
s=s.replace('disabled={!key||!project.name.trim()||busy}', 'disabled={!key||!ready||!project.name.trim()||busy}').replace("{id:key,...project}","{id:key,basis:basis||null,...project}")
s=s.replace("if(tab!==1||!key||!p.resources.length||p.rates_locked)return","if(tab!==1||!key||!p.resources.length||p.rates_locked)return")
p.write_text(s)
p=Path('studio/src-tauri/src/catalog.rs')
s=p.read_text().replace('pub fn from_master(\n','pub fn from_master(\n    basis: Option<String>,\n').replace('    let src = get(&id)?;','''    let base=basis.as_deref().filter(|s|!s.is_empty()).unwrap_or(&id);
    let mut src = get(base)?;
    let mut partial=false;
    if base!=id {
        src.rates_locked=false;
        let v=super::prices::price_preview(src,id.clone(),None)?;
        if v["applied"]==0 && v["same"]==0{return Err("Tidak ada harga yang cocok".into())}
        partial=!v["missing"].as_array().unwrap().is_empty();
        src=serde_json::from_value(v["p"].clone()).map_err(|e|e.to_string())?;
    }''').replace('period: scope(&m),\n        notes: format!("Master {} · {} · {}", m["name"], m["source"], id),','''period: format!("{}{}",if partial{"Campuran · "}else{""},scope(&m)),
        notes: format!("Master {} · {} · {} · AHSP {}", m["name"], m["source"], id,base),''')
p.write_text(s)
p=Path('studio/main.tsx')
p.write_text(p.read_text().replace("path===base+n.p?'chosen'","tool===null&&path===base+n.p?'chosen'"))

