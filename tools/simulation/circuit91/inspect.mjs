// Offline audit of the assigned order74 packs. Prints JSON and never writes files.
// node tools/simulation/circuit91/inspect.mjs [--records] [--source <schedule-key>]
// --records emits one training annotation per assigned row instead of a summary.
// Call references are zero-based in the packed program and the pinned scene where present. No text, model, reader,
// executor or evaluation examples enter this analysis.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join,resolve,basename} from 'node:path'
import {inflateRawSync} from 'node:zlib'
import {seed} from '../../../models/common/encoder.mjs'
import {syntaxCircuits} from '../../../models/common/circuits.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'

const root=resolve(import.meta.dirname,'../../..')
const runs=join(root,'runs'),lineage=join(root,'tests/lineage/simulation')
const sha=x=>createHash('sha256').update(x).digest('hex')
const digest=x=>sha(JSON.stringify(x))
const bytes=(file,hash)=>{
  const b=readFileSync(file)
  if(hash)assert.equal(sha(b),hash,file)
  return b
}
const json=(file,hash)=>JSON.parse(bytes(file,hash))
const arg=process.argv.slice(2)
const records=arg.includes('--records')
const source=arg.includes('--source')?arg[arg.indexOf('--source')+1]:null
const archive=json(join(lineage,'order74/audit.json')).archives.wireVSS
const trained=json(join(runs,'mass38/wireVSS-mass38-order74-731.json'),archive.manifest)
const schedule=json(join(lineage,'order74/schedule.json'),trained.params.relabel)
const {constants}=json(join(lineage,'product38/menu.json'),schedule.menu)
const classes=json(join(lineage,'coverage/classes.json'))
assert.equal(classes.dataset,trained.params.menu)
assert.equal(archive.archive,trained.sha256)
assert.equal(schedule.stage,'order74')
assert.deepEqual(Object.keys(schedule.sources).sort(),Object.keys(trained.coverage).sort())
if(arg.includes('--source'))assert(Object.hasOwn(schedule.sources,source))
const catalog=constants.length
const writes=new Set(('arrow at bar bend clear clear-chart complete-link copy delete dimensions group layout '+
  'move node place reconnect redirect redo remove rename reset reverse scale set shape shift stretch swap undo ungroup')
  .split(' ').map(s=>'tool.draw-'+s))
const reads=new Set('all ask ask-link cancel count examples explain export find help include inspect inventory pair select'
  .split(' ').map(s=>'tool.draw-'+s))
for(const op of Object.keys(schedule.operations))if(op.startsWith('tool.draw-'))assert(writes.has(op)||reads.has(op),op)
const find='tool.draw-find'
const obj=new Set(['draw.node','draw.edge','draw.group','draw.object'])
const add=(c,k,v=1)=>{c[k]=(c[k]??0)+v}
const tagged=key=>seed('v'+key)
const status=new Map(['found','missing','ambiguous','changed','answer','question','failed','skipped'].map(s=>[tagged(s),s]))

// NumPy save uses flat little-endian, C-order arrays. Read only the training
// labels, masks and structural metadata. The feature vectors are never loaded.
function npz(data){
  const end=data.lastIndexOf(Buffer.from([80,75,5,6]))
  assert(end>=0&&end+22===data.length)
  let p=data.readUInt32LE(end+16)
  const files=new Map()
  for(let j=0;j<data.readUInt16LE(end+10);j++){
    assert.equal(data.readUInt32LE(p),0x02014b50)
    const len=data.readUInt16LE(p+28)
    const key=data.toString('ascii',p+46,p+46+len)
    const local=data.readUInt32LE(p+42)
    assert.equal(data.readUInt32LE(local),0x04034b50)
    const begin=local+30+data.readUInt16LE(local+26)+data.readUInt16LE(local+28)
    const method=data.readUInt16LE(p+10)
    assert(method===0||method===8)
    const packed=data.subarray(begin,begin+data.readUInt32LE(p+20))
    files.set(key,()=>method===8?inflateRawSync(packed):packed)
    p+=46+len+data.readUInt16LE(p+30)+data.readUInt16LE(p+32)
  }
  function array(key,kind,cols){
    const buf=files.get(key+'.npy')()
    assert.equal(buf.toString('ascii',1,6),'NUMPY')
    assert.equal(buf[6],1)
    const begin=10+buf.readUInt16LE(8)
    const header=buf.toString('ascii',10,begin)
    assert(header.includes("'descr': '"+kind+"'")&&header.includes("'fortran_order': False"))
    const dims=header.match(/'shape': \((\d+),\s*(\d*)\)/)
    assert.equal(Number(dims[2]),cols??0)
    const count=Number(dims[1])*(cols??1)
    const T={'<i8':BigInt64Array,'<i4':Int32Array,'<u4':Uint32Array,'<f4':Float32Array,'|b1':Uint8Array}[kind]
    let part=buf.subarray(begin)
    assert.equal(part.length,count*T.BYTES_PER_ELEMENT)
    if(part.byteOffset%T.BYTES_PER_ELEMENT)part=Buffer.from(part)
    return new T(part.buffer,part.byteOffset,count)
  }
  const a={gold:array('gold','<i4',7),lens:array('lens','<i4'),dev:array('dev','|b1'),
    wire:array('wire','<i4'),types:array('types','<i4'),mem:array('memory','<i8'),
    edges:array('edges','<i8',2),off:array('offset','<i8'),atoms:array('atoms','<u4',2),
    start:array('sizes','<i4'),mask:files.has('mask.npy')?array('mask','<f4'):null}
  let cursor=0
  for(let i=0;i<a.start.length;i++){
    const n=a.start[i]
    a.start[i]=cursor
    cursor+=n
  }
  assert.equal(cursor*2,a.atoms.length)
  assert(!a.dev.some(Boolean))
  return a
}

function graph(arrays,base){
  const {types,wire,edges,off,atoms,start}=arrays
  const index=id=>wire[base+id-catalog]
  const type=id=>id<catalog?constants[id].type:classes.classes[types[index(id)]]
  const atom=(id,k=0)=>atoms[2*(start[index(id)]+k)+1]
  const refs=id=>{
    const j=index(id),out=[]
    for(let a=Number(off[j]);a<Number(off[j+1]);a++)out.push(Number(edges[2*a]))
    return out
  }
  return {type,atom,refs}
}

// Decode only SOP graph positions and typed receipt symbols. Use the numeric
// pointer of each supervised slot, never a substring search for its wording.
function program(g,actions,first,memory,trace,scene){
  const ctx=trace.context??trace
  assert.equal(ctx.condition,'input4')
  assert.equal(ctx.world,memory)
  const turn=[]
  for(let p=catalog+memory;p<first;p++)if(g.type(p)==='channel.turn')turn.push(p)
  assert.equal(turn.length,ctx.turns.length+1)
  for(const [i,role] of [...ctx.turns,'user'].entries())assert.equal(g.atom(turn[i],4),tagged(role))
  const current=turn.at(-1)
  const hasHistory=ctx.turns.length>0
  assert.equal(hasHistory,!!ctx.history)
  const moves=actions.filter(a=>writes.has(a.op))
  const result={edits:moves.length,keptEdits:moves.filter(a=>a.keep).length,
    operations:actions.map(a=>a.op),masked:actions.some(a=>!a.keep),
    priorUsers:ctx.turns.filter(t=>t==='user').length,priorReplies:ctx.turns.filter(t=>t==='assistant').length,
    historyWires:ctx.history,worldWires:memory,ordered:!!scene?.sourceOrder,goals:[],reasons:[]}
  const reasons=new Set(),owners=new Map()
  if(!result.ordered)reasons.add(scene?'legacyReceipt':'noAssignedCoordinates')
  else{
    const syntax=sentences(scene.syntax,scene.sourceOrder)
    const {original}=syntaxCircuits(syntax)
    assert.equal(original.length,1)
    const {units,origin}=original[0]
    const currentMembers=g.refs(current)
    assert.equal(currentMembers.length,origin.length)
    const unitOf=new Map(units.flatMap((u,i)=>u.map(w=>[w.id,i])))
    for(const [j,id] of currentMembers.entries()){
      assert.equal(g.atom(id),tagged(origin[j].type))
      owners.set(id,unitOf.get(origin[j].id)??-1)
    }
    result.units=units.length
    result.historyOrdered=scene.history.every(h=>!!h.sourceOrder)
    result.joinKinds=original[0].joins.map(j=>j.ellipsis?'ellipsis':'coordination')
    result.forms=units.map(u=>u.filter(w=>w.type==='syntax.clause').map(w=>w.slots.find(t=>t[0]==='form')[2]))
  }
  if(result.masked)reasons.add('maskedAction')
  if(!moves.length)reasons.add('noBoardWrite')
  if(actions.some(a=>a.op!==find&&!writes.has(a.op)))reasons.add('nonLookupSideTask')
  if(result.ordered&&moves.length>1&&moves.length!==result.units)reasons.add(moves.length>result.units?'fewerUnits':'moreUnits')
  function attachment(ptr){
    assert.equal(g.type(ptr),'vm.value')
    const links=g.refs(ptr)
    assert.equal(links.length,1)
    const [id]=links
    let parents=[id]
    if(!owners.has(id)){
      if(g.atom(id)!==tagged('vm.evidence'))return [-1]
      parents=g.refs(id).filter(t=>t!==current)
    }
    return [...new Set(parents.map(k=>owners.get(k)??-1))].sort((a,b)=>a-b)
  }
  function receipt(a){
    const outcome=tagged(a.op===find?'draw.outcome':'draw.result')
    for(let p=a.at+1;p<a.end;p++)if(g.atom(p)===outcome){
      const [by,rev,...objects]=g.refs(p)
      if(by===a.at&&g.type(rev)==='draw.revision'){
        return {status:status.get(g.atom(p,8))??'other',objects}
      }
    }
    return {status:'absent',objects:[]}
  }
  const lookups=[]
  let pending=[]
  let after=-1
  for(const [i,a] of actions.entries()){
    if(a.op!==find&&!writes.has(a.op))continue
    const received=receipt(a)
    const anchors=[]
    const objects=[]
    for(const {role,ptr} of a.args){
      const type=g.type(ptr)
      if(result.ordered&&type==='vm.value'&&ptr>=current&&ptr<first)anchors.push({call:i,role,units:attachment(ptr)})
      if(obj.has(type))objects.push({role,ptr})
      if(ptr>=first)reasons.add('previousCallOutput')
      if(type==='draw.selection')reasons.add('selectionInput')
    }
    if(a.op===find){
      const q={call:i,...received,anchors}
      if(received.status!=='found'||received.objects.length!==1)reasons.add('lookupNotUnique')
      pending.push(q)
      lookups.push(q)
      continue
    }
    if(received.status!=='changed')reasons.add('unconfirmedWrite')
    const dependencies=[]
    for(const {role,ptr} of objects){
      const candidates=pending.filter(l=>l.status==='found'&&l.objects.length===1&&l.objects[0]===ptr)
      if(!candidates.length)reasons.add(lookups.some(l=>l.call<=after&&l.objects.includes(ptr))?
        'sharedPriorLookup':'missingObjectLookup')
      if(candidates.length>1)reasons.add('duplicateObjectLookup')
      dependencies.push({role,ptr,via:candidates.map(l=>l.call)})
    }
    for(const q of pending){
      const consumers=dependencies.filter(d=>d.via.includes(q.call))
      if(!consumers.length)reasons.add('unusedLookup')
      if(consumers.length>1)reasons.add('lookupUsedTwice')
    }
    const goal={edit:i,calls:[...pending.map(q=>q.call),i],dependencies,
      anchors:[...pending.flatMap(q=>q.anchors),...anchors],status:received.status}
    if(moves.length>1&&result.units===moves.length){
      const slot=result.goals.length
      if(!goal.anchors.length)reasons.add('noSourcePointer')
      if(goal.anchors.some(a=>a.units.length!==1))reasons.add('ambiguousSource')
      if(goal.anchors.some(a=>!a.units.includes(slot)))reasons.add('offUnitPointer')
      if(!goal.anchors.some(a=>a.units.length===1&&a.units[0]===slot))reasons.add('noUniqueAnchor')
    }
    result.goals.push(goal)
    pending=[]
    after=i
  }
  if(pending.length)reasons.add('trailingLookup')
  result.lookups=lookups.map(({call,status,objects})=>({call,status,objects}))
  result.reasons=[...reasons]
  // Diagnostic only. Some turns have profile tasks around an intact diagram
  // program. Identify ordered, distinct anchors without assigning those other
  // units to a drawing, discarding them, or turning them into training labels.
  if(result.ordered&&moves.length>1){
    const unitsByGoal=result.goals.map(goal=>{
      const ids=[...new Set(goal.anchors.flatMap(a=>a.units))]
      return ids.length===1&&ids[0]>=0?ids[0]:null
    })
    const sideTasks=actions.flatMap(({op},i)=>op===find||writes.has(op)?[]:[i])
    const firstGoal=result.goals[0].calls[0],lastGoal=result.goals.at(-1).edit
    const intact=sideTasks.every(i=>i<firstGoal||i>lastGoal)
    const increasing=unitsByGoal.every((k,i)=>k!==null&&(!i||k>unitsByGoal[i-1]))
    const cleanDeps=!result.reasons.some(k=>!['fewerUnits','moreUnits','nonLookupSideTask',
      'offUnitPointer','ambiguousSource','noUniqueAnchor','noSourcePointer'].includes(k))
    result.evidence={unitsByGoal,sideTasks,intact,increasing,cleanDeps,
      profileOnly:sideTasks.length>0&&sideTasks.every(i=>actions[i].op.startsWith('tool.profile-'))}
  }
  assert.equal(result.goals.length,moves.length)
  const exact=result.reasons.length===0
  result.label=!exact?'ineligible':moves.length>1?'split':result.units>1?'keep':'alreadySingle'
  if(result.label==='split'||result.label==='keep'){
    const indices=result.goals.flatMap(g=>g.calls)
    assert.equal(indices.length,actions.length)
    assert(indices.every((j,k)=>j===k))
  }
  return result
}

function stats(){
  return {rows:0,complete:0,masked:0,withHistory:0,ordered:0,edits:{},keptEdits:{},orderedEdits:{},labels:{},reasons:{},
    multi:{rows:0,complete:0,withHistory:0,ordered:0,orderedWithHistory:0,bothSpeakers:0,
      sameCount:0,sameCountWithHistory:0,editsToUnits:{},lookupDependencies:0,matchedDependencies:0,
      unavailable:{lookupDependencies:0,matchedDependencies:0,reasons:{}},matchingReasons:{},
      eligibility:{},reasons:{},labels:{},sequences:{},orderedHistory:{rows:0,bothSpeakers:0,sameCount:0,
        sameCountReasons:{},units:{},profileOnly:0,anchored:0,intactWithProfile:0,sidePrograms:{}}},
    strict:{split:{rows:0,history:0,priorPair:0,cuts:0},keep:{rows:0,history:0,priorPair:0,cuts:0}}}
}
function record(t,r){
  const history=r.priorUsers+r.priorReplies>0
  t.rows++
  t.complete+=!r.masked
  t.masked+=r.masked
  t.withHistory+=history
  t.ordered+=r.ordered
  add(t.edits,r.edits)
  add(t.keptEdits,r.keptEdits)
  if(r.ordered)add(t.orderedEdits,r.edits)
  add(t.labels,r.label)
  for(const why of r.reasons)add(t.reasons,why)
  if(t.strict[r.label]){
    const bucket=t.strict[r.label]
    bucket.rows++
    bucket.history+=history
    bucket.priorPair+=r.priorUsers>0&&r.priorReplies>0
    bucket.cuts+=r.units-1
  }
  if(r.edits<2)return
  const m=t.multi
  m.rows++
  m.complete+=!r.masked
  m.withHistory+=history
  m.ordered+=r.ordered
  m.orderedWithHistory+=r.ordered&&history
  m.bothSpeakers+=r.ordered&&r.priorUsers>0&&r.priorReplies>0
  if(r.ordered&&history){
    const h=m.orderedHistory
    h.rows++
    h.bothSpeakers+=r.priorUsers>0&&r.priorReplies>0
    if(r.edits===r.units){
      h.sameCount++
      for(const why of r.reasons)add(h.sameCountReasons,why)
    }
    const {profileOnly,increasing,intact,cleanDeps,sideTasks}=r.evidence
    h.profileOnly+=profileOnly
    h.anchored+=increasing
    h.intactWithProfile+=profileOnly&&intact&&increasing&&cleanDeps
    add(h.units,r.edits+'→'+r.units)
    add(h.sidePrograms,sideTasks.map(i=>r.operations[i]).join(' ')||'none')
  }
  m.sameCount+=r.edits===r.units
  m.sameCountWithHistory+=r.edits===r.units&&history
  add(m.editsToUnits,r.edits+'→'+(r.units??'unavailable'))
  add(m.labels,r.label)
  for(const why of r.reasons){
    add(m.reasons,why)
    if(!r.ordered)add(m.unavailable.reasons,why)
    if(r.edits===r.units)add(m.matchingReasons,why)
  }
  add(m.eligibility,r.reasons[0]??'strict')
  add(m.sequences,r.operations.filter(k=>writes.has(k)).map(k=>k.slice('tool.draw-'.length)).join(' '))
  for(const goal of r.goals)for(const d of goal.dependencies){
    const deps=r.ordered?m:m.unavailable
    deps.lookupDependencies++
    deps.matchedDependencies+=d.via.length===1
  }
}
function cohort(key,info){
  if(info.zone)return 'zone-'+info.zone
  if(!info.accepted)return 'earlier'
  const name=basename(info.original)
  if(name.startsWith('lookup41-'))return name.split('-').slice(0,2).join('-')
  return name.split('-')[0]
}
function lines(file,hash){
  const text=bytes(file,hash).toString().trimEnd()
  return text?text.split('\n'):[]
}

function inspect(key,info,targets){
  const dir=join(runs,key)
  const meta=json(join(dir,'input4.json'))
  const {menu}=meta
  const proof=trained.coverage[key]
  assert.equal(meta.trace,info.trace)
  assert.equal(proof.trace,info.trace)
  assert.equal(proof.rows,info.rows)
  assert.equal(menu.constants,catalog)
  assert.equal(menu.dataset,trained.params.menu)
  const traces=lines(join(dir,'input4.jsonl'),info.trace)
  assert.equal(traces.length,info.rows)
  if(!info.rows)return
  const scenes=info.accepted?lines(join(runs,basename(key),'scene.jsonl'),info.accepted):null
  if(scenes){
    assert.equal(scenes.length,traces.length)
    assert.equal(meta.accepted,info.accepted)
    assert.equal(proof.data,info.accepted)
  }
  if(info.weights){
    const weight=bytes(join(lineage,info.weightFile),info.weights)
    assert.equal(weight.length,4*info.rows)
    for(let j=0;j<weight.length;j+=4)assert(weight.readFloatLE(j)>0)
  }
  const arrays=npz(bytes(join(dir,'input4.npz'),info.packed))
  const {gold,lens,mask,mem}=arrays
  assert.equal(lens.length,info.rows)
  assert.equal(gold.length,7*proof.decisions)
  const ops={}
  let p=0,base=0,masked=0
  for(const [index,line] of traces.entries()){
    const trace=JSON.parse(line),scene=scenes?JSON.parse(scenes[index]):null
    const actions=[]
    const first=gold[p+1]+catalog
    let stopped=false
    while(p<gold.length&&gold[p]===index){
      const step=gold[p+1],operation=gold[p+2],keep=!mask||mask[p/7]>0
      const op=menu.ops[operation]??'STOP'
      assert(!stopped)
      if(keep)add(ops,op)
      else masked++
      if(!operation){
        assert(keep)
        stopped=true
      }else{
        const args=menu.slots[operation].map((role,j)=>({role,ptr:gold[p+3+j]}))
        assert(args.every(t=>t.ptr>=0&&t.ptr<catalog+step))
        actions.push({op,args,keep,at:step+catalog+1,end:gold[p+8]+catalog})
      }
      p+=7
    }
    assert(stopped)
    if(scene){
      assert.equal(scene.split,'train')
      assert.equal(scene.id,trace.id)
      assert.equal(scene.parent,trace.parent)
      assert.equal(scene.history.length,trace.turns)
      assert.equal(digest(scene.calls),trace.labels)
      assert.equal(digest(scene.syntax),trace.input)
      const past=scene.history.at(-1)
      if(past)assert.deepEqual(past.after,scene.scene)
      // fit31 hashes the executed state, whose property order may vary from a
      // logically identical scene serialized by the upstream training author.
      assert.equal(past?.afterDigest??digest(scene.scene),trace.before)
      if(scene.afterDigest)assert.equal(scene.afterDigest,trace.after)
      assert.equal(scene.calls.length,actions.length)
      assert(scene.calls.every((c,i)=>c.type===actions[i].op))
    }
    const annotation=program(graph(arrays,base),actions,first,Number(mem[index]),trace,scene)
    for(const t of targets)record(t,annotation)
    if(records)console.log(JSON.stringify({source:key,index,id:trace.id??null,parent:trace.parent??null,...annotation}))
    base+=lens[index]
  }
  assert.equal(base,arrays.wire.length)
  assert.equal(p,gold.length)
  assert.equal(masked,proof.masked)
  assert.deepEqual(ops,proof.operations)
}

const total=stats(),sources={},groups={}
for(const [key,entry] of Object.entries(schedule.sources)){
  if(source&&key!==source)continue
  const counts=stats()
  const bucket=groups[cohort(key,entry)]??=stats()
  inspect(key,entry,[total,counts,bucket])
  sources[key]=counts
}
if(!source)assert.equal(total.rows,schedule.rows)
if(!records)console.log(JSON.stringify({stage:schedule.stage,schedule:trained.params.relabel,archive:archive.archive,
  projection:sha(bytes(join(root,'models/common/circuits.mjs'))),
  notes:[
    'Counts are per assigned row before sampling weights. Every assignment retains its STOP label.',
    'Complete requires every operation unmasked. Edits count board writes in the original gold trace.',
    'Ordered requires a pinned scene and current source coordinates. Earlier programs retain receipts but are ineligible for boundary labels.',
    'Split candidates have one confirmed edit per unit, in order, with no other tasks or unbound lookups.',
    'Each edit needs an exclusive current source pointer and all its literal evidence must stay in that unit.',
    'Keep candidates have multiple projected units but one confirmed edit and its exact dependency closure.',
    'Already-single rows have no candidate cut. Lookup-only turns are not negative supervision.',
    'Reasons can overlap. Eligibility gives the first reason only. PreviousCallOutput excludes prior-step dependency.',
    'OrderedHistory includes a separate count for intact anchored drawings surrounded by profile tasks.',
    'These are candidate labels only. Re-execute through the actual model-independent training executor before fitting.',
    'Do not route by these labels at inference. The order74 packs are already seen training examples.'
  ],total,groups,sources},null,2))

