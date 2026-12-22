// The blank copy has a prefix position, no target operation and no generated tool reply.
import {createInterface} from 'node:readline'
import {assert,root,read,audit,join,hash} from '../profile31/common.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {encoder} from '../../context/encode.mjs'
import {policy} from '../arms.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'

const {runtime}=await openModel(process.argv[2],{weights:false,observer:'typed'})
runtime.inputCondition='input1'
const active=await policy(runtime,'frozen')
const codec=encoder(active)
const config=active.lib.config
const close=config.ops.indexOf('tool.profile-close')
const slot=config.slots[close].indexOf('question')
assert(close>0&&slot>=0)
const {decisions}=await read(join(audit,'toolVSS-packed.json'))
const {records}=await read(join(root('train'),'syntax.json'))
const {result}=await read(join(root('train'),'replies.json'))
const rows=[]
for(const [index,r] of result.entries()){
  const d=decisions[index],t=records[index]
  assert(r.key===d.key&&r.key===t.key&&t.input===r.hash&&r.split==='train')
  if(!d.accepted||!r.axis)continue
  assert.equal(d.calls[0].type,config.ops[close])
  const state=start(initial([]))
  const {enc}=request(active,state,sentences(t.syntax))
  assert(!state.interview)
  const candidates=enc.types.slice(0,enc.handles.length-1).filter(k=>config.domain[close][slot][k])
  assert.equal(candidates.length,0)
  rows.push({enc,targets:[[enc.features.length-1]],trace:{key:r.key,message:r.hash,
    before:hash([state.scene,state.interviewView]),availableQuestions:candidates.length}})
}
assert.equal(rows.length,289)
console.log(JSON.stringify({...codec.header,trace:rows.map(t=>t.trace)}))
try{
  for await(const line of createInterface({input:process.stdin})){
    const q=JSON.parse(line)
    if(q.seeds){console.log(JSON.stringify(codec.atoms(q.seeds)));continue}
    console.log(JSON.stringify(codec.encode(rows.slice(...q.slice))))
  }
}finally{await runtime.lib.close()}
