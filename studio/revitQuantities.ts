export const fields:any={category:'Kategori',family:'Famili',type:'Tipe',level:'Level',zone:'Zona',material:'Material',id:'ID elemen',count:'Jumlah',area:'Luas (m²)',volume:'Volume (m³)',length:'Panjang (m)',weight:'Berat (kg)',exterior:'Sisi luar (m²)',material_area:'Luas bahan (m²)',material_volume:'Volume bahan (m³)'}
const compare=new Intl.Collator('id',{numeric:true,sensitivity:'base'})
const num=['area','length','volume','weight','exterior','material_area','material_volume']
function add(g:any,r:any,uid:string){
 g.elements.add(uid);g.count=g.elements.size
 g.details.push(r)
 if(!Number.isFinite(r.qty))g.review=(g.review||0)+1
 if(num.includes(r.method)&&Number.isFinite(r.qty))g[r.method]=(g[r.method]??0)+r.qty
}
export function schedule(source:any[],materials:boolean,filters:any,itemize:boolean,sort:string,dir:number,groupBy='',hitung='' ){
 const groups=new Map(),total:any={elements:new Set(),details:[],count:0}
 const tokens=(filters.search||'').trim().toLowerCase().split(/\s+/)
 const dims=['category','family','type','level','zone',...(materials?['material']:[])]
 let missing=0
 for(const r of source){
  if(r.method.startsWith('material_')!==materials)continue
  if(hitung&&r.method!==hitung)continue
  if(dims.some(k=>filters[k]&&r[k]!==filters[k]))continue
  if(r.stale){missing++;continue}
  if(filters.review&&Number.isFinite(r.qty))continue
  const uid=JSON.stringify([r.link,r.uid||r.id])
  if(tokens.length && filters.search){
   const text=[...dims.map(k=>r[k]),r.id].join(' ').toLowerCase()
   if(!tokens.every((w:string)=>text.includes(w)))continue
  }
  const key=JSON.stringify([...(groupBy&&!itemize?[groupBy]:dims).map(k=>r[k]),itemize?uid:''])
  let g=groups.get(key)
  if(!g){g={key,elements:new Set(),details:[],...Object.fromEntries(dims.map(k=>[k,r[k]])),id:itemize?r.id:''};groups.set(key,g)}
  add(g,r,uid)
 }
 const items=Array.from(groups.values()).filter(g=>{
  for(const r of g.details)add(total,r,JSON.stringify([r.link,r.uid||r.id]))
  return true
 })
 items.sort((a,b)=>{
  if(a[sort]==null||b[sort]==null)return Number(a[sort]==null)-Number(b[sort]==null)
  const d=typeof a[sort]==='number'?a[sort]-b[sort]:compare.compare(a[sort],b[sort])
  return d*dir||compare.compare(a.key,b.key)
 })
 return {items,total,missing}
}
/** Identitas stabil satu baris sumber untuk pilihan per elemen. */
export function rowKey(r:any):string{
 return [r.link||'',r.uid||r.id||'',r.id||'',r.method||'',r.material||'',r.type||''].join('|')
}

/** Metode yang benar-benar ada pada sumber (opsi dropdown Kolom hitung), terurut stabil. */
export function metodeTersedia(source:any[],materials:boolean):{method:string,unit:string}[]{
 const order=['count','area','volume','length','weight','exterior','material_area','material_volume']
 const seen=new Map<string,string>()
 for(const r of source||[]){
  if(r.method.startsWith('material_')!==materials)continue
  if(!seen.has(r.method))seen.set(r.method,r.unit||'')
 }
 return [...seen.entries()]
  .sort((a,b)=>{const ia=order.indexOf(a[0]),ib=order.indexOf(b[0]);return (ia<0?99:ia)-(ib<0?99:ib)||a[0].localeCompare(b[0])})
  .map(([method,unit])=>({method,unit}))
}

export interface PenilaianPilihan{
 mode:'kosong'|'penuh'|'sebagian'
 groupIds:string[]
 selected:number
 perGroup:{id:string,total:number,selected:number,full:boolean}[]
}

/**
 * Nilai kelengkapan pilihan terhadap kelompok penuh backend.
 * 'penuh' hanya bila setiap kelompok yang tersentuh terpilih SELURUH
 * baris sumbernya dan tidak ada kunci asing/tanpa kelompok; selain itu
 * 'sebagian' (tidak aman dikirim sebagai kelompok penuh).
 */
export function nilaiPilihan(source:any[],dipilih:any):PenilaianPilihan{
 const sel:Set<string>=dipilih instanceof Set?dipilih:new Set(dipilih||[])
 const per=new Map<string,{id:string,total:number,selected:number,full:boolean}>()
 let found=0,orphan=0
 for(const r of source||[]){
  const k=rowKey(r),inSel=sel.has(k)
  if(!r.group){if(inSel){orphan++;found++}continue}
  let g=per.get(r.group)
  if(!g){g={id:r.group,total:0,selected:0,full:false};per.set(r.group,g)}
  g.total++
  if(inSel){g.selected++;found++}
 }
 const perGroup=[...per.values()].map(g=>({...g,full:g.total>0&&g.selected===g.total}))
 const touched=perGroup.filter(g=>g.selected>0)
 const penuh=touched.length>0&&orphan===0&&found===sel.size&&touched.every(g=>g.full)
 return {
  mode:!found?'kosong':penuh?'penuh':'sebagian',
  groupIds:penuh?touched.map(g=>g.id):[],
  selected:found,
  perGroup,
 }
}

/**
 * Susun pilihan subset per kelompok dari baris schedule terpilih.
 * Mengembalikan kunci server (field `key` snapshot) per kelompok; valid
 * hanya bila setiap baris terpilih punya kelompok dan kunci server.
 * Tanpa kunci server UI tidak boleh menebak — pemanggil harus menolak
 * mengirim subset (mencegah pelebaran ke kelompok penuh).
 */
export function pilihanSubset(source:any[],dipilih:any):{valid:boolean,choices:{id:string,keys:string[],qty:number}[],selected:number}{
 const sel:Set<string>=dipilih instanceof Set?dipilih:new Set(dipilih||[])
 const per=new Map<string,Map<string,number>>()
 let found=0,invalid=false
 for(const r of source||[]){
  if(!sel.has(rowKey(r)))continue
  found++
  if(!r.group||!r.key||typeof r.qty!=='number'||!Number.isFinite(r.qty)){invalid=true;continue}
  if(!per.has(r.group))per.set(r.group,new Map())
  per.get(r.group)!.set(String(r.key),r.qty)
 }
 const choices=[...per.entries()].map(([id,keys])=>({id,keys:[...keys.keys()],qty:[...keys.values()].reduce((a,b)=>a+b,0)})).filter(c=>c.keys.length>0)
 return {valid:!invalid&&found>0&&choices.length>0,choices,selected:found}
}

/** True bila hasil schedule adalah subset tersaring (bukan kelompok penuh). */
export function saringanAktif(filters:any):boolean{
 return !!((filters?.search||'').trim()||['category','family','type','level','zone','material'].some(k=>filters?.[k])||filters?.review)
}
const csvCell=(v:any)=>{
 let s=v==null?'':String(v)
 // Cegah formula injection: teks yang diawali = + - @ (setelah spasi) dinetralkan
 // dengan awalan apostrof. Angka murni tidak diubah.
 if(typeof v==='string'){
  const masked=s.replace(/^\s+/,'')
  if(/^[=+\-@]/.test(masked)||masked.startsWith('\t')||masked.startsWith('\r'))s="'"+masked
 }
 return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s
}
/** CSV bukti per pengukuran: bila dipilih diberikan, hanya baris terpilih (+ kolom metode). */
export function csvBukti(items:any[],dipilih?:any):string{
 const sel=dipilih?new Set(dipilih):null
 const head=['kelompok','id','kategori','famili','tipe','level','zona','material','metode','qty','satuan','kedaluwarsa','dasar']
 const lines=[head.join(',')]
 for(const g of items||[])for(const r of g.details||[]){
  if(sel&&!sel.has(rowKey(r)))continue
  lines.push([g.key,r.id,g.category??r.category,g.family??r.family,g.type??r.type,g.level??r.level,g.zone??r.zone,g.material??r.material,r.method,Number.isFinite(r.qty)?r.qty:'',r.unit||'',r.stale?'ya':'',r.basis||''].map(csvCell).join(','))
 }
 return lines.join('\n')+'\n'
}

