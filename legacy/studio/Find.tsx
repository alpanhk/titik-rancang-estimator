import React from 'react'
import {parse,groupOf,category,extra} from './search'
export function Hint({q}){
 const words=[...new Set(parse(q).flatMap(t=>[...(t.aliases||[])].filter(x=>x!==t.key)))]
 return words.length?<small className="syn">Juga mencari {words.slice(0,10).join(' · ')}</small>:null
}
export default function Find({parts=false,items,value:f,onChange:set,q}){
 const counts=new Map(),names=new Set<string>()
 for(const a of items){const k=category(a);counts.set(k,(counts.get(k)||0)+1);if(!f.category||k===f.category)names.add(groupOf(a))}
 return <div className="finder">
 <select aria-label="Kategori pekerjaan" value={f.category||''} onChange={e=>set({...f,category:e.target.value,group:''})}><option value="">Semua kategori ({items.length})</option>{[...counts.keys()].sort().map(x=><option value={x} key={x}>{x} ({counts.get(x)})</option>)}</select>
 <select aria-label="Kelompok pekerjaan" value={f.group||''} onChange={e=>set({...f,group:e.target.value})}><option value="">Semua kelompok</option>{[...names].sort().map(x=><option key={x}>{x}</option>)}</select>
 <label><input type="checkbox" checked={!!f.extra} onChange={e=>set({...f,extra:e.target.checked})}/> Suplemen saja ({items.filter(extra).length})</label>
 {parts&&<label><input type="checkbox" checked={!!f.parts} onChange={e=>set({...f,parts:e.target.checked})}/> Cari di komponen</label>}
 <button type="button" className="sbtn" onClick={()=>set({},true)}>Atur ulang</button>
 <Hint q={q}/></div>
}
