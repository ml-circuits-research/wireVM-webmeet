import {test} from 'node:test'
import assert from 'node:assert/strict'
import declared from '../../../wireVMTools/common/effect-profile.mjs'
import {atom,perception,ref,str,wire,get} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {initial} from '../../../wireVMTools/diagram/scene.mjs'
import {encodeCircuit,bundle} from '../../../models/common/encoder.mjs'
import {space} from '../../../models/common/space.mjs'
import {currentInputs,dataset,install,prepare} from './runtime.mjs'
import {fixtures} from './sources.mjs'
import {localCodec,role} from './symbols.mjs'
import {operation} from './cardinals.mjs'

const assets=await fixtures()
const {catalog,baseline,menu}=assets
const host={...assets.host,positions:menu.positions}
function dedicated(){
  return {host:{...host},inputCondition:'input4',lib:{profile:declared.profile,config:{
    ...baseline,classes:menu.classes.slice(0,-1),public:catalog
  }}}
}
function reading(){
  const noun=wire('n1','syntax.nominal',str('dependent','four'),str('head','5'))
  const noun2=wire('n2','syntax.nominal',str('head','13'))
  const clause=wire('c1','syntax.clause',atom('form','fragment'),ref('complement','n1'),ref('complement','n2'))
  return [[clause,noun,noun2]]
}
const source=perception(host,reading(),0)
const live=source.filter(w=>w.type.startsWith('syntax.')).map((w,i)=>
  wire('live.'+i,'profile.live-source',atom('turn',1),str('wire',w.id),ref('syntax',w.id)))

test('the authorized contract is opt-in and class IDs agree with the training codec',async()=>{
  const before=dedicated(),current=dedicated(),pointer=current.lib.config
  await install(current,assets)
  assert.equal(current.lib.config,pointer)
  assert.equal(current.lib.config.dataset,dataset)
  assert.deepEqual(pointer.classes,menu.classes)
  assert.deepEqual(pointer.domain,menu.domain)
  assert.equal(before.lib.config.dataset,baseline.dataset)
  assert.deepEqual(before.lib.profile.fields[operation].name.to,['vm.value'])
  assert.deepEqual(current.lib.profile.fields[operation].name.to,['vm.value','vm.num'])
  assert.deepEqual(current.host.quantity.prepare(source).proofs.map(p=>p.quantity),[4,5,13])
  await assert.rejects(()=>install(current,assets))
  await assert.rejects(()=>install({...dedicated(),inputCondition:'input1'},assets))
  await assert.rejects(()=>install(dedicated(),{...assets,checks:{...assets.checks,version:'other'}}))
  const wrong=dedicated()
  wrong.lib.config.classes.reverse()
  await assert.rejects(()=>install(wrong,assets))
})

test('every option, role, feature, vector and address agrees with linked JS batch encoding',()=>{
  const config={...menu,public:catalog}
  const codec=localCodec(assets)
  const [n,options]=codec.encode(reading())
  const symbols=codec.symbols()
  const numbers=prepare(host,source,assets)
  const project=space(config)
  const data=currentInputs([...source,...numbers.added],live)
  const enc=encodeCircuit(config,[],data)
  const old=encodeCircuit({...config,classes:menu.classes.slice(0,-1)},[],[...source,...live])
  const boundary=old.handles.length-1
  const count=numbers.added.length
  assert.equal(n,live.length)
  assert.equal(count,options.length)
  assert.deepEqual(enc.handles.slice(0,boundary),old.handles.slice(0,boundary))
  for(const [k,opt] of options.entries()){
    const pos=boundary+k,code=pos-menu.constants
    const {linked,edges}=project(enc.features[code])
    const proof=numbers.proofs[k]
    assert.equal(enc.handles[pos],opt.id)
    assert.equal(enc.types[pos],config.classes.indexOf('vm.num'))
    assert.deepEqual(edges,[[enc.handles.indexOf(proof.nominal),role]])
    assert.equal(get(live[opt.owner],'syntax'),proof.nominal)
    assert.deepEqual(linked,symbols[opt.quantity].features)
    const vector=Buffer.from(Int8Array.from(bundle(linked,menu.dim)).buffer)
    assert.equal(vector.toString('base64'),symbols[opt.quantity].vector)
    const target=wireTarget(config,enc,{type:operation,args:{name:proof.id}})
    assert.equal(target[2],pos)
  }
  const goal={type:operation,args:{name:'literal.5'}}
  assert.equal(wireTarget(config,enc,goal)[2],wireTarget(config,old,goal)[2])
  // Linked graph position changes must cover calls that refer to objects
  // produced by earlier calls in the same turn, including their observations.
  const follow=[wire('t1',operation,ref('name','literal.5')),
    wire('created','draw.node',str('id','created')),
    wire('view','draw.focus',ref('object','created'))]
  enc.add(follow)
  old.add(follow)
  const edit={type:'tool.draw-rename',args:{target:'created',name:'literal.13'}}
  const oldGoal=wireTarget(config,old,edit),afterGoal=wireTarget(config,enc,edit)
  assert.equal(afterGoal[0],oldGoal[0]+count)
  assert.equal(afterGoal[2],oldGoal[2]+count)
  assert.equal(afterGoal[3],oldGoal[3])
  for(const [i,f] of old.features.entries()){
    const before=project(f),after=project(enc.features[i+(i+menu.constants>=boundary?count:0)])
    assert.deepEqual(after.linked,before.linked)
    assert.deepEqual(after.edges,before.edges.map(([j,r])=>[j>=boundary?j+count:j,r]))
  }
})

test('a counted call publishes exactly once and the same literal remains a name',async()=>{
  const active=await install(dedicated(),assets)
  const q=active.host.quantity.prepare(source)
  const mem=new Map([...host.public,...source,...q.added].map(w=>[w.id,w]))
  const number=q.added[1]
  assert.equal(q.accepts(operation,'name',number,mem),true)
  assert.equal(q.accepts(operation,'name',mem.get('literal.5'),mem),false)
  assert.equal(q.accepts('tool.draw-rename','name',number,mem),false)
  const call=wire('t1',operation,ref('name',number.id))
  validateWire(active.lib.profile,call,mem)
  mem.set(call.id,call)
  const events=[call]
  const put=w=>{
    assert(!mem.has(w.id))
    mem.set(w.id,w)
    events.push(w)
  }
  const result=q.apply({by:'t1',mem,scene:initial([]),history:'',put})
  q.check(events,mem,['document'])
  assert.equal(events.length,14)
  assert.equal(result.scene.objects.length,5)
  assert.equal(result.receipt.proof.id,number.id)
  assert.equal(result.scene.revision,1)
  assert.equal(result.focus,'obj5')
  assert.throws(()=>q.check(events.filter(w=>w.id!=='obj2'),mem,['document']))
  assert.throws(()=>q.check(events,mem,['memory']))
  assert.throws(()=>q.apply({by:'t1',mem,scene:result.scene,history:'undo',put}))
})
