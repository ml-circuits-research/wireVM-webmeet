// Typed fixtures for the contract and the executor. No policy inference.
import assert from 'node:assert/strict'
import {after,test} from 'node:test'
import {openModel} from '../../../models/common/release.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {initial,start,add} from '../../../wireVMTools/diagram/scene.mjs'
import {wire,str,atom,ref,handle} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {policy} from '../arms.mjs'
import {targeted} from './relabel.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
after(()=>runtime.lib.close())
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,discussionFocus:true,
  partialResults:true,targetHints:true,composeKnowledge:true})
const active=exchangeProjection(await policy(runtime,'frozen'),'input4',()=>assert.fail('unexpected reader'))
const base=initial([['Jade','blue'],['Plum','orange'],['Frost','blue']])
const state=start(base)
const linked=start(add(base,'edge','Passage',{start:'obj1',end:'obj2'})[0])
const value=x=>'literal.'+handle(x)
const find=name=>({type:'tool.draw-find',args:{query:value(name)}})
const colour=(target,name='green')=>({type:'tool.draw-set',args:{target,property:'p.colour',value:value(name)}})
const label=target=>({type:'tool.draw-set',args:{target,property:'p.label',value:value('Hearth')}})
const rename=target=>({type:'tool.draw-rename',args:{target,name:value('Hearth')}})
const scale=target=>({type:'tool.draw-scale',args:{target,direction:'p.grow'}})
const inspect=target=>({type:'tool.draw-inspect',args:{target}})
function clause(verb,...names){
  const rows=[wire('c','syntax.clause',atom('form','imperative'),str('verb',verb),
    ...names.map((_,i)=>ref('complement','n'+i))),
    ...names.map((v,i)=>wire('n'+i,'syntax.nominal',str('head',v)))]
  rows.sourceOrder=[verb,...names].map((value,i)=>({value,wires:[rows[i].id],first:i,last:i}))
  return rows
}
async function execute(session,syntax,calls){
  const tx=request(active,session,syntax),targets=[]
  for(const call of calls){
    targets.push(wireTarget(active.lib.config,tx.enc,call))
    await tx.step(call)
  }
  targets.push(wireTarget(active.lib.config,tx.enc,null))
  return {enc:tx.enc,targets,...tx.finish(),observations:tx.observations,calls}
}
async function convert(session,syntax,calls){
  const old=await execute(session,syntax,calls)
  return targeted(active,session,syntax,calls,old,execute)
}
function replay(session,syntax,calls){
  let index=0
  return request(active,session,syntax).predict({begin:()=>()=>calls[index++]??null})
}
for(const [verb,subject,id,make,words,session] of [
  ['Colour','Jade','obj1',colour,['green'],state],
  ['Rename','Frost','obj3',rename,['Hearth'],state],
  ['Enlarge','Plum','obj2',scale,[],state],
  ['Rename','Passage','obj4',rename,['Hearth'],linked],
  ['Label','Passage','obj4',label,['Hearth'],linked]
]){
  test(verb+' '+subject+' produces a single proven edit and STOP',async()=>{
    const syntax=[clause(verb,subject,...words)]
    const calls=[find(subject),make(id)]
    const result=await convert(session,syntax,calls)
    const operation=make(value(subject))
    assert.deepEqual(result.calls,[operation],JSON.stringify(result.audit))
    assert.equal(result.targets.length,2)
    assert.equal(result.targets[1][1],0)
    assert.equal(result.session.focus,id)
    const [change]=result.audit.changes
    assert.equal(change.step,1)
    assert.equal(change.target,id)
    assert.deepEqual(change.args,operation.args)
    assert.equal(change.clause.id,'u0.c')
    assert.deepEqual(change.clause.target,['u0.c'])
    assert.deepEqual(change.evidence.target,['u0.n0'])
    const direct=await replay(session,syntax,[operation])
    const receipt=direct.receipts[0].resolution
    assert.equal(receipt.rule,'target')
    assert.equal(receipt.target.id,value(subject))
    assert.equal(receipt.hint.target,subject)
    assert.equal(receipt.resolved.target,id)
    assert.deepEqual(receipt.target.result.objects,[id])
    assert.deepEqual(result.session.scene,direct.session.scene)
  })
}

test('two independent replacements preserve ordered edits, focus and next-turn input',async()=>{
  const syntax=[clause('Paint','Jade','green'),clause('Rename','Plum','Hearth')]
  const calls=[find('Jade'),colour('obj1'),find('Plum'),rename('obj2')]
  const prior=await execute(state,syntax,calls)
  const result=await targeted(active,state,syntax,calls,prior,execute)
  assert.deepEqual(result.calls,[colour(value('Jade')),rename(value('Plum'))],JSON.stringify(result.audit))
  assert.deepEqual(result.audit.changes.map(c=>c.clause.id),['u0.c','u1.c'])
  const later=[clause('Enlarge','Hearth')]
  const a=request(active,prior.session,later),b=request(active,result.session,later)
  assert.deepEqual(a.enc.handles,b.enc.handles)
  assert.deepEqual(a.enc.features,b.enc.features)
  const next=await replay(result.session,later,[scale(value('Hearth'))])
  assert.equal(next.session.focus,'obj2')
})

test('public, absent, ambiguous, and wrong-kind targets cannot mutate the board',async()=>{
  const syntax=[clause('Enlarge','blue','Absent','Passage')]
  const tx=request(active,linked,syntax)
  assert.throws(()=>wireTarget(active.lib.config,tx.enc,scale('p.colour')),/Unreachable pointer/)
  await assert.rejects(tx.step(scale('p.colour')),/Missing or incompatible reference/)
  for(const target of ['blue','Absent','Passage']){
    const result=await replay(linked,syntax,[scale(value(target))])
    assert(result.error)
    assert.equal(result.receipts[0].resolution.decision,'ask')
    assert.deepEqual(result.session,linked)
  }
  assert.throws(()=>wireTarget(active.lib.config,tx.enc,inspect(value('Passage'))),/Unreachable pointer/)
})

test('a rejected target has no side effects on the following independent edit',async()=>{
  const syntax=[clause('Enlarge','blue'),clause('Rename','Plum','Hearth')]
  const result=await replay(state,syntax,[scale(value('blue')),rename(value('Plum'))])
  assert.equal(result.partial,true)
  assert.equal(result.receipts[0].resolution.decision,'ask')
  assert.equal(result.receipts[1].resolution.resolved.target,'obj2')
  assert.equal(result.session.scene.revision,1)
  assert.equal(result.session.scene.objects[1].label,'Hearth')
  assert.equal(result.session.scene.objects[0].size,'medium')
})

test('a unique fallback keeps the lookup method and skipped evidence but cannot train a direct edit',async()=>{
  const subject='Jade shed',syntax=[clause('Enlarge',subject)]
  const result=await replay(state,syntax,[scale(value(subject))])
  const {target}=result.receipts[0].resolution
  assert.equal(target.result.guessed,'overlap')
  assert.deepEqual(target.result.skipped,['shed'])
  assert.equal(result.session.focus,'obj1')
  const calls=[find(subject),scale('obj1')]
  const converted=await convert(state,syntax,calls)
  assert.deepEqual(converted.calls,calls)
  assert.equal(converted.audit.reasons['guessed lookup'],1)
})

for(const [why,syntax,calls] of [
  ['different clauses',[clause('Enlarge','Jade'),clause('Paint','green')],[find('Jade'),colour('obj1')]],
  ['multiple clauses for target',[clause('Enlarge','Jade'),clause('Paint','Jade','green')],[find('Jade'),colour('obj1')]],
  ['no adjacent lookup',[clause('Paint','Jade','green')],[colour('obj1')]],
  ['nonunique lookup',[clause('Paint','blue','green')],[find('blue'),colour('obj1')]],
  ['nonunique lookup',[clause('Paint','Absent','green')],[find('Absent'),colour('obj1')]],
  ['lookup target reused',[clause('Paint','Jade','green')],[find('Jade'),colour('obj1'),inspect('obj1')]],
  ['unrelated lookup',[clause('Paint','Jade','green')],[find('Jade'),colour('obj2')]]
]){
  test('retain the original '+why+' '+calls[0].args.query,async()=>{
    const result=await convert(state,syntax,calls)
    assert.deepEqual(result.calls,calls)
    assert.equal(result.audit.reasons[why],1,JSON.stringify(result.audit))
  })
}
