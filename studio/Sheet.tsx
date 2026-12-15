import React,{useLayoutEffect,useRef,useState} from 'react'
import {Maximize2,Minimize2,ChevronsDown,ChevronsUp} from 'lucide-react'
import './sheet.css'

const letter=i=>String.fromCharCode(65+i)
const clamp=(x,n)=>Math.max(0,Math.min(x,n-1))
const col=cell=>Array.from(cell.parentElement.cells).slice(0,cell.cellIndex).reduce((n,c)=>n+c.colSpan,0)
function cellAt(row,x){
 let i=0
 for(const cell of row.cells){i+=cell.colSpan;if(i>x)return cell}
 return row.cells[row.cells.length-1]
}
function value(cell){
 const input=cell.querySelector('input,select')
 if(input?.type==='checkbox')return input.checked?'Ya':'Tidak'
 return input?.value??cell.innerText.replace(/[\r\n\t]+/g,' ').trim()
}
export default function Sheet({children}){
 const grid=useRef(null),pos=useRef(null),anchor=useRef(null),marked=useRef([])
 const [compact,density]=useState(()=>localStorage.getItem('sheet-density')==='compact')
 const [full,expand]=useState(false),[count,setCount]=useState(0),[address,setAddress]=useState(''),[error,alert]=useState('')
 const body=()=>grid.current.querySelector('tbody')
 function clear(){
  for(const node of marked.current)node.classList.remove('xl-current','xl-range')
  marked.current=[]
 }
 function select(y,x,extend=false,focus=true){
  const rows=body().rows
  if(!rows.length)return
  y=clamp(y,rows.length)
  const cell=cellAt(rows[y],Math.max(0,x))
  x=col(cell)
  clear()
  if(!extend||!anchor.current)anchor.current={y,x}
  pos.current={y,x}
  const a=anchor.current
  const left=Math.min(x,a.x),right=Math.max(x,a.x)
  for(let k=Math.min(a.y,y);k<=Math.max(a.y,y);k++){
   let j=0
   for(const c of rows[k].cells){
    if(j<=right&&j+c.colSpan>left){marked.current.push(c);c.classList.add('xl-range')}
    j+=c.colSpan
   }
  }
  cell.classList.add('xl-current')
  setAddress(letter(x)+(y+1));alert('')
  if(focus){
   grid.current.focus({preventScroll:true})
   cell.scrollIntoView({block:'nearest',inline:'nearest'})
  }
 }
 useLayoutEffect(()=>{
  const pane=grid.current, table=pane.querySelector('table')
  Array.from(table.tHead.rows[0].cells).forEach((h,i)=>h.dataset.letter=letter(i))
  setCount(table.tBodies[0].rows.length)
  clear();pos.current=anchor.current=null;setAddress('');alert('')
  if(!pane.contains(document.activeElement))pane.scrollTo(0,0)
 },[children])
 useLayoutEffect(()=>{
  if(!full)return
  const escape=e=>{if(e.key==='Escape')expand(false)}
  document.addEventListener('keydown',escape)
  return ()=>document.removeEventListener('keydown',escape)
 },[full])
 function jump(){
  const m=address.trim().toUpperCase().match(/^([A-Z]?)([1-9]\d*)$/)
  const x=m?.[1]?m[1].charCodeAt(0)-65:0
  if(!m||+m[2]>count||x>=grid.current.querySelector('thead tr').cells.length)return alert('Sel di luar tabel')
  select(+m[2]-1,x)
 }
 function key(e){
  if(e.target!==grid.current||!count)return
  let {x,y}=pos.current||{x:0,y:0}
  const cell=cellAt(body().rows[y],x)
  const step=Math.max(1,Math.floor((grid.current.clientHeight-48)/Math.max(1,cell.parentElement.offsetHeight)))
  switch(e.key){
   case 'ArrowDown':y++;break
   case 'ArrowUp':y--;break
   case 'ArrowLeft':x--;break
   case 'ArrowRight':x+=cell.colSpan;break
   case 'PageDown':y+=step;break
   case 'PageUp':y-=step;break
   case 'Home':x=0;if(e.ctrlKey)y=0;break
   case 'End':x=999;if(e.ctrlKey)y=count-1;break
   case 'Enter':case 'F2':{
    e.preventDefault()
    const target=cell.querySelector('input:enabled,select:enabled,button:enabled')
    if(target?.tagName==='BUTTON')target.click()
    else target?.focus()
    return
   }
   default:return
  }
  e.preventDefault();select(y,x,e.shiftKey)
 }
 function copy(e){
  if(e.target!==grid.current||!marked.current.length||window.getSelection()?.toString())return
  const lines=new Map()
  for(const cell of marked.current){
   const row=cell.parentElement.rowIndex
   if(!lines.has(row))lines.set(row,[])
   lines.get(row).push(value(cell))
  }
  e.clipboardData.setData('text/plain',Array.from(lines.values(),r=>r.join('\t')).join('\r\n'))
  e.preventDefault()
 }
 return <div className={'xl'+(full?' xl-full':'')+(compact?' xl-compact':'')}>
 <div className="xl-tools">
 <input aria-label="Lompat ke sel" title="Ketik nomor baris atau alamat seperti B125, lalu Enter" value={address} placeholder="A1" onChange={e=>{setAddress(e.target.value);alert('')}} onFocus={e=>e.target.select()} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();jump()}}}/>
 <span>{count.toLocaleString('id-ID')} baris</span>
 <span className="xl-hint" role="status" aria-live="polite">{error||'Ketik B125 lalu Enter untuk menuju sel · Shift + panah untuk memilih · Ctrl+C untuk menyalin'}</span>
 <button type="button" aria-pressed={compact} title="Atur tinggi baris" onClick={()=>{localStorage.setItem('sheet-density',compact?'normal':'compact');density(!compact)}}>{compact?'Normal':'Rapat'}</button>
 <button type="button" title="Baris pertama" aria-label="Baris pertama" onClick={()=>select(0,0)}><ChevronsUp size={15}/></button>
 <button type="button" title="Baris terakhir" aria-label="Baris terakhir" onClick={()=>select(count-1,0)}><ChevronsDown size={15}/></button>
 <button type="button" aria-label={full?'Tutup layar penuh':'Layar penuh'} onClick={()=>expand(!full)}>{full?<Minimize2 size={15}/>:<Maximize2 size={15}/>}</button>
 </div>
 <div className="xl-pane" ref={grid} tabIndex={0} onKeyDown={key} onCopy={copy}
 onClick={e=>{const cell=e.target.closest('td');if(cell&&cell.closest('tbody')===body())select(cell.parentElement.sectionRowIndex,col(cell),e.shiftKey,!e.target.closest('input,button,select,label,a,textarea'))}}>
 <table>{children}</table>
 </div></div>
}
