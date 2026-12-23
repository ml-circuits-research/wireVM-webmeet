// Plan-first training only. No writer, inference, syntax reader or benchmark.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {digest,file,rng,shuffled} from '../backward31/core.mjs'
import {catalog as previous} from '../paths100/plans.mjs'
import {jointTeacher} from '../paths100/verify.mjs'
import {checksum,sources} from '../pairs96/verify.mjs'
import {fixtures} from '../quantity100/sources.mjs'
import {design,schedule,stage,top,words} from './design.mjs'
import {inventory} from './inventory.mjs'
import {prepare,witness} from './verify.mjs'

const root=resolve(import.meta.dirname,'../../..')
const lines=rows=>rows.map(r=>JSON.stringify(r)+'\n').join('')
const document=obj=>JSON.stringify(obj,null,2)+'\n'
export const own=()=>Object.fromEntries(['design.mjs','verify.mjs','inventory.mjs','plans.mjs',
  '../paths100/plans.mjs','../paths100/verify.mjs','../clauses99/plans.mjs','../clauses99/design.mjs',
  '../pairs96/world.mjs','../pairs96/roster.mjs','../arms.mjs',
  ...['cardinals','sources','runtime','create'].map(name=>'../quantity100/'+name+'.mjs'),
  '../../../models/common/encoder.mjs','../../../models/common/assets/runtime.zip',
  '../../../models/common/assets/manifest.json','../../../wireVMTools/common/policy-contract.mjs',
  '../../../wireVMTools/common/effect-profile.mjs','../../../wireVMTools/common/sop-world-instance.mjs',
  '../../../wireVMTools/common/parser.mjs','../../../wireVMTools/profiling/sequence.mjs',
  '../../../models/profiling/interview/adjacent.mjs','../../../models/profiling/interview/policy-config.mjs',
  '../../../runs/mass38/order74-A-opus/input4.json','../../../tests/lineage/simulation/coverage/classes.json',
  '../../../../sop-llm-dataset/schemas/common/wirevm.sop','../../../../sop-llm-dataset/schemas/common/worlds/w.lang.en/schema.sop',
  '../../../../sop-llm-dataset/worlds/common/w.lang.en/shards/number-words.sop'].map(name=>
    [name,checksum(readFileSync(new URL(name,import.meta.url)))]))

export function catalog(){
  const {eligible,roster,programs}=previous()
  const folder='../paths100/'
  const meta=JSON.parse(readFileSync(file(folder+'manifest.json')))
  const body=readFileSync(file(folder+'plans.jsonl.gz'))
  assert.deepEqual(roster,JSON.parse(readFileSync(file(folder+'roster.json'))))
  assert.equal(checksum(body),meta.files['plans.jsonl.gz'])
  const rows=gunzipSync(body).toString().trimEnd().split('\n')
  assert.equal(rows.length,10000)
  for(const raw of rows){
    const p=JSON.parse(raw)
    assert.equal(p.split,'train')
    assert.equal(p.key,digest([p.scene,p.focus,p.trail.map(t=>t.calls)]))
    programs.add(p.key)
  }
  roster.archives['paths100/plans.jsonl.gz']={sha256:checksum(body),rows:rows.length}
  roster.programs=programs.size
  return {eligible,roster,programs}
}

export function build(teacher,source,packets,output){
  const {eligible,programs,roster}=source
  const {plans,choices,attempts}=output
  const terms=words(teacher.index)
  const semantics=new Set(),boards=new Set(),typed=new Set()
  const uses=new Map(eligible.map(t=>[t.family,0]))
  for(let packet=0;packet<packets;packet++){
    const taken=new Set()
    const order=shuffled(eligible,rng([stage,'roster',packet]))
    for(const spec of schedule(packet)){
      const index=plans.length
      const available=order.filter(t=>!taken.has(t.family)).sort((a,b)=>uses.get(a.family)-uses.get(b.family))
      for(const [attempt,theme] of available.entries()){
        let draft,plan,board
        try{
          draft=design(spec,theme,index,attempt,terms)
          board=digest(draft.scene)
          assert(spec.blank||!boards.has(board),'Repeated populated board')
          assert(!semantics.has(draft.semantic),'Repeated complete effect request')
          plan=witness(teacher,draft)
          assert(!programs.has(plan.key),'Repeated historical board and calls')
          assert(!typed.has(plan.program),'Repeated typed board and calls')
        }catch(error){
          attempts.push({index,packet,attempt,spec,family:theme.family,draft,plan,reason:error.message,
            stack:error.stack?.split('\n').slice(0,6)})
          if(attempts.length===1)console.log('Retained retry',index,theme.family,error.message.slice(0,160))
          continue
        }
        taken.add(plan.family)
        uses.set(plan.family,uses.get(plan.family)+1)
        boards.add(board)
        programs.add(plan.key)
        semantics.add(plan.semantic)
        typed.add(plan.program)
        choices.push({index,packet,attempt,id:plan.id,seed:plan.seed,family:plan.family,fold:plan.fold,board,
          key:plan.key,program:plan.program,semantic:plan.semantic})
        plans.push(plan)
        break
      }
      if(index===plans.length)throw Error('No witness at '+index+' for '+JSON.stringify(spec)+' '+attempts.at(-1)?.reason)
    }
    assert.equal(taken.size,100)
    console.log('Verified',plans.length,'retained retries',attempts.length)
  }
  return inventory(plans,attempts,roster)
}

export function save(path,bytes){
  const hash=checksum(bytes)
  if(existsSync(path))assert.equal(checksum(readFileSync(path)),hash,path)
  else writeFileSync(path,bytes,{flag:'wx'})
  return hash
}

async function main(){
  const [dir,mode]=process.argv.slice(2)
  assert(dir&&(!mode||mode==='--preview'))
  const preview=mode==='--preview',out=resolve(dir)
  assert(preview?out.startsWith(join(root,'runs')+'/'):out===resolve(file(top)))
  const code=own(),dependencies=sources(),assets=await fixtures(),source=catalog()
  const output={plans:[],choices:[],attempts:[]}
  const archive=folder=>Object.fromEntries(Object.entries(output).map(([k,v])=>{
    const name=k+'.jsonl.gz'
    return [name,save(join(folder,name),gzipSync(lines(v)))]
  }))
  let stats,limits
  try{
    stats=await jointTeacher((runtime,bounds)=>{
      limits=bounds
      return build(prepare(runtime,assets),source,preview?1:30,output)
    })
    assert.deepEqual(own(),code)
    assert.deepEqual(sources(),dependencies)
  }catch(error){
    const folder=join(root,'runs',stage+'-failed-'+digest([code,output.choices,error.message]).slice(0,20))
    mkdirSync(folder,{recursive:true})
    const files=archive(folder)
    save(join(folder,'failure.json'),document({code,dependencies,preview,error:error.message,files,roster:source.roster}))
    console.error('Preserved failed generation at',folder)
    throw error
  }
  mkdirSync(out,{recursive:true})
  const files=archive(out)
  const write=(name,bytes)=>files[name]=save(join(out,name),bytes)
  write('roster.json',document(source.roster))
  write('families.json',document(stats.families))
  write('packets.json',document(stats.perPacket))
  const allocation={count:output.plans.length,sha256:digest(lines(output.plans)),packets:stats.perPacket.length,
    attempts:output.attempts.length,roster:files['roster.json'],split:'train',preview}
  write(preview?'preview.json':'allocation.json',lines([allocation]))
  save(join(out,'manifest.json'),document({stage,preview,split:'train',files,summary:stats.summary,
    own:code,dependencies,forced:true,policyInference:false,limits,quantity:assets.checks,menu:assets.menu.dataset,
    scope:'Isolated typed createNodes and real acknowledgement. Re-read authored words and re-execute before training.'}))
  console.log({allocation,total:stats.summary.total,unique:stats.summary.unique,byFamily:stats.summary.familyFolds})
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)await main()
