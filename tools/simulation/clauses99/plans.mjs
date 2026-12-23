// Executable training programs. No visitor wording, reader or policy scoring.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {file,digest,shuffled,rng} from '../backward31/core.mjs'
import {inherited} from '../pairs96/roster.mjs'
import {themes} from '../pairs96/world.mjs'
import {checksum,sources,witnessHost} from '../pairs96/verify.mjs'
import {actions,argumentKey,schedule,propose,witness} from './design.mjs'

const root=resolve(import.meta.dirname,'../../..')
const text=rows=>rows.map(row=>JSON.stringify(row)+'\n').join('')
const count=values=>{const out={};for(const k of values)out[k]=(out[k]??0)+1;return out}
const prior=['lookup41/plans.jsonl.gz','lookup41/plans45.jsonl.gz',
  ...['composition60','mixed72','contrasts74','contrasts74/revision77','connections86','renames86',
    'twins88','interleave88','pairs96','contrasts96'].map(name=>name+'/plans.jsonl.gz')]

// Index the exact argument sequences too, even when the board differs.
// Read only typed plans with a training owner. A split lock precedes sampling.
export function catalog(){
  const locks=inherited()
  const archive=JSON.parse(readFileSync(file('../contrasts96/roster.json')))
  assert.deepEqual(locks.excludedParents,archive.locks.excludedParents)
  const blacklist=new Set(locks.excludedParents)
  const {pool,sources:themeSources}=themes()
  const eligible=pool.filter(t=>t.split==='train'&&!blacklist.has(t.family))
  assert.equal(eligible.length,299)
  const programs=new Set(),argumentsSeen=new Set(),archives={}
  for(const name of prior){
    const bytes=readFileSync(file('../'+name))
    const trace=archives[name]={sha256:checksum(bytes),rows:0,withheld:0,draws:0}
    for(const line of gunzipSync(bytes).toString().trimEnd().split('\n')){
      const t=JSON.parse(line)
      if(t.split!=='train'||blacklist.has(t.family??t.parent)){trace.withheld++;continue}
      trace.rows++
      const turns=t.trail?.map(q=>q.calls)??[t.calls]
      assert(t.scene&&turns.every(Array.isArray))
      programs.add(digest([t.scene,t.focus??'',turns]))
      for(const sequence of turns){
        const drawing=sequence.filter(c=>c.type.startsWith('tool.draw-'))
        if(!drawing.length)continue
        trace.draws++
        argumentsSeen.add(argumentKey(drawing))
      }
    }
  }
  const roster={locks,themeSources,archives,programs:programs.size,arguments:argumentsSeen.size,
    eligible:eligible.map(t=>t.family)}
  return {eligible,programs,argumentsSeen,roster}
}

export function build(runtime,catalog,packets){
  const {eligible,programs,argumentsSeen}=catalog
  const plans=[],choices=[],attempts=[]
  const worlds=new Set(),usage=new Map(eligible.map(t=>[t.family,0]))
  for(let packet=0;packet<packets;packet++){
    const order=shuffled(eligible,rng(['clauses99/packet',packet]))
    const assigned=new Set()
    for(const spec of schedule(packet)){
      const index=plans.length
      const options=order.filter(t=>!assigned.has(t.family)).sort((a,b)=>usage.get(a.family)-usage.get(b.family))
      let accepted=false
      for(const [attempt,theme] of options.entries()){
        let draft,plan,state
        try{
          draft=propose(runtime.host,spec,theme,index,attempt)
          state=digest([draft.scene,draft.focus])
          assert(!draft.scene.objects.length||!worlds.has(state),'Repeated populated board')
          assert(!programs.has(draft.program),'Repeated world and calls')
          assert(!argumentsSeen.has(draft.arguments),'Repeated typed arguments')
          plan=witness(runtime,draft)
        }catch(e){
          attempts.push({index,packet,attempt,family:theme.family,draft,reason:e.message,stack:e.stack?.split('\n').slice(0,5)})
          if(attempts.length===1)console.log('First retained retry',index,theme.family,e.message.slice(0,110))
          continue
        }
        worlds.add(state)
        assigned.add(theme.family)
        usage.set(theme.family,usage.get(theme.family)+1)
        argumentsSeen.add(plan.arguments)
        programs.add(plan.program)
        choices.push({index,packet,attempt,id:plan.id,seed:plan.seed,family:plan.family,state,arguments:plan.arguments,key:plan.key})
        plans.push(plan)
        accepted=true
        break
      }
      if(!accepted){
        const reason=attempts.at(-1)?.reason
        throw Error('Exhausted distinct themes in packet '+packet+' row '+index+' at '+JSON.stringify(spec)+' due to '+reason)
      }
    }
    assert.equal(assigned.size,100)
    if(!packet||(packet+1)%5===0)console.log('Verified',plans.length,'retries',attempts.length)
  }
  assert.equal(plans.length,packets*100)
  assert.equal(new Set(plans.map(p=>p.id)).size,plans.length)
  assert.equal(new Set(plans.map(p=>p.arguments)).size,plans.length)
  const all=plans.flatMap(p=>p.goals)
  const summary={count:plans.length,packets,steps:all.length,calls:plans.reduce((n,p)=>n+p.trail[0].calls.length,0),
    retryReasons:count(attempts.map(a=>a.reason.split('\n')[0].split(':')[0])),attempts:attempts.length,
    actions:count(all.map(g=>g.action)),lengths:count(plans.map(p=>p.goals.length)),
    structures:count(plans.map(p=>p.context.structure)),boards:count(plans.map(p=>p.context.board)),
    topics:new Set(plans.map(p=>p.context.topic)).size,worlds:worlds.size,
    voices:count(plans.map(p=>p.context.voice)),sentence:count(plans.map(p=>p.context.sentence)),
    references:count(all.flatMap(g=>g.references.map(ref=>ref.mode))),dependencies:count(all.map(g=>g.dependency)),
    priorGoal:all.filter(g=>g.after.length).length,values:count(all.filter(g=>g.value&&!['node','rename'].includes(g.action)).map(g=>g.action+'/'+g.value)),
    distinctLabels:new Set(plans.flatMap(p=>[...p.scene.objects.map(o=>o.label),...p.goals.filter(g=>['node','rename'].includes(g.action)).map(g=>g.value)]).filter(Boolean)).size,
    familyExposure:count([...usage.values()])}
  if(packets===100){
    assert.equal(summary.topics,299)
    for(const k of actions)assert.equal(summary.actions[k],3125)
    assert.equal(summary.steps,25000)
  }
  return {plans,choices,attempts,summary}
}

async function main(){
  const [dir,mode]=process.argv.slice(2)
  assert(dir&&(!mode||mode==='--preview'))
  const preview=mode==='--preview',out=resolve(dir)
  if(preview)assert(out.startsWith(join(root,'runs')+'/'))
  const own=Object.fromEntries(['design.mjs','plans.mjs','../pairs96/roster.mjs','../pairs96/world.mjs',
    '../pairs96/verify.mjs'].map(name=>[name,checksum(readFileSync(new URL(name,import.meta.url)))]))
  const dependencies=sources(),current=catalog()
  const {plans,choices,attempts,summary}=await witnessHost(runtime=>build(runtime,current,preview?1:100))
  const files={}
  function save(name,bytes){
    const path=join(out,name)
    files[name]=checksum(bytes)
    if(existsSync(path))assert.equal(checksum(readFileSync(path)),files[name],path)
    else writeFileSync(path,bytes,{flag:'wx'})
  }
  mkdirSync(out,{recursive:true})
  const content=text(plans)
  save('plans.jsonl.gz',gzipSync(content))
  save('attempts.jsonl.gz',gzipSync(text(attempts)))
  save('choices.jsonl.gz',gzipSync(text(choices)))
  save('roster.json',JSON.stringify(current.roster,null,2)+'\n')
  const token=digest(content)
  const allocation={count:plans.length,sha256:token,packets:summary.packets,steps:summary.steps,
    attempts:attempts.length,roster:files['roster.json'],split:'train',preview}
  save(preview?'preview.json':'allocation.json',text([allocation]))
  save('manifest.json',JSON.stringify({stage:'clauses99',preview,split:'train',files,summary,own,dependencies,
    verification:'Identical committed scene and focus for intact and separate executor programs. No policy invocation.',
    scope:'Ordered edits with supplied arguments on train-only worlds. No authored wording or performance claim.'},null,2)+'\n')
  console.log({preview,actions:summary.actions,topics:summary.topics,references:summary.references,sha256:token})
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)await main()
