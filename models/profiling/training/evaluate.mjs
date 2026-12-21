// A small authored regression set. This measures target recovery, not validity.
import {readFile} from 'node:fs/promises'
import {join,basename} from 'node:path'
import {asset,dataset} from '../../common/release.mjs'
import {openDiscovery} from '../../../wireVMTools/profiling/discovery/open.mjs'

const game=await openDiscovery(async key=>{
  if(key==='build/kernels.wasm')return asset('kernels.wasm')
  if(key.endsWith('/policy.json'))return Uint8Array.from(await readFile(join(dataset,'schemas/profiling/discovery/policy.json'))).buffer
  const file=key.startsWith('wireVMTools/')?join(dataset,'worlds/profiling/discovery',basename(key)):
    new URL('../../../'+key,import.meta.url)
  return Uint8Array.from(await readFile(file)).buffer
},()=>.25,process.argv[2]??'toolVSS')
const examples=JSON.parse(await readFile(join(dataset,'datasets/profiling/discovery/examples.test.json')))
let hits=0,checks=0,abstained=0,controls=0,extra=0
for(const [text,id,sign] of examples){
  game.control({action:'clear'})
  game.control({action:'start'})
  const result=game.respond(text)
  const records=result?.records??[]
  const hit=id?records.some(r=>r.axis===id&&Math.sign(r.value)===sign):records.length===0
  if(id){checks++;if(hit)hits++}
  else{controls++;if(hit)abstained++}
  extra+=records.filter(r=>r.axis!==id).length
  if(!hit)console.log('Miss',id,sign,text,records.map(r=>[r.axis,Math.sign(r.value)]))
}
console.log({hits,checks,abstained,controls,additionalUnlabelled:extra})
