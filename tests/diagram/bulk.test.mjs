import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {applyProfile} from '../../wireVMTools/common/profile.mjs'
import {expandedRequest} from '../../wireVMTools/common/request.mjs'
import {initial,start,add} from '../../wireVMTools/diagram/scene.mjs'
import {parseProgram} from '../../wireVMTools/common/vm.mjs'
import {all,get} from '../../wireVMTools/common/wires.mjs'
import {dump,restore} from '../../wireVMTools/common/state.mjs'

const rt=applyProfile(runtime),host=rt.host
const scene=()=>initial([['Alder','blue'],['Birch','red'],['Oak','blue'],['Rye','teal']])
const setup=()=>start(scene())
const large=n=>start(initial(Array.from({length:n},(_,i)=>[i?'Bay '+i:'Alder','blue'])))
const seed=()=>{
  let s=scene()
  for(const [start,end,label] of [['obj1','obj2','Marked'],['obj1','obj2','Also'],['obj3','obj1','Back']])
    [s]=add(s,'edge',label,{start,end,tail:70,tip:200,colour:'teal'})
  ;[s]=add(s,'group','Grove',{members:['obj1','obj3']})
  return start(s)
}
const save=s=>dump(host,s)
const roundtrip=s=>restore(host,save(s))
const edges=s=>s.scene.objects.filter(o=>o.kind==='edge').map(o=>[o.start,o.end])
const find=(r,type)=>r.observations.findLast(w=>w.type===type)
const callAll='draw-all revision=$rev'
const connect='draw-arrows anchor=$obj1 members=$d1 direction=$draw.direction.out'
const program=commands=>parseProgram(commands.map((c,i)=>'@t'+(i+1)+' tool.'+c).join('\n'))
async function replay(s,text,commands,runtime=rt){
  const before=dump(runtime.host,s)
  try{
    const req=expandedRequest(runtime,s,[],text)
    for(const c of program(commands))await req.step(c)
    const r=req.finish()
    assert.equal(r.session.index,s.index+2)
    assert.equal(r.events.filter(w=>w.type.startsWith('tool.')).length,commands.length)
    assert(!r.calls.some(c=>c.type==='tool.draw-export'))
    assert.equal(dump(runtime.host,restore(runtime.host,dump(runtime.host,r.session))),dump(runtime.host,r.session))
    return {...r,positions:req.enc.features.length}
  }finally{assert.equal(dump(runtime.host,s),before)}
}
test('isolated menus and one published revision beyond twelve arrows',async()=>{
  assert.equal(runtime.lib.config.ops.length,67)
  assert.equal(rt.lib.config.ops.length,96)
  const text='Connect Alder to all other nodes.'
  const s=large(15)
  const r=await replay(s,text,[callAll,connect])
  assert.equal(r.session.scene.revision,1)
  assert.equal(r.session.back.length,1)
  assert.equal(edges(r.session).length,14)
  assert.equal(r.events.filter(w=>w.type==='draw.revision').length,1)
  assert.equal(all(find(r,'draw.changes'),'created').length,14)
  assert.deepEqual(all(find(r,'draw.changes'),'omitted'),['obj1'])
  assert(r.svg.includes('data-from="obj1"'))
  const undone=await replay(roundtrip(r.session),'Undo that change.',['draw-undo revision=$rev'])
  assert.deepEqual(undone.session.scene.objects,s.scene.objects)
  const redone=await replay(undone.session,'Redo it.',['draw-redo revision=$rev'])
  assert.deepEqual(edges(redone.session),edges(r.session))
  await assert.rejects(replay(large(65),text,[callAll,connect]),/Position budget/)
})

test('direction, parallel edges and idempotent repeat, including incoming and mutual',async()=>{
  const s=seed(),before=s.scene.objects
  const out=await replay(s,'Connect Alder to the others.',[callAll,connect])
  assert.deepEqual(out.session.scene.objects.slice(0,8),before)
  assert.deepEqual(edges(out.session).slice(3),[['obj1','obj3'],['obj1','obj4']])
  assert.deepEqual(all(find(out,'draw.changes'),'omitted'),['obj1','obj5','obj6'])
  assert(out.response.includes('Alder → Oak'))
  const repeat=await replay(out.session,'Connect Alder to the others.',[callAll,connect])
  assert.equal(repeat.changed,false)
  assert.equal(get(find(repeat,'draw.result'),'status'),'unchanged')
  assert.deepEqual(repeat.session.scene,out.session.scene)
  assert.equal(repeat.session.back.length,1)
  const incoming=await replay(s,'Point all nodes at Alder.',[callAll,connect.replace('.out','.in')])
  assert.deepEqual(edges(incoming.session).slice(3),[['obj2','obj1'],['obj4','obj1']])
  const both=await replay(setup(),'Use both directions with Alder.',[callAll,connect.replace('.out','.both')])
  assert.equal(edges(both.session).length,6)
  assert.equal(edges(both.session).filter(([x,y])=>x===y).length,0)
})
