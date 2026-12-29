// chunker-input.mjs: build vm.value candidates and request partitions directly from syntacticChunker readings,
// with no syntax reader (off by default, enabled by host.syntacticChunker).
//   chunkCandidates(sentences, config) -> Map<value, Set<wireId>> matching what textVSA was trained to expect
//   chunkProjector(reading)            -> {parts, original} splitting by chunk.request for installCircuits
import {classesOf,numberOf} from './words/index.mjs'

const ADJ_WORD=/^[\p{L}\p{N}][\p{L}\p{N}'’&-]*$/u
const SAID_WORD=/^[\p{L}\p{N}][\p{L}\p{N}'’&.-]*$/u
const UPPER_LETTER=/^\p{Lu}$/u
const JOINING=new Set(['marker','conjunction','auxiliary','negation'])
const INTRODUCES=new Set(['with','as'])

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
    const spanLimit=config.groundedContext===true?18:8
    for(const c of chunks){
      const subVerb=c.kind==='verb'&&c.verb
      const relNom=c.kind==='nominal'&&(kids.get(c.id)??[]).some(k=>k.kind==='verb')
      if(!subVerb&&!relNom)continue
      const tree=subtree(c)
      let lo=Infinity,hi=-1
      for(const k of tree)for(const i of k.parts){if(i<lo)lo=i;if(i>hi)hi=i}
      if(hi<=lo||hi-lo>=spanLimit)continue
      let ok=true
      for(let i=lo+1;i<=hi;i++){
        if(parts[i].symbol){ok=false;break}
        if(parts[i].boundary){
          const sameSent=(parts[i].sent??0)===(parts[lo].sent??0)
          if(!(config.groundedContext===true&&sameSent&&chunkOf[i]?.kind==='nominal'&&chunkOf[i-1]?.kind==='nominal')){
            ok=false;break
          }
        }
      }
      if(!ok)continue
      const spanIds=new Set()
      for(let i=lo;i<=hi;i++)spanIds.add(wid(chunkOf[i]))
      add(parts.slice(lo,hi+1).map(p=>p.value).join(' '),spanIds)
      // Also include a trailing stranded preposition/marker ("the one X points to") if adjacent without boundary.
      if(hi+1<parts.length&&!parts[hi+1].boundary&&!parts[hi+1].symbol&&chunkOf[hi+1].kind==='marker'&&hi+1-lo<spanLimit){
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
  const offer=(value,ids)=>{
    const key=fold(value)
    if(seen.has(key))return
    seen.add(key)
    offered.set(value,ids)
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
