// Generic, opt-in input extension. Offer every current cardinal independently of
// the tool menu and board. Leave all literal pointers, including digits, intact.
import {all,atom,get,ref,wire} from '../../../wireVMTools/common/wires.mjs'
import {validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import legacy from '../../../wireVMTools/common/effect-profile.mjs'

export const operation='tool.draw-node'
export const version='quantity100.current-cardinal.v1'
const numeric='vm.num'
const positive=n=>Number.isSafeInteger(n)&&n>0
const key=value=>value.normalize('NFKC').toLowerCase()
function require(ok,message){if(!ok)throw Error(message)}

// Compile from the existing w.lang.en.number facts once. No inference-time
// parsing of a sentence, stemming, approximation or ordinal conversion.
export function cardinalIndex(facts){
  const values=new Map()
  for(const row of facts){
    if(row.type!=='w.lang.en.number'||get(row,'kind')!=='cardinal')continue
    const term=key(get(row,'text')),value=Number(get(row,'value'))
    if(!positive(value))continue
    require(term&&!values.has(term),'Ambiguous cardinal fact')
    values.set(term,Object.freeze({value,source:'word',fact:row.id}))
  }
  return Object.freeze({get:entry=>values.get(key(entry)),size:values.size})
}

// The original operation index, argument stride, constants, class IDs and
// every old mask bit stay fixed. A fresh contract digest is mandatory.
export function quantityMenu(config,dataset){
  const {classes,ops,domain,slots}=config
  const position=ops.indexOf(operation)
  require(dataset&&dataset!==config.dataset,'New dataset digest required')
  require(position>0&&ops.lastIndexOf(operation)===position&&!classes.includes(numeric)&&
    slots[position].length===1&&slots[position][0]==='name'&&classes.includes('vm.value')&&
    domain[position][0].every((on,j)=>on===(classes[j]==='vm.value')),'Incompatible name contract')
  const widened=domain.map((op,i)=>op.map((slot,j)=>{
    require(slot.length===classes.length,'Inconsistent class width')
    return [...slot,i===position&&j===0]
  }))
  return {...config,dataset,classes:[...classes,numeric],domain:widened}
}

export function quantityContract(numberProfile){
  const {fields,bases}=legacy.profile
  const rule=legacy.effects[operation]
  require(numberProfile.fields[numeric]?.of?.to?.[0]==='syntax.nominal'&&
    numberProfile.fields[numeric].value.kind[0]==='number','Expected the published vm.num schema')
  const profile={...legacy.profile,
    bases:{...bases,[numeric]:numberProfile.bases[numeric]},
    fields:{...fields,[numeric]:numberProfile.fields[numeric],
      [operation]:{name:{...fields[operation].name,to:['vm.value',numeric]}}}}
  // Keep the first mandatory handle and permit additional handles for this
  // form alone. The executor checks the exact cardinality of the publication.
  const effects={[operation]:{...rule,many:[...rule.many,'draw.node']}}
  return {profile,effects}
}

// inputs is exactly the trusted current perception. Never supply history,
// predicted labels, earlier results, or catalog constants as current inputs.
export function quantityInputs(inputs,contract,index=cardinalIndex([])){
  const mem=new Map(inputs.map(w=>[w.id,w]))
  const turn=mem.get('user')
  require(mem.size===inputs.length&&turn?.type==='channel.turn'&&get(turn,'speaker')==='user',
    'Missing current request or duplicate ID')
  const members=new Set(all(turn,'member'))
  const records=new Map(),supplied=new Map(),added=[]
  function record(w,proof){
    const id=get(w,'of'),owner=mem.get(id),quantity=Number(get(w,'value'))
    require(owner?.type==='syntax.nominal'&&members.has(id)&&positive(quantity)&&
      w.slots.length===2,'Current positive cardinal required')
    validateWire(contract.profile,w,mem)
    records.set(w.id,{wire:w,owner,quantity,proof:Object.freeze({...proof,id:w.id,nominal:id,quantity})})
  }
  // Numeric pointers supplied by an upstream typed producer take precedence.
  for(const w of inputs)if(w.type===numeric){
    record(w,{source:'supplied'})
    const owner=get(w,'of')
    if(!supplied.has(owner))supplied.set(owner,new Set())
    supplied.get(owner).add(Number(get(w,'value')))
  }
  for(const owner of inputs){
    if(owner.type!=='syntax.nominal'||!members.has(owner.id))continue
    for(const [slot,[role,kind,value]] of owner.slots.entries()){
      if(kind!=='str'||role!=='head'&&role!=='dependent')continue
      const n=Number(value)
      const fact=positive(n)&&String(n)===value?{value:n,source:'digit'}:index.get(value)
      if(!fact||supplied.get(owner.id)?.has(fact.value))continue
      const id='num.'+owner.id+'.'+slot
      require(!mem.has(id),'Duplicate number pointer')
      const row=wire(id,numeric,atom('value',fact.value),ref('of',owner.id))
      record(row,{source:fact.source,fact:fact.fact,slot,role})
      for(const slot of row.slots)Object.freeze(slot)
      Object.freeze(row.slots)
      mem.set(id,Object.freeze(row))
      added.push(row)
    }
  }
  function selected(item,live){
    const entry=records.get(item.id)
    require(entry&&entry.wire===item&&live.get('user')===turn&&live.get(entry.owner.id)===entry.owner&&
      live.get(item.id)===item&&get(item,'of')===entry.owner.id&&
      Number(get(item,'value'))===entry.quantity,'Unpublished or stale quantity')
    return entry.proof
  }
  return {added,proofs:[...records.values()].map(r=>r.proof),selected}
}
