// Training witnesses only. Prior selection and subsequent reads are diagnostic
// transactions. Neither appears in a visitor turn or in the training trail.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {parseArgs} from 'node:util'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {get,all} from '../../../wireVMTools/common/wires.mjs'
import {start,dimensions,round} from '../../../wireVMTools/diagram/scene.mjs'
import {file,digest} from '../backward31/core.mjs'
import {tool,withValue} from '../drawPlans38/world.mjs'
import {edit,verify as verifyDirect} from '../contrasts74/world.mjs'
import {schedule,coverage} from './enumerate.mjs'
import {themes,situation,board} from './world.mjs'

export const checksum=bytes=>createHash('sha256').update(bytes).digest('hex')
export function sources(){
  const files=['plans.mjs','verify.mjs','world.mjs','enumerate.mjs','../contrasts74/world.mjs',
    '../backward31/core.mjs','../drawPlans38/world.mjs','../../../models/common/release.mjs',
    ...['common/vm','common/state','common/wires','common/tool-contract','diagram/scene',
      'diagram/draw','diagram/lookup','diagram/lookup-book','diagram/reference-book',
      'diagram/parameters/target','diagram/svg','misc/acknowledgement','misc/reply']
      .map(name=>'../../../wireVMTools/'+name+'.mjs'),
    ...['catalog.sop','palette.csv','values.sop'].map(name=>'../../../../sop-llm-dataset/worlds/diagram/editor/'+name),
    '../../../../sop-llm-dataset/schemas/diagram/tools/editor.sop']
  return {...Object.fromEntries(files.map(name=>[name,checksum(readFileSync(new URL(name,import.meta.url)))])),
    lookup41:checksum(readFileSync(file('../lookup41/plans45.jsonl.gz')))}
}

export async function witnessHost(fn){
  const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  try{
    runtime.host.discussionFocus=true
    return await fn(runtime)
  }finally{await runtime.lib.close()}
}

function execute(runtime,state,calls,values=[]){
  const controls=[...new Set(values)].map(withValue)
  const tx=begin(runtime.host,runtime.parse,state,[],controls)
  const {world,names}=tx.projection
  const before=digest(tx.projection.scene)
  const outcomes=[]
  for(const cmd of calls){
    const rows=tx.step(cmd)
    assert.equal(rows[0].type,cmd.type)
    for(const [role,address] of Object.entries(cmd.args))assert.equal(get(rows[0],role),address)
    if(cmd.type==='tool.draw-find'){
      const result=rows.find(w=>w.type==='draw.outcome')
      assert.equal(get(result,'status'),'found')
      assert(!get(result,'guessed')&&!all(result,'skipped').length)
      const objects=all(result,'object')
      assert.equal(objects.length,1)
      outcomes.push({objects,basis:all(result,'basis')})
    }
  }
  const result=tx.finish()
  assert.equal(result.requested.length,calls.length)
  assert.equal(result.calls.at(-1).type,'tool.halt')
  const {session}=result
  assert(!session.pending)
  assert.deepEqual(session.world,world)
  assert.deepEqual(session.names,names)
  const receipt={calls,before,changed:result.changed,effect:digest(session.scene),focus:session.focus,
    outcomes,events:digest(result.events),response:digest(result.response),svg:digest(result.svg)}
  return {session,receipt}
}

function predecessor(runtime,scene,focus){
  if(!focus)return null
  const {receipt,session}=execute(runtime,start(scene),[tool('select',{target:focus})])
  assert(!receipt.changed)
  assert.equal(session.focus,focus)
  assert.deepEqual(session.scene,scene)
  return receipt
}

function follow(runtime,after,goal){
  const {focus,scene}=after
  const target=focus||goal.references[0]?.object
  if(!target){
    const {session,receipt}=execute(runtime,after,[tool('inventory',{revision:'rev'})])
    assert(!receipt.changed)
    assert.deepEqual(session.scene,scene)
    return receipt
  }
  const object=scene.objects.find(o=>o.id===target)
  const phrase=focus?'it':object.label
  const inspection=edit('inspect',[object],[phrase])
  const {receipt,session}=execute(runtime,after,inspection.calls,[phrase])
  assert(!receipt.changed)
  assert.deepEqual(receipt.outcomes[0].objects,[target])
  assert.deepEqual(session.scene,scene)
  assert.equal(session.focus,target)
  return {...receipt,phrase,target}
}

function expectedChange(host,scene,goal,after){
  const {action,value,references}=goal
  const next=after.scene
  assert.equal(next.revision,scene.revision+1)
  assert.deepEqual(next.bars,scene.bars)
  if(action==='node'||action==='arrow'){
    assert.equal(next.serial,scene.serial+1)
    assert.deepEqual(next.objects.slice(0,-1),scene.objects)
    const added=next.objects.at(-1)
    assert.equal(added.id,'obj'+next.serial)
    assert.equal(after.focus,added.id)
    if(action==='node'){
      assert.equal(added.kind,'node')
      assert.equal(added.label,value)
      assert.deepEqual(next.layout,{...scene.layout,order:[...scene.layout.order,added.id]})
    }else{
      assert.equal(added.kind,'edge')
      assert.deepEqual([added.start,added.end],references.map(r=>r.object))
      assert(!scene.objects.some(o=>o.start===added.start&&o.end===added.end))
      assert.deepEqual(next.layout,scene.layout)
    }
    return {id:added.id,before:null,after:added}
  }
  const id=references[0].object
  assert.equal(after.focus,id)
  const before=scene.objects.find(o=>o.id===id)
  const changed={...before}
  if(action==='scale'){
    const sizes=Object.keys(host.book.scale),direction=value==='grow'?1:-1
    const size=sizes[sizes.indexOf(before.size)+direction]
    if(size)changed.size=size
    else{
      const [w,h]=dimensions(host,before)
      changed.width=round(w*1.25**direction)
      changed.height=round(h*1.25**direction)
    }
  }else changed[action==='rename'?'label':action]=value
  assert.notDeepEqual(changed,before)
  assert.deepEqual(next,{...scene,revision:scene.revision+1,objects:scene.objects.map(o=>o.id===id?changed:o)})
  return {id,before,after:changed}
}

function one(runtime,common,kind,intent,selection){
  const {pair,scene,focus,goal}=common
  const id=pair+'-'+kind
  const twin=pair+(kind==='edit'?'-remark':'-edit')
  const state={...start(scene),focus}
  // The archived verifier also runs the direct program without lookup calls.
  const trail=verifyDirect(runtime,scene,[[intent]],focus)
  const values=kind==='edit'?goal.spans:[]
  const {session,receipt}=execute(runtime,state,trail[0].calls,values)
  assert.equal(receipt.changed,kind==='edit')
  assert.equal(receipt.effect,trail[0].effect)
  assert.equal(receipt.focus,trail[0].focus)
  assert.deepEqual(receipt.outcomes.map(r=>r.objects),intent.hints.map(h=>h.objects))
  let delta=null
  if(kind==='edit'){
    delta=expectedChange(runtime.host,scene,goal,session)
    assert.equal(session.back.length,1)
  }else{
    assert.deepEqual(session.scene,scene)
    assert.equal(receipt.before,receipt.effect)
    assert.equal(session.focus,focus)
    assert.equal(session.back.length,0)
    assert.deepEqual(intent.calls,[{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}])
  }
  const continuation=follow(runtime,session,goal)
  const program=digest([scene,focus,trail.map(t=>t.calls)])
  // Empty-board remarks share an acknowledgement call. The actual topic
  // (including the unique draft label) distinguishes their full meaning.
  const key=digest([program,goal.action,goal.value,goal.references.map(r=>[r.role,r.object,r.phrase])])
  const proof={before:receipt.before,source:digest(scene),selection,transaction:receipt,delta,continuation}
  return {...common,id,twin,kind,key,program,trail,proof}
}

export function verifyPair(runtime,draft){
  const {common}=draft
  const {scene,focus,cell,guide,goal,pair,family}=common
  const snapshot=digest(scene)
  const selection=predecessor(runtime,scene,focus)
  const plans=['edit','remark'].map(kind=>one(runtime,common,kind,draft[kind],selection))
  assert.equal(digest(scene),snapshot)
  assert.notEqual(plans[0].key,plans[1].key)
  assert.notEqual(plans[0].trail[0].effect,plans[1].trail[0].effect)
  const task={pair,family,ids:plans.map(p=>p.id),keys:plans.map(p=>p.key),board:board(scene,focus),goal,guide,cell}
  return {plans,task}
}

async function check(out){
  const bytes=name=>readFileSync(join(out,name))
  const json=name=>JSON.parse(bytes(name))
  const rows=name=>{
    const raw=name.endsWith('.gz')?gunzipSync(bytes(name)):bytes(name)
    return raw.length?raw.toString().trimEnd().split('\n').map(JSON.parse):[]
  }
  const manifest=json('manifest.json')
  for(const [name,hash] of Object.entries(manifest.files))assert.equal(checksum(bytes(name)),hash,name)
  assert.deepEqual(manifest.sources,sources())
  const {pool,sources:labels}=themes()
  assert.deepEqual(manifest.themes,labels)
  const design=schedule(manifest.options)
  const tasks=rows('tasks.jsonl'),plans=rows('plans.jsonl.gz'),choices=rows('choices.jsonl.gz')
  const allocation=json('allocation.json')
  assert.equal(allocation.sha256,checksum(gunzipSync(bytes('plans.jsonl.gz'))))
  assert.equal(allocation.count,plans.length)
  assert.equal(choices.length,design.pairs)
  assert.equal(tasks.length,design.pairs)
  assert.equal(plans.length,tasks.length*2)
  assert.equal(new Set(plans.map(p=>p.key)).size,plans.length)
  assert.equal(new Set(plans.map(p=>p.id)).size,plans.length)
  assert.equal(bytes('coverage.tsv').toString(),coverage(design,tasks,rows('attempts.jsonl.gz')))
  await witnessHost(runtime=>{
    for(const [i,item] of design.selection.entries()){
      const {theme,attempt,seed}=choices[i]
      const draft=situation(item,pool[theme],attempt)
      assert.equal(seed,draft.seed)
      const rebuilt=verifyPair(runtime,draft)
      assert.deepEqual(rebuilt.task,tasks[i])
      assert.deepEqual(rebuilt.plans,plans.slice(2*i,2*i+2))
    }
  })
  console.log({verified:plans.length,pairs:tasks.length,sha256:allocation.sha256})
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {values:{out}}=parseArgs({options:{out:{type:'string'}}})
  assert(out)
  await check(out)
}
