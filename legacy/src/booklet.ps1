$ErrorActionPreference='Stop'
$excel=$null
$book=$null
try {
 $excel=New-Object -ComObject Excel.Application
 $excel.DisplayAlerts=$false
 $excel.EnableEvents=$false
 $excel.AutomationSecurity=3
 $book=$excel.Workbooks.Open($env:TR_BOOK,0,$true)
 if($env:TR_SIZE -eq '8'){
  try {
   $device=(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Devices').'Microsoft Print to PDF'
   if($device){$excel.ActivePrinter='Microsoft Print to PDF on '+$device.Split(',')[-1]}
  } catch { Write-Verbose 'Use Excel default' }
 }
 $excel.CalculateFullRebuild()
 $names=@($env:TR_PAGES.Split('|'))
 $all=@($book.Worksheets|ForEach-Object {$_.Name})
 $position=1; foreach($n in $names){
  if($n -notin $all){throw "Lembar belum tersedia. Periksa data $n"}
  $s=$book.Worksheets.Item($n)
  $s.Visible=-1
  if($s.Index -ne $position){$s.Move($book.Worksheets.Item($position))}
  if($book.Worksheets.Item($position).Name -ne $n){throw "Urutan lembar gagal diatur."}
  $position++
  $ps=$s.PageSetup
  $ps.LeftMargin=$excel.CentimetersToPoints(3)
  $ps.RightMargin=$excel.CentimetersToPoints(1.5)
  $ps.CenterHorizontally=$false
  try { $ps.PaperSize=[int]$env:TR_SIZE } catch {
   if($env:TR_SIZE -ne '8'){throw}
   $ps.PaperSize=9
  }
  $ps.CenterFooter=""
  $ps.RightFooter="&P"
  $ps.FirstPageNumber=-4105
 }
 foreach($n in $all){if($n -notin $names){$book.Worksheets.Item($n).Visible=0}}
 $book.ExportAsFixedFormat(0,$env:TR_OUTPUT)
} finally {
 if($book){$book.Close($false)}
 if($excel){$excel.Quit()}
}

