// Training-source reachability only. The archived counts are available here,
// outside the input projection and executor. No pointer is predicted here.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {sentences} from '../../../models/common/training/translate.mjs'
import {parseProgram} from '../../../wireVMTools/common/vm.mjs'
import {restore} from '../../../wireVMTools/common/state.mjs'
import {initial} from '../../../wireVMTools/diagram/scene.mjs'
import {wire,ref,perception} from '../../../wireVMTools/common/wires.mjs'
import {quantityInputs,operation} from './cardinals.mjs'
import {createNodes} from './create.mjs'
import {fixtures,data,sha} from './sources.mjs'

const file=name=>data('datasets/diagram/counted-shapes-v1/verified/'+name)
const steps=body=>body.trimEnd().split('\n').map(JSON.parse)
const bump=(counts,key)=>counts[key]=(counts[key]??0)+1

export async function coverage(){
  const {host,contract,index,checks}=await fixtures()
  const labels=file('verified.jsonl'),history=file('traces.jsonl')
  const report=JSON.parse(file('report.json'))
  const recorded=new Map(steps(history).map(row=>[row.id,row]))
  const stats={proofs:{},assignments:{},byTurn:[{},{}],replay:{rows:0,oldSteps:0,newSteps:0,
    oldCalls:0,views:0},controls:[]}
  let rows=0,oldCalls=0
  for(const group of steps(labels)){
    const record=recorded.get(group[0].session)
    assert(record.accepted&&record.steps.length===group.length)
    let scene=initial([])
    for(const [i,row] of group.entries()){
      const step=record.steps[i]
      assert.equal(row.split,'train')
      assert.equal(row.turn,i)
      assert.equal(row.syntax,step.syntax)
      const calls=parseProgram(row.calls)
      const n=step.count
      assert.equal(calls.length,n)
      assert(calls.every(c=>c.type==='tool.draw-shape'&&c.args.shape==='p.node'))
      const expected=restore(host,step.after)
      assert.equal(expected.scene.objects.length,scene.objects.length+n)
      rows++
      oldCalls+=n
      const inputs=perception(host,sentences(row.syntax),i)
      const options=quantityInputs(inputs,contract,index)
      const {proofs}=options
      for(const p of proofs)bump(stats.proofs,p.source)
      const match=proofs.filter(p=>p.quantity===n)
      const tag=match.length===1?match[0].source:match.length?'multipleEqual':
        !proofs.length?'absent':proofs.some(p=>p.quantity===expected.scene.objects.length)?
          'onlyTotal':'other'
      bump(stats.assignments,tag)
      bump(stats.byTurn[i],tag)
      if(match.length===1){
        const mem=new Map([...inputs,...options.added].map(w=>[w.id,w]))
        const result=createNodes({host,scene,mem,contract,options,remainingPositions:host.positions,
          remainingWires:host.workingWires-mem.size},wire('t1',operation,ref('name',match[0].id)))
        assert.deepEqual(result.scene,{...expected.scene,revision:scene.revision+1})
        assert.equal(result.focus,expected.focus)
        assert.equal(result.receipt.created.length,n)
        stats.replay.rows++
        stats.replay.oldSteps+=n+1
        stats.replay.newSteps+=2
        stats.replay.oldCalls+=n
        stats.replay.views+=result.receipt.changedViews.length
      }else stats.controls.push({id:row.session,turn:i,tag})
      // Every probe receives its archived predecessor. It is not an autonomous
      // dialogue, and the prototype never receives the intended result.
      scene=expected.scene
    }
  }
  assert.equal(rows,report.trainingTurns)
  return {checks:{...checks,labels:sha(labels),traces:sha(history),reader:report.reader},
    sessions:recorded.size,rows,oldCalls,cardinalFacts:index.size,...stats}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(await coverage(),null,2))
