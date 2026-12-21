// The reference shelf is an immutable projection of public sources. Each
// detected subject gets its own read-only transaction, even in a comparison.
import {get,all,wire,str,atom,ref,serialize} from '../common/wires.mjs'
import {open} from '../profiling/frames.mjs'
import {readView,nextRead} from '../common/read-goal.mjs'
import {normalizeTerm} from '../common/knowledge-context.mjs'

const initial=s=>s[0].toUpperCase()+s.slice(1)
const article=s=>(/^[aeiou]/i.test(s)?'an ':'a ')+s
const list=items=>new Intl.ListFormat('en').format(items)
const number=n=>Number(n).toLocaleString('en-US')
const kinds={
  population:/\b(?:population|how many (?:people|residents|inhabitants))\b/i,
  capital:/\bcapitals?\b/i,continent:/\bcontinent\b/i,
  baby:/\b(?:bab(?:y|ies)|young|offspring)\b/i,legs:/\blegs?\b/i,
  eats:/\b(?:eats?|diet|feed on|food)\b/i,habitat:/\b(?:habitat|live|lives|found)\b/i,
  sound:/\b(?:sound|noise|call does)\b/i,group:/\b(?:group|flock|herd)\b/i
}
function describe(record,keys){
  const {facts:f,name}=record
  const use=k=>f[k]?.length&&(!keys.size||keys.has(k))
  const out=[]
  const animal=initial(article(name))
  if(!keys.size&&f.class)out.push(animal+' is '+article(f.class[0])+'.')
  if(use('legs'))out.push(animal+' has '+f.legs[0]+' legs.')
  if(use('habitat'))out.push('Typical habitats for the '+name+' include '+list(f.habitat.map(s=>s.replaceAll('_',' ')))+'.')
  if(use('eats'))out.push(animal+' eats '+list(f.eats)+'.')
  if(use('baby'))out.push('A baby '+name+' is called '+article(f.baby[0])+'.')
  if(use('sound'))out.push('One sound associated with the '+name+' is “'+f.sound[0]+'”.')
  if(use('group'))out.push('A group of these animals is called '+article(f.group[0])+'.')
  if(use('continent'))out.push(name+' is in '+f.continent[0]+'.')
  if(use('capital'))out.push('The capital of '+name+' is '+list(f.capital)+'.')
  if(use('population')&&Number(f.population[0])>0)out.push('The recorded population of '+name+' is '+number(f.population[0])+' people.')
  return out.join(' ')
}
const plural=s=>/[^aeiou]y$/.test(s)?s.slice(0,-1)+'ies':s+(/(?:s|sh|ch|x)$/.test(s)?'es':'s')
function entries(data){
  const lookup=new Map()
  function add(name,entry){
    const key=normalizeTerm(name)
    if(!lookup.has(key))lookup.set(key,[])
    lookup.get(key).push(entry)
  }
  for(const item of data.topics)for(const name of new Set([item.title,...item.aliases]))add(name,item)
  for(const item of data.records){
    add(item.name,item)
    if(item.type==='k.animals.animal')add(plural(item.name),item)
  }
  return lookup
}
export function publicQuestion(text){
  const request=/^(?:please\s+)?(?:(?:can|could|would|will) you (?:please )?)?(?:who|what|where|when|why|how|which|tell me|give me|describe|explain|compare|is|are|do|does|did|was|were|can|could|i['’]m curious about|i(?:['’]d like| want) to know|help me understand)\b/i.test(text.trim())&&
    !/\b(?:my|your|our|me personally|myself)\b/i.test(text)
  return request||((text.match(/\?/g)??[]).length>=2&&/\b(?:what|why|when|which|where|how|who)\b/i.test(text)&&
    !/\b(?:my (?:name|pet|age|profile|family|home|city)|your|myself|do you think|would you|my own)\b/i.test(text))
}
function subjects(text,index){
  const words=[...text.matchAll(/[\p{L}\p{N}]+(?:[.’'-][\p{L}\p{N}]+)*/gu)]
  const found=[]
  for(let i=0;i<words.length;i++){
    for(let j=Math.min(words.length-1,i+8);j>=i;j--){
      const phrase=text.slice(words[i].index,words[j].index+words[j][0].length).replace(/['’]s$/i,'')
      const items=index.get(normalizeTerm(phrase))
      if(!items)continue
      found.push({phrase,items})
      i=j
      break
    }
  }
  return found
}
const field=wire('kb.description','knowledge.field',atom('kind','k.reference'),atom('subject','name'),atom('key','description'),atom('act','value'))
const source=wire('knowledge.reference','knowledge.source',atom('domain','reference'))
function referenceGoal(phrase,record,body){
  const term=normalizeTerm(phrase)
  function bind({mem,published}){
    const values=[field,source,mem.get('direction.value'),
      [...mem.values()].find(w=>w.type==='vm.value'&&get(w,'text')===phrase),
      ...published.filter(w=>['knowledge.batch','knowledge.answer'].includes(w.type))]
    return new Map(values.filter(Boolean).map(w=>[w.type,w]))
  }
  function scope(lib){
    return {...lib,async find(call,inputs){
      const v=inputs.find(w=>w.id===get(call,'query'))
      if(!v||get(v,'text')!==phrase||get(call,'source')!==source.id)throw Error('Missing reference subject')
      const batch=wire('batch.'+call.id,'knowledge.batch',ref('by',call.id),ref('source',source.id),str('term',term),
        str('matched',term),str('basis','published subject'),atom('more',false),atom('total',1))
      const fact=wire('fact.'+call.id,'knowledge.fact',ref('batch',batch.id),str('record',record.id),
        ...record.sources.map(s=>str('source',s)),atom('partial',false),str('subject',phrase),ref('field',field.id),str('value',body))
      return {snapshot:record,results:[batch,fact]}
    }}
  }
  return {wanted:'knowledge.answer',declarations:[source,field],scope,bind}
}
export function referenceShelf(runtime,data){
  const index=entries(data)
  return async function answer(state,text){
    if(!publicQuestion(text))return
    const matches=subjects(text,index)
    if(!matches.length)return
    const parts=text.split(/(?<=\?)\s+/)
    const requests=new Map()
    let previous=[]
    for(const part of parts){
      const names=subjects(part,index).map(m=>normalizeTerm(m.phrase))
      if(names.length)previous=names
      for(const name of previous){
        const keys=requests.get(name)??new Set()
        for(const [key,re] of Object.entries(kinds))if(re.test(part))keys.add(key)
        requests.set(name,keys)
      }
    }
    const blocks=[],sources=new Map(),seen=new Set(),trace=[],steps=[]
    for(const {phrase,items} of matches){
      const keys=requests.get(normalizeTerm(phrase))??new Set()
      const byField=items.filter(r=>r.facts&&[...keys].some(k=>r.facts[k]))
      const essays=items.filter(r=>r.text)
      const choices=essays.length&&(!byField.length||text.includes('? ')||keys.size===0)?essays:byField.length?byField:items
      const unique=[...new Set(choices)]
      if(unique.length!==1)continue
      const record=unique[0]
      if(seen.has(record.id)||blocks.length>=5)continue
      const body=record.text??describe(record,keys)
      if(!body)continue
      const goal=referenceGoal(phrase,record,body)
      const lib=readView(runtime.lib,goal)
      const query=wire('subject','syntax.nominal',str('head',phrase))
      const tx=open(runtime.host,lib,runtime.parse,state,[[query]])
      for(let item;(item=nextRead(lib,goal,tx));)await tx.step(item)
      const answer=tx.published.find(w=>w.type===goal.wanted)
      const proof=tx.published.find(w=>w.type==='knowledge.fact'&&all(answer,'proof').includes(w.id))
      if(!proof||get(proof,'record')!==record.id||get(proof,'value')!==body)throw Error('Unverified reference')
      seen.add(record.id)
      blocks.push(get(proof,'value'))
      steps.push(tx.published.filter(w=>w.type.startsWith('tool.')).map(serialize).join('\n'))
      trace.push(...tx.published.map(w=>({action:serialize(w)})))
      for(const id of all(proof,'source'))sources.set(id,data.sources[id]??{title:id})
    }
    if(!blocks.length)return
    const citations=[...sources.values()]
    return {text:blocks.join('\n\n'),status:'answer',output:[],sentences:[],trace,program:steps.join('\n\n'),
      sources:citations.map(s=>s.title+(s.url?' · '+s.url:'')),citations,knowledge:true,wires:steps.length*2}
  }
}
