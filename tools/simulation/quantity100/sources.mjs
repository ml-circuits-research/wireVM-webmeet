// Offline fixtures only. Read the shipped tool menu and schemas without
// starting a reader, loading model parameters or opening a query provider.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {unpack} from '../../../models/common/archive.mjs'
import {parse,readValue} from '../../../wireVMTools/common/parser.mjs'
import {compileState,validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {cardinalIndex,quantityContract,quantityMenu,version} from './cardinals.mjs'

const root=new URL('../../../',import.meta.url)
const read=file=>readFileSync(new URL(file,root))
const json=file=>JSON.parse(read(file))
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
export const data=file=>read('../sop-llm-dataset/'+file).toString('utf8')

export async function fixtures(){
  const assets='models/common/assets/'
  const zip=read(assets+'runtime.zip')
  assert.equal(sha(zip),json(assets+'manifest.json').files['runtime.zip'])
  const archive=await unpack(Uint8Array.from(zip).buffer)
  const {host,numeric}=JSON.parse(new TextDecoder().decode(archive.get('menu')))
  const grammar=data('schemas/common/wirevm.sop')
  const numberProfile=compileState([grammar],{inputs:['vm.num']})
  assert.deepEqual(numberProfile.fields['vm.num'],numeric.fields['vm.num'])
  const source=data('worlds/common/w.lang.en/shards/number-words.sop')
  const world=data('schemas/common/worlds/w.lang.en/schema.sop')
  // The VM schema compiler handles the numeric fact fields. Its smaller
  // grammar cannot declare the optional boolean in the separate misspelling
  // shard. Leave it out of this projection and reject any row using it.
  const exact=parse(world,{ordered:true}).filter(w=>w.attrs.of?.[0]==='w.lang.en.number'&&
    w.attrs.key?.[0]!=='misspelled').map(w=>['@'+w.id,w.type,
    ...w.slots.map(([role,value])=>role+'='+value)].join(' ')).join('\n')
  const schema=compileState([exact],{facts:['w.lang.en.number']})
  const facts=[]
  for(const {id,type,slots} of parse(source,{ordered:true})){
    if(type!=='w.lang.en.number')continue
    const row={id,type,slots:slots.filter(([key])=>key!=='core.source').map(([role,token])=>{
      const {kind,v}=readValue(token)
      return [role,kind==='string'?'str':kind,v]
    })}
    validateWire(schema,row,new Map())
    facts.push(row)
  }
  const index=cardinalIndex(facts)
  const contract=quantityContract(numberProfile)
  const baseline=json('runs/mass38/order74-A-opus/input4.json').menu
  const {classes,catalog}=json('tests/lineage/simulation/coverage/classes.json')
  const checks={runtime:sha(zip),grammar:sha(grammar),world:sha(world),facts:sha(source),
    previous:baseline.dataset,version}
  const menu=quantityMenu({...baseline,classes},sha(JSON.stringify(checks)))
  assert.equal(catalog.length,menu.constants)
  return {host,contract,index,baseline,menu,catalog,checks}
}
