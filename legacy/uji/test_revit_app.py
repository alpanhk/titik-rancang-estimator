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
  t.set_default_timeout(8000)
  def btn(name):return t.get_by_role('button',name=name,exact=True).first
  def ui(name):return t.get_by_text(name,exact=True).first
  ui('Harga & AHSP').wait_for(timeout=20000)
  root=pathlib.Path('dist/Studio-5.4.0/Uji-Revit').resolve()
  print(t.evaluate("""async root=>{
   const run=window.__TAURI_INTERNALS__.invoke
   let {p}=await run('load',{path:root+'/final/Uji.tre3'})
   const results=[]
   for(const step of ['awal','ubah']){
    const s=await run('snapshot',{source:'file',file:root+'/'+step+'.json',model:p.model})
    const base={file:s.file,stamp:s.stamp,model:s.model,index:0}
    for(let j=0;j<3;j++){
     const v=await run('revit_action',{...base,p,op:'sync',keys:[]})
     p=v.p
     if(Math.round(v.c.total)!==(step==='awal'?10550000:12620000))throw Error('total')
     results.push([step,v.c.items.map(x=>x.qty),v.c.total])
    }
    let blocked=false
    try{await run('revit_action',{...base,p,op:'attach',keys:[p.items[0].readings[0].key]})}catch(e){blocked=String(e).includes('sudah terpetakan')}
    if(!blocked)throw Error('duplicate')
   }
   return results
  }""",str(root)))
  print('PASS')
 finally:p.terminate();p.wait()
