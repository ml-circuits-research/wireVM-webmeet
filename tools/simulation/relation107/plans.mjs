// Read-only shape census. All source labels predate the writers. This
// program cannot see their messages, a user request or benchmark goals.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
import {Readable} from 'node:stream'
import {createGunzip,gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {data,digest,hash,json,lineage,read} from './source.mjs'

const literal=s=>'literal.'+handle(s)
const node='tool.draw-node',arrow='tool.draw-arrow',find='tool.draw-find'
const fold=family=>parseInt(hash(family).slice(0,8),16)%5?'train':'development'
export const increment=(target,key,n=1)=>target[key]=(target[key]??0)+n
export const add=(counts,stats)=>Object.entries(stats).forEach(([k,v])=>increment(counts,k,v))

// Contract only the final consecutive creations in a single relation.
// Never move an introduction to another goal or hoist a later property edit.
// Every removed find already has a unique, authenticated endpoint in the
// old teacher. The new lookup is checked independently on the old snapshot.
function group(goal,intents,expected){
  const before=intents.flatMap(i=>i.calls)
  const {kind}=goal
  const base={kind,before,effect:expected.effect,focus:expected.focus}
  if(kind!=='relation'){
    assert(!before.some(c=>c.type===arrow||c.type===find))
    return {...base,keep:before,after:before}
  }
  const last=intents.at(-1),direct=before.at(-1)
  assert.equal(direct.type,arrow)
  assert.deepEqual(last.calls.slice(0,-1),last.hints.map(h=>({type:find,args:{query:literal(h.phrase)}})))
  const head=before.slice(0,-last.calls.length)
  assert(head.every(c=>c.type===node||c.type==='tool.draw-set'))
  assert.deepEqual(head.filter(c=>c.type===node).map(c=>c.args.name),goal.create.map(literal))
  const cut=head.findLastIndex(c=>c.type!==node)+1
  const keep=head.slice(0,cut),tail=head.slice(cut)
  const fresh=tail.map(c=>c.args.name)
  const args={},forms={}
  for(const k of ['from','to']){
    const id=direct.args[k],name=literal(goal[k])
    const proof=last.hints.filter(h=>h.phrase===goal[k])
    if(fresh.includes(name)){
      assert.equal(proof.length,0)
      args[k]='new.'+name
      forms[k]='new'
    }else if(proof.length){
      assert.equal(proof.length,1)
      assert.deepEqual(proof[0].objects,[id])
      assert.equal(proof[0].status,'found')
      args[k]=name
      forms[k]='lookup'
    }else{
      args[k]=id
      forms[k]='handle'
    }
  }
  assert.equal(Object.values(forms).filter(v=>v==='new').length,fresh.length)
  assert.equal(Object.values(forms).filter(v=>v==='lookup').length,last.hints.length)
  const after=[...keep,{type:arrow,args}]
  assert.equal(before.length-after.length,fresh.length+last.hints.length)
  return {...base,keep,after,fresh,forms,lookups:last.hints.length}
}

export function describe(p,parts=false){
  const {goals,steps}=p
  assert.equal(goals.length,steps.length)
  const [whole]=p.trail
  let i=0
  const groups=goals.map((g,j)=>{
    const size=steps[j].intents.length
    const intents=parts?steps[j].intents:whole.intents.slice(i,i+size)
    i+=size
    return group(g,intents,steps[j])
  })
  assert.equal(i,whole.intents.length)
  assert.deepEqual(groups.flatMap(g=>g.before),parts?steps.flatMap(s=>s.calls):whole.calls)
  assert.equal(whole.effect,groups.at(-1).effect)
  assert.equal(whole.focus,groups.at(-1).focus)
  return groups
}

export function structural(groups){
  const old=groups.flatMap(g=>g.before),proposed=groups.flatMap(g=>g.after)
  const relations=groups.filter(g=>g.kind==='relation')
  const introductions=groups.filter(g=>g.kind==='introduce')
  const count=(calls,type)=>calls.filter(c=>c.type===type).length
  const args=calls=>calls.reduce((n,c)=>n+Object.keys(c.args).length,0)
  const removed=relations.reduce((n,g)=>n+g.fresh.length,0)
  const links=relations.length,detached=count(proposed,node)
  const all=links>0&&proposed.length===links
  const result={rows:1,goals:groups.length,links,
    fullLinkGoals:relations.filter(g=>!g.keep.length).length,
    relationOnlyRows:Number(all),relationOnlyWithNew:Number(all&&removed>0),
    rowsWithNew:Number(removed>0),compactRows:Number(old.length>proposed.length),
    controls:count(old,'tool.dialog-reply'),oldSteps:old.length+1,newSteps:proposed.length+1,
    oldArguments:args(old),newArguments:args(proposed),oldNodes:count(old,node),
    oldLookups:count(old,find),foldedNodes:removed,separateNodes:detached,
    groupedNodes:count(introductions.flatMap(g=>g.before),node),
    retainedForStyle:count(relations.flatMap(g=>g.keep),node),
    withTwoNew:relations.filter(g=>g.fresh.length===2).length,
    withOneNew:relations.filter(g=>g.fresh.length===1).length,
    withNoneNew:relations.filter(g=>!g.fresh.length).length}
  assert.equal(detached,result.groupedNodes+result.retainedForStyle)
  assert.equal(removed+detached,result.oldNodes)
  assert.equal(result.oldSteps-result.newSteps,removed+result.oldLookups)
  assert.equal(result.oldArguments-result.newArguments,removed+result.oldLookups)
  return result
}

export function registry(){
  const source=json(data+'manifest.json')
  const collection=json(lineage+'paths100/collection.json')
  assert.equal(hash(read(data+'manifest.json')),'1bf243c37e496de2c66fd6e0359cbaaa36bae9e026974ffda427a1add70a8a31')
  assert.equal(collection.sourceFiles['manifest.json'],hash(read(data+'manifest.json')))
  assert(source.forced&&collection.forced&&!source.policyInference&&!collection.policyInference)
  const lock=read('runs/paths100/ledger.jsonl.gz')
  assert.equal(collection.outputs['paths100/ledger.jsonl.gz'],hash(lock))
  const ledger=gunzipSync(lock).toString().trimEnd().split('\n').map(JSON.parse)
  const bytes=read(data+'plans.jsonl.gz')
  assert.equal(hash(bytes),source.files['plans.jsonl.gz'])
  const provenance={manifest:collection.sourceFiles['manifest.json'],plans:collection.plans,
    ledger:hash(lock),collection:hash(read(lineage+'paths100/collection.json')),
    parser:hash(read('tools/simulation/relation107/plans.mjs'))}
  async function *plans(){
    let i=0
    const raw=createHash('sha256')
    const stream=Readable.from([bytes]).pipe(createGunzip())
    stream.on('data',b=>raw.update(b))
    for await(const line of createInterface({input:stream})){
      const p=JSON.parse(line),entry=ledger[i]
      assert.equal(p.id,'paths100-'+String(i).padStart(5,'0'))
      assert.equal(entry.id,p.id)
      assert.equal(entry.parent,p.family)
      assert.equal(entry.fold,fold(p.family))
      assert.equal(entry.program,p.program)
      assert.equal(digest([p.scene,p.focus,[p.trail[0].calls]]),p.program)
      assert.equal(p.trail[0].proof.targets.at(-1)[1],0)
      i++
      yield {p,entry}
    }
    assert.equal(raw.digest('hex'),collection.plans)
    assert.equal(i,ledger.length)
    assert.equal(i,10000)
  }
  return {plans,provenance,collection,source}
}

async function count(){
  const {plans,provenance,collection,source}=registry()
  const counts={},signatures={}
  function include(label,groups,stats){
    add(counts[label]??={},stats)
    for(const g of groups)if(g.forms)increment(signatures[label]??={},g.forms.from+'/'+g.forms.to)
  }
  for await(const {p,entry} of plans()){
    const groups=describe(p)
    const stats=structural(groups)
    for(const tag of new Set(['all',p.context.kind,p.context.layout]))include('plans/'+tag,groups,stats)
    if(entry.quarantine||entry.fold!=='train')continue
    if(entry.verified.whole){
      include('train/whole',groups,stats)
      include('train/whole/'+p.context.kind,groups,stats)
    }
    if(entry.verified.pieces&&p.goals.length>1){
      for(const g of describe(p,true))include('train/steps',[g],structural([g]))
    }
  }
  const all=counts['plans/all']
  assert.equal(all.oldSteps,source.summary.whole.decisions)
  assert.equal(all.links,source.summary.whole.operations[arrow])
  assert.equal(counts['train/whole'].rows,collection.counts.train.whole)
  assert.equal(counts['train/steps'].rows,collection.counts.train.pieceRows)
  console.log(JSON.stringify({study:'relation107',provenance,
    scope:'Pre-assigned shapes only. Train counts use admitted paths100 rows before native alias validation.',
    counts,signatures},null,2))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await count()
