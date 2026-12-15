export const groups=[
['Persiapan & pembongkaran',/persiapan|bongkar|angkut|mobilisasi/],
['Tanah & fondasi',/galian|timbunan|pemadatan|penahan tanah|fondasi|pondasi|geotekstil|geomembran/],
['Jalan & drainase',/jalan|drainase|saluran|bak kontrol|air hujan|culvert|u ditch/],
['Mekanikal & proteksi',/kebakar|tata udara|mekanikal|hvac|pemadam/],
['Plambing & sanitasi',/pipa|perpipaan|sanit|air minum|air limbah|plambing|plumbing/],
['Listrik & elektronik',/listrik|elektr|pencahayaan|petir/],
['Struktur',/beton|struktur|risha|^baja$|pembesian|tulangan/],
['Atap & plafon',/atap|plafon|langit langit|insulasi|waterproof/],
['Pintu, jendela & kaca',/pintu|jendela|kaca|aluminium|alumunium|kusen/],
['Dinding & finishing',/dinding|lantai|plester|acian|cat|pelitur|finishing|kayu/],
['Lanskap & tapak',/lanskap|lansekap|tanaman|taman|signage|ornamen|monumen/]
] as const
export const norm=(x:any)=>String(x??'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/(\d),(\d)/g,'$1.$2').replace(/[ø⌀]/g,' diameter ').replace(/(\d)\s*[×x]\s*(?=\d)/g,'$1 x ').replace(/(\d)(mm|cm|mpa|kg|inch|m2|m3)\b/g,'$1 $2').replace(/\b(k|fc)\s*[-'= ]*\s*(?=\d)/g,'$1 ').replace(/[^\p{L}\d.]+/gu,' ').trim()
const phrases="bata ringan|hebel|aac|autoclaved aerated concrete|lightweight block|bata aerasi\nbata merah|batu bata|red brick|bata tanah liat\nbatako|bata beton|concrete block\nbatu kali|batu belah|river stone\ndinding|tembok|wall\npasangan|pemasangan|pasang|instalasi|installation\npembongkaran|bongkar|demolisi|demolition\npersiapan|preliminaries|preparation\nbouwplank|bowplank|bouwplang|boplang|papan duga\ngalian|gali|penggalian|excavation\nurugan|timbunan|pengurugan|timbun|backfill\npadat|pemadatan|compaction\ntanah|soil|earthwork\npondasi|fondasi|foundation\npondasi telapak|fondasi telapak|footplat|foot plate|footplate|tapak|spread footing\ntiang pancang|pancang|driven pile\nbored pile|bore pile|tiang bor|bor pile\nbekisting|bekisteng|begisting|bekesting|acuan beton|cetakan beton|formwork|shuttering\npembesian|penulangan|besi tulangan|tulangan|besi beton|rebar|reinforcement|reinforcing bar\nbesi ulir|baja tulangan sirip|besi deform|deformed bar\nbesi polos|plain bar|baja tulangan polos\nwire mesh|wiremesh|jaring kawat baja\nbeton|concrete\npengecoran|cor|mengecor|casting\nbeton siap pakai|ready mix|readymix|beton siap campur\npracetak|precast|pra cetak\nprategang|prestressed\nkolom|column|tiang beton\nbalok|beam\nsloof|slof|tie beam|ground beam\nring balok|ringbalk|ring balk|ring beam|balok pengikat\npelat|plat|slab\npelat lantai|plat lantai|floor slab|dak beton\ntangga|stairs|staircase\nbaja|steel\nbaja ringan|light gauge steel|canai dingin|cold formed\nbaja profil|profil baja|structural steel\nkayu|timber|wood\nrangka atap|kuda kuda|roof truss\natap|roof|roofing\ngenteng|genting|roof tile\nmetal|logam\nspandek|spandey|spandec|spandex\ntalang|gutter\nplafon|plafond|plapon|langit langit|ceiling\ngypsum|gipsum|gypsun|gip sum\nhollow|holo|hollo\ntriplek|tripleks|multiplek|multipleks|plywood\nwaterproofing|water proofing|kedap air|pelapis anti bocor|antibocor\ninsulasi|insulation\nplesteran|plasteran|plester|plaster|plastering\nacian|aci|pengacian|skim coat\nsemen|cement|portland cement\npasir|sand\nagregat kasar|batu pecah|split|kerikil\nadukan|mortar|spesi\nlantai|floor|flooring\nkeramik|ceramic|ubin keramik|ceramic tile\ngranit|granite|granit tile\nhomogeneous tile|homogenous tile|ht\nmarmer|marble\nplin|plint|skirting\ncat|pengecatan|painting|paint\npelitur|plitur|politur|pelituran|varnish\ninterior|dalam ruangan|bagian dalam\neksterior|exterior|bagian luar\npintu|door\njendela|window\nkusen|kosen|door frame\naluminium|alumunium|aluminum\nkaca|glass\nengsel|hinge\nkunci|lockset\npegangan|handle\npipa|perpipaan|pipe|piping\nplumbing|plambing|perpipaan\naksesoris|aksesories|aksesori|fitting|accessories\nelbow|siku pipa|knee|keni\nsocket|soket|sok\ntee|sambungan t\nkatup|valve|klep\nkran|keran|faucet|tap air\npvc|polivinil klorida\nhdpe|high density polyethylene\ngalvanis|galvanized|galvanise\nair bersih|air minum|potable water|clean water\nair limbah|air kotor|wastewater|sewage\nair hujan|rainwater\npompa|pump\ntandon|toren|tangki air|water tank\nsanitair|saniter|sanitary|sanitasi\nkloset|closet|wc|toilet|water closet\nduduk|sitting\njongkok|squat\nwastafel|washtafel|lavatory|wash basin\nurinoir|urinal\nbak kontrol|manhole|inspection chamber\nseptic tank|septictank|tangki septik|sepiteng\ndrainase|drainage|saluran|selokan\nu ditch|uditch|u dicth\nbox culvert|gorong gorong kotak\nproteksi kebakaran|pemadam kebakaran|fire fighting|fire protection\nhidran|hydrant\nsprinkler|sprinkler kebakaran\nac|air conditioner|air conditioning|tata udara|hvac|pendingin ruangan\nducting|saluran udara|duct\nlistrik|elektrikal|electrical|kelistrikan\nelektronik|elektronika|electronic\npenerangan|pencahayaan|lighting\nlampu|lamp|luminer|luminaire\nkabel|cable\nkonduit|conduit|pipa listrik\nstop kontak|stopkontak|kotak kontak|socket outlet|outlet listrik\nsaklar|sakelar|switch\npanel listrik|distribution board|panel distribusi\npembumian|grounding|pentanahan|earthing\npenangkal petir|proteksi petir|lightning protection\ncctv|kamera pengawas\njalan|road\naspal|asphalt\npaving block|pavingblok|conblock\nlanskap|lansekap|landscape|pertamanan\ntanaman|tumbuhan|vegetasi\nrumput|grass\npekerja|buruh|helper\nmandor|foreman\ntukang kayu|carpenter\ntukang batu|mason\nmolen|concrete mixer|pengaduk beton\nexcavator|ekskavator|beko\ndump truck|dumptruck|truk jungkit\nperancah|scaffolding|steger\npengangkutan|angkutan|angkut|transportasi\noh|orang hari\nbh|buah|pcs\nm2|meter persegi|meter kuadrat\nm3|meter kubik\ndiameter|dia|diam\ntinggi|height\ntebal|ketebalan|thickness\nlebar|width\npanjang|length\nukuran|dimensi|uk\ninci|inch|inches\nprofil|profile\npagar|fence\nkanopi|canopy\nbeton bertulang|reinforced concrete\npenggalian tanah|earth excavation\nkawat bendrat|kawat ikat|tie wire\nbesi siku|angle bar\nsambungan|joint\nbaut|bolt\npaku|nail\nlas|pengelasan|welding\npuing|bongkaran|debris\npemeliharaan|perawatan|maintenance\npembersihan|cleaning\nfinishing|penyelesaian akhir\npagar pengaman|railing|handrail\npengukuran|pengukuran lapangan|survey\npekerjaan tambah|suplemen|supplement".split('\n').map(line=>line.split('|').map(norm))
const dict=new Map<string,Set<string>>()
for(const group of phrases)for(const word of group){
 const entry=dict.get(word)||new Set<string>()
 group.forEach(x=>entry.add(x));dict.set(word,entry)
}
export const groupOf=x=>String(x.group||'Belum dikelompokkan').replace(/\s+/g,' ').trim()
export const category=x=>groups.find(([,re])=>re.test(norm(groupOf(x))))?.[0]||'Lainnya'
export const extra=x=>/^Suplemen dari /.test(x.source||'')
export function parse(q){
 const text=norm(q),words=text.split(' '),terms=[]
 for(let i=0;i<words.length;){
 let j=Math.min(i+5,words.length)
 while(j>i+1&&!dict.has(words.slice(i,j).join(' ')))j--
 const key=words.slice(i,j).join(' ');i=j
 if(['dan','untuk','pekerjaan','pek','di'].includes(key)&&words.length>1)continue
 terms.push({key,aliases:dict.get(key)})
 }
 return terms
}
// Cache normalisasi per string mentah: norm() adalah biaya dominan
// pencarian pada data puluhan ribu baris; hasil per string murni
// deterministik sehingga aman dipakai ulang antar-render/ketikan.
const normCache=new Map<string,string>()
const normCached=(s:string)=>{let v=normCache.get(s);if(v===undefined){v=norm(s);if(normCache.size>=80000)normCache.clear();normCache.set(s,v)}return v}
export function matcher(q){
 const text=norm(q),terms=parse(q)
 if(!text)return ()=>true
 // Kueri satu token berkode (huruf+angka tanpa spasi, atau angka bertitik
 // seperti 3.7.1): hanya kode persis/awalan-segmen yang cocok pada item
 // berkode; item berkode lain gugur tanpa membangun teks gabungan.
 const rawQ=String(q??'').trim()
 const qCompact=text.replace(/ /g,'')
 const codeLike=(!/\s/.test(rawQ)&&/[A-Za-z]/.test(rawQ)&&/\d/.test(rawQ))||/^\d+(?:\.\d+)+$/.test(rawQ)
 // Integrasi Final13F (refinemen PagerFix13F): hanya term arah-lokasi yang
 // diketatkan ke awal-token, supaya "lampung tengah"/"tengah" tidak cocok
 // di dalam "setengah" cabang lain — berlaku satu dan multi-term. Term
 // non-lokasi tetap substring luas (termasuk penggalan tengah kata seperti
 // "ecoran"), alias tetap padded, dan cabang codeLike di atas utuh.
 const arahLokasi=['utara','selatan','timur','barat','tengah','tenggara']
 const termKetat=terms.map(({key,aliases})=>!aliases&&key.length>3&&arahLokasi.some(w=>w===key||w.startsWith(key))?new RegExp('(^|\\s)'+key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')):null)
 const adaKetat=termKetat.some(Boolean)
 return x=>{
 const code=normCached(String(x.code??'')),codeCompact=code.replace(/ /g,'')
 if(code&&codeLike){
  if(codeCompact===qCompact)return true
  if(qCompact.length>=3&&codeCompact.startsWith(qCompact))return true
  return false
 }
 const s=normCached([x.name,x.unit,x.kind,x.group,x.location,x.level,x.label,x.zone,x.source,x.contact,x.address,x.more].filter(Boolean).join(' ')),full=' '+s+' '
 if(code.startsWith(text)||!adaKetat&&s.includes(text)&&text.length>3&&!/\d/.test(text))return true
 return terms.length>0&&terms.every(({key,aliases},ti)=>{
 if(!aliases&&/^\d+(\.\d+)?$/.test(key))return full.includes(' '+key+' ')||code===key
 if(!aliases){
  if(key.length<=3)return full.includes(' '+key+' ')||code===key
  const re=termKetat[ti]
  return re?re.test(s)||re.test(code)||code===key:s.includes(key)||code.includes(key)
 }
 for(const alias of aliases)if(full.includes(' '+alias+' '))return true
 return false
 })
 }
}
export const accepts=(x,f)=> (!f.category||category(x)===f.category)&&(!f.group||groupOf(x)===f.group)&&(!f.extra||extra(x))

