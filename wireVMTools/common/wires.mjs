import {adjacentValues} from './adjacent.mjs'
import {saidValues} from './said-values.mjs'
import {sourceValues} from './source-order.mjs'
import {chunkCandidates} from './chunker-input.mjs'
import stateSchema from './state-profile.mjs'
// A wire has an id, a type, and ordered slots of the form [key, str|atom|ref, value].
import {encodeCircuit} from '../../models/common/encoder.mjs'
import {numbered} from '../../models/common/placeholders.mjs'
export const str=(k,v)=>[k,'str',v],ref=(k,v)=>[k,'ref',v],atom=(k,v)=>[k,'atom',String(v)]
export const wire=(id,type,...slots)=>({id,type,slots})
export const get=(w,k,d='')=>w.slots.find(s=>s[0]===k)?.[2]??d
export const all=(w,k)=>w.slots.filter(s=>s[0]===k).map(s=>s[2])
export const object=w=>['draw.node','draw.edge','draw.group'].includes(w.type)
export function serialize(w){
  return ['@'+w.id,w.type,...w.slots.map(([k,t,v])=>k+'='+(t==='ref'?'$'+v:t==='str'?JSON.stringify(v):v))].join(' ')
}
const sort=(a,b)=>a<b?-1:a>b?1:0
const ascii=new TextEncoder()
export function handle(v){
  return [...ascii.encode(v)].map(n=>{
    const c=String.fromCharCode(n)
    return /[a-z0-9]/i.test(c)?c:'_'+n.toString(16).padStart(2,'0')
  }).join('')
}
export function reading(parse,sop,order){
  const rows=parse(sop).map(w=>{
    if(!w.type.startsWith('syntax.'))throw Error('Expected syntax.')
    return wire(w.id,w.type,...w.slots.map(([k,v])=>v[0]==='$'?ref(k,v.slice(1)):v[0]==='"'?str(k,JSON.parse(v)):atom(k,v)))
  })
  if(order)rows.sourceOrder=order
  return rows
}
export function turn(words,index,speaker){
  const id='u'+index,rename=k=>id+'.'+k
  const sentences=words.map(w=>wire(rename(w.id),w.type,...w.slots.map(([k,t,v])=>t==='ref'?ref(k,rename(v)):[k,t,v])))
  return [wire(id,'channel.turn',atom('speaker',speaker),atom('listener',speaker==='user'?'assistant':'user'),
    atom('index',index),...sentences.map(w=>ref('member',w.id))),...sentences]
}
// Offer phrases linked by SOP as additional value pointers. This projection
// applies to all operations and uses only reader structure. No pointer is chosen
// here. A clause attachment can link each nominal complement to the relation.
function linkedValues(syntax,nominal,sources){
  const wires=new Map(syntax.map(w=>[w.id,w]))
  const links=new Map()
  for(const r of syntax){
    if(r.type!=='syntax.relation'||all(r,'negation').length)continue
    const a=wires.get(get(r,'from')),b=wires.get(get(r,'to'))
    const marker=all(r,'marker')
    if(!marker.length||!a||b?.type!==nominal.type)continue
    const ids=a.type==='syntax.clause'?all(a,'complement'):[a.id]
    for(const id of ids){
      const head=wires.get(id)
      if(head?.type!==nominal.type||head===b)continue
      if(!links.has(id))links.set(id,[])
      links.get(id).push({r,b,marker})
    }
  }
  const phrase=w=>[...all(w,nominal.parts),get(w,nominal.head)]
  function extend(id,parts,ids){
    for(const {r,b,marker} of links.get(id)??[]){
      if(ids.includes(b.id))continue
      const next=[...parts,...marker,...phrase(b)]
      const evidence=[...ids,r.id,b.id]
      // A dependent at the end of a relation can be copied separately
      // when the reader has also attached a further head to that nominal.
      for(const end of new Set([next.length,parts.length+marker.length+all(b,nominal.parts).length])){
        if(end<=parts.length+marker.length)continue
        const value=next.slice(0,end).join(' ')
        if(!sources.has(value))sources.set(value,new Set())
        for(const key of evidence)sources.get(value).add(key)
      }
      // Only follow the explicit nominal chain. Multiple continuations are
      // alternative attachments. Each still gets an independent pointer.
      if(links.get(b.id)?.length===1)extend(b.id,next,evidence)
    }
  }
  for(const id of links.keys())extend(id,phrase(wires.get(id)),[id])
}

export function perception(config,sentences,index,lastEdit=null){
  const syntax=sentences.flatMap((a,i)=>turn(a,i,'user').slice(1))
  const user=wire('user','channel.turn',atom('speaker','user'),atom('listener','assistant'),atom('index',index),
    ...syntax.map(w=>ref('member',w.id)))
  const result=[user,...syntax]
  let offered
  if(config.syntacticChunker&&sentences.some(r=>r.chunks)){
    offered=chunkCandidates(sentences,config)
  }else{
    const sources=new Map()
    for(const w of syntax){
      const values=w.slots.filter(s=>s[1]==='str').map(s=>s[2])
      if(config.literalParts){
        for(const field of [...values]){
          for(const word of field.split(/\s+/u)){
            const part=word.replace(/^[.,;:!?()\[\]{}"‘’“”]+|[.,;:!?()\[\]{}"‘’“”]+$/gu,'')
            if(part)values.push(part)
          }
        }
      }
      const nominal=config.copyGroup
      const deps=all(w,nominal.parts)
      if(w.type===nominal.type&&deps.length){
        const parts=[...deps,get(w,nominal.head)]
        values.push(parts.join(' '))
        // All contiguous subgroups are independent options. The projection never checks a label or a goal.
        if(config.nominalSpans){
          for(let first=0;first<parts.length;first++){
            for(let end=first+2;end<=parts.length;end++){
              if(end-first<parts.length)values.push(parts.slice(first,end).join(' '))
            }
          }
        }
      }
      for(const value of values){
        if(!sources.has(value))sources.set(value,new Set())
        sources.get(value).add(w.id)
      }
    }
    // The archived interview trajectories are replayed without the linked values (tools/interview/sequence.mjs).
    if(config.valueProjection!=='nominal-v1')linkedValues(syntax,config.copyGroup,sources)
    offered=config.sourceOrder&&sentences.length?sourceValues(sentences,sources):sources
    // Version 15 of execution: words side by side that the reading divides, as one value more (adjacent.mjs).
    if(config.adjacentValues&&sentences.length)for(const [value,ids] of adjacentValues(sentences,[...offered.keys()]))offered.set(value,ids)
    // Version 19: a text to be written that is no nominal, as one value more (said-values.mjs).
    if(config.saidValues&&sentences.length)for(const [value,ids] of saidValues(sentences,[...offered.keys()]))offered.set(value,ids)
  }
  // By default the values are laid out in alphabetical order, so the place of a name among them changes with its
  // spelling. valueOrder 'text' keeps the order in which the reading meets them.
  for(const value of config.valueOrder==='text'?[...offered.keys()]:[...offered.keys()].sort(sort)){
    const ids=[...offered.get(value)],key=handle(value)
    let source=ids[0]
    if(ids.length>1){
      source='evidence.'+key
      result.push(wire(source,'vm.evidence',ref('turn','user'),...ids.map(k=>ref('source',k))))
    }
    result.push(wire('literal.'+key,'vm.value',str('text',value),ref('source',source)))
  }
  if(config.conversationRegister&&config.syntacticChunker&&lastEdit?.op){
    const opText=['repeat',lastEdit.op,...(lastEdit.property?[lastEdit.property]:[])].join(' ')
    result.push(wire('register.last.op','vm.value',str('text',opText),ref('source','user')))
    if(lastEdit.value!==undefined&&lastEdit.value!==''){
      result.push(wire('register.last.value','vm.value',str('text',String(lastEdit.value)),ref('source','user')))
    }
  }
  for(const k of Object.keys(config.book.issue))result.push(wire('issue.'+k,'draw.issue',ref('source','user'),str('field',k)))
  return result
}

// The application boundary constrains the origin of inputs. The encoder itself
// receives no dictionary, type-specific rules, raw question or answer. A model may come
// with a set of words: then the names are numbered here, before the encoder.
export function represent(config,state,inputs){
  if(state.some(w=>!stateSchema.scopes.document.includes(w.type)&&w.type!=='draw.history'&&!stateSchema.scopes.memory.includes(w.type)))
    throw Error('Expected only board and world observations')
  const {bins,classes,public:catalog,words}=config,base={bins,classes,public:catalog}
  return words?numbered(words,(s,i)=>encodeCircuit(base,s,i),state,inputs,inputs,config.nominalWords):encodeCircuit(base,state,inputs)
}
