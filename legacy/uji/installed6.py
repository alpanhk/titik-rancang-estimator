from playwright.sync_api import sync_playwright
import subprocess,os,time,pathlib
with sync_playwright() as pw:
 p=subprocess.Popen([r'C:\Users\REIN\AppData\Local\Programs\Titik Rancang Studio\tr_studio.exe'],env={**os.environ,'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS':'--remote-debugging-port=19871','WEBVIEW2_USER_DATA_FOLDER':str(pathlib.Path('uji/webtest').resolve())})
 try:
  for i in range(20):
   time.sleep(1)
   try:
    b=pw.chromium.connect_over_cdp('http://127.0.0.1:19871',timeout=1600)
    if b.contexts[0].pages:break
   except Exception:pass
  t=b.contexts[0].pages[0]
  t.on('pageerror',lambda e:print('ERROR',e))
  t.wait_for_timeout(3500);print([x.url for x in b.contexts[0].pages])
  print(t.url,t.locator('body').inner_text()[:220])
  print('scroll',t.evaluate('window.scrollY'));t.evaluate('window.scrollTo(0,0)');t.wait_for_timeout(500);t.screenshot(path='uji/works.png')
  print(t.evaluate("""async path=>{const a=await window.__TAURI_INTERNALS__.invoke('load',{path});return [a.p.name,a.c.total,a.c.items.length]}""",str(pathlib.Path('dist/4.0.0/Rumah-Latihan.tre3').resolve())))
  print(t.evaluate("""async path=>{const a=await window.__TAURI_INTERNALS__.invoke('load',{path});return [a.p.name,a.c.total,a.c.items.length]}""",str(pathlib.Path('data/referensi.tre3').resolve())))
  for i in [1,2,3,4,5,6,7,0]:
   t.locator('.studio-nav a').nth(i).click(timeout=1800)
   t.wait_for_timeout(120)
   print(i,t.locator('h1').first.inner_text(timeout=1200),t.evaluate('document.documentElement.scrollWidth-innerWidth'))
  t.wait_for_timeout(1300);t.evaluate('window.scrollTo(0,0)');t.wait_for_timeout(650);t.screenshot(path='uji/works.png',full_page=True)
  import shutil,tempfile
  with tempfile.TemporaryDirectory() as tmp:
   f=shutil.copy('dist/4.0.0/Rumah-Latihan.tre3',tmp)
   print(t.evaluate("""async ([path,file])=>{
   const run=window.__TAURI_INTERNALS__.invoke
   const a=await run('load',{path})
   const s=await run('snapshot',{source:'read',file,model:a.p.model})
   const b=await run('revit_action',{file,model:s.model,stamp:s.stamp,p:a.p,op:'sync',index:0,keys:[]})
   if(a.c.total!==b.c.total)throw Error('sync')
   const d=await run('save',{path,p:b.p})
   const e=await run('action',{path,p:d.p,kind:'freeze',args:{label:'Studio test'}})
   const g=await run('action',{path,p:e.p,kind:'record',args:{index:0,week:1,qty:1,note:'test',reviewer:'QA'}})
   const h=await run('revision',{path,rev:null})
   return [s.rows.length,b.c.total,g.c.curve[0],h.length,g.pages.length]
   }""",[f,str(pathlib.Path('dist/4.0.0/snapshot.json').resolve())]))
  print(t.evaluate("""async()=>{let a=await window.__TAURI_INTERNALS__.invoke('blank');return ['blank',a.p.items.length,a.c.total]}"""))
  for i in range(12):
   t.get_by_text('Alat proyek',exact=True).first.click(timeout=2000)
   t.locator('.extras .split button').nth(i).click(timeout=1900)
   t.wait_for_timeout(180)
   print('tool',i+1,t.locator('h1').first.inner_text(timeout=1500),t.evaluate('document.documentElement.scrollWidth-innerWidth'))
   if i in [5,7]:t.screenshot(path='uji/tool'+str(i)+'.png')


 finally:p.terminate()






