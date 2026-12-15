from pathlib import Path
p=Path('studio/main.tsx')
s="import Master from './Master'\n"+p.read_text()
s=s.replace("async()=>{if(await call('blank'))go(6)}","()=>advanced(14)").replace('<Link href={"/addin?proyek="+id}',"""<a href="#" onClick={e=>{e.preventDefault();advanced(13)}} className={tool>=13?'chosen':''}><Layers3 size={18}/><span>Database master</span></a><Link href={"/addin?proyek="+id}""").replace('{tool!==null?<Tools','{tool>=13?<Master key={tool} data={data} call={call} go={go} create={tool===14}/>:tool!==null?<Tools')
p.write_text(s)
p=Path('studio/pages.css')
p.write_text(p.read_text()+""".master select{display:block;width:100%;margin-top:6px;background:white}.master .ws-form{padding:15px 0}.master .filters{grid-template-columns:repeat(4,minmax(0,1fr))}.master label{display:block;color:#50616e;font-size:13px}.master .ws-tabs{padding:0 0 16px}.master .ws-actions,.master h3,.master details{margin-top:16px}.master summary{cursor:pointer}.master .ws-summary{padding:16px;background:#f3f7f8;grid-template-columns:repeat(4,1fr)}.master .ws-line{padding:12px 0;color:#6a7985;font-size:13px}.master .ws-scroll{max-height:38vh}.master .ws-scroll input{accent-color:#de783b}.master td:nth-last-child(-n+2){text-align:right;font-variant-numeric:tabular-nums}""")
p=Path('studio/setup.iss')
s=p.read_text(encoding='utf-8-sig').replace('5.0.1','5.1.0').replace('Cetak-5.1.0','Studio-5.1.0').replace('[Files]',r'''[Files]
Source: "seed\*.tre3"; DestDir: "{app}\data"; Flags: onlyifdoesntexist uninsneveruninstall''')
p.write_text(s,encoding='utf-8-sig')
import json,sqlite3
for root in ['studio/seed','target/release/data']:
 Path(root).mkdir(exist_ok=True)
 for name in ['ck','referensi']:
  with sqlite3.connect('data/'+name+'.tre3') as con:
   a=json.loads(con.execute('select body from versions order by id desc limit 1').fetchone()[0])
  dest=Path(root)/(name+'.tre3')
  if dest.exists():continue
  with sqlite3.connect(dest) as c:
   c.executescript('CREATE TABLE versions(id INTEGER PRIMARY KEY, at TEXT, note TEXT, body TEXT NOT NULL);PRAGMA user_version=3;')
   c.execute("insert into versions values(1,datetime('now'),'Master',?)",(json.dumps({k:a[k] for k in ['resources','analyses','period']}|{'name':name}),))
  print(name,len(a['resources']),len(a['analyses']))

