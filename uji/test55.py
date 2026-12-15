from playwright.sync_api import sync_playwright
import subprocess,os,time,pathlib,tempfile,shutil,sys
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp,sync_playwright() as pw:
 f=shutil.copy('dist/Studio-5.4.1/Contoh/Uji.tre3',tmp)
 p=subprocess.Popen([sys.argv[1],"--revit",str(pathlib.Path("dist/Studio-5.4.0/Uji-Revit/ubah.json").resolve())],env={**os.environ,'LOCALAPPDATA':tmp,'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS':'--remote-debugging-port=19879','WEBVIEW2_USER_DATA_FOLDER':tmp+'/web'})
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
  ui('Volume & pemetaan').click()
  def read():
   return t.evaluate("""async path=>{const r=await window.__TAURI_INTERNALS__.invoke('load',{path});return [r.c.total,r.p.items.map(x=>[x.code,x.group,x.readings.map(r=>r.key)]),r.c.items.map(x=>x.qty)]}""",f)
  t.locator('.vgrid').wait_for()
  print('grid',t.locator('.vgrid').inner_text()[:420])
  btn('Buka rincian').click()
  t.screenshot(path='uji/volume55.png')
  btn('Tutup rincian').click()
  initial=read()
  for code in ['D01','D02']:t.get_by_label('Pilih '+code,exact=True).check()
  t.get_by_label('Kelompok tujuan').fill('Struktur')
  btn('Pindahkan').click()
  t.locator('.vgrid td').get_by_text('Struktur',exact=True).first.wait_for()
  mid=read()
  assert all(x[1]=='Struktur' for x in mid[1][:2]) and initial[0]==mid[0]
  t.get_by_label('Pilih M01',exact=True).check()
  btn('Naik').click()
  btn('Naik').wait_for(state='detached')
  after=read()
  print([x[0] for x in after[1]],after[0],mid[0])
  assert after[1][1][0]=='M01' and sorted(after[1])==sorted(mid[1]) and abs(mid[0]-after[0])<0.001
  btn('Edit volume M01').click()
  t.get_by_label('Volume 1',exact=True).fill('1,5')
  btn('Simpan volume').click()
  btn('Simpan volume').wait_for(state='detached')
  assert read()[2][1]==1.5 and round(read()[0])==12720000
  t.get_by_label('Sumber volume').select_option('Revit')
  assert t.locator('.vgrid tbody tr').count()==2
  btn('Dari Revit').click()
  for label,value in [('Kode WBS','T01'),('Kelompok','Uji'),('Uraian','Uji volume'),('Satuan','m²')]:t.get_by_label(label,exact=True).first.fill(value)
  btn('Pilih elemen Revit →').click()
  ui('Hubungkan volume Revit').wait_for()
  assert len(read()[1])==3
  t.locator('.ws-scroll tbody input[type=checkbox]:enabled').first.check()
  btn('Tinjau tautan (1)').click()
  btn('Simpan revisi').click()
  t.locator('.vgrid').wait_for()
  last=read()
  assert len(last[1])==4 and abs(last[2][-1]-18)<0.00001 and len(last[1][-1][2])==1,last[2]
  print('PASS')
 finally:p.terminate();p.wait()


