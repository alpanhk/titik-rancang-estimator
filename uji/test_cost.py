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
  t.evaluate("f=>localStorage.setItem('path',f)",f)
  t.reload()
  ui('Harga & AHSP').click()
  ui('A · Sesuai masing-masing AHSP · Rekap 0%').wait_for()
  def read():
   return t.evaluate("""async path=>{const {p,c}=await window.__TAURI_INTERNALS__.invoke('load',{path});return [p.overhead,p.profit,p.analyses[0].overhead,c.total,p.revision]}""",f)
  def apply(mode,rates):
   prior=read()
   btn('Atur metode').click()
   t.locator('fieldset select').first.select_option(mode)
   for j,n in enumerate(rates):t.locator('fieldset input').nth(j).fill(str(n))
   t.wait_for_timeout(480)
   btn('Ganti semua tarif dan simpan' if mode=='C' else 'Terapkan dan simpan').click()
   btn('Atur metode').wait_for()
   val=read()
   print(mode,val,flush=True)
   assert val[-1]>prior[-1]
   return val
  try:
   initial=read()
   assert initial[:3]==[0,0,0]
   a=apply('C',[15])
   b1=apply('B',[10,5])
   assert b1[:3]==[10,5,15] and round(b1[3])==round(initial[3]*1.15)
   a2=apply('A',[])
   assert a[:4]==a2[:4] and a[3]>initial[3]
   print('PASS')
  except:
   print(t.locator('body').inner_text()[:950])
   raise
 finally:p.terminate();p.wait()
