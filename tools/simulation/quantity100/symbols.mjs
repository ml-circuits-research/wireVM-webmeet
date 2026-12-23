// Offline-only codec. The only records received from Python are hashed-source
// matches decoded to SOP syntax. No training actions, plan IDs or goals enter.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {pathToFileURL} from 'node:url'
import {sentences} from '../../../models/common/training/translate.mjs'
import {bundle,encodeCircuit,seed} from '../../../models/common/encoder.mjs'
import {space} from '../../../models/common/space.mjs'
import {atom,ref,turn,wire} from '../../../wireVMTools/common/wires.mjs'
import {quantityInputs} from './cardinals.mjs'
import {fixtures} from './sources.mjs'

export const role=seed('r'+JSON.stringify(['vm.num','of','ref',0]))
const put=row=>process.stdout.write(JSON.stringify(row)+'\n')

export function localCodec({menu,catalog,contract,index}){
  const config={...menu,public:catalog}
  const linked=space(config)
  const cache=new Map()
  function encode(reading){
    const syntax=reading.flatMap((rows,i)=>turn(rows,i,'user').slice(1))
    const user=wire('user','channel.turn',atom('speaker','user'),atom('listener','assistant'),
      atom('index',0),...syntax.map(s=>ref('member',s.id)))
    const input=[user,...syntax]
    const options=quantityInputs(input,contract,index)
    const values=options.proofs.map((proof,i)=>{
      const {quantity,nominal,slot}=proof
      const owner=syntax.findIndex(w=>w.id===nominal)
      const origin=syntax[owner]
      const [key,kind,value]=origin.slots[slot]
      const ordinal=origin.slots.slice(0,slot).filter(([k])=>k===key).length
      if(!cache.has(quantity)){
        const rows=[origin,options.added[i]]
        const enc=encodeCircuit(config,[],rows)
        const {linked:features,edges}=linked(enc.features[1])
        assert.deepEqual(edges,[[catalog.length,role]])
        const vector=bundle(features,config.dim)
        assert(vector.every(x=>Number.isInteger(x)&&Math.abs(x)<=127))
        cache.set(quantity,{features,vector:Buffer.from(Int8Array.from(vector).buffer).toString('base64')})
      }
      return {...proof,owner,slotRole:seed('r'+JSON.stringify([origin.type,key,kind,ordinal])),
        slotValue:seed('v'+value)}
    })
    return [syntax.length,values]
  }
  return {encode,symbols:()=>Object.fromEntries([...cache.entries()].sort((a,b)=>a[0]-b[0]))}
}

async function run(){
  const f=await fixtures()
  const {menu,baseline,checks,catalog}=f
  const codec=localCodec(f)
  put({menu,baseline,checks,catalog,role})
  for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
    const request=JSON.parse(line)
    if(request===null){put(codec.symbols());break}
    assert(Array.isArray(request)&&request.every(s=>typeof s==='string'))
    put(request.map(s=>codec.encode(sentences(s))))
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
