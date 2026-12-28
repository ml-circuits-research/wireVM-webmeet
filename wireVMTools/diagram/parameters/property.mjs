// A colour word is shared by fill and stroke. Other values usually name
// exactly one of the installed properties of that kind of object.
import defaults from '../lookup-book.mjs'
import book from './book.mjs'
import {field,folded,note,question,targetScope,together} from './scope.mjs'

// "Diamond-shaped", "gold-coloured": the first part of the compound is the value.
export function classify(c,item,said){
  const first=said.split('-')[0]
  return valued(c,item,said)??(first!==said&&first?valued(c,item,first):undefined)
}
function valued(c,item,key){
  const vocabulary=defaults
  const colour=field(vocabulary.colour,key)??key
  if(Object.hasOwn(c.ink,colour))return {property:'colour',value:colour}
  if(item.kind==='node'){
    // A shape said in the plural is that shape: "turn them all into circles". The written requests say it so, and
    // the rows built from them were dropped, so that no fit had seen it (25 December).
    const plain=field(vocabulary.shape,key)??key
    const shape=Object.hasOwn(c.book.shape,plain)?plain:[plain.slice(0,-1),plain.slice(0,-2)].find(k=>plain.endsWith('s')&&Object.hasOwn(c.book.shape,k))??plain
    if(Object.hasOwn(c.book.shape,shape))return {property:'shape',value:shape}
    const scale=c.parameterRules?.property?field(vocabulary.size,key)??key:key
    if(Object.hasOwn(c.book.scale,scale))return {property:'size',value:scale}
  }
  if(item.kind==='edge'&&Object.hasOwn(c.cat.style,key))return {property:'style',value:key}
}

export function propertyParameters(c,scene,a,context){
  const item=scene.objects.find(o=>o.id===a.target)
  if(!item||!(a.property==='colour'||a.property==='background'||a.property==='size'||
    a.property==='shape'||a.property==='style')||a.value==='auto')return
  const key=folded(a.value)
  const hint=classify(c,item,key)
  const scope=targetScope(context,scene,a.target,[a.value])
  const {available,markers}=scope
  const choices=[]
  for(let i=0;i<available.length;i++){
    const p=available[i],q=available[i+1]
    const pair=q&&q.segment===p.segment&&q.index===p.index+1&&classify(c,item,p.key+' '+q.key)
    const value=pair||classify(c,item,p.key)
    if(!value)continue
    const parts=pair?[p,q]:[p]
    choices.push({...value,parts})
    if(pair)i++
  }
  // The word the policy pointed at is kept as the value it names: "diamonds", already read for another node of the
  // same message, is a diamond for this one too. Kept as written, it was no shape, and such rows were dropped.
  const keep=reason=>note('property',a,scope,'hint',{property:a.property,value:hint?.property===a.property?hint.value:a.value},[],reason,'weak')
  const refuse=(reason,parts)=>question(note('property',a,scope,'ask',undefined,parts,reason),
    'Which property should I change on '+(item.label||item.kind)+', and to what value?')
  const matching=choices.filter(x=>x.parts.some(p=>markers.includes(p)))
  const compatible=choices.filter(x=>x.property===a.property||x.property==='colour'&&a.property==='background')
  const options=matching.length?matching:compatible.length?compatible:choices
  const chosen=options[0]
  const used=options.flatMap(o=>o.parts)
  if(options.some(o=>o.value!==chosen.value||o.property!==chosen.property))
    return keep('multiple property values')
  if(!chosen&&!hint&&c.conversationRegister){
    const singleCues=new Set(['same','too','also','ditto','likewise','match','repeat'])
    const pairCues=new Set(['as well','that colour','that color','that shape','that size','do that','same deal','same thing','same treatment','same colour','same color','same shape','same size'])
    const words=(scope.available??[]).filter(p=>!p.literal&&!p.symbol)
    const cueParts=[]
    for(let i=0;i<words.length;i++){
      const p=words[i],q=words[i+1]
      if(q&&q.sentence===p.sentence&&q.index===p.index+1&&pairCues.has(p.key+' '+q.key)){cueParts.push(p,q);i++}
      else if(singleCues.has(p.key))cueParts.push(p)
    }
    const hintWord=singleCues.has(key)||pairCues.has(key)
    if(cueParts.length||hintWord){
      const prev=context.lastSet
      if(!prev)throw question(note('property',a,scope,'ask',undefined,cueParts,'no prior property change to repeat'),
        'I am not sure what property change to repeat.')
      const compatible=item.kind==='edge'?['colour','style'].includes(prev.property):['colour','background','shape','size'].includes(prev.property)
      if(compatible){
        const surfaceCue=words.map(p=>p.key).find(k=>['shape','size','style','colour','color','background','fill'].includes(k))
        const surfaceProp=surfaceCue==='color'?'colour':surfaceCue==='fill'?'background':surfaceCue
        const sameSurface=!surfaceProp||surfaceProp===prev.property||surfaceProp==='colour'&&prev.property==='background'||surfaceProp==='background'&&prev.property==='colour'
        if(sameSurface){
          const prop=surfaceProp&&['colour','background'].includes(surfaceProp)&&['colour','background'].includes(prev.property)&&item.kind!=='edge'?surfaceProp:prev.property
          return note('property',a,scope,'rule',{property:prop,value:prev.value},cueParts,'inherited property and value from previous set')
        }
      }
    }
  }
  if(!chosen&&scope.parts.some(p=>p.key===key&&scope.used.has(p.index)))return keep('value already used')
  if(!chosen&&(!hint||scope.labels.size&&[...scope.labels].some(p=>p.key===key)))return keep('no independent value')
  const {property:kind,value}=chosen??hint
  if(chosen&&hint&&hint.value!==value&&!matching.length){
    if(scope.markers.length||hint.property!==kind)return keep('the typed value has a different attachment')
    if(!scope.subject.some(p=>p.segment===chosen.parts[0].segment))return keep('unbound secondary value')
    refuse('conflicting property values',used)
  }
  if(used.some(p=>available.some(q=>p.segment===q.segment&&q.index<p.index&&book.negative.includes(q.key))))
    refuse('negated value',used)
  let property=kind
  if(kind==='colour'&&item.kind!=='edge'){
    const roles=available.filter(p=>field(book.inkRole,p.key)&&
      (!chosen||p.segment===chosen.parts[0].segment))
    const attached=roles.filter(p=>used.some(q=>together(p,q)))
    const cues=attached.length?attached:roles
    const sides=new Set(cues.map(p=>book.inkRole[p.key]))
    if(sides.size>1)return keep('several colour surfaces')
    property=sides.size?[...sides][0]:a.property==='background'?'background':'colour'
    used.push(...cues)
  }
  const same=property===a.property&&value===key
  return note('property',a,scope,same?chosen?'both':'hint':'rule',{property,value},used,
    same?'typed property and value':'property of the selected value')
}
