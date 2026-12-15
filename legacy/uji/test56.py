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
  t.set_default_timeout(25000)
  def btn(name):return t.get_by_role('button',name=name,exact=True).first
  def ui(name):return t.get_by_text(name,exact=True).first
  ui('Database master').click(timeout=15000)
  grid=t.locator('.lib .xl-pane').first
  grid.locator('tbody tr').first.wait_for(timeout=20000)
  count=grid.locator('tbody tr').count()
  print('ROWS',count,flush=True)
  assert count>=2019
  jump=t.get_by_label('Lompat ke sel').first
  jump.fill('B125')
  jump.press('Enter')
  assert grid.locator('tbody tr').nth(124).locator('.xl-current').count()==1
  grid.press('ArrowDown')
  grid.press('Shift+ArrowRight')
  assert jump.input_value()=='C126' and grid.locator('.xl-range').count()==2
  copied=grid.evaluate("""el=>{const d=new DataTransfer();el.dispatchEvent(new ClipboardEvent('copy',{clipboardData:d,bubbles:true,cancelable:true}));return d.getData('text/plain')}""")
  assert len(copied.split('\t'))==2,copied
  print('Copy 2 cells OK',flush=True)
  grid.press('Control+End')
  assert grid.locator('tbody tr').last.locator('.xl-current').count()==1
  t.wait_for_timeout(250)
  print('scroll',grid.evaluate('e=>[e.scrollTop,e.clientHeight,e.scrollHeight,e.getBoundingClientRect().top,e.querySelector("thead").getBoundingClientRect().top]'))
  t.locator('.lib .xl-tools button[aria-pressed]').click()
  t.locator('.lib button[aria-label="Layar penuh"]').click()
  grid.press('Control+End')
  t.wait_for_timeout(300)
  t.screenshot(path='uji/sheet56.png')
  grid.press('Control+Home')
  assert jump.input_value()=='A1'
  grid.press('Escape')
  t.get_by_label('Cari pustaka').fill('formwork column')
  t.wait_for_timeout(350)
  assert grid.locator('tbody tr').count()==2
  ui('Volume & pemetaan').click()
  btn('Buka rincian').click()
  t.screenshot(path='uji/vol56.png')
  print('PASS')
 finally:p.terminate();p.wait()
