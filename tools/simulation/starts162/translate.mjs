// The released chat may hand several separately ordered sentences to one
// part. Accept one source order per sentence, and optional syntacticChunker chunks.
// Reconstruct non-enumerable `sent` and `ask` on reloaded JSONL sourceOrder entries so
// offline packing / replay matches in-memory `messageReading` 100%.
export * from '../../../models/common/training/translate.mjs?original'
import {sentences as original,decode} from '../../../models/common/training/translate.mjs?original'
import {reading} from '../../../wireVMTools/common/wires.mjs'

const SENT_GAP=/[.!?;\n]/u

function defineSentAsk(entry,sent,ask){
  Object.defineProperty(entry,'sent',{value:sent,enumerable:false,configurable:true,writable:true})
  if(ask)Object.defineProperty(entry,'ask',{value:true,enumerable:false,configurable:true,writable:true})
}

function locateInText(text,cursor,p){
  const val=String(p?.value??'')
  if(!val)return {start:cursor,end:cursor}
  const idx=text.indexOf(val,cursor)
  if(idx>=0){
    const quoteOpen=p?.literal==='quote'&&idx>cursor&&/["'“‘«]/u.test(text[idx-1])
    const start=quoteOpen?idx-1:idx
    let end=idx+val.length
    if(p?.literal==='quote'&&end<text.length&&/["'”’»]/u.test(text[end]))end++
    return {start,end}
  }
  return {start:cursor,end:cursor}
}

function restoreSentAskFromText(list,say){
  let cursor=0
  const spansByPart=[]
  for(const rows of list){
    const so=rows.sourceOrder??[]
    const partSpans=[]
    for(const p of so){
      const sp=locateInText(say,cursor,p)
      partSpans.push(sp)
      cursor=sp.end
    }
    spansByPart.push(partSpans)
  }
  for(let pi=0;pi<list.length;pi++){
    const rows=list[pi]
    const so=rows.sourceOrder??[]
    if(!so.length)continue
    const chs=Array.isArray(rows.chunks)?rows.chunks:[]
    const pSpans=spansByPart[pi]
    const nextPartStart=pi+1<list.length&&spansByPart[pi+1].length?spansByPart[pi+1][0].start:say.length
    let sent=0
    const sentGaps=[]
    const sents=[]
    for(let i=0;i<so.length;i++){
      if(i>0){
        const preGap=say.slice(pSpans[i-1].end,pSpans[i].start)
        if(SENT_GAP.test(preGap)){
          sentGaps[sent]=preGap
          sent++
        }
      }
      sents.push(sent)
    }
    sentGaps[sent]=say.slice(pSpans.at(-1).end,nextPartStart)
    const askSents=new Set()
    for(let s=0;s<=sent;s++){
      if(sentGaps[s]?.includes('?'))askSents.add(s)
    }
    for(const c of chs){
      if((c?.kind==='verb'&&c.form==='interrogative')||c?.meta?.ask){
        const firstIdx=c.parts?.[0]
        if(firstIdx!==undefined&&sents[firstIdx]!==undefined)askSents.add(sents[firstIdx])
      }
    }
    for(let i=0;i<so.length;i++){
      defineSentAsk(so[i],sents[i],askSents.has(sents[i]))
    }
  }
}

function restoreSentAskStructural(rows){
  const so=rows.sourceOrder??[]
  if(!so.length)return
  const chs=Array.isArray(rows.chunks)?rows.chunks:[]
  const chunkOfPart=new Array(so.length)
  let hasRecordedMeta=false
  for(const c of chs){
    if(c?.meta?.sent!==undefined||c?.meta?.ask!==undefined)hasRecordedMeta=true
    for(const idx of (c?.parts??[]))if(idx>=0&&idx<so.length)chunkOfPart[idx]=c
  }
  const sents=new Array(so.length).fill(0)
  const askSents=new Set()
  if(hasRecordedMeta){
    for(let i=0;i<so.length;i++){
      const c=chunkOfPart[i]
      const s=c?.meta?.sent??0
      sents[i]=s
      if(c?.meta?.ask||(c?.kind==='verb'&&c.form==='interrogative')||so[i]?.value==='?'||String(so[i]?.value??'').endsWith('?')){
        askSents.add(s)
      }
    }
    for(let i=0;i<so.length;i++)defineSentAsk(so[i],sents[i],askSents.has(sents[i]))
    return
  }
  // Structural reconstruction for legacy serialized rows without `say` or `c.meta.sent`:
  // split sentences at `boundary: true` between independent finite clauses with no cross-boundary `.verb` link.
  let curSent=0
  let curChunkIds=new Set()
  let curHasPredicate=false
  for(let i=0;i<so.length;i++){
    const p=so[i]
    const c=chunkOfPart[i]
    const atChunkStart=!c||c.parts?.[0]===i
    if(i>0&&p?.boundary&&!p.symbol&&!so[i-1]?.symbol&&atChunkStart&&curHasPredicate&&c?.kind!=='conjunction'){
      // Collect chunks until the next boundary to check whether the right span has an independent finite verb.
      let endJ=so.length
      for(let j=i+1;j<so.length;j++){
        if(so[j]?.boundary&&!so[j].symbol){endJ=j;break}
      }
      const rightChunks=[]
      for(let j=i;j<endJ;j++){
        const rc=chunkOfPart[j]
        if(rc&&!rightChunks.includes(rc))rightChunks.push(rc)
      }
      const rightLinksBack=rightChunks.some(rc=>rc.verb&&curChunkIds.has(rc.verb))
      const rightHasFinite=rightChunks.some(rc=>rc.kind==='verb'&&Boolean(rc.form)&&(!rc.verb||!curChunkIds.has(rc.verb)))
      const rightIsDiscourse=c?.kind==='discourse'
      if(!rightLinksBack&&(rightHasFinite||rightIsDiscourse)){
        curSent++
        curChunkIds=new Set()
        curHasPredicate=false
      }
    }
    sents[i]=curSent
    if(c){
      curChunkIds.add(c.id)
      if((c.kind==='verb'&&Boolean(c.form))||c.kind==='discourse')curHasPredicate=true
    }
    if(p?.value==='?'||String(p?.value??'').endsWith('?'))askSents.add(curSent)
  }
  for(const c of chs){
    if(c?.kind==='verb'&&c.form==='interrogative'&&c.parts?.length){
      const s=sents[c.parts[0]]??0
      askSents.add(s)
    }
  }
  for(let i=0;i<so.length;i++)defineSentAsk(so[i],sents[i],askSents.has(sents[i]))
}

export const sentences=(sop,order,chunks,say)=>{
  if(order?.fromChunker)return order
  const list=Array.isArray(order?.[0])
    ?sop.split(' || ').map((s,i)=>reading(decode,s,order[i])):original(sop,order)
  if(chunks){
    const groups=Array.isArray(chunks[0])?chunks:[chunks]
    for(let i=0;i<list.length;i++){
      list[i].chunks=groups[i]
      list[i].fromChunker=true
    }
    if(typeof say==='string'&&say.trim()){
      restoreSentAskFromText(list,say)
    }else{
      for(const rows of list){
        restoreSentAskStructural(rows)
        Object.defineProperty(rows,'reconstructedSentAsk',{value:true,enumerable:false,configurable:true,writable:true})
      }
      Object.defineProperty(list,'reconstructedSentAsk',{value:true,enumerable:false,configurable:true,writable:true})
    }
    list.fromChunker=true
  }
  return list
}
