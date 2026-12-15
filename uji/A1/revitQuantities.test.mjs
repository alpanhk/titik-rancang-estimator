import assert from 'node:assert/strict'
import test from 'node:test'
import {schedule,fields} from '../../studio/revitQuantities.ts'
const r={category:'Lantai',family:'Floor',type:'Keramik',level:'L2',link:'',id:'1',uid:'1',zone:'',material:'',unit:'m²',method:'area',qty:5,group:'sa'}
const source=[r,{...r,method:'volume',unit:'m³',qty:1},{...r,uid:'2',id:'2',qty:3},{...r,link:'X',qty:4},{...r,level:'L1',uid:'3',qty:2},{...r,method:'material_area',material:'Batu',qty:4},{...r,method:'material_volume',material:'Batu',qty:.5,unit:'m³'},{...r,method:'exterior',qty:9},{...r,qty:900,stale:true}]
test('kelompok berdasarkan level, pisah metode dan tautan',()=>{
 const {items,total}=schedule(source,false,{},false,'area',-1)
 assert.equal(items.length,2);assert.equal(items[0].area,12);assert.equal(total.count,4);assert.equal(total.area,14);assert.equal(total.volume,1);assert.equal(total.exterior,9)
})
test('luas bahan dan volume bahan tidak dijumlah dengan luas elemen',()=>{
 const {total,items}=schedule(source,true,{},false,'material',1)
 assert.equal(items.length,1);assert.equal(total.count,1);assert.equal(total.material_area,4);assert.equal(total.material_volume,.5);assert(!total.area)
})
test('filter dan perincian, baris tak tersedia bukan nol',()=>{
 const {total,items}=schedule(source,false,{level:'L2',search:'floor keramik'},true,'area',1)
 assert.deepEqual(items.map(v=>v.area),[3,4,5]);assert.equal(total.area,12);assert.equal(items[0].volume,undefined)
 assert.equal(schedule(source,false,{category:'Atap'},false,'area',1).items.length,0)
})



test('subtotal kategori dan bahan lintas level tidak menggandakan elemen',()=>{
 const {items}=schedule(source,false,{},false,'category',1,'category')
 assert.equal(items.length,1);assert.equal(items[0].area,14);assert.equal(items[0].count,4)
 const m=schedule([...source,{...r,method:'material_area',material:'Batu',qty:1,level:'L3'}],true,{},false,'material',1,'material')
 assert.equal(m.items.length,1);assert.equal(m.items[0].material_area,5)
})

test('nilai kosong perlu diperiksa dan terpisah dari angka nol',()=>{
 const src=[r,{...r,uid:'m',qty:null},{...r,uid:'zero',qty:0}]
 const v=schedule(src,false,{review:true},true,'id',1)
 assert.equal(v.items.length,1);assert.equal(v.total.area,undefined);assert.equal(v.total.review,1)
 const all=schedule(src,false,{},false,'area',1)
 assert.equal(all.total.area,5);assert.equal(all.total.review,1)
})
