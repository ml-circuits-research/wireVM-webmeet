// chunker-reading.mjs: build request parts, sourceOrder and lightweight anchor wires from syntacticChunker output,
// outside wireVMTools/ so tools never touch raw message text.
//   chunkReading(text, chunked) -> array of request parts for model.run (one per chunk.request)
//   messageReading(text, chunked) -> the same for a message of a visitor, divided no more than needed
// Browser-safe literal span matching (quotes & hyphenated compounds), matching soplang-nlu/lib/literal-spans.mjs.
// Cannot import soplang-nlu/lib/literal-spans.mjs directly in browser bundles because syntax.mjs imports node:fs.
const QUOTES=/“[^”\n]+”|«[^»\n]+»|"(?:\\.|[^"\\\n])+"|‘(?:[^’\n]|’(?=[\p{L}\p{N}]))+’|(?<![\p{L}\p{N}])'(?:[^'\n]|'(?=[\p{L}\p{N}]))+'(?![\p{L}\p{N}])/gu
const COMPOUND=/[\p{L}\p{M}\p{N}_]+(?:[-‐‑][\p{L}\p{M}\p{N}_]+)+/gu

const SYMBOL=/^[\p{Sm}\u2190-\u21ff]+$/u
const CLAUSE_SLOT=new Set(['auxiliary','modifier','negation','discourse'])
const ZERO_ARG_CONTROLS=new Set(['undo','redo','clear','reset'])

import {
  FIRST_PERSON,
  FIRST_PERSON_PRONOUNS,
  SECOND_PERSON,
  FEMALE_PRONOUNS,
  MALE_PRONOUNS,
  PLURAL_PRONOUNS,
  OBJ_PRONOUNS,
  DEMONSTRATIVES,
  THIRD_PERSON_ANAPHORS,
  ANAPHOR_FORMS,
  SHELL_HEADS,
  COORD_CONJUNCTIONS,
  SUBORDINATORS,
  CONTINUATION_ADVERBS,
  PP_MARKERS,
  NOMINAL_PP_MARKERS,
  REL_MARKERS,
  REL_ADVERB_MARKERS,
  EXCLUSIVE_WORDS,
  NEG_WORDS,
  COURTESY_PARTICLES,
  REPORT_VERBS,
  WH_WORDS,
  CLOSED_CLASS_WORDS,
  NUMBER_WORDS
} from '../../wireVMTools/common/knowledge-base/grammar.mjs'
import {stemMorphWord,detectComparativeForm} from '../../wireVMTools/common/knowledge-base/lexical.mjs'
import {numberOf,formAmong,baseForms} from '../../wireVMTools/common/words/index.mjs'
import lookupBook from '../../wireVMTools/diagram/lookup-book.mjs'
import describedBook from '../../wireVMTools/diagram/described-book.mjs'
import registerBook from '../../wireVMTools/diagram/register-book.mjs'

const PERSONAL_OBJ_PRONOUNS=new Set([
  ...FIRST_PERSON_PRONOUNS,
  ...SECOND_PERSON,
  ...FEMALE_PRONOUNS,
  ...MALE_PRONOUNS,
  ...PLURAL_PRONOUNS
])
const isPersonalPronounWord=w=>PERSONAL_OBJ_PRONOUNS.has(w)||w==='it'||w==='itself'

function breakChunkCycles(chunks){
  const byId=new Map(chunks.map(c=>[c.id,c]))
  for(const c of chunks){
    for(let g=byId.get(c.verb),n=chunks.length;g&&n--;g=byId.get(g.verb)){
      if(g===c){delete c.verb;break}
    }
  }
}

// Repair nominal PP attachment when a preposition like "of" introduces a nominal or
// nominalised clause ("capitals of Europe", "rivers of Malta", "timeline of when ... were born")
// and the chunker either left .verb unset or fell back to an earlier verb ("Draw").
// Never changes chunk array order so x0..xN wire order stays 100% invariant.
function repairNominalPP(chunks,parts=null){
  const byId=new Map(chunks.map(c=>[c.id,c]))
  const isAncestor=(anc,node)=>{
    for(let g=byId.get(node?.verb),n=chunks.length;g&&n--;g=byId.get(g.verb)){
      if(g===anc)return true
    }
    return false
  }
  for(let i=0;i<chunks.length;i++){
    const c=chunks[i]
    if(!c.marker||c.role)continue
    const mLow=String(c.marker).trim().toLowerCase()
    const isNominalPP=NOMINAL_PP_MARKERS.has(mLow)
    if(!isNominalPP)continue
    if(c.kind!=='nominal'&&c.kind!=='verb')continue
    const above=c.verb?byId.get(c.verb):undefined
    if(above?.kind==='nominal')continue
    // Locate the marker chunk introducing `c` (if present) so we never attach `c` to a
    // pre-nominal modifier/possessor INSIDE `c`'s own PP (e.g. "of [Milan's old name]").
    let startJ=i-1
    for(let k=i-1;k>=0;k--){
      const prev=chunks[k]
      if(prev.request!==c.request)break
      if(prev.kind==='marker'){
        const mkText=parts
          ?prev.parts.map(idx=>String(parts[idx]?.value??'').toLowerCase()).join(' ')
          :String(prev.text??'').trim().toLowerCase()
        if(mkText===mLow||mkText.split(/\s+/).includes(mLow)){startJ=k-1;break}
      }
      if(prev.kind==='verb')break
    }
    // Walk back across marker/modifier/conjunction/auxiliary chunks to find the immediately preceding nominal head.
    let j=startJ
    while(j>=0){
      const prev=chunks[j]
      if(prev.request!==c.request)break
      if(prev.kind==='nominal'){
        const prevWords=parts
          ?prev.parts.map(idx=>String(parts[idx]?.value??'').toLowerCase())
          :String(prev.text??'').trim().toLowerCase().split(/\s+/)
        const isPersonalPron=prevWords.length===1&&isPersonalPronounWord(prevWords[0])
        if(!isAncestor(c,prev)&&!isPersonalPron){
          c.verb=prev.id
        }
        break
      }
      if(prev.kind==='verb')break
      j--
    }
  }
  breakChunkCycles(chunks)
}

// Attach structured chunk.meta on rows.chunks without modifying x0..xN wire slots.
function annotateChunkMeta(chunks,parts){
  const kids=new Map()
  for(const c of chunks){
    if(c.verb){
      if(!kids.has(c.verb))kids.set(c.verb,[])
      kids.get(c.verb).push(c)
    }
  }
  for(const c of chunks){
    const words=c.parts.map(i=>String(parts[i]?.value??'').toLowerCase())
    const meta={}
    const mLow=c.marker?String(c.marker).trim().toLowerCase():''
    const childMods=(kids.get(c.id)??[]).filter(k=>k.kind==='modifier').flatMap(k=>k.parts.map(i=>String(parts[i]?.value??'').toLowerCase()))
    if(mLow){
      if(REL_ADVERB_MARKERS.has(mLow)||childMods.some(w=>REL_ADVERB_MARKERS.has(w)))meta.clauseKind='rel-adverb'
      else if(REL_MARKERS.has(mLow))meta.clauseKind='relative'
      else if(PP_MARKERS.has(mLow))meta.clauseKind='pp'
    }else if(c.kind==='verb'&&c.verb){
      const headW=words.at(-1)??''
      if(childMods.some(w=>REL_ADVERB_MARKERS.has(w)))meta.clauseKind='rel-adverb'
      else if(!c.form&&(headW.endsWith('ing')||headW.endsWith('ed')))meta.clauseKind='participial'
    }
    if(c.kind==='nominal'){
      let q=null
      for(const w of words){
        if(/^\d+$/u.test(w)){q=Number(w);break}
        if(Object.hasOwn(NUMBER_WORDS,w)&&w!=='a'&&w!=='an'){q=NUMBER_WORDS[w];break}
      }
      if(q===null&&(words[0]==='a'||words[0]==='an')&&words.length>1)q=1
      if(q!==null)meta.quantifier=q
      if(words.some(w=>EXCLUSIVE_WORDS.has(w)))meta.exclusive=true
    }
    if(c.negated||words.some(w=>NEG_WORDS.has(w)))meta.negated=true
    for(let wi=0;wi<words.length;wi++){
      const w=words[wi]
      const inModifierSlot=c.kind==='modifier'||(c.kind==='nominal'&&wi<words.length-1)
      const comp=detectComparativeForm(w,{inModifierSlot})
      if(comp){
        meta.comparative=comp
        break
      }
    }
    const p0=c.parts.length?parts[c.parts[0]]:null
    if((p0?.sent??0)>0)meta.sent=p0.sent
    if(p0?.ask)meta.ask=true
    if(Object.keys(meta).length)c.meta=meta
  }
}

// Exact literal-span detection (quotes and hyphenated compounds), matching soplang-nlu/lib/literal-spans.mjs.
function literalSpans(text,words){
  const spans=[]
  function add(kind,start,end){
    const first=words.findIndex(w=>w.start>=start)
    if(first<0||words[first].end>end||(first&&words[first-1].end>start))return
    let last=first
    while(last+1<words.length&&words[last+1].end<=end)last++
    if(words[last+1]?.start<end)return
    if(kind==='compound'&&(words[first].start!==start||words[last].end!==end))return
    spans.push({kind,start,end,first,last,text:text.slice(start,end)})
  }
  for(const m of text.matchAll(QUOTES))add('quote',m.index+1,m.index+m[0].length-1)
  const quoted=spans.slice()
  for(const m of text.matchAll(COMPOUND)){
    const start=m.index,end=start+m[0].length
    if(!quoted.some(q=>q.start<end&&start<q.end))add('compound',start,end)
  }
  return spans.sort((a,b)=>a.start-b.start)
}

function operatorSpan(text,words,first,last){
  let {start}=words[first],{end}=words[last]
  if(first===last){
    if(words[first].text==='>'&&text[start-1]==='-'&&start>(words[first-1]?.end??0))start--
    if(words[first].text==='<'&&text[end]==='-'&&end<(words[last+1]?.start??text.length))end++
  }
  return {start,end}
}

// Build sourceOrder over text from chunker words and spans, keeping quotes, compounds and operators intact.
function buildSourceOrder(text,words,spans){
  const ws=words.map((w,i)=>({text:w,start:spans[i][0],end:spans[i][1]}))
  const protectedAt=new Map(literalSpans(text,ws).map(x=>[x.first,x]))
  const isSym=i=>SYMBOL.test(ws[i].text)
  const gap=i=>i===0?'':text.slice(ws[i-1].end,ws[i].start)
  const line=i=>/[\r\n]/u.test(gap(i))
  const parts=[]
  let sent=0
  const sentGaps=[]
  for(let first=0;first<ws.length;){
    const lit=protectedAt.get(first),op=!lit&&isSym(first)
    let last=lit?.last??first
    if(op)while(last+1<ws.length&&!protectedAt.has(last+1)&&isSym(last+1)&&gap(last+1)==='')last++
    const {start,end}=op?operatorSpan(text,ws,first,last):{start:ws[first].start,end:ws[last].end}
    const value=lit?.text??text.slice(start,end)
    const preGap=gap(first)
    if(parts.length&&/[.!?;:\n]/u.test(preGap)&&/[.!?;\n]/u.test(preGap)){
      sentGaps[sent]=preGap
      sent++
    }
    const boundary=!!(parts.length&&(preGap.trim()||line(first)||op||parts.at(-1).symbol))
    const entry={value,first,last,wires:[],...op?{symbol:true}:{},...boundary?{boundary:true}:{},...lit?{literal:lit.kind}:{}}
    Object.defineProperty(entry,'sent',{value:sent,enumerable:false,configurable:true,writable:true})
    parts.push(entry)
    first=last+1
  }
  if(parts.length)sentGaps[sent]=text.slice(ws.at(-1).end)
  for(const p of parts){
    if(sentGaps[p.sent]?.includes('?')){
      Object.defineProperty(p,'ask',{value:true,enumerable:false,configurable:true,writable:true})
    }
  }
  return parts
}

// Lightweight schema-valid anchor wires from syntacticChunker chunks (stripped by textVSA's takenOut, used only for
// vm.value source links, placeholders.mjs nominal scanning, knowledge-find provenance and acknowledge/profiling).
// Keeps x0, x1, ... (syntax.nominal and syntax.clause with 'atom' form) in exact chunk order so placeholders.mjs
// matches training; appends syntax.coordination (lN), verb complement refs and syntax.relation (rN) so tools such as
// acknowledgement/reflected() keep full clause structure and continuous sourceOrder wire coverage.
function anchorWires(chunks,parts){
  repairNominalPP(chunks,parts)
  const byId=new Map(chunks.map(c=>[c.id,c]))
  const attached=new Map()
  for(const c of chunks){
    if(CLAUSE_SLOT.has(c.kind)&&c.verb&&byId.get(c.verb)?.kind==='verb'){
      if(!attached.has(c.verb))attached.set(c.verb,[])
      attached.get(c.verb).push(c)
    }
  }
  const wireId=new Map(),rows=[]
  for(const c of chunks){
    if(CLAUSE_SLOT.has(c.kind)&&c.verb&&byId.get(c.verb)?.kind==='verb')continue
    if(c.kind==='conjunction'||c.kind==='marker')continue
    const id='x'+rows.length
    wireId.set(c.id,id)
    rows.push({chunk:c,id})
  }
  for(const [vid,list] of attached)for(const c of list)wireId.set(c.id,wireId.get(vid))
  const own=new Map()
  const wires=rows.map(({chunk:c,id})=>{
    const words=c.parts.map(i=>parts[i].value)
    let w
    if(c.kind==='nominal'){
      const slots=words.length>1?[...words.slice(0,-1).map(x=>['dependent','str',x]),['head','str',words.at(-1)]]:[['head','str',words[0]]]
      w={id,type:'syntax.nominal',slots}
    }else if(c.kind==='verb'){
      const form=c.form||'fragment',slots=[['form','atom',form],['verb','str',words.join(' ')]]
      let hasNeg=false
      for(const a of attached.get(c.id)??[]){
        if(a.kind==='negation')hasNeg=true
        slots.push([a.kind,'str',a.parts.map(i=>parts[i].value).join(' ')])
      }
      if(c.negated&&!hasNeg)slots.push(['negation','str','not'])
      w={id,type:'syntax.clause',slots}
    }else{
      const slot=CLAUSE_SLOT.has(c.kind)?c.kind:'modifier'
      w={id,type:'syntax.clause',slots:[['form','atom','fragment'],[slot,'str',words.join(' ')]]}
    }
    own.set(c.id,w)
    return w
  })
  // Lists of nominals hanging alike, with nothing but conjunctions or boundaries between them.
  const lists=[],units=chunks.filter(c=>c.kind==='nominal'||c.kind==='marker'||c.kind==='verb'||c.kind==='conjunction'||c.kind==='modifier'||c.kind==='negation')
  const alike=(a,b)=>a.kind==='nominal'&&b.kind==='nominal'&&a.verb===b.verb&&a.role===b.role&&a.marker===b.marker&&!a.negated===!b.negated&&a.request===b.request
  for(const [i,c] of units.entries()){
    if(c.kind!=='nominal')continue
    let j=i-1;const joins=[]
    while(units[j]?.kind==='conjunction'){joins.push(units[j]);j--}
    const last=units[j],first=parts[c.parts[0]]
    if(last&&alike(last,c)&&(joins.length||first?.boundary)&&(c.verb||c.marker||joins.length)){
      const list=lists.find(l=>l.members.includes(last))??lists[lists.push({members:[last],joins:[]})-1]
      list.members.push(c);list.joins.push(...joins)
    }
  }
  const group=new Map(),joined=new Map()
  for(const [n,l] of lists.entries()){
    const id='l'+(n+1)
    const w={id,type:'syntax.coordination',slots:[...l.joins.map(j=>['conjunction','str',j.parts.map(i=>parts[i].value).join(' ')]),...l.members.map(m=>['conjunct','ref',wireId.get(m.id)])]}
    wires.push(w)
    for(const m of l.members)group.set(m,w)
    for(const j of l.joins){joined.set(j,w);wireId.set(j.id,id)}
  }
  // Remaining conjunctions join the nearest verb clauses around them (or fall back to a standalone fragment slot).
  const verbs=chunks.filter(c=>c.kind==='verb')
  let extraCoord=lists.length
  for(const c of chunks)if(c.kind==='conjunction'&&!joined.has(c)){
    const i=chunks.indexOf(c),a=verbs.findLast(v=>chunks.indexOf(v)<i),b=verbs.find(v=>chunks.indexOf(v)>i)
    const text=c.parts.map(k=>parts[k].value).join(' ')
    const refs=[a,b].filter(Boolean).map(v=>['conjunct','ref',wireId.get(v.id)])
    if(refs.length){
      const id='l'+(++extraCoord)
      const w={id,type:'syntax.coordination',slots:[['conjunction','str',text],...refs]}
      wires.push(w);joined.set(c,w);wireId.set(c.id,id)
    }else{
      const id='x'+rows.length
      const w={id,type:'syntax.clause',slots:[['form','atom','fragment'],['modifier','str',text]]}
      wires.push(w);wireId.set(c.id,id);rows.push({chunk:c,id})
    }
  }
  // Attach subjects, complements and relations (leaving x0..xN nominal/clause slots in order).
  const ties=new Map(),done=new Set()
  let relCount=0
  for(const c of chunks){
    if(c.kind!=='nominal'&&c.kind!=='verb')continue
    const target=group.get(c)??own.get(c.id)
    if(!target||done.has(target))continue
    done.add(target)
    const above=byId.get(c.verb),aboveWire=above&&own.get(above.id)
    if(c.role&&c.kind==='nominal'&&!c.negated&&above?.kind==='verb'&&aboveWire){
      if(c.role==='subject'){
        if(!aboveWire.slots.some(([k])=>k==='subject'))aboveWire.slots.push(['subject','ref',target.id])
      }else if(c.role==='complement'){
        aboveWire.slots.push(['complement','ref',target.id])
      }
    }else if(c.marker||(above&&c.kind==='verb')||(above&&!c.role)){
      const from=above??chunks.find(x=>x!==c&&(x.kind==='verb'||x.kind==='nominal')&&x.request===c.request)
      const fromWire=from&&own.get(from.id)
      if(fromWire){
        const id='r'+(++relCount)
        const slots=[...c.marker?[['marker','str',c.marker]]:[],...c.negated&&c.kind==='nominal'?[['negation','str','not']]:[],['from','ref',fromWire.id],['to','ref',target.id]]
        const w={id,type:'syntax.relation',slots}
        wires.push(w);ties.set(c,w)
      }
    }
  }
  // Map marker chunks to the relation of the group they introduce (or a standalone modifier slot if unmatched).
  for(const [i,c] of chunks.entries()){
    if(c.kind!=='marker')continue
    const text=c.parts.map(k=>parts[k].value).join(' ')
    const low=text.toLowerCase().split(/\s+/)
    const next=chunks.slice(i+1).find(x=>ties.has(x)&&x.marker&&x.marker.toLowerCase().split(/\s+/).some(v=>low.includes(v)))
      ??chunks.slice(i+1).find(x=>ties.has(x)&&x.request===c.request)
    if(next){wireId.set(c.id,ties.get(next).id);continue}
    const id='x'+rows.length
    const w={id,type:'syntax.clause',slots:[['form','atom','fragment'],['modifier','str',text]]}
    wires.push(w);wireId.set(c.id,id);rows.push({chunk:c,id})
  }
  return {wires,wireId}
}

// Convert syntacticChunker.read(text) into a reading (array of request parts, one per chunk.request).
export function chunkReading(text,chunked){
  if(!chunked?.chunks?.length||!chunked.words?.length)return Object.assign([],{fromChunker:true})
  const spans=chunked.spans??(()=>{let at=0;return chunked.words.map(w=>{const s=text.indexOf(w,at);at=s+w.length;return [s,at]})})()
  const parts=buildSourceOrder(text,chunked.words,spans)
  const rawChunks=chunked.chunks.map(c=>({...c,parts:[]}))
  const byWord=new Array(chunked.words.length)
  for(const c of rawChunks)for(let w=c.first;w<=c.last;w++)byWord[w]=c
  const remap=new Map()
  for(let i=0;i<parts.length;i++){
    const p=parts[i],covered=[]
    for(let w=p.first;w<=p.last;w++){const c=byWord[w];if(c&&!covered.includes(c))covered.push(c)}
    // If a literal/compound straddles chunks, assign it to the first nominal chunk among them (or the first chunk).
    const owner=covered.find(c=>c.kind==='nominal')??covered[0]
    owner.parts.push(i)
    p.wires=[owner.id]
    for(const c of covered)if(c!==owner&&!c.parts.length)remap.set(c.id,owner.id)
  }
  const active=rawChunks.filter(c=>c.parts.length)
  const alive=new Set(active.map(c=>c.id))
  for(const c of active){
    let v=c.verb
    while(v&&remap.has(v))v=remap.get(v)
    if(!v||v===c.id||!alive.has(v))delete c.verb
    else c.verb=v
  }
  // Group chunks by chunk.request into independent request parts, re-indexing parts locally in each request.
  const byReq=new Map()
  for(const c of active){
    const req=c.request??1
    if(!byReq.has(req))byReq.set(req,[])
    byReq.get(req).push(c)
  }
  const reading=[]
  for(const reqChunks of byReq.values()){
    const localIds=new Set(reqChunks.map(c=>c.id))
    const partSet=new Set(reqChunks.flatMap(c=>c.parts))
    const partIndices=[...partSet].sort((a,b)=>a-b)
    const oldToNew=new Map(partIndices.map((old,idx)=>[old,idx]))
    let cursor=0
    const sentRemap=new Map()
    const localParts=partIndices.map((old,idx)=>{
      const p=parts[old],span=p.last-p.first+1,first=cursor
      cursor+=span
      const next={...p,first,last:cursor-1}
      if(idx===0)delete next.boundary
      const rawSent=p.sent??0
      if(!sentRemap.has(rawSent))sentRemap.set(rawSent,sentRemap.size)
      Object.defineProperty(next,'sent',{value:sentRemap.get(rawSent),enumerable:false,configurable:true,writable:true})
      if(p.ask)Object.defineProperty(next,'ask',{value:true,enumerable:false,configurable:true,writable:true})
      return next
    })
    const localChunks=reqChunks.map(c=>{
      const out={...c,kind:c.kind==='symbol'?'marker':c.kind,parts:c.parts.map(i=>oldToNew.get(i))}
      if(out.verb&&!localIds.has(out.verb))delete out.verb
      return out
    })
    // Propagate interrogative sentence flag from root verb chunks to tokens of that local sentence.
    for(const c of localChunks){
      if(c.kind==='verb'&&c.form==='interrogative'&&c.parts.length){
        const ls=localParts[c.parts[0]]?.sent??0
        for(const lp of localParts){
          if((lp.sent??0)===ls)Object.defineProperty(lp,'ask',{value:true,enumerable:false,configurable:true,writable:true})
        }
      }
    }
    // Break any cycle in local verb pointers.
    breakChunkCycles(localChunks)
    repairNominalPP(localChunks,localParts)
    annotateChunkMeta(localChunks,localParts)
    const {wires:rows,wireId}=anchorWires(localChunks,localParts)
    for(const c of localChunks){
      c.wire=wireId.get(c.id)
      for(const i of c.parts)localParts[i].wires=[c.wire]
    }
    rows.sourceOrder=localParts
    rows.chunks=localChunks
    rows.fromChunker=true
    reading.push(rows)
  }
  reading.fromChunker=true
  return reading
}

// Split a chunker reading into one single-row reading per sentence (Opus 2B Step 2).
// Preserves sourceOrder metadata (sent, ask), chunk indices, and anchor wires.
export function sentenceReadings(reading){
  if(!Array.isArray(reading)||!reading.length)return [reading]
  const out=[]
  let totalSents=0
  for(const rows of reading){
    const so=rows?.sourceOrder??[]
    const sents=[...new Set(so.map(p=>p?.sent??0))].sort((a,b)=>a-b)
    totalSents+=Math.max(1,sents.length)
  }
  if(totalSents<=1)return [reading]
  for(const rows of reading){
    const so=rows?.sourceOrder??[]
    const sents=[...new Set(so.map(p=>p?.sent??0))].sort((a,b)=>a-b)
    if(sents.length<=1){
      const single=[rows]
      single.fromChunker=Boolean(rows?.fromChunker||reading.fromChunker)
      out.push(single)
      continue
    }
    const rawChunks=Array.isArray(rows?.chunks)?rows.chunks:[]
    for(const s of sents){
      const oldIdx=so.map((p,i)=>(p?.sent??0)===s?i:-1).filter(i=>i>=0)
      if(!oldIdx.length)continue
      const oldSet=new Set(oldIdx)
      const oldToNew=new Map(oldIdx.map((old,idx)=>[old,idx]))
      let cursor=0
      const localParts=oldIdx.map((old,idx)=>{
        const p=so[old],span=(p.last??p.first??0)-(p.first??0)+1,first=cursor
        cursor+=span
        const next={...p,first,last:cursor-1}
        if(idx===0)delete next.boundary
        Object.defineProperty(next,'sent',{value:0,enumerable:false,configurable:true,writable:true})
        if(p.ask)Object.defineProperty(next,'ask',{value:true,enumerable:false,configurable:true,writable:true})
        return next
      })
      const localChunks=rawChunks
        .map(c=>({...c,parts:(c.parts??[]).filter(i=>oldSet.has(i)).map(i=>oldToNew.get(i))}))
        .filter(c=>c.parts.length>0)
      const localIds=new Set(localChunks.map(c=>c.id))
      for(const c of localChunks){
        if(c.verb&&!localIds.has(c.verb))delete c.verb
      }
      breakChunkCycles(localChunks)
      repairNominalPP(localChunks,localParts)
      annotateChunkMeta(localChunks,localParts)
      const {wires:subRows,wireId}=anchorWires(localChunks,localParts)
      for(const c of localChunks){
        c.wire=wireId.get(c.id)
        for(const i of c.parts)localParts[i].wires=[c.wire]
      }
      subRows.sourceOrder=localParts
      subRows.chunks=localChunks
      subRows.fromChunker=Boolean(rows?.fromChunker||reading.fromChunker)
      const wrapped=[subRows]
      wrapped.fromChunker=Boolean(rows?.fromChunker||reading.fromChunker)
      out.push(wrapped)
    }
  }
  return out.length?out:[reading]
}

// Divide a message by syntactic and semantic independence rather than an arbitrary word-count cap:
// keep elliptical fragments, subordinate/epistemic clauses, anaphoric continuations, paired endpoint clauses,
// and entity-cohesive follow-ups attached, while splitting independent sentences, questions, greetings, and clear run-ons.
const UNPUNCT_FRAME_WORDS=new Set([...SUBORDINATORS,...WH_WORDS,'so'])
const isShellWord=w=>{
  const s=stemMorphWord(w)
  return SHELL_HEADS.has(w)||ANAPHOR_FORMS.has(w)||Boolean(numberOf(w))||
    Object.hasOwn(lookupBook.kind,w)||Object.hasOwn(lookupBook.kind,s)||
    describedBook.head.includes(w)||describedBook.head.includes(s)||
    Object.hasOwn(registerBook.order,w)
}
const isStopToken=w=>CLOSED_CLASS_WORDS.has(w)||COURTESY_PARTICLES.has(w)||Boolean(numberOf(w))
const hasVerb=list=>list.some(x=>x.kind==='verb')
const hasFiniteVerb=list=>list.some(x=>x.kind==='verb'&&Boolean(x.form))
const hasPredicate=list=>list.some(x=>x.kind==='verb'||x.kind==='discourse')
const hasBoundary=gap=>/[.!?;\n]/u.test(gap)
const hasStrongBoundary=gap=>/[!?;\n]/u.test(gap)
const wordsOfSlice=(slice,words)=>slice.length?words.slice(slice[0].first,slice.at(-1).last+1).map(w=>w.toLowerCase()):[]
function isCoordEllipsis(list,words){
  if(!hasVerb(list))return true
  const first=list[0]
  if(first.kind!=='conjunction')return false
  if(!COORD_CONJUNCTIONS.has(words[first.first].toLowerCase()))return false
  const ids=new Set(list.map(x=>x.id))
  const v=list.find(x=>x.kind==='verb')
  if(!v)return true
  if(v.form==='imperative'||v.form==='interrogative')return false
  return !list.some(x=>x.kind==='nominal'&&x.role==='subject'&&x.verb===v.id&&ids.has(v.id))
}
function isPureDiscourseOpener(left,rightIds){
  return !hasVerb(left)&&left.some(x=>x.kind==='discourse')&&!left.some(x=>x.verb&&rightIds.has(x.verb))
}
function isEpistemicI(slice,words){
  if(!slice.length||words[slice[0].first]!=='I')return false
  const low=wordsOfSlice(slice,words).slice(0,5)
  const w1=low[1]??'',w2=low[2]??'',w3=low[3]??''
  if(baseForms(w1).some(f=>REPORT_VERBS.has(f))){
    const rv=slice.find(x=>x.kind==='verb')
    if(!rv||!slice.some(x=>x.kind==='nominal'&&x.role==='complement'&&x.verb===rv.id))return true
  }
  if((w1==="'m"||w1==='am')&&(w2==='sure'||(w2==='not'&&w3==='sure')))return true
  if((w1==='do'||w1==='did')&&(w2==="n't"||w2==='not')&&w3==='know')return true
  if(w1==="'d"&&baseForms(w2).some(f=>REPORT_VERBS.has(f)))return true
  return false
}
function isDanglingCommand(right,words){
  const verbs=right.filter(x=>x.kind==='verb')
  if(!verbs.length)return true
  const root=verbs.find(x=>x.form==='imperative'||x.form==='interrogative'||x.form==='declarative')
  if(!root)return true
  const low=wordsOfSlice(right,words)
  if(low.length===1&&(ZERO_ARG_CONTROLS.has(low[0])||COURTESY_PARTICLES.has(low[0])))return false
  const after=right.filter(x=>x.first>root.last)
  const hasArg=after.some(x=>x.kind==='nominal'||x.kind==='modifier'||x.kind==='verb')
  if(!hasArg&&root.form==='imperative')return true
  return false
}
function nominalTokensOf(slice,words){
  const out=[]
  for(const ch of slice){
    if(ch.kind!=='nominal'&&ch.kind!=='modifier')continue
    for(let k=ch.first;k<=ch.last;k++){
      const w=String(words[k]??'').toLowerCase()
      if(w.length>=3&&/^[a-z]/u.test(w)&&!isStopToken(w))out.push(stemMorphWord(w))
    }
  }
  return out
}
function hasLexicalOverlap(left,right,words){
  const leftSet=new Set(nominalTokensOf(left,words))
  if(!leftSet.size)return false
  return nominalTokensOf(right,words).some(w=>leftSet.has(w))
}
const isShellNP=cw=>(cw[0]==='the'||cw[0]==='a'||cw[0]==='an')&&cw.length>=2&&isShellWord(cw.at(-1))
function isPairedEndpointClause(leftSent,right,words){
  if(!leftSent.length||!right.length)return false
  const lv=leftSent.find(x=>x.kind==='verb'&&!x.verb)
  const rv=right.find(x=>x.kind==='verb'&&!x.verb)
  if(!lv||!rv||lv.form==='interrogative'||rv.form==='interrogative')return false
  if(leftSent.some(x=>x.kind==='nominal'&&x.role==='subject')||right.some(x=>x.kind==='nominal'&&x.role==='subject'))return false
  const lNoms=leftSent.filter(x=>x.kind==='nominal')
  const rNoms=right.filter(x=>x.kind==='nominal')
  if(lNoms.length!==1||rNoms.length!==1)return false
  const ln=lNoms[0],rn=rNoms[0]
  const lvWord=String(words[lv.first]??'').toLowerCase()
  const rvWord=String(words[rv.first]??'').toLowerCase()
  const lMarkers=String(ln.marker??'').toLowerCase().split(/\s+/).filter(Boolean)
  const rMarkers=String(rn.marker??'').toLowerCase().split(/\s+/).filter(Boolean)
  const leftHasAway=!ln.role&&lMarkers.some(m=>describedBook.away.includes(m)&&m!=='by')
  const leftHasOutVerb=!ln.role&&Boolean(formAmong(lvWord,describedBook.outgoing))&&lMarkers.length>0
  if(!leftHasAway&&!leftHasOutVerb)return false
  const rightHasInVerb=Boolean(formAmong(rvWord,describedBook.incoming))&&(!rn.role||rn.role==='complement')
  const rightHasToward=!rn.role&&rMarkers.some(m=>describedBook.toward.includes(m))
  return rightHasInVerb||rightHasToward
}
function isAnaphoricContinuation(left,right,words,gap,rightIsQuestion,leftSent=left){
  const rWords=wordsOfSlice(right,words)
  if(!rWords.length)return false
  if(!rightIsQuestion&&CONTINUATION_ADVERBS.has(rWords[0]))return true
  if(!hasStrongBoundary(gap)&&!rightIsQuestion&&isPairedEndpointClause(leftSent,right,words))return true
  // Leading nominal/non-verbal chunk is an anaphoric pronoun, demonstrative, or "the <shell/repeated noun>".
  const leftAll=new Set(wordsOfSlice(left,words))
  const leadNom=right.find(x=>x.kind==='nominal')
  if(leadNom){
    const lw=words.slice(leadNom.first,leadNom.last+1).map(w=>w.toLowerCase())
    if(ANAPHOR_FORMS.has(lw[0])&&!(lw.length===1&&lw[0]==='other'))return true
    if(lw.some(w=>THIRD_PERSON_ANAPHORS.has(w)||DEMONSTRATIVES.has(w)))return true
    if(lw[0]==='the'&&lw.length>=2&&(isShellWord(lw.at(-1))||leftAll.has(lw.at(-1))))return true
  }
  // Definite anaphoric shell/count noun referring back to left (e.g. "I'd call the group Notice Board", "Mark the two in gold").
  for(const ch of right){
    if(ch.kind!=='nominal')continue
    const cw=words.slice(ch.first,ch.last+1).map(w=>w.toLowerCase())
    if(cw[0]==='the'&&cw.length>=2){
      const head=cw.at(-1)
      if(ANAPHOR_FORMS.has(head)||numberOf(head)?.kind==='cardinal'||numberOf(head)?.kind==='group'||lookupBook.kind[head]==='group')return true
    }
  }
  // Anaphoric pronoun/demonstrative occurring before any fresh non-shell entity noun, OR as a PP pronoun complement.
  let seenFreshEntity=false
  let seenLocationNoun=false
  const clauseEnd=right.findIndex(x=>x.kind==='conjunction'&&COORD_CONJUNCTIONS.has(words[x.first]?.toLowerCase()))
  const scan=clauseEnd>0?right.slice(0,clauseEnd):right
  for(let idx=0;idx<scan.length;idx++){
    const ch=scan[idx]
    const cw=words.slice(ch.first,ch.last+1).map(w=>w.toLowerCase())
    if(ch.kind==='nominal'){
      const first=cw[0]
      const prevChunk=scan[idx-1]
      const inPP=prevChunk?.kind==='marker'&&PP_MARKERS.has(words[prevChunk.first]?.toLowerCase())
      if(THIRD_PERSON_ANAPHORS.has(first)){
        if(!seenFreshEntity||inPP)return true
      }else if(DEMONSTRATIVES.has(first)){
        if(!seenFreshEntity)return true
      }else if(isShellNP(cw)){
        // shell noun does not introduce a fresh antecedent
      }else if(!FIRST_PERSON.has(first)&&!SECOND_PERSON.has(first)&&!WH_WORDS.has(first)&&first!=='all'&&first!=='over'){
        seenFreshEntity=true
        seenLocationNoun=true
      }
    }else if(ch.kind==='modifier'&&cw.includes('there')){
      // Existential "there is/are" is not locative anaphora; "over there" after a noun is local.
      const prevChunk=scan[idx-1]
      const isExistential=idx===0&&scan[1]?.kind==='verb'
      const isLocalOver=prevChunk&&words[prevChunk.last]?.toLowerCase()==='over'&&seenLocationNoun
      if(!isExistential&&!isLocalOver)return true
    }
  }
  // Standalone "there" tagged as nominal (e.g. "Greenhouse goes there.").
  let sawNoun=false
  if(scan.some((ch,idx)=>{
    const cw=words.slice(ch.first,ch.last+1).map(w=>w.toLowerCase())
    if(ch.kind==='nominal'&&!cw.includes('there')&&cw[0]!=='over'){
      if(!FIRST_PERSON.has(cw[0])&&!SECOND_PERSON.has(cw[0])&&!OBJ_PRONOUNS.has(cw[0])&&!DEMONSTRATIVES.has(cw[0]))sawNoun=true
      return false
    }
    if(ch.kind!=='nominal'||!cw.includes('there'))return false
    const prevChunk=scan[idx-1]
    const isExistential=idx===0&&scan[1]?.kind==='verb'
    const isLocalOver=prevChunk&&words[prevChunk.last]?.toLowerCase()==='over'&&sawNoun
    return !isExistential&&!isLocalOver
  }))return true
  // Lexical entity repetition across a plain period: keep 3rd-person declarative premises attached to a following
  // clause/question that shares entities (Opus Type D), while keeping imperative drawing commands,
  // discourse-opened corrections ("Sorry, my name is Clara."), and 1st-person statement -> question pairs separate
  // so sessionState updates commit before the question runs (Astra #9 §3).
  const leftHasImperative=left.some(x=>x.kind==='verb'&&x.form==='imperative')
  const rightHasImperative=right.some(x=>x.kind==='verb'&&x.form==='imperative')
  const rightOpensDiscourse=right[0]?.kind==='discourse'
  const firstPersonStmtToQ=rightIsQuestion&&rWords.some(w=>FIRST_PERSON.has(w))&&wordsOfSlice(left,words).some(w=>FIRST_PERSON.has(w))
  if(!hasStrongBoundary(gap)&&!rightOpensDiscourse&&!firstPersonStmtToQ&&hasLexicalOverlap(left,right,words)&&!leftHasImperative&&!rightHasImperative)return true
  return false
}
export function messageReading(text,chunked){
  const {words=[]}=chunked??{}
  if(!words.length||!chunked?.chunks?.length)return chunkReading(text,chunked)
  const spans=chunked.spans??(()=>{let at=0;return words.map(w=>{const i=text.indexOf(w,at),s=i>=0?i:at;at=s+w.length;return [s,at]})})()
  const ordered=[...chunked.chunks].sort((a,b)=>a.first-b.first)
  const gapBefore=i=>i>0?text.slice(spans[ordered[i-1].last][1],spans[ordered[i].first][0]):''
  const rightSlice=i=>{
    const out=[ordered[i]]
    for(let j=i+1;j<ordered.length;j++){
      if(hasBoundary(gapBefore(j)))break
      out.push(ordered[j])
    }
    return out
  }
  const splits=new Set()
  let start=0
  for(let i=1;i<ordered.length;i++){
    const c=ordered[i],prev=ordered[i-1]
    const gap=gapBefore(i)
    const left=ordered.slice(start,i)
    if(!hasPredicate(left))continue
    const right=rightSlice(i)
    if(prev.kind==='conjunction'||prev.kind==='marker'||prev.kind==='auxiliary'||prev.kind==='negation'){
      // Split independent clauses joined by a coordinating conjunction when their grammatical moods shift
      // (imperative vs declarative-with-subject/interrogative) with no back-referring anaphora.
      if(prev.kind==='conjunction'&&COORD_CONJUNCTIONS.has(words[prev.first]?.toLowerCase())&&i>=2&&hasVerb(right)&&!isCoordEllipsis(right,words)){
        const leftCore=left.slice(0,-1)
        const leftIdsCore=new Set(leftCore.map(x=>x.id))
        const leftHasImp=leftCore.some(x=>x.kind==='verb'&&x.form==='imperative')
        const leftHasDecl=leftCore.some(x=>x.kind==='verb'&&x.form==='declarative')
        const leftHasInt=leftCore.some(x=>x.kind==='verb'&&x.form==='interrogative')
        const leftHasSubj=leftCore.some(x=>x.kind==='nominal'&&x.role==='subject'&&leftIdsCore.has(x.verb))
        const rightRoot=right.find(x=>x.kind==='verb'&&(!x.verb||!leftIdsCore.has(x.verb)))
        const rightIsImp=rightRoot?.form==='imperative'
        const rightIsInt=rightRoot?.form==='interrogative'
        const rightHasDeclSubj=rightRoot?.form==='declarative'&&right.some(x=>x.kind==='nominal'&&x.role==='subject'&&x.verb===rightRoot.id)
        const declToImp=(leftHasDecl&&!leftHasImp&&leftHasSubj&&rightIsImp)
        const impToNonImp=(leftHasImp&&(rightHasDeclSubj||rightIsInt))
        const intToImp=(leftHasInt&&rightIsImp)
        if((declToImp||impToNonImp||intToImp)&&!isDanglingCommand(right,words)&&!isAnaphoricContinuation(leftCore,right,words,gap,rightIsInt)){
          splits.add(i-1)
          start=i-1
        }
      }
      continue
    }
    if(!hasVerb(right)||isCoordEllipsis(right,words))continue
    const leftIds=new Set(left.map(x=>x.id))
    const rightIds=new Set(right.map(x=>x.id))
    // Never cut a syntactic dependency linking left into right (e.g. "Whether ... feeds" -> "check", "Oops" -> "mean").
    if(left.some(x=>x.verb&&rightIds.has(x.verb)))continue
    const reqChanged=(c.request??1)!==(prev.request??1)
    const sentenceEnd=hasBoundary(gap)
    let cut=false
    if(sentenceEnd){
      if(isPureDiscourseOpener(left,rightIds)){
        cut=!isDanglingCommand(right,words)
      }else if(hasFiniteVerb(left)&&!isDanglingCommand(right,words)){
        const rootVerb=right.find(x=>x.kind==='verb'&&(!x.verb||!leftIds.has(x.verb)))
        const isIndependentForm=Boolean(rootVerb&&(rootVerb.form==='imperative'||rootVerb.form==='interrogative'||right.some(x=>x.kind==='nominal'&&x.role==='subject'&&x.verb===rootVerb.id&&rightIds.has(rootVerb.id))))
        const rightIsQuestion=rootVerb?.form==='interrogative'
        let lastSentStart=start
        for(let k=i-1;k>start;k--){
          if(hasBoundary(gapBefore(k))){lastSentStart=k;break}
        }
        const leftSent=ordered.slice(lastSentStart,i)
        if((reqChanged||hasStrongBoundary(gap)||c.kind==='discourse'||isIndependentForm)&&!isAnaphoricContinuation(left,right,words,gap,rightIsQuestion,leftSent)){
          cut=true
        }
      }
    }else if(!/[,:;()[\]{}]/u.test(gap)&&/\s/u.test(gap)&&c.first>=2){
      const w0=words[c.first]??''
      const isUpper=/^\p{Lu}/u.test(w0)
      const isSub=SUBORDINATORS.has(w0.toLowerCase())
      const hasOpenFrame=wordsOfSlice(left,words).some(w=>UNPUNCT_FRAME_WORDS.has(w))
      if(isUpper&&!isSub&&!hasOpenFrame&&!isEpistemicI(right,words)&&c.kind!=='conjunction'&&(!c.verb||!leftIds.has(c.verb))){
        const leftFinite=left.find(x=>x.kind==='verb'&&(x.form==='declarative'||x.form==='interrogative'))
        const leftComplete=Boolean(leftFinite&&left.some(x=>x.kind==='nominal'&&(x.role==='subject'||x.role==='complement')&&x.verb===leftFinite.id))
        const rightRoot=right.find(x=>x.kind==='verb'&&(x.form==='declarative'||x.form==='interrogative')&&(!x.verb||!leftIds.has(x.verb)))
        const rightHasSubject=Boolean(rightRoot&&right.some(x=>x.kind==='nominal'&&x.role==='subject'&&x.verb===rightRoot.id))
        if(leftComplete&&rightHasSubject)cut=true
      }
    }
    if(cut){
      splits.add(i)
      start=i
    }
  }
  let now=1
  const chunks=ordered.map((c,i)=>{
    if(splits.has(i))now++
    return {...c,request:now}
  })
  return chunkReading(text,{...chunked,chunks})
}
