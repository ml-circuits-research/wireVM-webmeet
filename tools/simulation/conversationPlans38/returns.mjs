// Turn author receipts into predeclared plans. Each new message retains the original speaker order.
import {assert,hash,read,readFile,join} from '../profile31/common.mjs'
import {writeFile} from 'node:fs/promises'
import {file,literal,load} from '../backward31/core.mjs'
import {folder,op,score,ask,close,retract} from './run.mjs'
const {cases}=await read(join(folder,'balanced.json'))
const rows=load('../conversationPlans38/returns/source.jsonl')
const byId=new Map(cases.map(r=>[r.id,r]))
assert.equal(rows.length,byId.size)
const t=(say,...calls)=>({say,calls})
const result=rows.map(r=>{
  const c=byId.get(r.id)
  assert(c.axis===r.axis&&c.source===r.source)
  const {id,axis,bankOrder,first:question}=c
  const label=r.label
  const origin={...r.origin,source:r.source,sourceHash:hash(r)}
  const steps=[
    t(r.say,ask()),
    t(c.say,close(),score('observe',axis,c.rating),ask()),
    t(r.withdraw,retract(),close('declined'),ask('switch')),
    t(label?r.draw:null,op('draw-node',{name:label?literal(label):'@missing'})),
    t(r.resume,close(),...r.rating?[score('infer',c.nextAxis,r.rating)]:[],ask('resume'))
  ]
  return {id,axis,question,origin,kind:'returns',parent:'return',bankOrder,steps}
})
const source=result.map(r=>JSON.stringify(r)).join('\n')+'\n'
const path=file('../conversationPlans38/returns/requests.jsonl')
if(process.argv.includes('--check'))assert.equal(source,await readFile(path,'utf8'))
else await writeFile(path,source,{flag:'wx'})
console.log('return plans',result.length,hash(result))
