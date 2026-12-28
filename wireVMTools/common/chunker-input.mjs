// chunker-input.mjs: build requests, sourceOrder, vm.value candidates and tool chunks directly from syntacticChunker
// output, with no syntax reader (off by default, enabled by host.syntacticChunker).
//   chunkReading(text, chunked)        -> array of request parts for model.run (one per chunk.request)
//   chunkCandidates(sentences, config) -> Map<value, Set<wireId>> matching what textVSA was trained to expect
//   chunkProjector(reading)            -> {parts, original} splitting by chunk.request for installCircuits
import {classesOf,numberOf} from './words/index.mjs'

const QUOTES=/“[^”\n]+”|«[^»\n]+»|"(?:\\.|[^"\\\n])+"|‘(?:[^’\n]|’(?=[\p{L}\p{N}]))+’|(?<![\p{L}\p{N}])'(?:[^'\n]|'(?=[\p{L}\p{N}]))+'(?![\p{L}\p{N}])/gu
const COMPOUND=/[\p{L}\p{M}\p{N}_]+(?:[-‐‑][\p{L}\p{M}\p{N}_]+)+/gu
const SYMBOL=/^[\p{Sm}\u2190-\u21ff]+$/u
const ADJ_WORD=/^[\p{L}\p{N}][\p{L}\p{N}'’&-]*$/u
const SAID_WORD=/^[\p{L}\p{N}][\p{L}\p{N}'’&.-]*$/u
const UPPER_LETTER=/^\p{Lu}$/u
const JOINING=new Set(['marker','conjunction','auxiliary','negation'])
const INTRODUCES=new Set(['with','as'])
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

export function chunkProjector(reading){
  const parts=reading.map(rows=>[rows])
  const original=reading.map(rows=>({units:[rows],joins:[],origin:rows}))
  return {parts,original}
}

// Build vm.value candidates from sourceOrder and syntacticChunker chunks to match what textVSA was trained to expect:
// 1. Single sourceOrder entries (+ punctuation-trimmed words inside multi-word literals)
// 2. Contiguous nominal/marker spans, whole chunks, nominal subgroups (nominalSpans), and verb + direct complement
// 3. Adjacent content-word runs (port of adjacent.mjs over chunk kinds)
// 4. Said-value runs (port of said-values.mjs over chunk kinds)
export function chunkCandidates(sentences,config={}){
  const offered=new Map(),fold=s=>s.toLowerCase()
  const add=(value,ids)=>{
    if(!value)return
    if(!offered.has(value))offered.set(value,new Set())
    const set=offered.get(value)
    for(const id of ids)set.add(id)
  }
  for(const [s,rows] of sentences.entries()){
    const parts=rows.sourceOrder??[],chunks=rows.chunks??[]
    if(!parts.length)continue
    const wid=c=>'u'+s+'.'+(c.wire??c.id)
    const chunkOf=new Array(parts.length)
    for(const c of chunks)for(const i of c.parts)chunkOf[i]=c
    const isGroup=i=>{const k=chunkOf[i]?.kind;return k==='nominal'||k==='marker'}
    // Proposed multi-chunk linked nominals (mirroring linkedValues in wires.mjs).
    const proposed=new Set()
    const links=new Map()
    for(const c of chunks){
      if(c.kind==='nominal'&&c.marker&&!c.negated&&c.verb){
        const parent=chunks.find(x=>x.id===c.verb)
        if(!parent)continue
        const heads=parent.kind==='verb'?chunks.filter(x=>x.kind==='nominal'&&x.verb===parent.id&&x.role==='complement'):parent.kind==='nominal'?[parent]:[]
        for(const h of heads){
          if(h===c)continue
          if(!links.has(h.id))links.set(h.id,[])
          links.get(h.id).push(c)
        }
      }
    }
    const textOf=c=>c.parts.map(i=>parts[i].value)
    const byId=new Map(chunks.map(c=>[c.id,c]))
    function extendLinks(id,seq,seen){
      for(const b of links.get(id)??[]){
        if(seen.has(b.id))continue
        const next=[...seq,...b.marker.split(/\s+/u),...textOf(b)]
        proposed.add(next.join(' '))
        if(b.parts.length>1)proposed.add(next.slice(0,-1).join(' '))
        if(links.get(b.id)?.length===1)extendLinks(b.id,next,new Set([...seen,b.id]))
      }
    }
    for(const id of links.keys())extendLinks(id,textOf(byId.get(id)),new Set([id]))
    // 1 & 2. Source-order single parts, contiguous nominal/marker spans, whole chunks and verb+complement spans.
    for(let j=0;j<parts.length;j++){
      const p=parts[j],cj=chunkOf[j]
      add(p.value,[wid(cj)])
      if(config.literalParts&&/\s/u.test(p.value)){
        for(const w of p.value.split(/\s+/u)){
          const clean=w.replace(/^[.,;:!?()[\]{}"‘’“”]+|[.,;:!?()[\]{}"‘’“”]+$/gu,'')
          if(clean)add(clean,[wid(cj)])
        }
      }
      if(p.symbol)continue
      const ids=new Set([wid(cj)])
      let value=p.value,nominal=isGroup(j),sameChunk=true
      let complement=cj.kind==='verb'
      for(let next=j+1;next<parts.length;next++){
        const o=parts[next],co=chunkOf[next]
        if(o.boundary||o.symbol)break
        ids.add(wid(co))
        value+=' '+o.value
        nominal=nominal&&isGroup(next)
        sameChunk=sameChunk&&co===cj
        complement=complement&&isGroup(next)&&(next>j+1||(co.kind==='nominal'&&((co.verb===cj.id&&co.role==='complement')||(co.role==='subject'&&co.verb!==cj.id))))
        if(nominal||sameChunk||proposed.has(value)||(complement&&(j>0||next+1<parts.length)))add(value,ids)
      }
    }
    // Contiguous spans of relative/subordinate descriptions under syntacticChunker's .verb tree:
    // a nominal with a modifying verb under it ("the one Greenhouses feeds"), or a subordinate verb ("whatever feeds X").
    const kids=new Map()
    for(const c of chunks)if(c.verb){if(!kids.has(c.verb))kids.set(c.verb,[]);kids.get(c.verb).push(c)}
    const subtree=root=>{
      const seen=new Set([root]),stack=[root]
      while(stack.length)for(const k of kids.get(stack.pop().id)??[])if(!seen.has(k)){seen.add(k);stack.push(k)}
      return [...seen]
    }
    for(const c of chunks){
      const subVerb=c.kind==='verb'&&c.verb
      const relNom=c.kind==='nominal'&&(kids.get(c.id)??[]).some(k=>k.kind==='verb')
      if(!subVerb&&!relNom)continue
      const tree=subtree(c)
      let lo=Infinity,hi=-1
      for(const k of tree)for(const i of k.parts){if(i<lo)lo=i;if(i>hi)hi=i}
      if(hi<=lo||hi-lo>=8)continue
      let ok=true
      for(let i=lo+1;i<=hi;i++)if(parts[i].boundary||parts[i].symbol){ok=false;break}
      if(!ok)continue
      const spanIds=new Set()
      for(let i=lo;i<=hi;i++)spanIds.add(wid(chunkOf[i]))
      add(parts.slice(lo,hi+1).map(p=>p.value).join(' '),spanIds)
      // Also include a trailing stranded preposition/marker ("the one X points to") if adjacent without boundary.
      if(hi+1<parts.length&&!parts[hi+1].boundary&&!parts[hi+1].symbol&&chunkOf[hi+1].kind==='marker'&&hi+1-lo<8){
        const ext=new Set(spanIds);ext.add(wid(chunkOf[hi+1]))
        add(parts.slice(lo,hi+2).map(p=>p.value).join(' '),ext)
      }
    }
    // Nominal subgroups even across internal punctuation inside one nominal chunk (nominalSpans).
    if(config.nominalSpans){
      for(const c of chunks){
        if(c.kind!=='nominal'||c.parts.length<2)continue
        for(let a=0;a<c.parts.length;a++){
          for(let b=a+2;b<=c.parts.length;b++){
            add(c.parts.slice(a,b).map(i=>parts[i].value).join(' '),[wid(c)])
          }
        }
      }
    }
  }
  const seen=new Set([...offered.keys()].map(fold))
  const offer=(text,ids)=>{
    const key=fold(text)
    if(seen.has(key))return
    seen.add(key)
    offered.set(text,ids)
  }
  // 3. Adjacent content-word runs (port of adjacent.mjs using chunk kinds).
  if(config.adjacentValues){
    for(const [s,rows] of sentences.entries()){
      const parts=rows.sourceOrder??[],chunks=rows.chunks??[]
      const chunkOf=new Array(parts.length)
      for(const c of chunks)for(const i of c.parts)chunkOf[i]=c
      const source=parts.flatMap((p,n)=>{
        const c=chunkOf[n],ws=String(p.value).split(/\s+/u).filter(Boolean)
        const whole=ws.length>1&&ws.length<=4&&!p.literal&&ws.every(w=>ADJ_WORD.test(w))
        const items=ws.map((value,k)=>({...p,value,kind:c.kind,cid:c.wire??c.id,boundary:k?false:p.boundary,whole:whole?n:undefined}))
        if(whole)offer(items.map(x=>x.value).join(' '),new Set(items.map(x=>'u'+s+'.'+x.cid)))
        return items
      })
      const content=p=>p&&!p.literal&&ADJ_WORD.test(p.value)&&!classesOf(p.value).length&&!numberOf(p.value)&&!JOINING.has(p.kind)
      const closing=p=>p&&!p.literal&&(numberOf(p.value)!==null||UPPER_LETTER.test(p.value))
      for(let first=0;first<source.length;first++){
        if(!content(source[first]))continue
        for(let last=first+1;last<source.length&&last-first<=2;last++){
          const p=source[last]
          if(p.boundary||(!content(p)&&!closing(p))||(last-first===2&&!closing(p)))break
          if(p.whole===undefined||p.whole!==source[first].whole){
            const run=source.slice(first,last+1)
            offer(run.map(x=>x.value).join(' '),new Set(run.map(x=>'u'+s+'.'+x.cid)))
          }
          if(!content(p))break
        }
      }
    }
  }
  // 4. Said-value runs (port of said-values.mjs using chunk kinds).
  if(config.saidValues){
    for(const [s,rows] of sentences.entries()){
      const parts=rows.sourceOrder??[],chunks=rows.chunks??[]
      const chunkOf=new Array(parts.length)
      for(const c of chunks)for(const i of c.parts)chunkOf[i]=c
      const source=parts.flatMap((p,n)=>{
        const c=chunkOf[n]
        return String(p.value).split(/\s+/u).filter(Boolean).map(value=>({...p,value,kind:c.kind,cid:c.wire??c.id}))
      })
      const plain=p=>!!p&&!p.literal&&SAID_WORD.test(p.value)
      const role=(p,...kinds)=>plain(p)&&kinds.includes(p.kind)
      for(let first=0;first<source.length;first++){
        const before=source[first-1]
        const alone=(!before||(!plain(before)&&!before.literal&&before.value!==','))&&!role(source[first],'verb')
        if(!plain(source[first])||!(alone||role(before,'verb')||(role(before,'marker')&&INTRODUCES.has(fold(before.value)))))continue
        for(let last=first+1;last<source.length&&last-first<5&&plain(source[last]);last++){
          const next=source[last+1],ends=!plain(next)
          if(!ends&&(alone||!role(next,'marker','conjunction')))continue
          const run=source.slice(first,last+1)
          if(role(run[0],'nominal')&&run.some(p=>role(p,'modifier'))&&run.every(p=>role(p,'nominal','modifier')))continue
          offer(run.map(p=>p.value).join(' '),new Set(run.map(p=>'u'+s+'.'+p.cid)))
        }
      }
    }
  }
  return offered
}
