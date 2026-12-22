// Offline paired labels. No reader, writer, fitted weights or benchmark text.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {gzipSync} from 'node:zlib'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {schedule,coverage,columns} from './enumerate.mjs'
import {situation,themes} from './world.mjs'
import {checksum,sources,witnessHost,verifyPair} from './verify.mjs'

const line=x=>JSON.stringify(x)+'\n'
const lines=rows=>rows.map(line).join('')
const add=(counts,k)=>{counts[k]=(counts[k]??0)+1}
const counts=values=>values.reduce((q,v)=>{add(q,v);return q},{})

export function build(runtime,design,pool,failures){
  const plans=[],tasks=[],choices=[]
  const keys=new Set(),programs=new Set(),states=new Set(),drafts=new Set()
  const owners=shuffled(pool.map((_,i)=>i),rng(['pairs96/theme',design.seed]))
  for(const [index,item] of design.selection.entries()){
    // Rotate through every theme before reusing the first one. If a witness
    // fails, retain the failure and try the same cell on a different theme.
    for(let attempt=0;attempt<owners.length;attempt++){
      const theme=owners[(index+attempt)%owners.length]
      let draft
      try{
        draft=situation(item,pool[theme],attempt)
        const {scene,focus,goal}=draft.common
        const state=digest([scene,focus])
        const empty=scene.objects.length===0
        if(empty)assert(!drafts.has(goal.value),'Repeated empty-board draft label')
        else assert(!states.has(state),'Repeated initial world')
        const pair=verifyPair(runtime,draft)
        for(const p of pair.plans){
          assert(!keys.has(p.key),'Repeated full meaning')
          if(!(empty&&p.kind==='remark'))assert(!programs.has(p.program),'Repeated program in the same world')
        }
        if(empty)drafts.add(goal.value)
        states.add(state)
        for(const p of pair.plans){
          keys.add(p.key)
          programs.add(p.program)
          plans.push(p)
        }
        tasks.push(pair.task)
        choices.push({index,pair:item.pair,cell:item.cell.id,round:item.round,split:item.split,
          family:pool[theme].family,theme,attempt,seed:draft.seed,state,programs:pair.plans.map(p=>p.program)})
        break
      }catch(error){
        failures.push({index,pair:item.pair,cell:item.cell.id,round:item.round,theme,attempt,
          family:pool[theme].family,seed:digest([item.pair,pool[theme].family,attempt]),
          draft,reason:error.message,stack:error.stack?.split('\n').slice(0,6)})
        if(attempt===0&&failures.length===1)console.warn('First retained failure',item.cell.id,error.message)
      }
    }
    assert.equal(tasks.length,index+1,'All training themes failed for '+item.cell.id)
    if(tasks.length%250===0)console.log('Verified pairs',tasks.length,'of',design.pairs,'retries',failures.length)
  }
  assert.equal(plans.length,design.pairs*2)
  assert.equal(new Set(plans.map(p=>p.id)).size,plans.length)
  assert.equal(keys.size,plans.length)
  assert.equal(plans.length-programs.size,Math.max(0,drafts.size-1))
  assert.equal(states.size,design.pairs-Math.max(0,drafts.size-1))
  return {plans,tasks,choices,unique:{fullMeanings:keys.size,stateAndCalls:programs.size,
    initialWorlds:states.size,emptyDrafts:drafts.size,sharedEmptyAcknowledgements:plans.length-programs.size}}
}

export async function generate(out,options){
  const design=schedule(options)
  const code=sources()
  const {pool,sources:themeSources}=themes()
  const attempts=[]
  mkdirSync(out,{recursive:true})
  const files={}
  const save=(name,bytes)=>{
    const path=join(out,name)
    files[name]=checksum(bytes)
    if(existsSync(path))assert.equal(checksum(readFileSync(path)),files[name],path)
    else writeFileSync(path,bytes,{flag:'wx'})
  }
  const compressed=(name,rows)=>save(name+'.jsonl.gz',gzipSync(lines(rows)))
  console.log('Pairs',design.pairs,'eligible cells',design.eligible,'all cells',design.universeRows.length)
  let result
  try{result=await witnessHost(runtime=>build(runtime,design,pool,attempts))}
  catch(error){
    const key=digest([code,options,attempts.length])
    compressed('failed-'+key,attempts)
    throw error
  }
  assert.deepEqual(code,sources())
  const {plans,tasks,choices,unique}=result
  const body=lines(plans)
  const totals=counts(tasks.map(t=>t.cell))
  const hits=design.universeRows.filter(c=>!c.unavailable.length).map(c=>totals[c.id]??0)
  assert(Math.max(...hits)-Math.min(...hits)<=1)
  const factors=Object.fromEntries(columns.map(k=>[k,counts(design.selection.map(item=>item.cell[k]))]))
  const summary={pairs:tasks.length,packets:plans.length/100,eligible:design.eligible,
    enumerated:design.universeRows.length,uncovered:hits.filter(n=>n===0).length,
    perEligibleCell:[Math.min(...hits),Math.max(...hits)],factors,unique,
    families:counts(tasks.map(t=>t.family)),labels:new Set(tasks.flatMap(t=>t.board.nodes.map(a=>a[0]))).size,
    leftRanks:counts(tasks.flatMap(t=>t.goal.references.filter(r=>r.mode==='left').map(r=>r.rankLeft))),
    rightRanks:counts(tasks.flatMap(t=>t.goal.references.filter(r=>r.mode==='right').map(r=>r.rankRight))),
    values:counts(tasks.flatMap(t=>t.goal.value?[t.goal.action+'/'+t.goal.value]:[])),
    styles:counts(tasks.map(t=>t.guide.remark)),frames:counts(tasks.map(t=>t.guide.frame))}
  save('plans.jsonl.gz',gzipSync(body))
  save('tasks.jsonl',lines(tasks))
  compressed('attempts',attempts)
  compressed('choices',choices)
  save('coverage.tsv',coverage(design,tasks,attempts))
  save('allocation.json',line({count:plans.length,sha256:digest(body),tasks:digest(tasks),fixed:0,
    attempts:attempts.length,pairs:tasks.length,packets:plans.length/100,unique}))
  const manifest={options,sources:code,themes:themeSources,files,summary,
    stage:'pairs96',split:'train',verification:'Typed executor controls only. No model inference.',
    family:'Training theme assigned before both wording variants. No new evaluation split.',
    sampling:'Seeded equal cycles over every eligible cell, then shuffled remainder to fill 50 pairs per packet.',
    scope:'Single changes and no-write remarks on nodes. Empty boards only permit creation. Two distinct endpoints cannot both be the current selection.',
    caveats:['Frame, remark style and exact spans are author instructions, not observed language.',
      'No lexical alignment, human judgment or policy result has been measured.',
      'Typed predecessor and continuation are read-only diagnostics outside the training trail.',
      'The same empty-board acknowledgement can refer to different unique draft names.']}
  save('manifest.json',JSON.stringify(manifest,null,2)+'\n')
  console.log({count:plans.length,attempts:attempts.length,unique,sha256:digest(body),manifest:files['manifest.json']})
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {values}=parseArgs({options:{out:{type:'string'},pairs:{type:'string',default:'auto'},
    seed:{type:'string',default:'96'},cycles:{type:'string',default:'1'}}})
  assert(values.out&&values.seed)
  await generate(values.out,{pairs:values.pairs,seed:values.seed,cycles:Number(values.cycles)})
}
