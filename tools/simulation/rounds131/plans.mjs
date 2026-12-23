// Attach two new turns to a distinct, already committed graph in sketch127.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {digest,file,rng,shuffled} from '../backward31/core.mjs'
import {catalog as previous,save} from '../sketch127/plans.mjs'
import {checksum,sources} from '../pairs96/verify.mjs'
import {jointTeacher} from '../paths100/verify.mjs'
import {available} from './openings.mjs'
import {fold,stage,packets,schedule,top} from './design.mjs'
import {inventory} from './inventory.mjs'
import {witness} from './verify.mjs'

export {save}
const root=resolve(import.meta.dirname,'../../..')
const lines=rows=>rows.map(r=>JSON.stringify(r)+'\n').join('')
const document=value=>JSON.stringify(value,null,2)+'\n'
export const own=()=>Object.fromEntries(['plans.mjs','design.mjs','openings.mjs','inventory.mjs','verify.mjs',
  '../author38/dispatch.mjs','../backward31/claude.mjs','../author38/campaigns.mjs','../author38/lane.mjs',
  '../sketch127/design.mjs','../sketch127/plans.mjs','../sketch127/assign.mjs','../sketch127/submitted.mjs','../sketch127/intake.mjs','../author38/partial.mjs',
  '../sketch127/transaction.mjs','../sketch127/replay.mjs','../author38/verified-packets.mjs',
  '../paths100/verify.mjs','../count104/design.mjs','../arms.mjs',
  '../../../models/common/encoder.mjs','../../../wireVMTools/common/policy-contract.mjs'
  ].map(k=>[k,checksum(readFileSync(new URL(k,import.meta.url)))]))
export function catalog(preview=false){
  const {roster,eligible,programs}=previous()
  const {candidates,names,parents}=available(preview)
  const theme=new Map(eligible.map(t=>[t.family,t]))
  const buckets=new Map(eligible.map(t=>[t.family,[]]))
  for(const item of shuffled(candidates,rng([stage,'parents']))){
    const {p}=item
    assert.equal(p.fold,fold(p.family))
    assert.equal(fold(p.family),roster.folds[p.family])
    assert(!programs.has(p.key))
    programs.add(p.key)
    buckets.get(p.family).push(item)
  }
  roster.openings={names,parents,rows:candidates.length,preview}
  return {roster,theme,programs,buckets}
}
function build(active,source,n,output){
  const {roster,buckets,programs,theme}=source
  const {plans,attempts,choices}=output
  const uses=new Map(roster.eligible.map(f=>[f,0]))
  for(let packet=0;packet<n;packet++){
    const used=new Set()
    const order=shuffled(roster.eligible,rng([stage,packet,'families']))
    for(const spec of schedule(packet)){
      const index=plans.length
      const wanted=order.filter(k=>!used.has(k)&&buckets.get(k).length)
      wanted.sort((a,b)=>uses.get(a)-uses.get(b)||buckets.get(b).length-buckets.get(a).length)
      for(const [attempt,k] of wanted.entries()){
        const bucket=buckets.get(k)
        const entry=bucket.shift()
        let plan
        try{
          plan=witness(active,entry,theme.get(k),spec,index,attempt)
          assert(!programs.has(plan.key),'Program already assigned')
        }catch(e){
          bucket.push(entry)
          const reason=e.message.split('\n')[0].slice(0,128)
          attempts.push({index,packet,attempt,spec,opening:entry.opening.id,family:k,reason,
            trace:e.stack?.split('\n').slice(0,6)})
          if(attempts.length===1)console.log('Retained first retry',index,reason)
          continue
        }
        used.add(k)
        uses.set(k,uses.get(k)+1)
        programs.add(plan.key)
        choices.push({index,packet,attempt,id:plan.id,opening:entry.opening.id,seed:plan.seed,
          key:plan.key,fold:plan.fold,family:k,spec})
        plans.push(plan)
        break
      }
      if(plans.length===index)throw Error('No verified continuation for '+index+' '+JSON.stringify(spec)+' '+attempts.at(-1)?.reason)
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
  const code=own(),dependencies=sources(),source=catalog(preview)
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
    scope:'Two verified follow-ups to a committed graph. Only the new visitor turns will be supervised.'}))
  const {byFold,total,unique,familyFolds}=stats.summary
  console.log({allocation,placements:total.placement,sizes:total.sizes,unique,familyFolds,
    foldRows:Object.fromEntries(Object.entries(byFold).map(([k,r])=>[k,r.plans]))})
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)await main()
