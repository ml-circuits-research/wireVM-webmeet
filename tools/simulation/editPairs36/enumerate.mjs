// Typed executor census only. There is no visitor input or policy prediction.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {wire,ref,str,handle} from '../../../wireVMTools/common/wires.mjs'

const out=new URL('../../../tests/lineage/simulation/editPairs36/',import.meta.url)
const sha=x=>createHash('sha256').update(x).digest('hex')
const board=initial([['Harbour','grey'],['Beacon','grey']])
const ids=board.objects.map(o=>o.id)
const lexicon={colour:['red','blue'],shape:['circle','diamond'],rename:['Flint','Maple Ridge']}
const inventory=[]
for(const target of ids){
  for(const [family,values] of Object.entries(lexicon)){
    for(const value of values){
      const literal='literal.'+handle(value)
      const args=family==='rename'?{target,name:literal}:{target,property:'p.'+family,value:literal}
      const type=family==='rename'?'tool.draw-rename':'tool.draw-set'
      inventory.push({family,target,value,call:{type,args}})
    }
  }
  for(const direction of ['grow','shrink']){
    inventory.push({family:direction,target,call:{type:'tool.draw-scale',args:{target,direction:'p.'+direction}}})
  }
  const to=ids.find(id=>id!==target)
  inventory.push({family:'connect',target,to,call:{type:'tool.draw-arrow',args:{from:target,to}}})
}
assert.equal(inventory.length,18)
const singles=inventory.map((_,id)=>[id])
const sequences=[...singles,...singles.flatMap(a=>singles.map(b=>a.concat(b)))]
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const records=[]
try{
  for(const indexes of sequences){
    const actions=indexes.map(i=>inventory[i])
    const values=[...new Set(actions.filter(x=>x.value!==undefined).map(x=>x.value))]
    const supplied=values.map(v=>wire('literal.'+handle(v),'vm.value',str('text',v),ref('source','user')))
    const tx=begin(runtime.host,runtime.parse,start(board),[],supplied)
    const record={indexes}
    for(const [j,action] of actions.entries()){
      try{tx.step(action.call)}
      catch(e){
        record.rejection={step:j+1,message:e.message}
        break
      }
    }
    if(!record.rejection){
      const txResult=tx.finish()
      assert.equal(txResult.requested.length,actions.length)
      assert(txResult.changed&&txResult.svg&&!txResult.session.pending)
      assert.equal(txResult.session.scene.revision,actions.length)
      record.scene=txResult.session.scene
      record.svg=sha(txResult.svg)
    }
    records.push(record)
  }
}finally{await runtime.lib.close()}
assert.equal(records.length,342)
const result={script:sha(readFileSync(import.meta.filename)),board,lexicon,inventory,records}
const bytes=Buffer.from(JSON.stringify(result)+'\n')
mkdirSync(out,{recursive:true})
writeFileSync(new URL('witnesses.json.gz',out),gzipSync(bytes),{flag:'wx'})
console.log(JSON.stringify({sha256:sha(bytes),accepted:records.filter(r=>r.scene).length,
  rejected:records.filter(r=>r.rejection).length,
  errors:[...new Set(records.flatMap(r=>r.rejection?[r.rejection.message]:[]))]}))
assert(records.slice(0,18).every(r=>r.scene))
