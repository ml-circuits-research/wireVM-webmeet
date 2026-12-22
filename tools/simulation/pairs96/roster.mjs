// Freeze an author roster before dispatch. The draft and its dry assignment
// stay immutable. Only the independent design cell survives a family holdout.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {parseArgs} from 'node:util'
import {file,digest,rng,shuffled} from '../backward31/core.mjs'
import {schedule,columns,coverage} from './enumerate.mjs'
import {situation,themes} from './world.mjs'
import {checksum,sources,witnessHost,verifyPair} from './verify.mjs'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const lineage=join(root,'tests/lineage/simulation')
const control='919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46'
const bytes=p=>readFileSync(p)
const read=p=>JSON.parse(bytes(p))
const line=x=>JSON.stringify(x)+'\n'
const jsonl=rows=>rows.map(line).join('')
const counts=values=>values.reduce((q,v)=>{q[v]=(q[v]??0)+1;return q},{})

export function inherited(){
  const schedules={},packs={},reserved=new Set(),seen=new Set()
  function include(list){
    for(const owner of list??[]){assert.equal(typeof owner,'string');reserved.add(owner)}
  }
  function visit(name,expected){
    const data=bytes(join(lineage,name,'schedule.json'))
    assert.equal(checksum(data),expected,name)
    if(schedules[name])return
    schedules[name]=expected
    const record=JSON.parse(data)
    include(record.excludedParents)
    include(record.blend?.split?.developmentParents)
    if(record.prior)visit(record.parent,record.prior)
    if(record.previousSelection)visit('compose71',record.previousSelection)
    for(const [key,entry] of Object.entries(record.sources)){
      const path=join(root,'runs',key,'overlap.json')
      seen.add(key)
      if(!existsSync(path)){assert(!entry.overlap);continue}
      const raw=bytes(path),hash=checksum(raw)
      if(entry.overlap)assert.equal(hash,entry.overlap,key)
      if(packs[key])assert.equal(hash,packs[key],key)
      packs[key]=hash
      include(JSON.parse(raw).excludeParents)
    }
  }
  visit('blend86',control)
  const split=bytes(join(lineage,'find39/split.json'))
  include(JSON.parse(split).development)
  return {schedules,find39:checksum(split),packs,withoutPackLock:[...seen].filter(k=>!packs[k]).sort(),
    excludedParents:[...reserved].sort()}
}

export function replacement(item){
  // Retain the factor row and sample round. Do not reuse the blocked pair ID.
  return {...item,pair:'contrasts96-'+digest([item.cell.id,item.round,item.pair]).slice(0,20)}
}

export function trainingThemes(pool,excluded,usage,pair){
  const options=pool.map((t,i)=>i).filter(i=>pool[i].split==='train'&&!excluded.has(pool[i].family))
  assert(options.length,'No inherited training families')
  const n=i=>usage.get(pool[i].family)??0
  return shuffled(options,rng(['contrasts96',pair])).sort((i,j)=>n(i)-n(j))
}

function draftFiles(source){
  const get=k=>bytes(join(source,k))
  const meta=JSON.parse(get('manifest.json'))
  assert.equal(meta.stage,'pairs96')
  for(const [name,token] of Object.entries(meta.files))assert.equal(checksum(get(name)),token,name)
  assert.deepEqual(meta.sources,sources())
  const readLines=k=>{
    const text=(k.endsWith('.gz')?gunzipSync(get(k)):get(k)).toString()
    assert(text.endsWith('\n'))
    return text.slice(0,-1).split('\n')
  }
  const plans=readLines('plans.jsonl.gz'),tasks=readLines('tasks.jsonl')
  const choices=readLines('choices.jsonl.gz').map(JSON.parse)
  assert.equal(plans.length,2*tasks.length)
  assert.equal(tasks.length,choices.length)
  assert.equal(JSON.parse(get('allocation.json')).sha256,digest(plans.join('\n')+'\n'))
  const record={manifest:checksum(get('manifest.json')),files:meta.files,options:meta.options,
    dryAssignment:Object.fromEntries(['assignments.jsonl','order.jsonl'].map(k=>[k,checksum(get(k))]))}
  return {record,plans,tasks,choices,meta}
}

function membership(excluded){
  const ids=new Set(),keys=new Set(),programs=new Set(),worlds=new Set(),drafts=new Set(),usage=new Map()
  function admit({plans,task}){
    const [edit,remark]=plans
    assert.equal(edit.kind,'edit')
    assert.equal(remark.kind,'remark')
    assert.deepEqual(task.ids,plans.map(p=>p.id))
    assert.deepEqual(task.keys,plans.map(p=>p.key))
    assert.equal(task.ids[0],remark.twin)
    assert.equal(task.ids[1],edit.twin)
    assert(!excluded.has(task.family))
    const state=digest([edit.scene,edit.focus]),empty=!edit.scene.objects.length
    if(empty){
      assert.equal(task.goal.action,'node')
      assert(!drafts.has(task.goal.value),'Repeated draft name')
    }else assert(!worlds.has(state),'Repeated board')
    for(const p of plans){
      assert.equal(p.family,task.family)
      assert.equal(p.pair,task.pair)
      assert.equal(p.cell,task.cell)
      assert.equal(p.split,'train')
      assert.equal(p.focus,edit.focus)
      assert.deepEqual(p.scene,edit.scene)
      assert.deepEqual(p.goal,task.goal)
      assert.deepEqual(p.guide,task.guide)
      assert(!keys.has(p.key)&&!ids.has(p.id))
      assert.equal(p.program,digest([p.scene,p.focus,p.trail.map(t=>t.calls)]))
      if(!empty||p.kind==='edit')assert(!programs.has(p.program),'Repeated typed situation')
    }
    for(const p of plans){keys.add(p.key);ids.add(p.id);programs.add(p.program)}
    worlds.add(state)
    if(empty)drafts.add(task.goal.value)
    usage.set(task.family,(usage.get(task.family)??0)+1)
  }
  return {admit,usage,summary:()=>({fullMeanings:keys.size,stateAndCalls:programs.size,
    initialWorlds:worlds.size,emptyDrafts:drafts.size,sharedEmptyAcknowledgements:keys.size-programs.size})}
}

function build(runtime,original,design,pool,excluded,check){
  assert.equal(design.pairs,original.choices.length)
  const {admit,usage,summary}=membership(excluded)
  const cases=[],held=[],attempts=[]
  for(const [i,item] of design.selection.entries()){
    const choice=original.choices[i]
    assert.equal(choice.index,i)
    assert.equal(choice.cell,item.cell.id)
    assert.equal(choice.pair,item.pair)
    assert.equal(pool[choice.theme].family,choice.family)
    if(excluded.has(choice.family)){
      // Never dispatch, copy or derive a new scene from a withheld draft.
      // The audit needs only its source positions, IDs and raw hashes.
      held.push({index:i,cell:item.cell.id,family:choice.family,pair:item.pair,
        sourceRows:[2*i,2*i+1],taskHash:digest(original.tasks[i]+'\n'),
        planHashes:[0,1].map(k=>digest(original.plans[2*i+k]+'\n')),reason:'inherited development family'})
      continue
    }
    const payload={plans:original.plans.slice(2*i,2*i+2).map(JSON.parse),task:JSON.parse(original.tasks[i])}
    assert.equal(payload.task.family,choice.family)
    assert.equal(payload.task.pair,item.pair)
    assert.equal(payload.task.cell,item.cell.id)
    if(check){
      const draft=situation(item,pool[choice.theme],choice.attempt)
      assert.deepEqual(verifyPair(runtime,draft),payload)
    }
    admit(payload)
    cases[i]={...payload,choice}
  }
  for(const removed of held){
    const i=removed.index
    const item=replacement(design.selection[i])
    const options=trainingThemes(pool,excluded,usage,item.pair)
    for(const [attempt,theme] of options.entries()){
      let draft
      try{
        draft=situation(item,pool[theme],attempt)
        const fresh=verifyPair(runtime,draft)
        const {pair,cell,family}=fresh.task
        assert.equal(cell,removed.cell)
        assert.notEqual(pair,removed.pair)
        const choice={index:i,pair,cell,family,round:item.round,split:'train',theme,attempt,seed:draft.seed,
          state:digest([draft.common.scene,draft.common.focus]),programs:fresh.plans.map(p=>p.program)}
        admit(fresh)
        cases[i]={...fresh,choice}
        removed.replacement={pair,family,ids:fresh.task.ids,keys:fresh.task.keys}
        break
      }catch(error){
        attempts.push({index:i,cell:removed.cell,theme,attempt,family:pool[theme].family,
          pair:item.pair,draft,reason:error.message})
      }
    }
    assert(cases[i],'No training witness for '+removed.cell)
  }
  const tasks=cases.map(c=>c.task),plans=cases.flatMap(c=>c.plans),choices=cases.map(c=>c.choice)
  assert.equal(plans.length,original.plans.length)
  assert.equal(new Set(plans.map(p=>p.id)).size,plans.length)
  assert.equal(new Set(plans.map(p=>p.key)).size,plans.length)
  const changed=new Set(held.map(r=>r.index))
  for(const [i,t] of tasks.entries())if(!changed.has(i)){
    assert.equal(JSON.stringify(t),original.tasks[i])
    for(const k of [0,1])assert.equal(JSON.stringify(plans[2*i+k]),original.plans[2*i+k])
  }
  return {tasks,plans,choices,attempts,held,unique:summary()}
}

export async function roster(check=false){
  assert(!process.env.WEBMEET_SUPPLEMENT)
  const source=file('../pairs96'),out=file('../contrasts96')
  const locks=inherited()
  const excluded=new Set(locks.excludedParents)
  const original=draftFiles(source)
  const {pool,sources:labels}=themes()
  assert.deepEqual(labels,original.meta.themes)
  const design=schedule(original.record.options)
  const result=await witnessHost(runtime=>build(runtime,original,design,pool,excluded,check))
  const {tasks,plans,choices,attempts,held,unique}=result
  const summary={pairs:tasks.length,packets:plans.length/100,eligible:design.eligible,unique,
    replacements:held.length,unchanged:tasks.length-held.length,enumerated:design.universeRows.length,
    factors:Object.fromEntries(columns.map(k=>[k,counts(design.selection.map(item=>item.cell[k]))])),
    families:counts(tasks.map(t=>t.family)),labels:new Set(tasks.flatMap(t=>t.board.nodes.map(a=>a[0]))).size,
    leftRanks:counts(tasks.flatMap(t=>t.goal.references.filter(r=>r.mode==='left').map(r=>r.rankLeft))),
    rightRanks:counts(tasks.flatMap(t=>t.goal.references.filter(r=>r.mode==='right').map(r=>r.rankRight))),
    values:counts(tasks.flatMap(t=>t.goal.value?[t.goal.action+'/'+t.goal.value]:[])),
    styles:counts(tasks.map(t=>t.guide.remark)),frames:counts(tasks.map(t=>t.guide.frame))}
  assert.deepEqual(summary.factors,original.meta.summary.factors)
  assert(summary.packets%1===0)
  const occurrences=counts(tasks.map(t=>t.cell))
  const hits=design.universeRows.filter(c=>!c.unavailable.length).map(c=>occurrences[c.id]??0)
  summary.uncovered=hits.filter(n=>!n).length
  summary.perEligibleCell=[Math.min(...hits),Math.max(...hits)]
  assert.equal(summary.uncovered,0)
  assert.deepEqual(locks,inherited())
  assert.deepEqual(sources(),original.meta.sources)
  const files={}
  if(!check)mkdirSync(out,{recursive:true})
  const save=(name,data)=>{
    const path=join(out,name)
    files[name]=checksum(data)
    if(check||existsSync(path))assert.equal(checksum(bytes(path)),files[name],name)
    else writeFileSync(path,data,{flag:'wx'})
  }
  const body=jsonl(plans)
  save('plans.jsonl.gz',gzipSync(body))
  save('tasks.jsonl',jsonl(tasks))
  save('attempts.jsonl.gz',gzipSync(jsonl(attempts)))
  save('choices.jsonl.gz',gzipSync(jsonl(choices)))
  save('coverage.tsv',coverage(design,tasks,attempts))
  save('roster.json',JSON.stringify({source:original.record,locks,held,zeroBasedRows:true,
    replacementMethod:'Only the independent design cell carries over. Use a fresh pair ID and the least used eligible theme.',
    attempts:'Only fresh attempted witnesses are counted here. Original attempts remain pinned in the source.'},null,2)+'\n')
  save('allocation.json',line({count:plans.length,sha256:digest(body),tasks:digest(tasks),fixed:0,
    attempts:attempts.length,pairs:tasks.length,packets:plans.length/100,unique,roster:files['roster.json']}))
  const manifest={...original.meta,stage:'contrasts96',files,summary,rosterCode:checksum(bytes(new URL(import.meta.url))),
    family:'Family exclusions inherited before dispatch. Original draft preserved separately.'}
  save('manifest.json',JSON.stringify(manifest,null,2)+'\n')
  console.log({check,plans:plans.length,packets:summary.packets,replaced:held.length,uncovered:summary.uncovered,
    withheld:[...new Set(held.map(h=>h.family))],roster:files['roster.json'],sha256:digest(body)})
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {values}=parseArgs({options:{check:{type:'boolean',default:false}}})
  await roster(values.check)
}
