// The model selects an intent, then exactly one of its typed forms. A form
// has a single executor signature. Neither a search nor an error can generate
// another decision. An intent and its form are recorded alongside every call.
import {add} from './tensors.mjs'

function best(scores,indices){
  let selected=indices[0]
  for(const i of indices)if(scores[i]>scores[selected])selected=i
  return selected
}
export function intentDecoder(table,config,tensors,{mat,row,width}){
  if(!table){
    if(Object.keys(tensors).some(k=>k.startsWith('intent.')))throw Error('Missing intent signature table')
    return null
  }
  const {intents,forms}=table
  const base=config.ops.length,extra=forms.length-base
  if(table.version!==1||extra<=0||new Set(intents).size!==intents.length||
    tensors['intent.goal.weight']?.shape.join(',')!==[intents.length,width].join(',')||
    tensors['intent.extra.weight']?.shape.join(',')!==[extra,width].join(',')||
    tensors['intent.hint.weight']?.shape.join(',')!==[extra,width].join(','))
    throw Error('Mismatched intent layers')
  const groups=intents.map(()=>[])
  const seen=new Set()
  for(const [i,f] of forms.entries()){
    const {operation,intent,form,onlyType,exceptType}=f
    if(!Number.isInteger(operation)||operation<0||operation>=base||i<base&&operation!==i||
      !Number.isInteger(intent)||!groups[intent]||!form||seen.has(intent+'.'+form))
      throw Error('Invalid typed form')
    if((intents[intent]==='STOP')!==(operation===0)||i&&operation===0)
      throw Error('Invalid stop signature')
    if(i>=base&&config.slots[operation].length!==1)throw Error('Specialized form must bind one argument')
    for(const t of [onlyType,exceptType])if(t!==undefined&&
      (!Number.isInteger(t)||!config.domain[operation][0][t]))throw Error('Invalid form argument domain')
    seen.add(intent+'.'+form)
    groups[intent].push(i)
  }
  if(groups.some(g=>!g.length))throw Error('Intent without an executor signature')
  const families=groups.map((_,i)=>i)
  return function choose(state,operations){
    const goals=mat('intent.goal',state)
    const group=best(goals,families)
    const scores=[...operations,...mat('intent.extra',state)]
    const index=best(scores,groups[group])
    const {operation,form,onlyType,exceptType}=forms[index]
    return {
      operation,record:{type:intents[group],form},
      permitted:type=>(onlyType===undefined||type===onlyType)&&type!==exceptType,
      specialize:role=>index<base?role:add(role.slice(),row('intent.hint',index-base)),
      diagnostics:()=>({goals:[...goals],group,scores,index})
    }
  }
}
