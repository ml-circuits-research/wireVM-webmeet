// Read-only measurement. The only input addresses are the two chosen by
// the policy. Nothing here receives a task, a label key or a past score.
import {literalSpans} from '../spans132/literals.mjs'
import {all,get,handle} from '../../../wireVMTools/common/wires.mjs'
import book from '../../../wireVMTools/diagram/parameters/book.mjs'

const address=x=>'literal.'+handle(x)
const unique=items=>[...new Set(items)]
const key=value=>String(value??'').trim().normalize('NFKC').toLowerCase()
const invert=role=>role==='from'?'to':'from'
const field=(table,value)=>Object.hasOwn(table,value)?table[value]:undefined
const active=new Set(['initial','new','renamed'])
const type=(w,kind)=>w?.type==='syntax.'+kind

// Restore references only through named slots. A coordination of nominals
// can stand in a nominal role. A coordination of clauses never joins them.
function grammar(rows){
  const wires=new Map(rows.map(w=>[w.id,w]))
  const members=id=>{
    const row=wires.get(id)
    if(type(row,'nominal'))return [id]
    if(!type(row,'coordination'))return []
    const cs=all(row,'conjunct')
    return cs.every(k=>type(wires.get(k),'nominal'))?cs:[]
  }
  const relations=rows.filter(r=>type(r,'relation')).map(r=>({
    r,from:get(r,'from'),governors:members(get(r,'from')),targets:members(get(r,'to'))
  }))
  const clauses=rows.filter(r=>type(r,'clause')).map(head=>{
    const subject=all(head,'subject').flatMap(members)
    const complement=all(head,'complement').flatMap(members)
    const direct=new Set([...subject,...complement])
    const links=relations.filter(r=>r.from===head.id||r.governors.some(n=>direct.has(n)))
    const local=new Set([...direct,...links.flatMap(r=>r.targets)])
    return {head,subject,complement,direct,links,local}
  })
  return {wires,relations,clauses}
}

function scope(terms,clause,links,owner){
  const ids=terms.map(a=>a.wire)
  const evidence=[],blockers=[]
  const add=(i,role,kind,w,selector,explicit=true)=>{
    const end=role==='from'?i:1-i
    evidence.push({kind,wire:w.id,selector,explicit,source:terms[end].id})
  }
  for(const link of links){
    const {r}=link
    if(get(r,'attachment')==='ambiguous')blockers.push('ambiguousAttachment')
    if(all(r,'negation').length)blockers.push('negatedRelation')
    const marker=key(all(r,'marker').join(' '))
    const role=field(book.endRole,marker),dependency=field(book.endDependency,marker)
    for(const [i,id] of ids.entries()){
      if(!link.targets.includes(id))continue
      // If one relation addresses both conjuncts, they have the same role.
      // The two incompatible votes below make the ambiguity explicit.
      if(role)add(i,role,'endRole',r,marker)
      if(dependency)add(i,invert(dependency),'relationDependency',r,marker)
      if(marker==='by'&&clause&&all(clause.head,'auxiliary').length&&
        get(clause.head,'verb')&&link.from===clause.head.id&&clause.subject.includes(ids[1-i]))
        add(i,'from','passiveProxy',r,marker,false)
    }
  }
  if(clause){
    const {head,subject,complement}=clause
    const verb=key(get(head,'verb')),aux=all(head,'auxiliary')
    const known=field(book.endSubject,verb),dependency=field(book.endDependency,verb)
    if(all(head,'negation').length)blockers.push('negatedClause')
    for(const [i,id] of ids.entries()){
      if(!subject.includes(id))continue
      if(known)add(i,known,'endSubject',head,verb)
      if(dependency)add(i,dependency,'verbDependency',head,verb)
      if(verb&&!known&&!dependency&&!aux.length&&complement.includes(ids[1-i]))
        add(i,'from','subjectObject',head,'subject',false)
    }
  }
  const coordinates=terms.map(({id,start,end,wire})=>({id,start,end,wire}))
  const roles=ids.map(id=>({
    subject:!!clause?.subject.includes(id),complement:!!clause?.complement.includes(id),
    attached:links.filter(l=>l.targets.includes(id)).map(l=>l.r.id)
  }))
  return {sentence:terms[0].sentence,owner,coordinates,roles,evidence,blockers:unique(blockers)}
}

function bindings(terms,graph){
  const ids=terms.map(t=>t.wire)
  const touching=link=>link.targets.some(x=>ids.includes(x))
  const clauses=graph.clauses.filter(c=>ids.every(id=>c.local.has(id)))
  const results=clauses.map(c=>scope(terms,c,c.links.filter(touching),c.head.id))
  // A free nominal relation may itself link the two operands. Avoid
  // counting it twice when a containing clause already accounts for it.
  for(const link of graph.relations){
    if(!ids.some((id,i)=>link.governors.includes(id)&&link.targets.includes(ids[1-i])))continue
    if(clauses.some(c=>c.links.includes(link)))continue
    results.push(scope(terms,null,[link],link.r.id))
  }
  return results
}

function status(spans){
  if(spans.some(v=>!v.length))return 'absent'
  if(spans.some(v=>v.length>1))return 'repeat'
  const [[a],[b]]=spans
  return a[1]<=b[0]||b[1]<=a[0]?'unique':'overlap'
}

export function analyzePart(sentences,whole){
  const index=sentences.map(grammar)
  const addresses=new Map()
  // Local and whole intervals use exactly the same SOP boundaries as
  // occurrence140. No first/nearest occurrence is preferred.
  function locate(name){
    const k=address(name)
    if(addresses.has(k))return addresses.get(k)
    const one=new Set([k])
    const local=literalSpans(sentences,one).spans.get(k)??[]
    const anywhere=literalSpans(whole,one).spans.get(k)??[]
    const instances=[]
    let cursor=0
    for(const [sentence,rows] of sentences.entries()){
      const parts=rows.sourceOrder
      for(const [start,end] of local){
        if(start<cursor||end>cursor+parts.length)continue
        const sites=parts.slice(start-cursor,end-cursor)
        const common=unique(sites[0].wires.filter(id=>type(index[sentence].wires.get(id),'nominal')&&
          sites.every(t=>t.wires.includes(id))))
        instances.push({sentence,start,end,wire:common.length===1?common[0]:null})
      }
      cursor+=parts.length
    }
    const entry={local,anywhere,instances}
    addresses.set(k,entry)
    return entry
  }

  return function decide(ends){
    const result={ids:ends.map(e=>e?.id??null),local:'unknown',whole:'unknown',
      instances:[],bindings:[],explicit:null,inclusive:null}
    const stop=reason=>({...result,reason})
    if(ends.length!==2||ends.some(e=>!e?.id||typeof e.label!=='string'))return stop('unknownObject')
    const evidence=ends.map(e=>locate(e.label))
    result.local=status(evidence.map(e=>e.local))
    result.whole=status(evidence.map(e=>e.anywhere))
    result.instances=evidence.map(e=>e.instances)
    if(ends[0].id===ends[1].id)return stop('sameId')
    if(ends.some(e=>e.origin==='duplicate')||ends[0].label===ends[1].label)return stop('alias')
    if(ends.some(e=>!active.has(e.origin)))return stop('unknownObject')
    if(result.local==='absent')return stop('absent')
    if(result.instances.some(t=>t.every(x=>!x.wire)))return stop('noNominal')
    let separate=false,shared=false
    for(const x of result.instances[0])for(const y of result.instances[1]){
      if(!x.wire||!y.wire)continue
      if(x.sentence!==y.sentence){separate=true;continue}
      if(x.wire===y.wire||!(x.end<=y.start||y.end<=x.start)){shared=true;continue}
      const terms=[{...x,id:ends[0].id},{...y,id:ends[1].id}]
      result.bindings.push(...bindings(terms,index[x.sentence]))
    }
    const candidates=result.bindings
    if(!candidates.length)return stop(shared?'overlap':separate?'separate':'noLink')
    if(candidates.length>1)return stop('multipleBindings')
    const [candidate]=candidates
    if(candidate.blockers.length)return stop('blocked')
    const sources=unique(candidate.evidence.map(x=>x.source))
    if(sources.length>1)return stop('conflict')
    if(!sources.length)return stop('noRole')
    const [source]=sources
    result.inclusive=[source,result.ids.find(id=>id!==source)]
    if(candidate.evidence.some(e=>e.explicit))result.explicit=result.inclusive
    return stop(result.explicit?'explicit':'proxy')
  }
}
