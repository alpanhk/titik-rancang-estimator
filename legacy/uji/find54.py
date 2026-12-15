from pathlib import Path
def patch(name,subs):
 p=Path('studio/'+name+'.tsx')
 s="import {matcher,accepts,category,groupOf} from './search'\nimport Find,{Hint} from './Find'\n"+p.read_text()
 for a,b in subs:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s)
patch('Library',[
("const standalone=!!project","const standalone=!!project;const [filters,F]=useState({})"),
("P(null);O(0);D('')","P(null);F({});O(0);D('')"),
("const nav=i=>{T(i);","const nav=i=>{F({});T(i);"),
("const rows=list.filter(x=>(ah||supplier||x.kind===modes[mode])&&[x.code,x.name,x.group,x.unit,x.source].join(' ').toLowerCase().includes(query.toLowerCase().trim()))","const match=matcher(query);const rows=list.filter(x=>(ah||supplier||x.kind===modes[mode])&&(!ah||accepts(x,filters))&&match(x))"),
("{page(rows,", """{ah?<Find items={list} value={filters} q={query} onChange={(v,r)=>{F(v);O(0);if(r)Q('')}}/>:<Hint q={query}/>}
 {page(rows,"""),
("x=>[x.code,x.name,supplier?", "x=>[x.code,ah?<>{x.name}<small className=\"matchgroup\">{category(x)} › {groupOf(x)}</small></>:x.name,supplier?"),
("Cari kode, nama atau satuan…","Cari kode, istilah atau satuan…")])
patch('Pages',[
('const reset=()=>{','const [filters,F]=useState({});const reset=()=>{F({});'),
('const q=search.trim().toLowerCase()', 'const q=search.trim().toLowerCase(),isAh=page===2&&tab===1,match=matcher(q)'),
("(!q||Object.values(v).some(t=>typeof t==='string'&&t.toLowerCase().includes(q)))","(!isAh||accepts(v,filters))&&(!q||match({...v,more:Object.values(v).filter(t=>typeof t==='string').join(' ')}))"),
('{categories.length>0&&','{!isAh&&categories.length>0&&'),
('<small>{fmt(filtered.length)} baris</small></div>', '''<small>{fmt(filtered.length)} baris</small></div>{isAh?<Find items={values} q={q} value={filters} onChange={(v,r)=>{F(v);setOffset(0);if(r)setSearch('')}}/>:<Hint q={q}/>}'''),
("setUsed(e.target.checked);","F({});setUsed(e.target.checked);")])
patch('Editor',[
("const ah=page===5","const [filters,F]=useState({}),[aq,AQ]=useState('');const ah=page===5"),
("useEffect(()=>{search('');","useEffect(()=>{F({});AQ('');search('');"),
("const filtered=candidates.filter(({v}:any)=>(v.code+' '+v.name).toLowerCase().includes(q.toLowerCase()))","const match=matcher(q),pick=matcher(aq);const filtered=candidates.filter(({v}:any)=>match(v)&&(!ah||accepts(v,filters)))"),
(" {locked&&<p>",""" {ah?<Find items={list} value={filters} q={q} onChange={(v,r)=>{F(v);if(r)search('')}}/>:<Hint q={q}/>}
 {locked&&<p>"""),
("candidates.filter((x:any)=>x.i===idx||filtered.includes(x))","candidates.filter((x:any)=>x.i===idx||filtered.some(y=>y.i===x.i))"),
("<label>Harga satuan<select","""<label>Cari AHSP<input placeholder="Kode atau istilah pekerjaan" value={aq} onChange={e=>AQ(e.target.value)}/></label><label>Harga satuan<select"""),
("p.analyses.filter((a:any)=>unit(a.unit)===unit(draft.unit))","p.analyses.filter((a:any)=>unit(a.unit)===unit(draft.unit)&&(a.code===draft.analysis||accepts(a,filters)&&pick(a)))"),
(" <div className=\"ws-form\">{field('Kode WBS'", """ <Find items={p.analyses.filter(a=>!draft.unit||unit(a.unit)===unit(draft.unit))} value={filters} q={aq} onChange={(v,r)=>{F(v);if(r)AQ('')}}/>
 <div className="ws-form">{field('Kode WBS'"""),
("onChange={e=>patch(k,e.target.value)}","onChange={e=>{if(k==='unit')F({});patch(k,e.target.value)}}")])
patch('Master',[("const rows=v?.changes.filter(x=>(x.code+' '+x.name).toLowerCase().includes(query.toLowerCase()))||[]","const rows=v?.changes.filter(matcher(query))||[]")])
patch('Bim',[("const item=p.items[index],rows=(s?.rows||[]).filter((r:any)=>[r.label,r.level,r.id,r.unit,r.zone].join(' ').toLowerCase().includes(q.toLowerCase()))","const match=matcher(q),item=p.items[index],rows=(s?.rows||[]).filter((r:any)=>match({...r,code:String(r.id)}))")])
p=Path('studio/pages.css')
p.write_text(p.read_text()+"""
.ws .finder{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 16px 16px;border-bottom:1px solid #e4e9ed}.ws .finder select{width:auto;max-width:32%;margin:0;background:#fff;font-size:13px}.ws .finder label{font-size:12px;margin:0;display:flex;gap:5px;align-items:center}.ws .finder input{accent-color:#df7639;margin:0}.ws .syn{flex-basis:100%;padding:7px 10px;color:#485f71;background:#f1f6f9;border-radius:6px;font-size:12px}.ws .matchgroup{margin:6px 0 0;color:#63768a}.lib .ws-controls input{min-width:260px}.finder .sbtn{margin-left:auto}.ws .finder select option{color:#20364b}
""")
p=Path('studio/setup.iss');p.write_text(p.read_text(encoding='utf-8-sig').replace('5.2.0','5.3.0'),encoding='utf-8-sig')

