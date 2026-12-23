// Evidence only. The original observation, acceptance status, source and split
// survive unchanged. This aggregation never loads the learned projector.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {open,code,batch,count,version,controls,sha,check} from './receipts.mjs'

function tally(){
  return {messages:{assigned:0,verified:0,read:0,split:0,allIntact:0,allInUnion:0,
    lostAtLeastOne:0,gainedAtLeastOne:0,allInOneGroup:0,noCommonGroupForSomeEdge:0,
    separatedIntact:0,verifiedSeparated:0,separatedVerifiedAllEndpointsInUnion:0},
    phases:{},nameOrder:{},parts:{},raw:{},dispositions:{},
    labels:{assigned:0,read:0,intact:0,inUnion:0,lost:0,gained:0,catalogOnly:0,caseAddressOnly:0,
      consistentSourceAndLiteral:0,missingAddressExactSpan:0,missingAddressExactSpanAfterProjection:0},
    links:{assigned:0,read:0,intact:0,inUnion:0,common:0,lostFromUnion:0,
      intactLostCommon:0,commonOnlyAfterProjection:0,separated:0,sourceEarlier:0,targetEarlier:0,
      separatedIntact:0,verifiedSeparated:0,physicalHandlePairs:0,physicalDistinct:0,
      commonWithAllSpans:0,separatedWithAllSpans:0},
    costs:{intactAddresses:0,sumPartAddresses:0,intactExtraByWidth:{},partsExtraByWidth:{}},
    intactRecovery:{names:{},graphs:{},links:{}},unionRecovery:{names:{},graphs:{},links:{}},
    hiddenSpanTypes:{},hiddenInternalRoles:{}}
}

function add(hist,key,n=1){hist[key]=(hist[key]??0)+n}
function sum(hist,values){for(const [k,v] of Object.entries(values))add(hist,k,v)}
// A zero means the exact typed value is already usable. Infinity means
// contiguous SOP spans cannot supply it. The cost of a whole turn is the
// largest width it needs, not the number of missing names.
const width=a=>a.legal?0:a.sop==='exact'?a.width:Infinity
function gain(hist,n){if(n>0&&Number.isFinite(n))add(hist,n)}
function observe(t,r){
  const {messages:m,labels:n,links:l,costs:c}=t
  m.assigned++
  m.verified+=Number(r.verified)
  add(t.phases,r.phase)
  add(t.nameOrder,r.order)
  n.assigned+=r.vertices.length
  l.assigned+=r.edges.length
  for(const v of r.vertices){
    add(t.raw,v.raw)
    add(t.dispositions,v.status)
  }
  if(!r.intact)return
  m.read++
  m.split+=Number(r.parts.length>1)
  add(t.parts,r.parts.length)
  c.intactAddresses+=r.intact.addresses
  sum(c.intactExtraByWidth,r.intact.costs)
  for(const part of r.parts){
    c.sumPartAddresses+=part.addresses
    sum(c.partsExtraByWidth,part.costs)
  }
  n.read+=r.vertices.length
  l.read+=r.edges.length
  const intactWidths=[],unionWidths=[]
  for(const v of r.vertices){
    const a=v.intact,has=a.legal,any=v.available.length>0
    n.intact+=Number(has)
    n.inUnion+=Number(any)
    n.lost+=Number(has&&!any)
    n.gained+=Number(!has&&any)
    n.catalogOnly+=Number(!has&&a.catalog)
    n.caseAddressOnly+=Number(!has&&a.caseAlternative)
    n.consistentSourceAndLiteral+=Number(v.raw==='exact'&&a.sop==='exact')
    const i=width(a),u=Math.min(...v.inPart.map(width))
    intactWidths.push(i)
    unionWidths.push(u)
    gain(t.intactRecovery.names,i)
    gain(t.unionRecovery.names,u)
    if(!has&&a.sop==='exact'){
      n.missingAddressExactSpan++
      add(t.hiddenSpanTypes,a.types)
      add(t.hiddenInternalRoles,a.roles.join(',')||'none')
    }
    if(!any&&Number.isFinite(u))n.missingAddressExactSpanAfterProjection++
  }
  gain(t.intactRecovery.graphs,Math.max(...intactWidths))
  gain(t.unionRecovery.graphs,Math.max(...unionWidths))
  m.allIntact+=Number(intactWidths.every(i=>!i))
  m.allInUnion+=Number(unionWidths.every(i=>!i))
  m.lostAtLeastOne+=Number(r.vertices.some(v=>v.intact.legal&&!v.available.length))
  m.gainedAtLeastOne+=Number(r.vertices.some(v=>!v.intact.legal&&v.available.length))
  m.allInOneGroup+=Number(r.parts.some((_,i)=>r.vertices.every(v=>v.available.includes(i))))
  let newSeparation=false,withWitness=false
  for(const e of r.edges){
    const common=e.common.length>0
    assert.equal(Boolean(e.earlier),e.union&&!common)
    l.intact+=Number(e.intact)
    l.inUnion+=Number(e.union)
    l.common+=Number(common)
    l.lostFromUnion+=Number(e.intact&&!e.union)
    l.intactLostCommon+=Number(e.intact&&!common)
    l.commonOnlyAfterProjection+=Number(!e.intact&&common)
    l.commonWithAllSpans+=Number(e.spanCommon.length>0)
    l.separatedWithAllSpans+=Number(e.expansion&&!e.spanCommon.length)
    gain(t.intactRecovery.links,Math.max(intactWidths[e.source],intactWidths[e.target]))
    const a=r.vertices[e.source],b=r.vertices[e.target]
    gain(t.unionRecovery.links,Math.min(...a.inPart.map((u,i)=>Math.max(width(u),width(b.inPart[i])))))
    if(e.witness){
      l.physicalHandlePairs++
      const [[c1,p1],[c2,p2]]=e.witness.published
      assert(c1<e.witness.call&&c2<e.witness.call&&c1!==c2&&p1!==p2)
      l.physicalDistinct++
    }
    if(e.earlier){
      l.separated++
      l[e.earlier+'Earlier']++
      if(e.intact){l.separatedIntact++;newSeparation=true}
      if(e.witness){l.verifiedSeparated++;withWitness=true}
    }
  }
  m.noCommonGroupForSomeEdge+=Number(r.edges.some(e=>!e.common.length))
  m.separatedIntact+=Number(newSeparation)
  m.verifiedSeparated+=Number(withWitness)
  m.separatedVerifiedAllEndpointsInUnion+=Number(r.verified&&withWitness&&r.edges.every(e=>e.union))
}

function checkCounts(t){
  const {messages:m,labels:n,links:l}=t
  const total=h=>Object.values(h).reduce((a,b)=>a+b,0)
  assert.equal(total(t.phases),m.assigned)
  assert.equal(total(t.dispositions),n.assigned)
  assert.equal(total(t.raw),n.assigned)
  assert.equal(total(t.parts),m.read)
  assert.equal(n.intact+n.gained,n.inUnion+n.lost)
  assert.equal(l.intact+l.commonOnlyAfterProjection,l.common+l.intactLostCommon)
  assert.equal(l.intactLostCommon,l.separatedIntact+l.lostFromUnion)
  assert.equal(l.sourceEarlier+l.targetEarlier,l.separated)
  assert.equal(l.separated+l.common,l.inUnion)
  assert.equal(l.common+total(t.unionRecovery.links),l.commonWithAllSpans)
  assert.equal(l.physicalDistinct,l.physicalHandlePairs)
  assert.equal(n.missingAddressExactSpan,total(t.intactRecovery.names))
  assert.equal(n.missingAddressExactSpanAfterProjection,total(t.unionRecovery.names))
}

const [directory,output,option]=process.argv.slice(2)
assert(directory&&output&&[undefined,'--partial'].includes(option))
const files=code()
const out=resolve(directory)
const result={version,controls,files,report:sha(readFileSync(import.meta.filename)),
  note:'Training material only. Projections measure availability, never policy success. Physical handles come from intact forced programs only.',
  packets:{},missing:[],total:tally(),writers:{},folds:{},status:{},parts:{},case:{},voice:{},size:{},graph:{}}
let source
const ids=new Set()
for(let i=0;i<count;i++){
  const stem=join(out,batch(i))
  if(!existsSync(stem+'.json')){
    result.missing.push(i)
    continue
  }
  const header=readFileSync(stem+'.json'),h=JSON.parse(header)
  if(!source){
    result.folder=h.source.folder
    source=open(result.folder)
    result.menu=source.menu
  }
  const packet=source.load(i)
  assert(packet)
  const {identity,pairs}=packet
  const rows=check(stem,{version,controls,files,menu:source.menu,records:100,source:identity,
    readerInference:false,policyInference:false,projection:'boundary92'},pairs)
  result.packets[i]={header:sha(header),raw:h.raw,source:identity.header,writer:identity.writer}
  for(const r of rows){
    assert(!ids.has(r.id))
    ids.add(r.id)
    observe(result.total,r)
    const categories={writers:identity.writer,folds:r.fold,status:r.verified?'verified':'rejected',
      parts:!r.parts?'unread':r.parts.length>1?'split':'unsplit',
      case:r.spec.lower?'lower':'title',voice:r.spec.voice,size:r.spec.n,graph:r.spec.topology}
    for(const [category,value] of Object.entries(categories))observe(result[category][value]??=tally(),r)
  }
}
assert(result.total.messages.assigned>0)
assert(option==='--partial'||!result.missing.length,'Incomplete run, use --partial to keep a labelled snapshot')
assert.equal(result.total.messages.assigned,(count-result.missing.length)*100)
result.complete=!result.missing.length
checkCounts(result.total)
for(const category of ['writers','folds','status','parts','case','voice','size','graph'])
  for(const t of Object.values(result[category]))checkCounts(t)
writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
const {messages,labels,links,dispositions}=result.total
console.log({packets:count-result.missing.length,messages,labels,links,dispositions})
