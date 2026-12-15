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
  ui('Database master').click(timeout=15000)
  btn('Buat suplemen').wait_for()
  q=t.get_by_label('Cari pustaka')
  q.fill('formwork column')
  assert t.locator('.lib tbody tr').count()==2
  t.get_by_label('Kategori pekerjaan').select_option(value='Struktur')
  t.get_by_label('Kelompok pekerjaan').select_option(label='Beton')
  t.wait_for_timeout(250)
  print('column',t.locator('.lib tbody tr').count())
  assert t.locator('.lib tbody tr').count()==1
  t.screenshot(path='uji/search54.png')
  btn('Atur ulang').click()
  q.fill('AAC')
  assert t.locator('.lib tbody tr').count()==3
  q.fill('L.01')
  prior=t.locator('.lib tbody tr').count()
  t.get_by_label('Cari di komponen').check()
  t.wait_for_timeout(550)
  print('components',prior,t.locator('.lib tbody tr').count())
  assert t.locator('.lib tbody tr').count()>prior
  btn('Atur ulang').click()
  t.get_by_label('Suplemen saja',exact=False).check()
  assert t.locator('.lib tbody tr').count()==0
  btn('Atur ulang').click()
  print('SEARCH PASS')


  btn('Buat suplemen').click()
  suffix=t.get_by_label('Akhiran huruf',exact=True)
  assert suffix.input_value()=='A'
  coef=t.get_by_label('Koefisien',exact=True).first
  prior=coef.input_value()
  coef.fill('0,12345')
  t.screenshot(path='uji/suplemen53.png')
  btn('Simpan versi baru').click()
  ui('Versi tersimpan. Proyek lama tetap menggunakan data sebelumnya.').wait_for()
  print('saved A')
  t.get_by_label('Cari pustaka').fill('3.1.3.7A')
  btn('Buat suplemen').click()
  print(suffix.input_value())
  assert suffix.input_value()=='B'
  suffix.fill('a')
  btn('Simpan versi baru').click()
  t.get_by_text('Kode sudah digunakan.',exact=False).first.wait_for()
  suffix.fill('b')
  btn('Simpan versi baru').click()
  ui('Versi tersimpan. Proyek lama tetap menggunakan data sebelumnya.').wait_for()
  print(t.evaluate("""async prior=>{
   const run=window.__TAURI_INTERNALS__.invoke
   const list=await run('catalog')
   const m=list.find(x=>x.analyses===2021)
   const base=(await run('library',{id:'ck'})).p
   const a=(await run('library',{id:m.id})).p
   const find=k=>a.analyses.find(x=>x.code==='3.1.3.7'+k)
   if(JSON.stringify(find(''))!==JSON.stringify(base.analyses[0])||find('A').components[0].coef!==0.12345||!find('B'))throw Error('supplement')
   return [m.analyses,base.analyses.length,find('').components[0].coef,find('A').components[0].coef,find('B').code]
  }""",prior))
  t.evaluate("f=>localStorage.setItem('path',f)",f)
  t.reload()
  ui('Harga & AHSP').click()
  btn('Analisis AHSP').click()
  btn('Lihat').click()
  btn('Buat suplemen').click()
  print('project',suffix.input_value())
  assert suffix.input_value()=='A'
  btn('Simpan suplemen').click()
  suffix.wait_for(state='detached')
  print(t.evaluate("""async path=>{const r=await window.__TAURI_INTERNALS__.invoke('load',{path});if(r.p.analyses.length!==2||r.p.analyses[1].code!=='CAT-01A'||r.c.total!==26913000)throw Error('save');return [r.p.analyses[1].code,r.c.total]}""",f))
  print('PASS')
 finally:p.terminate();p.wait()


