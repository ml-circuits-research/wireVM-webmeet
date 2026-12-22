// Offline plan validation. No archived wording, reading, reply or choice of tools
// is sent to a writer. The authored message gets its own SOP and full replay later.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {digest,file,rng,shuffled} from '../backward31/core.mjs'
import {policy} from '../arms.mjs'
import {readReply,readerId,close} from '../contrasts74/reader.mjs'
import {checkOpening} from './proof.mjs'
import {brief} from './briefs.mjs'

const [out]=process.argv.slice(2)
assert(out)
const read=path=>JSON.parse(readFileSync(path))
const lines=(path,pin)=>{
  const raw=gunzipSync(readFileSync(path)).toString()
  assert.equal(digest(raw),pin)
  return raw.trimEnd().split('\n').map(JSON.parse)
}
const controls=new URL('../../../runs/openings86/',import.meta.url)
const selection=read(new URL('../../../tests/lineage/simulation/openings86/selection.json',import.meta.url))
const inputs=readFileSync(new URL('inputs.jsonl',controls),'utf8')
assert.equal(digest(inputs),selection.inputs)
const keys=inputs.trimEnd().split('\n').map(JSON.parse)
const archives=[],pool={greet:[],interview:[],knowledge:[],catalog:[]}
for(let i=0;i<3;i++){
  const base='replay-'+i+'-3'
  const a=read(new URL(base+'.json',controls))
  assert.equal(a.source,selection.inputs)
  assert.deepEqual(a.reader,readerId)
  archives.push(a.raw)
  for(const witness of lines(new URL(base+'.jsonl.gz',controls),a.raw)){
    if(!witness.accepted)continue
    const {row}=witness,origin=keys[witness.index]
    assert.equal(row.id,origin.id)
    assert(!origin.reserved&&row.split==='train'&&!row.history.length&&row.sourceOrder.length)
    assert.equal(row.category,origin.category)
    pool[row.category].push(row)
  }
}
assert.equal(pool.greet.length,448)
assert.equal(pool.interview.length,521)
assert.equal(pool.knowledge.length,118)
assert.equal(pool.catalog.length,1488)
const categories=['greet','interview','knowledge']
const r=rng('twins88/situations')
const plans={greet:[],interview:[],knowledge:[]}
// The initial action is identical across greetings and invitations. Balance the
// real question bank independently of person, setting and writer assignment.
for(const kind of categories.slice(0,2)){
  const examples=new Map()
  for(const row of shuffled([...pool.greet,...pool.interview],r)){
    if(!examples.has(row.openingAxis)||row.category===kind)examples.set(row.openingAxis,row)
  }
  assert.equal(examples.size,policyConfig.bank.length)
  while(plans[kind].length<1000)plans[kind].push(...shuffled([...examples.values()],r))
  plans[kind].length=1000
}
// Deduplicate exact typed lookups across sources. Cover rare fields first,
// then draw evenly from each remaining field and direction without replacement.
const facts=new Map(),groups=new Map()
for(const row of [...pool.knowledge,...pool.catalog]){
  const [{args:find},{args:get}]=row.calls
  const k=[find.source,find.query,get.field,get.direction].join('/')
  if(facts.has(k))continue
  facts.set(k,row)
  const relation=get.field+'/'+get.direction
  if(!groups.has(relation))groups.set(relation,[])
  groups.get(relation).push(row)
}
for(const [k,group] of groups)groups.set(k,shuffled(group,r))
assert.equal(groups.size,12)
assert(facts.size>=1000)
while(plans.knowledge.length<1000){
  for(const group of shuffled([...groups.values()],r)){
    if(group.length)plans.knowledge.push(group.pop())
    if(plans.knowledge.length===1000)break
  }
}
plans.knowledge=shuffled(plans.knowledge,r)
const conn='../connections86/'
const boardHash=read(file(conn+'allocation.json')).sha256
const themes=new Map()
for(const original of lines(file(conn+'plans.jsonl.gz'),boardHash)){
  assert.equal(original.split,'train')
  if(!themes.has(original.family))themes.set(original.family,[])
  themes.get(original.family).push(original)
}
assert.equal(themes.size,300)
const boards=shuffled([...themes.values()].flatMap(items=>shuffled(items,r).slice(0,5)),r)
assert.equal(new Set(boards.map(b=>digest(b.scene))).size,1500)
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,partialResults:true})
const bank=[...policyConfig.bank]
const active=exchangeProjection(await policy(runtime,'frozen',bank),'input4',readReply)
const guided=new Set(),unique=new Set(),programs=new Set(),states=new Set(),rows=[],counts={},relations={}
let decisions=0
async function witness(row,plan){
  const axis=plan.openingAxis
  bank.splice(0,bank.length,...policyConfig.bank.filter(b=>b.id===axis),...policyConfig.bank.filter(b=>b.id!==axis))
  const state=trainingSession(plan.scene,plan.focus)
  // The archived reading is an execution witness for the typed plan only.
  const tx=request(active,state,sentences(row.syntax,row.sourceOrder))
  verifyWorld(state,tx)
  assert.equal(tx.enc.context.history,0)
  assert.deepEqual(plan.calls.map(c=>c.type),plan.category==='knowledge'?
    ['tool.knowledge-find','tool.knowledge-get']:['tool.profile-ask'])
  let i=0
  const raw=await tx.predict({begin:()=>enc=>{
    const next=plan.calls[i++]??null
    wireTarget(active.lib.config,enc,next)
    return next
  }})
  if(raw.error||raw.partial||raw.cancelled||raw.interrupted)throw Error('Uncommitted witness '+plan.id+' '+(raw.error||raw.interrupted))
  assert.equal(raw.decisions,plan.calls.length+1)
  decisions+=raw.decisions
  const done=await active.remember(raw)
  const proof=checkOpening(active,plan,done)
  return {proof,trail:[{calls:plan.calls,effect:digest(done.session.scene),focus:done.session.focus}]}
}
try{
  for(let i=0;i<1000;i++){
    for(const category of categories){
      const row=plans[category][i]
      const board=i%2?boards.pop():null
      const scene=board?.scene??trainingSession().scene
      const focus=board?.focus??''
      const id='twins88-'+category+'-'+String(i).padStart(4,'0')
      const family=board?.family??id
      const group=category+(board?'/populated':'/empty')
      counts[group]=(counts[group]??0)+1
      let guide
      do{guide=brief(category,row.calls,r)}while(guided.has(digest(guide)))
      guided.add(digest(guide))
      const plan={id,family,split:'train',category,scene,focus,board:board?.id??null,
        guide,calls:row.calls,reply:row.reply,witness:row.id}
      if(category==='knowledge')relations[guide.relation]=(relations[guide.relation]??0)+1
      else plan.openingAxis=row.openingAxis
      const calls=plan.calls.map(c=>[c.type,Object.entries(c.args).sort()])
      const stateKey=digest([scene,focus,calls,plan.openingAxis])
      plan.key=digest([stateKey,guide])
      programs.add(digest(calls))
      states.add(stateKey)
      assert(!unique.has(plan.key))
      unique.add(plan.key)
      try{Object.assign(plan,await witness(row,plan))}
      catch(error){console.error(id,row.id,row.category);throw error}
      rows.push(plan)
    }
    if((i+1)%100===0)console.log('verified',rows.length)
  }
}finally{await runtime.lib.close();await close()}
assert.equal(boards.length,0)
assert.equal(programs.size,1001)
assert.equal(guided.size,3000)
assert(Object.values(counts).every(n=>n===500))
// Balance all six starts per packet with 16 or 17 rows each, rotating the surplus.
// A cycle of three packets covers 50 situations from each stratum.
const strata=categories.flatMap(category=>[false,true].map(present=>
  shuffled(rows.filter(p=>p.category===category&&!!p.board===present),r)))
const arranged=[]
for(let i=0;i<30;i++){
  const group=strata.flatMap((bucket,j)=>bucket.splice(0,Math.floor(j/2)===((i+Math.floor(i/3))%3)?16:17))
  assert.equal(group.length,100)
  arranged.push(...shuffled(group,r))
}
assert(strata.every(s=>!s.length))
const raw=arranged.map(p=>JSON.stringify(p)+'\n').join('')
const info={count:rows.length,sha256:digest(raw),reader:readerId,archives,source:selection.inputs,boardHash,
  counts,relations,decisions,distinctBriefs:guided.size,distinctPrograms:programs.size,
  distinctStatesCallsAndFirstAxes:states.size,distinctKnowledgeTerms:new Set(rows.filter(p=>p.category==='knowledge').map(p=>p.guide.term)).size}
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'plans.jsonl.gz'),gzipSync(raw),{flag:'wx'})
writeFileSync(join(out,'allocation.json'),JSON.stringify(info)+'\n',{flag:'wx'})
console.log(info)
