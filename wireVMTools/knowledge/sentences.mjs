// A knowledge answer as a sentence, for the reader of the reply only. The answer wire keeps the bare values and the
// sources: it is what the policy is shown and what the evidence of the reply points at.
import {get,all} from '../common/wires.mjs'

const list=v=>v.length<2?v.join(''):v.slice(0,-1).join(', ')+' and '+v.at(-1)
const a=noun=>('aeiou'.includes(noun[0].toLowerCase())?'an ':'a ')+noun
const A=noun=>a(noun).replace('a','A')
const number=v=>Number.isInteger(Number(v))?Number(v).toLocaleString('en-US'):v
// By field and direction: s are the subjects of the records, v their values, term what was looked up.
const say={
  'population.value':(s,v)=>s[0]+' has a population of '+number(v[0])+'.',
  'capital.out':(s,v)=>'The capital of '+s[0]+' is '+list(v)+'.',
  'capital.in':(s,v,term)=>v[0]+' is the capital of '+list(s)+'.',
  'country.out':(s,v)=>s[0]+' is in '+list(v)+'.',
  'legs.value':(s,v)=>A(s[0])+' has '+(v[0]==='0'?'no':v[0])+' legs.',
  'eats.out':(s,v)=>A(s[0])+' eats '+list(v)+'.',
  'eats.in':(s,v,term)=>'On record as eating '+term+': '+list(s)+'.',
  'habitat.value':(s,v)=>'The habitat of '+a(s[0])+': '+list(v)+'.',
  'habitat.in':(s,v,term)=>'On record for the habitat '+term+': '+list(s)+'.',
  'sound.value':(s,v)=>'The sound of '+a(s[0])+': '+list(v)+'.',
  'baby.value':(s,v)=>'The young of '+a(s[0])+': '+list(v)+'.',
  'next.out':(s,v)=>'The day after '+s[0]+' is '+v[0]+'.'
}
// null where the field has no sentence or the wires are not all there: the caller shows the values then.
export function sentence(answer,wires){
  const call=wires.get(get(answer,'by')),batch=wires.get(call&&get(call,'batch'))
  const proofs=all(answer,'proof').map(k=>wires.get(k))
  if(!batch||!proofs.length||proofs.some(w=>!w))return null
  const form=say[[get(call,'field'),get(call,'direction')].map(k=>k.split('.')[1]).join('.')]
  const once=v=>[...new Map(v.map(x=>[String(x).toLowerCase(),String(x)])).values()]
  return form?form(once(proofs.map(w=>get(w,'subject'))),once(proofs.flatMap(w=>all(w,'value'))),get(batch,'matched')||get(batch,'term')):null
}
