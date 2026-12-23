// A name hint selected by the model, read against the SOP nominals it points into.
// The rule never looks for another name: the hint must be part of the result, or the
// result part of the hint. The same name mentioned again is stronger evidence than one reading.
import book from '../../../wireVMTools/diagram/parameters/book.mjs'
import {folded,note,targetScope,words,occurrences,requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'

const nominal=p=>p.types.includes('syntax.nominal')
const together=(p,q)=>p.sentence===q.sentence&&p.index+1===q.index&&!q.boundary&&
  p.wires.some((w,i)=>p.types[i]==='syntax.nominal'&&q.wires.includes(w))
const outer=new Set([...book.nameBoundary,...book.determiner??[]])

export function nominalLabel(c,scene,a,context){
  const hint=a.name??a.value
  if(!hint)return
  const scope=targetScope(context,scene,a.target,[hint])
  const taken=new Set(scene.objects.map(o=>folded(o.label)))
  const all=context.completeReading?requestScope(context.completeReading).parts:context.parts
  const group=p=>{
    let i=all.indexOf(p),j=i
    while(i>0&&together(all[i-1],all[i]))i--
    while(j+1<all.length&&together(all[j],all[j+1]))j++
    while(i<j&&outer.has(all[i].key))i++
    return all.slice(i,j+1)
  }
  const keep=reason=>note('name',a,scope,'hint',{name:hint},[],reason,'weak')
  const spans=occurrences(all,hint),groups=[]
  for(const s of spans){
    const g=group(s[0])
    if(s.every(p=>nominal(p)&&!p.literal&&g.includes(p)))groups.push(g)
  }
  if(!groups.length)return keep('the hint is not inside one nominal')
  const votes=new Map()
  for(const g of groups){const k=folded(words(g));votes.set(k,(votes.get(k)??0)+1)}
  const best=[...votes].sort((x,y)=>y[1]-x[1]||y[0].length-x[0].length)[0][0]
  const span=groups.find(g=>folded(words(g))===best),name=words(span)
  if(best===folded(hint))return note('name',a,scope,'both',{name:hint},[],'whole nominal')
  if(taken.has(best))return keep('existing label')
  return note('name',a,scope,'rule',{name},scope.parts.filter(p=>span.some(q=>q.key===p.key&&q.value===p.value)),'complete nominal')
}
