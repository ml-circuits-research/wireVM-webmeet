// Reproducible training programs and typed executor receipts. No writer,
// syntax reader, inference, test prompt or policy score participates.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {digest,file,rng,shuffled} from '../backward31/core.mjs'
import {catalog as previous,save} from '../count104/plans.mjs'
import {checksum,sources} from '../pairs96/verify.mjs'
import {jointTeacher} from '../paths100/verify.mjs'
import {design,fold,packets,schedule,stage,top} from './design.mjs'
import {inventory} from './inventory.mjs'
import {witness} from './verify.mjs'

export {save}
const root=resolve(import.meta.dirname,'../../..')
const lines=rows=>rows.map(r=>JSON.stringify(r)+'\n').join('')
const document=object=>JSON.stringify(object,null,2)+'\n'
const pin=name=>checksum(readFileSync(new URL(name,import.meta.url)))
export const own=()=>Object.fromEntries(['design.mjs','verify.mjs','inventory.mjs','plans.mjs',
  '../count104/plans.mjs','../count104/design.mjs','../paths100/plans.mjs','../paths100/verify.mjs',
  '../clauses99/plans.mjs','../clauses99/design.mjs','../backward31/core.mjs',
  '../pairs96/mentions.mjs','../pairs96/world.mjs','../pairs96/roster.mjs','../pairs96/verify.mjs','../arms.mjs',
  '../../../models/common/encoder.mjs','../../../models/common/assets/runtime.zip',
  '../../../models/common/assets/manifest.json','../../../wireVMTools/common/policy-contract.mjs',
  '../../../wireVMTools/profiling/sequence.mjs','../../../models/profiling/interview/adjacent.mjs',
  '../../../models/profiling/interview/policy-config.mjs'].map(name=>[name,pin(name)]))

export function catalog(){
  // Recheck all inherited locks (including the original withheld theme)
  // before sampling. count104 indexes earlier typed programs through paths100.
  const source=previous()
  const {eligible,roster,programs}=source
  const raw=name=>readFileSync(file('../count104/'+name))
  const meta=JSON.parse(raw('manifest.json'))
  assert(meta.stage==='count104'&&!meta.preview&&meta.forced&&!meta.policyInference)
  for(const name of ['families.json','roster.json','plans.jsonl.gz']){
    assert.equal(checksum(raw(name)),meta.files[name])
  }
  assert.deepEqual(roster,JSON.parse(raw('roster.json')))
  const owners=JSON.parse(raw('families.json'))
  const folds=Object.fromEntries(eligible.map(t=>[t.family,fold(t.family)]))
  assert.deepEqual(Object.keys(owners).sort(),Object.keys(folds).sort())
  for(const [key,f] of Object.entries(folds)){
    assert(!roster.locks.excludedParents.includes(key))
    assert.equal(owners[key].fold,f)
  }
  const block=raw('plans.jsonl.gz')
  const rows=gunzipSync(block).toString().trimEnd().split('\n')
  assert.equal(rows.length,3000)
  for(const line of rows){
    const row=JSON.parse(line)
    assert(row.split==='train'&&row.fold===folds[row.family])
    assert.equal(row.key,digest([row.scene,row.focus,row.trail.map(t=>t.calls)]))
    programs.add(row.key)
  }
  const checks={}
  for(const name of ['pairs96','whole99','clauses99','paths100']){
    const bytes=readFileSync(join(root,'tests/lineage/simulation',name,'schedule.json'))
    const lock=JSON.parse(bytes)
    for(const k of [...lock.excludedParents,...(lock.blend?.split?.developmentParents??[])]){
      assert(!Object.hasOwn(folds,k),'Historical development owner is in the training roster')
    }
    checks[name]=checksum(bytes)
  }
  roster.archives['count104/plans.jsonl.gz']={sha256:checksum(block),rows:rows.length}
  Object.assign(roster,{programs:programs.size,folds,checks,count104:checksum(raw('families.json'))})
  return source
}

export function build(active,source,n,output){
  const {eligible,programs,roster}=source
  const {plans,choices,attempts}=output
  const seen=new Set(),boards=new Set()
  const uses=new Map(eligible.map(t=>[t.family,0]))
  for(let packet=0;packet<n;packet++){
    const used=new Set()
    const order=shuffled(eligible,rng([stage,'themes',packet]))
    for(const spec of schedule(packet)){
      const index=plans.length
      const available=order.filter(t=>!used.has(t.family)).sort((a,b)=>uses.get(a.family)-uses.get(b.family))
      for(const [attempt,theme] of available.entries()){
        let draft,board,plan
        try{
          draft=design(spec,theme,index,attempt)
          board=digest(draft.scene)
          assert(!boards.has(board),'Repeated starting board')
          assert(!programs.has(draft.program),'Repeated historical board and calls')
          assert(!seen.has(draft.semantic),'Repeated named effect')
          plan=witness(active,draft)
        }catch(error){
          attempts.push({index,packet,attempt,spec,family:theme.family,draft,reason:error.message,
            stack:error.stack?.split('\n').slice(0,6)})
          if(attempts.length===1)console.log('Retained retry',index,theme.family,error.message.slice(0,160))
          continue
        }
        assert.equal(plan.fold,roster.folds[plan.family])
        used.add(plan.family)
        uses.set(plan.family,uses.get(plan.family)+1)
        boards.add(board)
        programs.add(plan.program)
        seen.add(plan.semantic)
        choices.push({index,packet,attempt,id:plan.id,seed:plan.seed,family:plan.family,fold:plan.fold,
          kind:plan.kind,operation:plan.operation,orderCell:plan.orderCell,
          board,key:plan.key,program:plan.program,semantic:plan.semantic})
        plans.push(plan)
        break
      }
      if(index===plans.length)throw Error('No witness at '+index+' for '+JSON.stringify(spec)+' '+attempts.at(-1)?.reason)
    }
    assert.equal(used.size,100)
    if(packet===0||(packet+1)%5===0)console.log('Verified',plans.length,'retained retries',attempts.length)
  }
  return inventory(plans,attempts,roster)
}

async function main(){
  const [dir,mode]=process.argv.slice(2)
  assert(process.argv.length===2||(process.argv.length===4&&dir&&mode==='--preview'))
  const preview=mode==='--preview',out=resolve(dir??file(top))
  assert(preview?out.startsWith(join(root,'runs')+'/'):out===resolve(file(top)))
  const code=own(),dependencies=sources(),source=catalog()
  const output={plans:[],choices:[],attempts:[]}
  const archive=folder=>Object.fromEntries(Object.entries(output).map(([k,v])=>{
    const name=k+'.jsonl.gz'
    return [name,save(join(folder,name),gzipSync(lines(v)))]
  }))
  let stats,limits
  try{
    stats=await jointTeacher((active,bounds)=>{
      limits=bounds
      return build(active,source,preview?1:packets,output)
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
    own:code,dependencies,forced:true,policyInference:false,limits,
    scope:'Typed controls in the real editor. Assigned order and clauses remain unverified until author replay.'}))
  const {byFold,total,unique,familyFolds}=stats.summary
  console.log({allocation,kinds:total.kind,cells:total.cells,unique,familyFolds,
    foldRows:Object.fromEntries(Object.entries(byFold).map(([k,r])=>[k,r.plans]))})
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)await main()
