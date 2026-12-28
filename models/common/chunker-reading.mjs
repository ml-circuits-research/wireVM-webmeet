// chunker-reading.mjs: build request parts, sourceOrder and lightweight anchor wires from syntacticChunker output,
// outside wireVMTools/ so tools never touch raw message text.
//   chunkReading(text, chunked) -> array of request parts for model.run (one per chunk.request)
//   messageReading(text, chunked) -> the same for a message of a visitor, divided no more than needed

const QUOTES=/“[^”\n]+”|«[^»\n]+»|"(?:\\.|[^"\\\n])+"|‘(?:[^’\n]|’(?=[\p{L}\p{N}]))+’|(?<![\p{L}\p{N}])'(?:[^'\n]|'(?=[\p{L}\p{N}]))+'(?![\p{L}\p{N}])/gu
const COMPOUND=/[\p{L}\p{M}\p{N}_]+(?:[-‐‑][\p{L}\p{M}\p{N}_]+)+/gu
const SYMBOL=/^[\p{Sm}\u2190-\u21ff]+$/u
const CLAUSE_SLOT=new Set(['auxiliary','modifier','negation','discourse'])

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
  for(let first=0;first<ws.length;){
    const lit=protectedAt.get(first),op=!lit&&isSym(first)
    let last=lit?.last??first
    if(op)while(last+1<ws.length&&!protectedAt.has(last+1)&&isSym(last+1)&&gap(last+1)==='')last++
    const {start,end}=op?operatorSpan(text,ws,first,last):{start:ws[first].start,end:ws[last].end}
    const value=lit?.text??text.slice(start,end)
    const boundary=!!(parts.length&&(gap(first).trim()||line(first)||op||parts.at(-1).symbol))
    parts.push({value,first,last,wires:[],...op?{symbol:true}:{},...boundary?{boundary:true}:{},...lit?{literal:lit.kind}:{}})
    first=last+1
  }
  return parts
}

// Lightweight schema-valid anchor wires from syntacticChunker chunks (stripped by textVSA's takenOut, used only for
// vm.value source links, placeholders.mjs nominal scanning, knowledge-find provenance and acknowledge/profiling).
// Keeps x0, x1, ... (syntax.nominal and syntax.clause with 'atom' form) in exact chunk order so placeholders.mjs
// matches training; appends syntax.coordination (lN), verb complement refs and syntax.relation (rN) so tools such as
// acknowledgement/reflected() keep full clause structure and continuous sourceOrder wire coverage.
function anchorWires(chunks,parts){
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
    const localParts=partIndices.map((old,idx)=>{
      const p=parts[old],span=p.last-p.first+1,first=cursor
      cursor+=span
      const next={...p,first,last:cursor-1}
      if(idx===0)delete next.boundary
      return next
    })
    const localChunks=reqChunks.map(c=>{
      const out={...c,kind:c.kind==='symbol'?'marker':c.kind,parts:c.parts.map(i=>oldToNew.get(i))}
      if(out.verb&&!localIds.has(out.verb))delete out.verb
      return out
    })
    // Break any cycle in local verb pointers.
    const byId=new Map(localChunks.map(c=>[c.id,c]))
    for(const c of localChunks)for(let g=byId.get(c.verb),n=localChunks.length;g&&n--;g=byId.get(g.verb))if(g===c)delete c.verb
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

// A message of at most WHOLE words is given to the policy whole. A longer one is divided where syntacticChunker begins a request
// after the end of a sentence or a line. Cuts inside a sentence leave pieces such as “and a diamond”, which ask for nothing alone.
// 28 December 2026, 2,375 messages kept out, percent right: at every request 86.6, whole 87.5, as here 88.2.
const WHOLE=20
export function messageReading(text,chunked){
  const {words=[],spans=[]}=chunked??{}
  if(!words.length)return chunkReading(text,chunked)
  const ended=c=>/[.!?;\n]/u.test(text.slice(spans[c.first-1][1],spans[c.first][0]))
  let now=1,last
  const chunks=[...chunked.chunks].sort((a,b)=>a.first-b.first).map(c=>{
    const request=c.request??1
    if(last!==undefined&&request!==last&&words.length>WHOLE&&ended(c))now++
    last=request
    return {...c,request:now}
  })
  return chunkReading(text,{...chunked,chunks})
}
