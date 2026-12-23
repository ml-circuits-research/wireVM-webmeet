// Mechanical witnesses only. The nominal controls are constructed from the
// planned references and never go into an authored reading or learner input.
import assert from 'node:assert/strict'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {all,atom,get,ref,str,wire} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {render,verifyImage} from '../../../wireVMTools/diagram/svg.mjs'
import {digest,literal} from '../backward31/core.mjs'
import {createNodes} from '../quantity100/create.mjs'
import {quantityInputs,operation} from '../quantity100/cardinals.mjs'
import {dataset} from '../quantity100/runtime.mjs'
import {fold,stage} from './design.mjs'

function controls(mentions){
  const nouns=mentions.map(({parts},i)=>wire('n'+i+'x'+digest(parts).slice(0,12),'syntax.nominal',
    ...parts.map((p,j)=>str(j===parts.length-1?'head':'dependent',p))))
  const head=wire('clause','syntax.clause',atom('form','fragment'),...nouns.map(n=>ref('complement',n.id)))
  return [[head,...nouns]]
}

export function prepare(active,assets){
  const {catalog,menu,index,contract}=assets
  assert.equal(menu.dataset,dataset)
  for(const k of ['positions','ops','slots'])assert.deepEqual(menu[k],active.lib.config[k],k)
  assert.deepEqual(menu.classes.slice(0,-1),active.lib.config.classes)
  assert.deepEqual(catalog.map(w=>w.id),active.lib.config.public.map(w=>w.id))
  // No author exists at this stage. Supply typed controls directly, never
  // synthetic source offsets. The post-author replay reconstructs every slot.
  const host={...active.host,sourceOrder:false}
  assert(!host.quantity)
  return {host,parse:active.parse,tools:active.tools,config:{...menu,public:catalog},index,contract}
}

export function validatePlan(p){
  assert.equal(p.zone,stage)
  assert.equal(p.split,'train')
  assert.equal(p.fold,fold(p.family))
  assert.equal(p.trail.length,1)
  const [t]=p.trail
  const {proof,calls}=t
  assert.equal(p.key,digest([p.scene,p.focus,[calls]]))
  assert.equal(p.program,digest([p.scene,calls]))
  assert.equal(p.semantic,digest([p.scene,p.goals.map(g=>g.kind==='count'?['quantity',g.value]:[g.kind,g.label??null])]))
  assert.equal(t.calls.length,p.goals.length)
  assert.equal(proof.before,digest(p.scene))
  assert.equal(proof.dataset,dataset)
  assert.equal(proof.targets.length,calls.length+1)
  assert.equal(proof.targets.at(-1)[1],0)
  assert.equal(proof.steps.length,calls.length)
  assert.deepEqual(proof.numbers.map(({pointer,nominal,...r})=>r),p.context.numbers)
  let focused=p.focus
  let revision=p.scene.revision
  let effect=proof.before
  for(const [i,g] of p.goals.entries()){
    const c=calls[i],step=proof.steps[i]
    assert.equal(step.before,effect)
    if(g.kind==='remark'){
      assert.equal(p.goals.length,1)
      assert.deepEqual(c,{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}})
      assert.equal(step.effect,effect)
      assert.deepEqual(step.created,[])
    }else{
      assert.equal(c.type,operation)
      assert.equal(step.created.length,g.kind==='count'?g.value:1)
      assert.equal(step.revision,++revision)
      if(g.kind==='count'){
        const n=proof.numbers.filter(q=>q.role==='quantity'&&q.goal===i)
        assert.equal(n.length,1)
        assert.equal(n[0].value,g.value)
        assert.equal(n[0].text,g.text)
        assert.equal(c.args.name,n[0].pointer)
        assert.equal(step.form,'quantity')
      }else{
        assert.equal(g.kind,'name')
        assert.equal(c.args.name,literal(g.label))
        assert.equal(step.form,'name')
        assert.deepEqual(step.labels,[g.label])
      }
      focused=step.created.at(-1)
    }
    assert.equal(step.focus,focused)
    effect=step.effect
  }
  assert.equal(t.focus,focused)
  assert.equal(t.effect,effect)
  return true
}

export function witness(teacher,p){
  const {host,parse,tools,config,index,contract}=teacher
  const original=digest(p.scene)
  verifyImage(host,p.scene,render(host,p.scene))
  const state={...start(p.scene),focus:p.focus}
  const tx=begin(host,parse,state,controls(p.context.mentions))
  const options=quantityInputs(tx.inputs,contract,index)
  const current=[...tx.inputs,...options.added]
  const enc=encodeCircuit(config,tx.state,current)
  const numbers=p.context.numbers.map((n,i)=>{
    const q=options.proofs[i]
    assert(q&&q.quantity===n.value&&q.source===n.form&&q.slot===n.slot)
    const [noun]=tx.inputs.filter(w=>w.type==='syntax.nominal'&&w.id===q.nominal)
    assert.equal(noun.slots[n.slot][2],n.text)
    assert.equal(q.nominal,tx.inputs.filter(w=>w.type==='syntax.nominal')[n.mention].id)
    return {...n,pointer:q.id,nominal:q.nominal}
  })
  assert.equal(numbers.length,options.proofs.length)
  const proof={dataset:config.dataset,before:original,fixture:digest(current),numbers,targets:[],steps:[]}
  let scene=p.scene,focus=p.focus
  const inMemory=[...host.public,...tx.state,...current]
  let mem=new Map(inMemory.map(w=>[w.id,w]))
  assert.equal(mem.size,inMemory.length)
  // Prove both typed alternatives are on the menu for the very same span.
  const main=numbers.find(n=>n.role===({name:'numeric-name',count:'quantity',remark:'remark'})[p.context.kind])
  const name=literal(main.text)
  const target=pointer=>wireTarget(config,enc,{type:operation,args:{name:pointer}})
  proof.alternatives={quantity:target(main.pointer),name:target(name)}
  assert.notEqual(proof.alternatives.quantity[2],proof.alternatives.name[2])
  const calls=[]
  for(const [i,g] of p.goals.entries()){
    const call=g.kind==='remark'?{type:'tool.dialog-reply',args:{choice:'speech.ack',source:'user'}}:
      {type:operation,args:{name:g.kind==='count'?main.pointer:literal(g.label)}}
    tools.check(call.type)
    calls.push(call)
    const value=wireTarget(config,enc,call)
    assert.equal(config.ops[value[1]],call.type)
    proof.targets.push(value)
    const before=digest(scene)
    if(g.kind==='remark'){
      const events=tx.step(call)
      enc.add(events)
      const result=tx.finish()
      assert(!result.changed&&!result.session.pending&&result.response)
      assert.equal(result.calls.at(-1).type,'tool.halt')
      assert.equal(result.requested.length,1)
      assert.deepEqual(result.session.scene,p.scene)
      assert.equal(result.session.focus,p.focus)
      assert.equal(result.session.back.length,0)
      proof.steps.push({before,effect:before,focus,created:[],events:digest(events),reply:digest(result.response)})
    }else{
      const pointer=call.args.name
      assert.equal(enc.handles[value[2]],pointer)
      assert.equal(mem.get(pointer).type,g.kind==='count'?'vm.num':'vm.value')
      const command=wire('t'+(i+1),operation,ref('name',pointer))
      const out=createNodes({host,scene,mem,contract,options,
        remainingPositions:config.positions-enc.features.length,
        remainingWires:host.workingWires-mem.size},command)
      verifyImage(host,out.scene,render(host,out.scene))
      assert.equal(digest(scene),before)
      assert.equal(out.scene.revision,scene.revision+1)
      assert.equal(out.scene.objects.length-scene.objects.length,g.kind==='count'?g.value:1)
      for(const [j,o] of scene.objects.entries()){
        const {x,y,...old}=o
        assert.deepEqual({...out.scene.objects[j],x,y},{...old,x,y})
      }
      const fresh=out.scene.objects.slice(scene.objects.length)
      assert.deepEqual(fresh.map(o=>o.id),out.receipt.created)
      assert.deepEqual(all(out.events.at(-1),'object'),out.receipt.created)
      assert.equal(out.focus,fresh.at(-1).id)
      assert(fresh.every(o=>o.kind==='node'))
      assert.equal(out.events.filter(w=>w.type.startsWith('tool.')).length,1)
      assert.equal(out.events.filter(w=>w.type==='draw.revision').length,1)
      assert.equal(get(out.events.at(-1),'text'),out.response)
      assert.equal(new Set(out.scene.objects.filter(o=>o.kind==='node').map(o=>o.label.toLowerCase())).size,
        out.scene.objects.filter(o=>o.kind==='node').length)
      if(g.kind==='name')assert.equal(fresh[0].label,g.label)
      else assert.equal(out.receipt.proof.quantity,g.value)
      enc.add(out.events)
      scene=out.scene
      focus=out.focus
      mem=out.mem
      proof.steps.push({before,effect:digest(scene),focus,revision:scene.revision,form:out.receipt.form,
        created:out.receipt.created,labels:fresh.map(o=>o.label),events:digest(out.events),reply:digest(out.response)})
    }
  }
  proof.targets.push(wireTarget(config,enc,null))
  proof.positions=enc.features.length
  assert(proof.positions<=config.positions&&calls.length<=host.limit)
  assert.equal(digest(p.scene),original)
  if(p.goals.every(g=>g.kind==='name')){
    for(const call of calls)tx.step(call)
    const result=tx.finish()
    assert(result.changed&&!result.session.pending)
    assert.deepEqual(result.session.scene,scene)
    assert.equal(result.session.focus,focus)
    assert.equal(result.session.back.length,1)
    proof.standardVM=true
  }
  const plan={...p,key:digest([p.scene,p.focus,[calls]]),program:digest([p.scene,calls]),
    trail:[{calls,effect:digest(scene),focus,proof}]}
  validatePlan(plan)
  return plan
}
