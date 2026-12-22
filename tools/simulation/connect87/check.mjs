// Isolated contract and real-reader checks. No policy is scored here.
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {policy} from '../arms.mjs'
import {aligned,close,readerId} from '../contrasts74/reader.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const cases=[
  ['Connect Depot to Ship Yard.',[['Depot','Ship Yard']],[[2,1]]],
  ['An arrow from Ship Yard to Depot.',[['Ship Yard','Depot']],[[1,2]]],
  ['From Depot to Station, then from Station to Ship Yard.',[['Depot','Station'],['Station','Ship Yard']],[[2,3],[3,1]]],
  ['Link it to Station.',[['it','Station']],[[1,3]],'obj1'],
  ['Link Depot to Depot.',[['Depot','Depot']],[]],
  ['Connect blue to Depot.',[['blue','Depot']],[]],
  ['Connect Mars to Station.',[['Mars','Station']],[]],
  ['Connect Depot to Station, then blue to Station.',[['Depot','Station'],['blue','Station']],[[2,3]]],
  ['Join a colour to Depot.',[['@p.colour','Depot']],[]]
]
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const old=await policy(runtime,'frozen')
const host={...runtime.host,sourceOrder:true,segmentValues:true,partialResults:true,nominalSpans:true,
  discussionFocus:true,connectHints:true,parameterRules:{arrow:true}}
const active=await policy({...runtime,host},'frozen')
const a=old.lib.config,b=active.lib.config
for(const key of ['ops','slots','domain','types'])assert.deepEqual(b[key].slice(0,-1),a[key])
for(const key of ['classes','public'])assert.deepEqual(b[key],a[key])
assert.equal(b.ops.at(-1),'tool.draw-connect')
assert.deepEqual(b.types.at(-1),{from:'vm.value',to:'vm.value'})
assert.notEqual(a.dataset,b.dataset)
const report={control:a.dataset,extended:b.dataset,reader:readerId,examples:[]}
try{
  for(const [say,hints,expected,focus=''] of cases){
    const reading=await aligned(say)
    const state={...start(initial([['Ship Yard','blue'],['Depot','orange'],['Station','blue']])),focus}
    const tx=request(active,state,sentences(reading.syntax,reading.sourceOrder))
    const pin=name=>{
      if(name.startsWith('@'))return name.slice(1)
      const options=tx.inputWires.filter(w=>w.type==='vm.value'&&get(w,'text')===name)
      const chosen=options.find(w=>w.id.startsWith('segment.'))??options[0]
      assert(chosen,'Missing reading for '+name+' in '+say)
      return chosen.id
    }
    const plan=hints.map(([from,to])=>({type:'tool.draw-connect',args:{from:pin(from),to:pin(to)}}))
    let i=0
    const out=await tx.predict({begin:()=>enc=>{
      const next=plan[i++]??null
      wireTarget(b,enc,next)
      return next
    }})
    const scene=out.session?.scene??state.scene
    const edges=scene.objects.filter(o=>o.kind==='edge').map(o=>[o.start,o.end])
    const receipt={say,reading,plan,expected,edges,receipts:out.receipts,decisions:out.decisions,error:out.error}
    report.examples.push(receipt)
    console.log(say,edges,out.error??out.receipts?.map(r=>r.issue??r.resolution?.rule))
    assert.deepEqual(edges,expected.map(pair=>pair.map(k=>'obj'+k)))
    assert.equal(scene.revision,state.scene.revision+expected.length)
    assert.equal(state.scene.objects.length,3)
    assert.deepEqual(out.calls,plan)
    if(expected.length===plan.length){
      assert(!out.error&&!out.partial)
      assert.equal(out.decisions,plan.length+1)
      assert(out.receipts.every(r=>r.resolution.endpoints.from&&r.resolution.endpoints.to))
    }else assert(out.partial||out.error)
  }
}finally{
  await runtime.lib.close()
  await close()
  writeFileSync(process.argv[2],JSON.stringify(report)+'\n',{flag:'wx'})
}
