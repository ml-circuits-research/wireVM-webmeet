// Training only. Filter possible descriptions of an already annotated object.
// Neither the annotation nor this procedure is available to the inference path.
import defaults from '../../../wireVMTools/diagram/lookup-book.mjs'
import {findTarget} from '../../../wireVMTools/diagram/lookup.mjs'

const words=s=>s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)??[]
const normalize=s=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ')
const includes=(long,short)=>short.length>0&&long.some((_,i)=>short.every((w,j)=>long[i+j]===w))
const literal=id=>decodeURIComponent(id.slice(8).replaceAll('_','%'))

export function guard(host,scene,focus,calls,queries,utterance){
  const book=host.lookupBook??defaults
  const evidence=words(utterance)
  const occupied=new Set()
  const offered=new Map(queries.map(q=>[q.query,q.text]))
  for(const c of calls){
    if(c.type==='tool.draw-find')continue
    for(const id of Object.values(c.args)){
      const value=offered.get(id)??(id.startsWith('literal.')?literal(id):id.startsWith('p.')?id.slice(2):'')
      for(const word of words(value))occupied.add(word)
    }
  }
  const weak=new Set([...book.ignore,...book.focus,...Object.keys(book.side)].flatMap(words))
  function reasons(id,query){
    const o=scene.objects.find(o=>o.id===id)
    if(!o)return ['missingObject']
    const text=offered.get(query)
    if(!text)return ['unavailable']
    const parts=words(text),errors=[]
    const exact=normalize(o.label)===normalize(text)
    if(!includes(evidence,parts))errors.push('nonContiguous')
    // A separately quoted label and a repeated value supply independent
    // evidence for the two roles, even when the vocabulary has one literal.
    const quoted=exact&&parts.length===1&&normalize(utterance).includes('"'+normalize(text)+'"')
      &&evidence.filter(w=>w===parts[0]).length>=2
    if((!quoted&&parts.some(w=>occupied.has(w)))||scene.objects.some(other=>
      other.id!==id&&other.label&&normalize(other.label)===normalize(text)))errors.push('otherArgument')
    if(!exact&&includes(evidence,words(o.label)))errors.push('ignoredLabel')
    if(!exact&&parts.every(w=>weak.has(w))&&
       (focus!==id||!book.focus.includes(normalize(text))))errors.push('unanchored')
    const hit=findTarget(host,scene,text,focus)
    if(hit.status!=='found'||hit.objects.length!==1||hit.objects[0]!==id)errors.push('wrongResult')
    return errors
  }
  return {reasons,select(id){
    const label=normalize(scene.objects.find(o=>o.id===id).label)
    const rank=q=>{
      const text=normalize(q.text)
      if(text===label)return 3
      if(focus===id&&book.focus.includes(text)&&!book.ignore.includes(text)){
        return text.includes('select')?2:1
      }
      return 0
    }
    return [...queries].sort((a,b)=>rank(b)-rank(a)||b.text.length-a.text.length)
      .find(q=>!reasons(id,q.query).length)?.query
  }}
}
