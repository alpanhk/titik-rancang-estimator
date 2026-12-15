from playwright.sync_api import sync_playwright
import subprocess,os,time,pathlib,tempfile,shutil,sys
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp,sync_playwright() as pw:
 f=shutil.copy('dist/4.0.0/Rumah-Latihan.tre3',tmp)
 p=subprocess.Popen([sys.argv[1]],env={**os.environ,'LOCALAPPDATA':tmp,'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS':'--remote-debugging-port=19879','WEBVIEW2_USER_DATA_FOLDER':tmp+'/web'})
 try:
  for i in range(20):
   time.sleep(1)
   try:
    b=pw.chromium.connect_over_cdp('http://127.0.0.1:19879',timeout=1600)
    if b.contexts[0].pages:break
   except Exception:pass
  t=b.contexts[0].pages[0];t.on('pageerror',lambda e:print('ERROR',e))
  t.get_by_text('Proyek baru',exact=True).first.click(timeout=10000)
  t.locator('.master select').nth(4).locator('option').first.wait_for(state='attached')
  print(t.locator('.master select').nth(4).inner_text())
  t.get_by_label('Nama proyek').fill('Latihan master')
  t.screenshot(path='uji/master52.png')
  t.get_by_text('Buat dari master').click()
  t.get_by_text('Latihan master',exact=True).first.wait_for(timeout=8000)
  print(t.evaluate("""async path=>{
  const run=window.__TAURI_INTERNALS__.invoke;let res=[];
  for(let id of ['ck','margorejo']){
    const a=await run('from_master',{id,name:'Test',address:'',overhead:0,profit:0,tax:0})
    res.push([a.p.analyses.length,a.p.resources.length,a.p.items.length,a.p.baselines.length])}
  const a=await run('load',{path});let p=structuredClone(a.p);p.resources.forEach(x=>x.price+=1000);
  const meta={name:'Simulasi',province:'Lampung',city:'Metro',year:'2026',period:'Uji QA',source:'Simulasi lokal'};
  const m=await run('register_master',{meta,p})
  let h=structuredClone(p);h.analyses=[];h.resources=h.resources.slice(1)
  const k=await run('register_master',{meta:{...meta,name:'Harga saja',year:'2027'},p:h})
  const mixed=await run('from_master',{id:k.id,basis:m.id,name:'Uji kombinasi',address:'',overhead:0,profit:0,tax:0})
  if(!mixed.p.analyses.length||mixed.p.items.length||!mixed.p.period.startsWith('Campuran'))throw Error('mix')
  res.push('mix OK')
  const v=await run('price_preview',{p:a.p,id:m.id,selected:[p.resources[1].code]});
  if(v.before===v.after||v.applied!==1)throw Error(JSON.stringify([v.before,v.after,v.missing]))
  const args={path,id:m.id,selected:[p.resources[1].code],revision:a.p.revision,expected:v.after}
  const q=await run('apply_rates',args)
  if(q.c.total!==v.after||JSON.stringify(q.p.items)!==JSON.stringify(a.p.items)||q.p.resources[0].price!==a.p.resources[0].price)throw Error('mutation');
  let blocked=false;try{await run('apply_rates',args)}catch{blocked=true}
  if(!blocked)throw Error('stale')
  return [...res,v.before,v.after,q.p.period,blocked]
  }""",f))
  assert list(pathlib.Path(tmp,'Cadangan-5D').glob('Harga*.tre3'))
  print('backup OK')
  t.get_by_text('Database master',exact=True).first.click()
  t.get_by_label('Provinsi').select_option(label='Lampung',timeout=5000)
  t.wait_for_timeout(1200)
  print(t.locator('.master select').nth(4).inner_text())
  t.screenshot(path='uji/harga52.png')
 finally:p.terminate();p.wait()

