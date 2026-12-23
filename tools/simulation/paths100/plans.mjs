// Freeze every program before a writer receives a task. No policy scores.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {digest,file,rng,shuffled} from '../backward31/core.mjs'
import {catalog as previous} from '../clauses99/plans.mjs'
import {checksum,sources} from '../pairs96/verify.mjs'
import {design,schedule} from './design.mjs'
import {inventory} from './inventory.mjs'
import {jointTeacher,witness} from './verify.mjs'

const root=resolve(import.meta.dirname,'../../..')
const lines=rows=>rows.map(r=>JSON.stringify(r)+'\n').join('')
const document=obj=>JSON.stringify(obj,null,2)+'\n'
const pin=name=>checksum(readFileSync(new URL(name,import.meta.url)))
export const own=()=>Object.fromEntries(['design.mjs','verify.mjs','inventory.mjs','plans.mjs',
  '../clauses99/design.mjs','../clauses99/plans.mjs','../pairs96/roster.mjs','../arms.mjs',
  '../../../models/common/encoder.mjs','../../../models/common/assets/runtime.zip',
  '../../../models/common/assets/manifest.json','../../../wireVMTools/common/policy-contract.mjs',
  '../../../wireVMTools/profiling/sequence.mjs','../../../models/profiling/interview/adjacent.mjs',
  '../../../models/profiling/interview/policy-config.mjs'].map(name=>[name,pin(name)]))

export function catalog(){
  const source=previous()
  const initial=JSON.parse(readFileSync(file('../clauses99/roster.json')))
  assert.deepEqual(source.roster,initial)
  const manifest=JSON.parse(readFileSync(file('../clauses99/manifest.json')))
  const name='clauses99/plans.jsonl.gz'
  const raw=readFileSync(file('../'+name))
  assert.equal(checksum(raw),manifest.files['plans.jsonl.gz'])
  const plans=gunzipSync(raw).toString().trimEnd().split('\n')
  const available=new Set(source.roster.eligible)
  assert.equal(plans.length,10000)
  for(const raw of plans){
    const row=JSON.parse(raw)
    assert(row.split==='train'&&available.has(row.family))
    assert.equal(row.key,digest([row.scene,row.focus,row.trail.map(t=>t.calls)]))
    source.programs.add(row.key)
    source.argumentsSeen.add(row.arguments)
  }
  const roster=source.roster
  roster.archives[name]={sha256:checksum(raw),rows:plans.length,withheld:0,draws:plans.length}
  roster.programs=source.programs.size
  roster.arguments=source.argumentsSeen.size
  return source
}

export function build(active,limits,source,packets,output){
  const {eligible,programs,argumentsSeen}=source
  const {plans,choices,attempts}=output
  const semantics=new Set(),boards=new Set()
  const uses=new Map(eligible.map(t=>[t.family,0]))
  for(let packet=0;packet<packets;packet++){
    const taken=new Set()
    const order=shuffled(eligible,rng(['paths100/roster',packet]))
    for(const spec of schedule(packet)){
      const index=plans.length
      const possible=order.filter(t=>!taken.has(t.family)).sort((a,b)=>uses.get(a.family)-uses.get(b.family))
      for(const [attempt,theme] of possible.entries()){
        let draft,state,plan
        try{
          draft=design(spec,theme,index,attempt)
          state=digest([draft.scene,draft.focus])
          assert(!draft.scene.objects.length||!boards.has(state),'Repeated populated board')
          assert(!programs.has(draft.program),'Repeated drawing and ordered calls')
          assert(!semantics.has(draft.semantic),'Repeated named drawing goals')
          if(spec.kind!=='remark')assert(!argumentsSeen.has(draft.arguments),'Repeated typed arguments')
          plan=witness(active,draft)
        }catch(e){
          attempts.push({index,packet,attempt,spec,family:theme.family,draft,reason:e.message,stack:e.stack?.split('\n').slice(0,6)})
          if(attempts.length===1)console.log('First retained retry',index,theme.family,e.message.slice(0,180))
          continue
        }
        taken.add(plan.family)
        uses.set(plan.family,uses.get(plan.family)+1)
        boards.add(state)
        programs.add(plan.program)
        semantics.add(plan.semantic)
        argumentsSeen.add(plan.arguments)
        choices.push({index,packet,attempt,id:plan.id,seed:plan.seed,family:plan.family,state,
          program:plan.program,arguments:plan.arguments,semantic:plan.semantic})
        plans.push(plan)
        break
      }
      if(plans.length===index)throw Error('No eligible witness at row '+index+' for '+JSON.stringify(spec)+
        ' due to '+attempts.at(-1)?.reason)
    }
    assert.equal(taken.size,100)
    if(!packet||(packet+1)%5===0)console.log('Verified',plans.length,'retries',attempts.length)
  }
  const result=inventory(plans,attempts,limits,source.roster)
  const {distribution:d}=result
  assert.equal(d.count,packets*100)
  assert.equal(d.programKeys,d.count)
  assert.equal(d.semanticKeys,d.count)
  assert.equal(d.typedArguments,80*packets+1)
  assert.equal(d.whole.aboveJoint+d.parts.aboveJoint,0)
  for(const kind of ['blank','missingStart','missingEnd','newNetwork'])assert.equal(d.kinds[kind],10*packets)
  assert.equal(d.kinds.existing,40*packets)
  assert.equal(d.kinds.remark,20*packets)
  assert.equal(d.layouts.interleaved,20*packets)
  assert.equal(d.layouts.grouped,20*packets)
  if(packets===100)assert.equal(d.families,eligible.length)
  return result
}

function save(path,bytes){
  const hash=checksum(bytes)
  if(existsSync(path))assert.equal(checksum(readFileSync(path)),hash,path)
  else writeFileSync(path,bytes,{flag:'wx'})
  return hash
}

async function main(){
  const [dir,mode]=process.argv.slice(2)
  assert(dir&&(!mode||mode==='--preview'))
  const preview=mode==='--preview',out=resolve(dir)
  if(preview)assert(out.startsWith(join(root,'runs')+'/'))
  const self=own(),dependencies=sources(),source=catalog()
  const output={plans:[],choices:[],attempts:[]}
  let totals
  try{
    totals=await jointTeacher((active,limits)=>build(active,limits,source,preview?1:100,output))
  }catch(e){
    // An exhausted cell must not hide earlier failures behind a final error.
    const path=join(root,'runs','paths100-failed-'+digest([self,output.choices,e.message]).slice(0,20))
    mkdirSync(path,{recursive:true})
    for(const [k,v] of Object.entries(output))save(join(path,k+'.jsonl.gz'),gzipSync(lines(v)))
    save(join(path,'failure.json'),document({self,dependencies,preview,error:e.message,roster:source.roster}))
    console.error('Preserved failed generation at',path)
    throw e
  }
  assert.deepEqual(own(),self)
  const {plans,choices,attempts}=output
  const {distribution,balance,names,parents}=totals
  const content=lines(plans)
  const files={}
  mkdirSync(out,{recursive:true})
  const write=(name,bytes)=>files[name]=save(join(out,name),bytes)
  write('plans.jsonl.gz',gzipSync(content))
  write('choices.jsonl.gz',gzipSync(lines(choices)))
  write('attempts.jsonl.gz',gzipSync(lines(attempts)))
  write('roster.json',document(source.roster))
  write('names.json',document(names))
  write('families.json',document(parents))
  const allocation={count:plans.length,sha256:digest(content),packets:distribution.packets,
    steps:distribution.steps,attempts:attempts.length,roster:files['roster.json'],split:'train',preview}
  write(preview?'preview.json':'allocation.json',lines([allocation]))
  save(join(out,'manifest.json'),document({stage:'paths100',preview,split:'train',files,summary:distribution,balance,
    own:self,dependencies,forced:true,policyInference:false,
    scope:'Joint menu reachability and paired executor outcomes under literal controls. No SOP or writer text yet.'}))
  console.log({allocation,kinds:distribution.kinds,whole:distribution.whole,balance})
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)await main()
