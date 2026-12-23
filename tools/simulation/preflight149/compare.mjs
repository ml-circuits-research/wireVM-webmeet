// Join after the live tape has been closed. Only this diagnostic sees
// archived arrow addresses. They never enter a model, reader or editor.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as equal} from 'node:util'
import {align} from '../spans132/align.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {hasher} from '../../../models/common/encoder.mjs'
import {digest,line,sha} from './evidence.mjs'

const key=([,a,b])=>a+':'+b
const total=xs=>xs.reduce((n,x)=>n+x,0)
const countSpans=spans=>total(spans.map(([,xs])=>xs.length))
const repeated=spans=>total(spans.map(([,xs])=>xs.length-1))
const count=(items,predicate)=>items.filter(predicate).length
const available=(test,value)=>test?value:null
const keys=q=>q.offered.map(key)

function identity(reference){
  const {order,coordinates:c,bins}=reference
  const result=new Map()
  if(!order)return result
  const pair=hasher(bins)
  const archived=new Map(reference.offered.map(entry=>[entry[0],key(entry)]))
  assert.equal(c.length,order.length)
  for(const [address,locations] of c.spans){
    for(const [a,b] of locations){
      const value=order.slice(a,b).map(p=>p.value).join(' ')
      const id=sha('literal.'+handle(value))
      assert.equal(archived.get(address),key(pair('value',value)))
      if(result.has(address))assert.equal(result.get(address),id)
      result.set(address,id)
    }
  }
  return result
}

// A packed hash plus bucket is the only identity for a restored address.
// For original spans require the literal handle bytes as well. Never pick
// one of several possible matches.
function contacts(reference,frame,ids){
  if(!frame?.offered||!frame.coordinates)return null
  const candidates=new Map(),ranges=new Map(frame.coordinates.spans)
  for(const [i,entry] of frame.offered.entries()){
    const k=key(entry)
    if(!candidates.has(k))candidates.set(k,[])
    candidates.get(k).push({addr:entry[0],hash:frame.ids[i],ranges:ranges.get(entry[0])??[]})
  }
  return new Map(reference.offered.map(entry=>{
    const id=entry[0],matches=candidates.get(key(entry))??[]
    const item=matches.length===1?matches[0]:null
    return [id,item&&(!ids.has(id)||item.hash===ids.get(id))?item:null]
  }))
}

function pairResult(pair,expected,whole,projected){
  const [a,b]=pair,source=expected.get(a),receiver=expected.get(b)
  assert(source?.length&&receiver?.length)
  const status=(table,address)=>!!table.get(address)?.ranges.length
  function apart(tables){
    if(!tables?.length||tables.some(t=>!t))return 'unavailable'
    if(tables.some(t=>status(t,a)&&status(t,b)))return 'together'
    const x=tables.some(t=>status(t,a)),y=tables.some(t=>status(t,b))
    return x&&y?'separate':x?'sourceOnly':y?'receiverOnly':'neither'
  }
  const delta=receiver[0][0]-source[0][0]
  return {pair,order:delta>0?'source':delta<0?'receiver':'tie',
    repeated:source.length>1||receiver.length>1,
    intact:apart([whole]),first:apart([projected?.[0]]),projected:apart(projected)}
}

export function compare(s,ref,l){
  assert.equal(s.rank,ref.rank)
  assert.equal(l.rank,ref.rank)
  assert.equal(l.text,ref.text)
  assert.equal(sha(line(ref.coordinates)),ref.coordinateBytes)
  if(l.order)assert.equal(l.orderBytes,digest(l.order))
  const w=l.whole,c=ref.coordinates,live=w?.coordinates
  const groups=l.parts>1?l.isolated:l.parts?[w]:null
  if(groups)assert.equal(groups.length,l.parts)
  const errors=[l.error,w?.error,...(l.isolated??[]).map(x=>x.error)].filter(Boolean)
  const expected=new Map(c.spans),ids=identity(ref)
  const m=contacts(ref,w,ids),pieces=groups?.map(frame=>contacts(ref,frame,ids))
  const pairs=s.pairs.map(ab=>pairResult(ab,expected,m,pieces))
  const n={
    inputs:1,priorTurns:l.prior.length,completedPrior:l.prior.filter(p=>p.complete).length,
    expectedTokens:c.length,expectedOffers:ref.offered.length,
    expectedAddresses:c.spans.length,expectedMentions:countSpans(c.spans),
    expectedRepeats:repeated(c.spans),expectedUnaligned:ref.offered.length-c.spans.length,
    expectedExactHandles:ids.size,split:Number(l.parts>1),circuits:l.parts??0,
    expectedPairs:pairs.length
  }
  const checks={
    read:!!l.syntax&&!!l.order?.length,
    syntax:l.syntax===sha(ref.syntax),
    order:ref.order?l.orderBytes===digest(ref.order):null,
    previous:l.prior.every(x=>x.complete)&&l.prior.length===ref.context.turns.filter(x=>x==='user').length,
    scene:ref.before?ref.before===l.before:null,
    context:equal(w?.context,ref.context),
    offered:equal(w?.offered,ref.offered),
    sameValueOrder:w?.offered?equal(keys(w),keys(ref)):false,
    sameValueInventory:w?.offered?equal(keys(w).sort(),keys(ref).sort()):false,
    alignedHandleIds:ids.size?!!m&&[...ids].every(([a])=>m.get(a)?.addr===a):null,
    actualInput:ref.priorStart?ref.priorStart===w?.start:null,
    packedPrefix:w?.fingerprint===ref.fingerprint,
    comparable:!!c.length,
    tokens:!!live&&equal(live.tokens,c.tokens),
    flags:!!live&&equal(live.flags,c.flags),
    spans:!!live&&equal(live.spans,c.spans),
    coordinates:w?.coordinateBytes===ref.coordinateBytes,
    comparableCoordinates:available(c.length,w?.coordinateBytes===ref.coordinateBytes),
    readerWithTrainingKeys:available(c.length,!!l.order&&equal(align(ref.bins,{order:l.order,keys:ref.offered}).data,c)),
    readerWithLiveKeys:!!(live&&l.order)&&equal(align(ref.bins,{order:l.order,keys:w.offered}).data,live),
    projected:!!groups?.every(x=>x?.complete),
    firstCoordinates:!!groups&&groups[0]?.coordinateBytes===ref.coordinateBytes,
    intact:!!w?.complete
  }
  if(live){
    assert.equal(sha(line(live)),w.coordinateBytes)
    n.liveTokens=live.length
    n.liveAddresses=live.spans.length
    n.liveMentions=countSpans(live.spans)
    n.liveRepeats=repeated(live.spans)
    n.liveOffers=w.offered.length
    n.liveUnaligned=n.liveOffers-n.liveAddresses
  }
  const differences=[]
  if(m){
    for(const [a,loc] of c.spans){
      const item=m.get(a)
      if(!item||item.addr!==a||!equal(loc,item.ranges)){
        differences.push([a,loc,item?.addr??null,item?.ranges??null])
      }
    }
    n.sameHandles=count([...ids.keys()],a=>m.get(a)?.addr===a)
    n.moved=count([...m],([a,item])=>!!item&&item.addr!==a)
    n.missing=count([...m],([,item])=>!item)
    n.new=w.offered.length-(m.size-n.missing)
    n.sameIntervals=count(c.spans,([a,loc])=>equal(loc,m.get(a)?.ranges))
    n.exactAddresses=c.spans.length-differences.length
    if(pieces?.every(p=>p)){
      const aligned=[...m].filter(([,item])=>item?.ranges.length)
      n.intactBound=aligned.length
      n.notInFirst=count(aligned,([a])=>!pieces[0].get(a)?.ranges.length)
      n.lostInProjection=count(aligned,([a])=>!pieces.some(g=>g.get(a)?.ranges.length))
      n.fewerMentions=count(aligned,([a,r])=>total(pieces.map(p=>p.get(a)?.ranges.length??0))<r.ranges.length)
      n.moreMentions=count(aligned,([a,r])=>total(pieces.map(p=>p.get(a)?.ranges.length??0))>r.ranges.length)
    }
  }
  const binary={}
  for(const [k,entry] of Object.entries(ref.arrays??{})){
    checks['binary_'+k]=equal(entry,w?.arrays?.[k])
    if(!checks['binary_'+k])binary[k]=[entry,w?.arrays?.[k]??null]
  }
  checks.allBinary=ref.arrays?Object.keys(binary).length===0:null
  const reference={syntax:sha(ref.syntax),source:ref.source,order:ref.order?digest(ref.order):null,
    coordinates:ref.coordinateBytes,prefix:ref.fingerprint}
  const actual={syntax:l.syntax,order:l.orderBytes,coordinates:w?.coordinateBytes,prefix:w?.fingerprint}
  const result={key:s.key,row:s.row,id:s.id,rank:s.rank,family:s.family,features:s.features,
    reference,actual,checks,n,pairs,errors,differences,binary}
  return result
}
