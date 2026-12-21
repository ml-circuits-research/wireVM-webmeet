import {referenceShelf} from './reference.mjs'
import {wire,get,all,str,ref,atom} from '../common/wires.mjs'
import {normalizeTerm} from '../common/knowledge-context.mjs'
import {describe,identityGoal,primarySense} from './identity.mjs'

export default {
  name:'knowledge', label:'Knowledge',
  owns:type=>type.startsWith('tool.knowledge-'),
  examples:['How many legs does a hen have?'],
  guidance:'Use public records to answer factual questions. Never substitute a personal claim for a published fact. Return the supporting source.',
  queries
}

function queries(provider,descriptors){
  function need(ok,message){if(!ok)throw Error(message)}
  async function find(call,inputs,fields=descriptors){
    const snapshot=await provider.run(call,inputs)
    const {context,assertions,term,matched,more,citations}=snapshot
    const raw=[...context,...assertions]
    const batch=wire('batch.'+call.id,'knowledge.batch',ref('by',call.id),ref('source',get(call,'source')),
      str('term',term),str('matched',matched),str('basis',snapshot.basis),
      ...(snapshot.alias?[str('alias',snapshot.alias)]:[]),atom('more',more),atom('total',raw.length))
    const results=[batch]
    for(const row of raw)for(const field of fields){
      if(row.type!==get(field,'kind')||!primarySense(row,field,matched))continue
      const subjects=all(row,get(field,'subject')),values=all(row,get(field,'key'))
      if(!values.length)continue
      need(subjects.length===1&&citations[row.id]?.length,'Missing identity or citation')
      results.push(wire('fact.'+call.id+'.'+results.length,'knowledge.fact',ref('batch',batch.id),
        str('record',row.id),...all(row,'core.source').map(k=>str('source',k)),
        atom('partial',assertions.select(row.type).includes(row)),str('subject',subjects[0]),
        ref('field',field.id),...values.map(v=>str('value',v))))
    }
    return {snapshot,results}
  }
  function answer(call,mem,render){
    const batch=mem.get(get(call,'batch')),f=mem.get(get(call,'field'))
    const direction=get(mem.get(get(call,'direction')),'name')
    need(all(f,'act').includes(direction),'Direction not available for field')
    const term=get(batch,'matched')
    const proofs=[],lines=new Set()
    for(const w of mem.values()){
      if(w.type!=='knowledge.fact'||get(w,'batch')!==batch.id||get(w,'field')!==f.id)continue
      const values=all(w,'value'),subject=get(w,'subject'),inverse=direction==='in'
      if(!(inverse?values:[subject]).some(v=>normalizeTerm(v)===term))continue
      proofs.push(ref('proof',w.id))
      const message=render?render(f,direction,subject,values,term):inverse?subject:values.join(', ')
      lines.add(message+' ['+all(w,'source').join(', ')+']')
    }
    need(lines.size,'No evidence for that field and direction')
    return wire('answer.'+call.id,'knowledge.answer',ref('by',call.id),str('text',[...lines].join(' / ')),...proofs)
  }
  function readGoal(tx){
    const request=identityGoal(tx)
    if(!request)return
    const read=describe(request,tx.mem,descriptors)
    return {...read,request,scope:library=>({...library,
      find:(call,inputs)=>library.find(call,inputs,read.fields),
      answer:(call,mem)=>library.answer(call,mem,read.render)})}
  }
  return {find,answer,readGoal,referenceShelf}
}
