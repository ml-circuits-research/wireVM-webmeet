// Size parameters apply only to the requested node. Step, preset and pixel
// measurements use the same validators and geometry as the original calls.
import book from './book.mjs'
import lookup from '../lookup-book.mjs'
import {field,folded,note,question,targetScope} from './scope.mjs'

const numeric=p=>{
  const key=p.key
  const value=Number(key.endsWith('px')?key.slice(0,-2):key.endsWith('%')?key.slice(0,-1):key)
  return Number.isFinite(value)&&value>0?value:undefined
}
const sizes=(c,key)=>Object.hasOwn(c.book.scale,key)?key:field((c.lookupBook??lookup).size,key)
const dimension=(width,height)=>({width:String(width),height:String(height)})
const equal=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k])

function hintOf(c,op,a){
  if(op==='dimensions')return dimension(a.width,a.height)
  const key=folded(a.value??a.direction)
  if(op==='scale'&&Object.hasOwn(c.book.delta,key))return {direction:key}
  const preset=sizes(c,key)
  if(preset)return {size:preset}
  const direction=field(book.steps,key)
  if(direction)return {direction}
}

function candidates(c,scope){
  const groups=new Map()
  for(const p of scope.available){
    if(!groups.has(p.segment))groups.set(p.segment,[])
    groups.get(p.segment).push(p)
  }
  const results=[]
  for(const group of groups.values()){
    const marked=v=>group.some(p=>v.includes(p.key))
    const numbers=group.filter(p=>numeric(p)!==undefined)
    const axes=group.filter(p=>field(book.axes,p.key))
    const measures=group.filter(p=>field(book.unit,p.key))
    const multiplication=group.filter(p=>book.multiplication.includes(p.key))
    const insert=(value,parts)=>results.push({value,parts})
    if(numbers.length===2&&(multiplication.length||new Set(axes.map(p=>book.axes[p.key])).size===2)){
      const [x,y]=numbers.map(numeric)
      insert(axes.length&&book.axes[axes[0].key]==='height'?dimension(y,x):dimension(x,y),
        [...numbers,...axes,...measures,...multiplication])
      continue
    }
    const amount=numbers.length===1?numeric(numbers[0]):undefined
    const percent=measures.some(p=>book.unit[p.key]==='ratio')||numbers.some(p=>p.key.endsWith('%'))
    const unit=percent?'ratio':measures.length||numbers.some(p=>p.key.endsWith('px'))?'px':undefined
    for(let i=0;i<group.length;i++){
      const p=group[i],key=p.key
      const other=group[i+1]
      const pair=other&&other.index===p.index+1?field((c.lookupBook??lookup).size,key+' '+other.key):undefined
      if(pair){insert({size:pair},[p,other]);i++;continue}
      const factor=field(book.magnitude,key)
      const inc=field(book.increment,key),dec=field(book.decrement,key)
      const direction=field(book.steps,key)
      const axis=inc??dec??(axes.length===1?book.axes[axes[0].key]:undefined)
      if(factor){
        // A fraction in an unrelated nominal is descriptive. Require a
        // measurement unit, axis or a verbal/modifier reading of the factor.
        if(!axis&&!marked(book.measure)&&!p.roles.some(r=>r==='verb'||r==='modifier'))continue
        insert({factor,...axis?{axis}:{}},[p,...axes])
      }else if((direction||inc||dec)&&!(key==='larger'&&marked(book.named))){
        if((key==='up'||key==='down')&&!marked(book.measure))continue
        const delta=dec||direction==='shrink'?-1:1
        if(amount&&unit){
          const metric=percent?{factor:1+delta*amount/100}:{offset:delta*amount}
          insert({...metric,...axis?{axis}:{}},[p,...numbers,...measures,...axes])
        }else if(inc||dec){
          insert({factor:1.25**delta,axis},[p])
        }else if(!numbers.length||amount===1&&marked(book.measure)){
          insert({direction},[p])
        }else insert({unclear:true},[p,...numbers])
      }else{
        const size=sizes(c,key)
        if(size&&(Object.hasOwn(c.book.scale,key)||scope.markers.includes(p)))insert({size},[p])
      }
    }
  }
  return results
}

export function sizeParameters(c,scene,op,a,context){
  const subject=scene.objects.find(o=>o.id===a.target)
  if(subject?.kind!=='node')return
  const hint=hintOf(c,op,a)
  const scope=targetScope(context,scene,a.target,[a.value,a.direction,a.width,a.height].filter(Boolean))
  const options=candidates(c,scope)
  const prompt='What size would you like for '+subject.label+'?'
  const keep=reason=>note('size',a,scope,'hint',hint,[],reason,'weak')
  const refuse=reason=>question(note('size',a,scope,'ask',undefined,options.flatMap(x=>x.parts),reason),prompt)
  const bound=options.filter(o=>o.parts.some(p=>scope.markers.includes(p)||scope.subject.some(q=>q.segment===p.segment)))
  if(options.length&&!bound.length&&hint)return keep('no measure linked to the subject or hint')
  if(scope.negative&&options.some(o=>o.parts.some(p=>scope.available.some(v=>
    v.segment===p.segment&&v.index<p.index&&book.negative.includes(v.key)))))refuse('negated measure')
  const chosen=options[0]
  if(options.some(x=>x.value.unclear)&&hint)return keep('unspecified unit')
  if(options.some(x=>x.value.unclear||!equal(chosen.value,x.value))){
    if(hint&&new Set(options.map(x=>x.parts[0].segment)).size>1)return keep('several clauses')
    refuse('several possible measurements')
  }
  if(!chosen){
    if(!hint)return
    return note('size',a,scope,'hint',hint,[],'typed measurement')
  }
  const value=chosen.value
  const same=equal(hint,value)
  // A direction hint can be refined with units. A bare comparative differs
  // from an explicitly named preset, even though both words can be identical.
  const comparative=hint?.size==='larger'&&value.direction==='grow'&&chosen.parts.some(p=>p.key==='larger')
  const relative=hint?.direction&&((value.factor!==undefined&&(value.factor-1)*c.book.delta[hint.direction]>0)||
    (value.offset!==undefined&&value.offset*c.book.delta[hint.direction]>0))
  if(hint&&!same&&!comparative&&!relative)refuse('conflicting measurements')
  return note('size',a,scope,same?'both':'rule',value,chosen.parts,
    same?'confirmed measurement':comparative?'relative to current size':'measurement from the segment')
}
