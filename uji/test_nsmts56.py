from playwright.sync_api import sync_playwright
import subprocess,os,time,pathlib,tempfile,shutil,sys
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp,sync_playwright() as pw:
 f=shutil.copy('dist/Studio-5.6.0/NSMTS/NSMTS-Volume.tre3',tmp)
 p=subprocess.Popen([sys.argv[1],"--revit",str(pathlib.Path("dist/Studio-5.6.0/NSMTS/view1/snapshot.json").resolve())],env={**os.environ,'LOCALAPPDATA':tmp,'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS':'--remote-debugging-port=19879','WEBVIEW2_USER_DATA_FOLDER':tmp+'/web'})
 try:
  for i in range(20):
   time.sleep(1)
   try:
    b=pw.chromium.connect_over_cdp('http://127.0.0.1:19879',timeout=1600)
    if b.contexts[0].pages:break
   except Exception:pass
  t=b.contexts[0].pages[0];t.on('pageerror',lambda e:print('ERROR',e))
  t.set_default_timeout(30000)
  def btn(name):return t.get_by_role('button',name=name,exact=True).first
  def ui(name):return t.get_by_text(name,exact=True).first
  t.evaluate("f=>localStorage.setItem('path',f)",f)
  t.reload()
  ui('Volume & pemetaan').click()
  sheet=t.locator('.vgrid .xl-pane')
  sheet.locator('tbody tr').first.wait_for(timeout=20000)
  assert sheet.locator('tbody tr').count()==87
  btn('Buka rincian').click()
  t.wait_for_timeout(400)
  n=sheet.locator('tbody tr').count()
  print('Expanded',n,flush=True)
  assert n==87*2+524
  t.locator('.vgrid .xl-tools button[aria-pressed]').click()
  t.locator('.vgrid button[aria-label="Layar penuh"]').click()
  jump=t.get_by_label('Lompat ke sel').first
  jump.fill('G350')
  jump.press('Enter')
  assert sheet.locator('tbody tr').nth(349).locator('.xl-current').count()==1
  sheet.press('Control+End')
  assert sheet.locator('tbody tr').last.locator('.xl-current').count()==1
  sheet.press('Control+Home')
  t.wait_for_timeout(300)
  t.screenshot(path='dist/Studio-5.6.0/NSMTS/Lembar-volume.png')
  sheet.press('Escape')
  btn('Tutup rincian').click()
  t.locator('.vgrid button[aria-label="Tautkan Revit V001"]').click()
  t.locator('.ws-scroll .xl-pane tbody tr').first.wait_for(timeout=30000)
  print('BIM rows',t.locator('.ws-scroll .xl-pane tbody tr').count())
  print('PASS')
 finally:p.terminate();p.wait()
