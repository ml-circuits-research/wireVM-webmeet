// Before authoring, prove the exact two previous replies and the next question for all 432 assignments.
import {gzipSync,gunzipSync} from 'node:zlib'
import {writeFile} from 'node:fs/promises'
import {readFile,read,digest,assert,join,hash} from '../profile31/common.mjs'
import {contract,folder,suite,opening,close,score,retract,ask} from './run.mjs'
const [source,mode]=process.argv.slice(2)
const preliminary=await read(join(folder,'return.json'))
const input=gunzipSync(await readFile(join(source,'records.jsonl.gz')))
assert.equal(digest(input),preliminary.sourceUncompressed)
const selected=new Set(preliminary.cases.map(c=>c.source))
const examples=new Map()
for(const line of input.toString().trimEnd().split('\n')){
  const doc=JSON.parse(line)
  if(selected.has(doc.id)){
    assert(doc.accepted&&doc.split==='train'&&doc.kind==='observe')
    examples.set(doc.id,doc)
  }
}
const {run,close:end}=await suite()
const cases=[],logs=[]
try{
  for(const item of preliminary.cases){
    const {axis,id,first,rating,i}=item
    const primary=contract.bank.findIndex(b=>b.id===axis)
    const other=contract.bank[(primary+11+4*i)%54]
    assert.notEqual(other.group,contract.bank[primary].group)
    const bankOrder=[axis,other.id,...contract.bank.map(b=>b.id).filter(k=>k!==axis&&k!==other.id)]
    const source=examples.get(item.source)
    const [start,response]=source.turns
    const steps=[
      opening(id,start.say),
      {say:response.say,calls:[close(),score('observe',axis,rating),ask()]},
      {say:'1',calls:[retract(),close('declined'),ask('switch')]}
    ]
    const result=await run({id,parent:axis,kind:'probe',axis,question:first,bankOrder,steps},source)
    assert(result.accepted,result.failure?.error)
    assert.deepEqual(result.turns.slice(0,2),source.turns)
    const third=result.turns.at(-1)
    assert.equal(third.reply,other.question)
    assert.equal(third.after.profile.questions.at(-1).axis,other.id)
    assert.equal(third.after.profile.questions[1].status,'declined')
    assert.deepEqual(third.after.profile.axes,{})
    const {accepted,...rest}=result
    logs.push({...rest,split:'audit',typedAndSpoken:accepted})
    cases.push({...item,third:third.reply,nextAxis:other.id,bankOrder})
  }
  assert.equal(cases.length,432)
  for(const {id} of contract.bank)assert.equal(cases.filter(c=>c.nextAxis===id).length,8)
  const body=logs.map(r=>JSON.stringify(r)).join('\n')+'\n'
  const result={preliminary:hash(preliminary),sourceUncompressed:digest(input),witnesses:digest(body),cases}
  const log=join(folder,'balanced.jsonl.gz'),file=join(folder,'balanced.json')
  if(mode==='--check'){
    assert.deepEqual(result,await read(file))
    assert.equal(digest(gunzipSync(await readFile(log))),digest(body))
  }else{
    await writeFile(log,gzipSync(body),{flag:'wx'})
    await writeFile(file,JSON.stringify(result)+'\n',{flag:'wx'})
  }
  console.log('verified tie orders',cases.length,hash(result))
}finally{await end()}
