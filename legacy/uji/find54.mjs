import fs from 'node:fs'
import {matcher,category} from '../studio/search.ts'
const sets=JSON.parse(fs.readFileSync('uji/ah54.json'))
const dict=JSON.parse(fs.readFileSync('studio/search.ts','utf8').split('const phrases=')[1].split('.split(')[0]).split('\n').map(s=>s.split('|'))
let n=0
for(const row of dict)for(const q of row)for(const name of row){if(!matcher(q)({name}))throw Error(q+' '+name);n++}
console.log(dict.length,dict.flat().length,n)
for(const p of sets){
 console.log(p.analyses.length,new Set(p.analyses.map(category)).size,new Set(p.analyses.map(x=>x.group)).size)
 if(p.analyses.some(x=>category(x)==='Lainnya'))throw Error('group')
 for(const q of ['formwork column','kolom bekisting','hebel','AAC','rebar','wc duduk','slab formwork','gypsum','fondasi','cat tembok']){
 const rows=p.analyses.filter(matcher(q));console.log(q,rows.length)
 if(!rows.length)throw Error(q)
 }
}
if(matcher('pipa 20 mm')({name:'pipa 120 mm'}))throw Error('size')
fs.writeFileSync('uji/Padanan-kata.txt',dict.map(a=>a.join(' • ')).join('\n'))
