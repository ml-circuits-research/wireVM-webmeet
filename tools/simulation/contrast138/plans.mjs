// Pre-author drawing trials. The selected and the opposite typed witness
// stay separate. Only the selected trail can become a training turn.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {digest,file} from '../backward31/core.mjs'
import {catalog as previous,save,own as ancestors} from '../sketch127/plans.mjs'
import {checksum,sources} from '../pairs96/verify.mjs'
import {jointTeacher} from '../paths100/verify.mjs'
import {allocateFamilies,design,stage,top,packets} from './design.mjs'
import {checkPair,drawing,inventory} from './inventory.mjs'
import {witness} from './verify.mjs'

export {save}
const root=resolve(import.meta.dirname,'../../..')
const lines=rows=>rows.map(r=>JSON.stringify(r)+'\n').join('')
const document=value=>JSON.stringify(value,null,2)+'\n'
export const own=()=>Object.fromEntries(['design.mjs','verify.mjs','inventory.mjs','plans.mjs','assign.mjs',
  '../sketch127/plans.mjs',...Object.keys(ancestors()).map(k=>k.startsWith('../')?k:'../sketch127/'+k)]
  .map(k=>[k,checksum(readFileSync(new URL(k,import.meta.url)))]))

const prior={
  sketch127:{rows:9600,manifest:'b0d7e61bcd4ecf5885b53eeb606c91c3c05861771f5620a604896b7553359809'},
  rounds131:{rows:6000,manifest:'a5df98a9b3305df8dbd96e92de2df9bfda360ca6f91597b0e415a8ad981aee89'}
}

export function catalog(){
  const {eligible,roster,programs}=previous()
  const boards=new Set(),excluded=new Set(roster.locks.excludedParents)
  for(const [source,pin] of Object.entries(prior)){
    const raw=name=>readFileSync(file('../'+source+'/'+name))
    assert.equal(checksum(raw('manifest.json')),pin.manifest)
    const meta=JSON.parse(raw('manifest.json'))
    assert(meta.stage===source&&meta.forced&&!meta.policyInference&&!meta.preview)
    for(const name of ['families.json','roster.json'])assert.equal(checksum(raw(name)),meta.files[name])
    const inherited=JSON.parse(raw('roster.json'))
    for(const k of ['locks','folds','eligible','themeSources'])assert.deepEqual(inherited[k],roster[k])
    const owners=JSON.parse(raw('families.json'))
    for(const family of roster.eligible)assert.equal(owners[family].fold,roster.folds[family])
    roster.archives[source+'/plans.jsonl.gz']={sha256:meta.files['plans.jsonl.gz'],...pin}
  }
  // Index all prior training-owned drawings, even old plans whose distinct
  // focus or tool sequence would otherwise give a different program digest.
  for(const [name,info] of Object.entries(roster.archives)){
    const bytes=readFileSync(file('../'+name))
    assert.equal(checksum(bytes),info.sha256,name)
    let seen=0
    for(const line of gunzipSync(bytes).toString().trimEnd().split('\n')){
      const row=JSON.parse(line)
      if(row.split!=='train'||excluded.has(row.family??row.parent))continue
      seen++
      if(info.manifest){
        assert.equal(row.fold,roster.folds[row.family])
        const key=digest([row.scene,row.focus,row.trail.map(t=>t.calls)])
        assert.equal(key,row.program)
        programs.add(key)
      }
      if(row.scene.objects.length>=4)boards.add(drawing(row.scene))
    }
    assert.equal(seen,info.rows,name)
  }
  roster.programs=programs.size
  roster.priorDrawingsAtLeastFourObjects=boards.size
  return {eligible,roster,programs,boards}
}

function build(active,{eligible,roster,programs,boards},n,output){
  const {plans,choices,attempts}=output
  const groups=allocateFamilies(eligible)
  for(let packet=0;packet<n;packet++){
    const members=[]
    for(const pair of groups[packet]){
      const slot={packet,pair:pair.pair,indices:pair.indices,spec:pair.spec,
        editFamily:pair.edit.family,remarkFamily:pair.remark.family}
      // A retry can change names and layout but never actors, fold, goal
      // category, order or treatment. Exhaustion fails the entire campaign.
      for(let attempt=0;attempt<eligible.length;attempt++){
        let drafts,verified
        try{
          drafts=design(pair,attempt)
          checkPair(pair,drafts)
          for(const p of drafts){
            assert(!boards.has(drawing(p.scene)),'Repeated drawing')
            assert(!programs.has(p.key),'Repeated program')
          }
          verified=[]
          for(const p of drafts){
            const plan=witness(active,p)
            assert(!programs.has(plan.alternative.program),'Repeated alternative')
            verified.push(plan)
          }
        }catch(error){
          const reason=error.message.split('\n')[0].slice(0,180)
          attempts.push({...slot,attempt,reason,drafts,verified,trace:error.stack?.split('\n').slice(0,7)})
          if(attempts.length===1)console.log('First retained retry',pair.pair,reason)
          if(attempt+1===eligible.length)throw Error('No verified pair for '+pair.pair+' '+JSON.stringify(slot),{cause:error})
          continue
        }
        for(const [j,p] of verified.entries()){
          boards.add(drawing(p.scene))
          programs.add(p.key)
          programs.add(p.alternative.program)
          members[pair.indices[j]%100]=p
        }
        choices.push({...slot,attempt,seed:verified[0].sources.seed,
          programs:verified.map(p=>p.program),alternatives:verified.map(p=>p.alternative.program)})
        break
      }
    }
    assert.equal(members.filter(Boolean).length,100)
    plans.push(...members)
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
    authorship:{assignment:code['assign.mjs'],themeSources:source.roster.themeSources},
    scope:'One selected typed witness per board. The opposite witness establishes availability only.'}))
  const {unique,byFold,familyFolds,total}=stats.summary
  console.log({allocation,unique,familyFolds,kinds:total.kinds,operations:total.operations,
    foldRows:Object.fromEntries(Object.entries(byFold).map(([k,r])=>[k,r.plans]))})
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)await main()
