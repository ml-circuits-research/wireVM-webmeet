// A public identity question has one nominal subject and one interrogative
// complement. Determine the referent from reader edges, never raw chat text.
import {all,atom,get,ref,wire} from '../common/wires.mjs'
import {normalizeTerm as fold} from '../common/knowledge-context.mjs'

const copulas=new Set(['is','are',"'s",'’s'])
const articles=new Set(['a','an','the'])
const deictics=new Set(['i','me','we','us','you','he','she','him','her','they','them','it','this','that','these','those',
  'my','mine','our','ours','your','yours','his','hers','its','their','theirs','whose','what','who'])

export function identityGoal({inputs,markers}){
  const syntax=inputs.filter(w=>w.type.startsWith('syntax.'))
  const clause=syntax.find(w=>w.type==='syntax.clause')
  if(syntax.length!==3||!clause||get(clause,'form')!=='interrogative'||!copulas.has(fold(get(clause,'verb'))))return
  if(clause.slots.some(([k])=>!['subject','complement','form','verb'].includes(k)))return
  const nominal=key=>syntax.find(w=>w.type==='syntax.nominal'&&w.id===get(clause,key))
  const subject=nominal('subject'),wh=nominal('complement')
  if(!subject||!wh||wh.slots.length!==1||fold(get(wh,'head'))!=='what')return
  if(subject.slots.some(([k])=>!['head','dependent'].includes(k)))return
  const words=[...all(subject,'dependent'),get(subject,'head')]
  if(words.some(word=>deictics.has(fold(word))||/['’]s$/i.test(word)))return
  if(words.length>1&&articles.has(fold(words[0])))words.shift()
  const term=words.join(' ')
  const value=inputs.find(w=>w.type==='vm.value'&&get(w,'text')===term&&get(w,'source')===subject.id)
  if(!value)return
  const types=markers.filter(w=>w.type==='frames.value-kind'&&get(w,'value')===value.id)
  return wire('goal','semantic-goal.info',atom('key','identity'),ref('subject',value.id),ref('clause',clause.id),
    ...types.map(w=>ref('kind',w.id)))
}

// The frozen neural action table contains no dictionary field. Declare the
// existing WordNet noun gloss only in the scoped symbolic read transaction.
const gloss=wire('kb.noun-gloss','knowledge.field',atom('kind','k.words.sense'),atom('subject','word'),
  atom('key','gloss'),atom('act','value'))
export const primarySense=(row,field,matched)=>field.id!==gloss.id||
  (get(row,'pos')==='noun'&&get(row,'n')==='1'&&fold(get(row,'word'))===matched)

// Public identity fields by the type at each end of the published relation.
// Type markers choose a relevant domain. They never become proofs.
const relations=[
  {subject:'k.geo.city',kind:'k.geo.country',key:'capital',act:'in',domain:'places',
    render:(name,values)=>name+' is the capital of '+values.join(' and ')+'.'},
  {subject:'k.geo.city',kind:'k.geo.city',key:'country',act:'out',domain:'places',
    render:(name,values)=>name+' is a city in '+values.join(' and ')+'.'},
  {subject:'k.geo.country',kind:'k.geo.country',key:'capital',act:'out',domain:'places',
    render:(name,values)=>name+' is a country. Its '+(values.length===1?'capital is ':'capitals are ')+values.join(' and ')+'.'},
  {kind:'k.words.sense',key:'gloss',act:'value',domain:'language',
    render:(name,values)=>name+' — '+values.join(' / ').replace(/[.]+$/,'')+'.'}
]

export function describe(goal,initial,descriptors){
  const types=all(goal,'kind').map(id=>get(initial.get(id),'kind'))
  const specific=relations.filter(r=>types.includes(r.subject))
  const options=specific.length?specific:relations.filter(r=>!r.subject)
  const declarations=specific.length?[]:[gloss]
  const fits=(field,relation)=>get(field,'kind')===relation.kind&&get(field,'key')===relation.key&&all(field,'act').includes(relation.act)
  const fields=[...descriptors,...declarations].filter(field=>options.some(r=>fits(field,r)))
  function bind({mem,published}){
    const subject=mem.get(get(goal,'subject'))
    const rows=[...mem.values()]
    const source=rows.find(w=>w.type==='knowledge.source'&&get(w,'domain')===options[0].domain)
    const bound=new Map([['vm.value',subject],['knowledge.source',source]])
    const answer=published.find(w=>w.type==='knowledge.answer')
    if(answer)bound.set(answer.type,answer)
    const batch=published.find(w=>w.type==='knowledge.batch'&&get(w,'source')===source?.id&&
      get(mem.get(get(w,'by')),'query')===subject.id)
    if(!batch)return bound
    bound.set(batch.type,batch)
    const term=get(batch,'matched')
    for(const relation of options){
      const field=fields.find(w=>fits(w,relation))
      const direction=rows.find(w=>w.type==='frames.direction'&&get(w,'name')===relation.act)
      if(!field||!direction)continue
      const match=published.some(w=>w.type==='knowledge.fact'&&get(w,'batch')===batch.id&&get(w,'field')===field.id&&
        all(w,relation.act==='in'?'value':'subject').some(v=>fold(v)===term))
      if(!match)continue
      bound.set(field.type,field)
      bound.set(direction.type,direction)
      break
    }
    return bound
  }
  function render(field,direction,subject,values,term){
    const relation=options.find(r=>fits(field,r)&&r.act===direction)
    if(!relation)throw Error('Unsupported description relation')
    return direction==='in'?relation.render(values.find(v=>fold(v)===term),[subject]):relation.render(subject,values)
  }
  return {wanted:'knowledge.answer',fields,declarations,bind,render}
}
