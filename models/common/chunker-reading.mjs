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
// Named x0, x1, ... and folding clause small words onto their verb's wire so profile.live-source matches training.
function anchorWires(chunks,parts){
  const byId=new Map(chunks.map(c=>[c.id,c]))
  const subjectOf=new Map(),attached=new Map()
  for(const c of chunks){
    if(c.kind==='nominal'&&c.verb&&c.role==='subject'&&!subjectOf.has(c.verb))subjectOf.set(c.verb,c.id)
    if(CLAUSE_SLOT.has(c.kind)&&c.verb&&byId.get(c.verb)?.kind==='verb'){
      if(!attached.has(c.verb))attached.set(c.verb,[])
      attached.get(c.verb).push(c)
    }
  }
  const wireId=new Map(),rows=[]
  for(const c of chunks){
    if(CLAUSE_SLOT.has(c.kind)&&c.verb&&byId.get(c.verb)?.kind==='verb')continue
    const id='x'+rows.length
    wireId.set(c.id,id)
    rows.push({chunk:c,id})
  }
  for(const [vid,list] of attached)for(const c of list)wireId.set(c.id,wireId.get(vid))
  const wires=rows.map(({chunk:c,id})=>{
    const words=c.parts.map(i=>parts[i].value)
    if(c.kind==='nominal'){
      const slots=words.length>1?[...words.slice(0,-1).map(w=>['dependent','str',w]),['head','str',words.at(-1)]]:[['head','str',words[0]]]
      return {id,type:'syntax.nominal',slots}
    }
    if(c.kind==='verb'){
      const form=c.form||'fragment',slots=[['form','atom',form],['verb','str',words.join(' ')]]
      let hasNeg=false
      for(const a of attached.get(c.id)??[]){
        if(a.kind==='negation')hasNeg=true
        slots.push([a.kind,'str',a.parts.map(i=>parts[i].value).join(' ')])
      }
      if(c.negated&&!hasNeg)slots.push(['negation','str','not'])
      const subj=subjectOf.get(c.id)
      if(subj&&wireId.has(subj))slots.push(['subject','ref',wireId.get(subj)])
      return {id,type:'syntax.clause',slots}
    }
    const slot=CLAUSE_SLOT.has(c.kind)?c.kind:'modifier'
    return {id,type:'syntax.clause',slots:[['form','atom','fragment'],[slot,'str',words.join(' ')]]}
  })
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
