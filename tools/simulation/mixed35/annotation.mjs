// An intended direction is not a label until the independent blind vote agrees.
import {assert,hash,digest,join,read,lines} from '../profile31/common.mjs'
export async function confirmed(folder){
  const cases=await read(join(folder,'cases.json'))
  const {intended,edits}=await read(join(folder,'intent.json'))
  const [batch]=await lines(join(folder,'subscription','inputs.jsonl'))
  const [record]=await lines(join(folder,'subscription','part-0.jsonl'))
  assert.deepEqual(JSON.parse(batch.body.messages[0].content),cases.map((r,key)=>({...r,key})))
  assert.equal(record.request,hash(batch.body))
  assert.equal(record.provider,'claude-code')
  const votes=new Map(record.output.map(r=>[r.id,r]))
  assert.equal(votes.size,cases.length)
  const branches=[],decisions=[]
  for(const [key,row] of cases.entries()){
    const vote=votes.get(row.id)
    assert(vote&&vote.key===key&&vote.reason)
    const accepted=vote.direction===intended[row.id]
    decisions.push({id:row.id,key,accepted,intended:intended[row.id],direction:vote.direction})
    if(!accepted)continue
    const direction=({low:-1,high:1,unknown:0})[vote.direction]
    assert(Number.isInteger(direction))
    const proof={key:row.id,axis:row.axis,question:row.question,writer:'Codex agent',
      branch:vote.direction,hash:digest(row.answer),say:row.answer,direction,blind:hash(vote)}
    branches.push([row.id,[{proof,edits}]])
  }
  return {branches,decisions}
}
