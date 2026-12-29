// Size parameters apply only to the requested node. Step, preset and pixel
// measurements use the same validators and geometry as the original calls.
import book from './book.mjs'
import lookup from '../lookup-book.mjs'
import {dimensions} from '../scene.mjs'
import {numberOf} from '../../common/words/index.mjs'
import {field,folded,note,question,requestScope,targetScope} from './scope.mjs'

const numeric=p=>{
  const key=p.key
  const value=Number(key.endsWith('px')?key.slice(0,-2):key.endsWith('%')?key.slice(0,-1):key)
  return Number.isFinite(value)&&value>0?value:undefined
}
const sizes=(c,key)=>Object.hasOwn(c.book.scale,key)?key:field(lookup.size,key)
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
      const pair=other&&other.index===p.index+1?field(lookup.size,key+' '+other.key):undefined
      if(pair){insert({size:pair},[p,other]);i++;continue}
      const times=numberOf(key)?.kind==='times'?numberOf(key).value:undefined
      // "Enlarge X twice", "Reduce X thrice": a repetition count paired with a step direction scales by that
      // many steps instead of conflicting as a bare multiplicative factor. Leave "twice as large" as a factor.
      if(times&&other?.key!=='as'&&group.some(q=>field(book.steps,q.key)))continue
      const factor=field(book.magnitude,key)
      const inc=field(book.increment,key),dec=field(book.decrement,key)
      const direction=field(book.steps,key)
      const axis=inc??dec??(axes.length===1?book.axes[axes[0].key]:undefined)
      if(factor){
        // A fraction in an unrelated nominal is descriptive. Require a
        // measurement unit, axis or a verbal/modifier reading of the factor.
        if(!axis&&!marked(book.measure)&&p.kind!=='verb'&&p.kind!=='modifier')continue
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
          const rep=group.find((q,k)=>numberOf(q.key)?.kind==='times'&&group[k+1]?.key!=='as')
          const steps=rep?numberOf(rep.key).value:undefined
          insert(steps&&steps!==1?{direction,steps}:{direction},rep?[p,rep]:[p])
        }else insert({unclear:true},[p,...numbers])
      }else{
        // "Twice as large": the factor is the measure, and the word after "as" says what is compared.
        const size=group[i-1]?.key==='as'&&group.some(q=>field(book.magnitude,q.key))?undefined:sizes(c,key)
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
  // The sizes in their order, and where a named size lies from the size the node has: before it, after it or on it.
  const order=Object.keys(c.book.scale),from=size=>Math.sign(order.indexOf(size)-order.indexOf(subject.size))
  if(options.some(x=>x.value.unclear||!equal(chosen.value,x.value))){
    if(hint&&new Set(options.map(x=>x.parts[0].segment)).size>1)return keep('several clauses')
    // Several measurements in one clause. A question is for a text that contradicts itself: two directions, or a
    // direction and a named size that lies the other way, as in "grow it to tiny". "Too small, grow it" and
    // "shrink it to tiny" contradict nothing, and the hint of the policy says which reading is meant.
    const directions=new Set(options.map(x=>x.value.direction).filter(Boolean))
    const plain=options.every(x=>x.value.direction||x.value.size)
    const opposed=directions.size>1||options.some(x=>x.value.size&&[...directions].some(d=>from(x.value.size)*c.book.delta[d]<0))
    if(hint&&plain&&!opposed)return keep('several measurements that do not oppose each other')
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
    (value.offset!==undefined&&value.offset*c.book.delta[hint.direction]>0)||
    (value.direction===hint.direction&&value.steps>1))
  // A direction hint and one named size: the size the node already has describes it and the hint stands; a size
  // that lies in the direction of the hint is where the text says to stop; a size the other way is a contradiction.
  const along=hint?.direction&&value.size?from(value.size)*c.book.delta[hint.direction]:undefined
  if(along===0)return keep('the size named is the size the node has')
  if(hint&&!same&&!comparative&&!relative&&!(along>0))refuse('conflicting measurements')
  return note('size',a,scope,same?'both':'rule',value,chosen.parts,
    same?'confirmed measurement':comparative?'relative to current size':along>0?'the named size, in the direction of the hint':'measurement from the segment')
}

// "Make Office wider." says no number, and the operation needs one: the policy can then only point at a word. The
// side changes by a quarter, as "wider" does in the rule of sizes above. A number written as a word counts where a
// unit follows it, "forty pixels"; "one" and "two" alone point at nodes. A request with digits keeps the hint.
export function stretchParameters(c,scene,a,context){
  const said=context.completeReading?requestScope(context.completeReading).parts:context.parts
  if(numeric({key:folded(a.distance)})!==undefined||said.some(p=>numeric(p)!==undefined))return
  const node=scene.objects.find(o=>o.id===a.target&&o.kind==='node'),change=folded(a.change).split('.')[0]
  const axis=field(book.increment,change)??field(book.decrement,change)
  if(!node||!axis)return
  const count=p=>(n=>n?.kind==='cardinal'?n.value:0)(numberOf(p.key))
  const spelled=said.find((p,i)=>count(p)>0&&field(book.unit,said[i+1]?.key)==='px')
  const distance=String(spelled?count(spelled):Math.round(dimensions(c,node)[axis==='width'?0:1]/4))
  return note('size',a,targetScope(context,scene,a.target,[]),'rule',{distance},spelled?[spelled]:[],
    spelled?'the number written before the unit':'no number in the request: a quarter of the side')
}
