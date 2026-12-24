// interrupted-to-rows.mjs OUT.jsonl
// The rows of the earlier pack interrupted39, one line a taught turn: an answer to a profile question after a
// request to draw one node came between the question and the answer. Each row is put together from recorded
// conversations, as tools/simulation/interrupted39 did: the opening and the answer of a visitor's conversation
// (conversationPlans38 infer, neutral or refusal) and the drawing turn of a donor conversation (returns), by the
// assignment file of batch interrupted39. Nothing is run here; packable.py tells which rows still replay.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const batches=new URL('../../../../sop-llm-dataset/datasets/common/simulation/batches/',import.meta.url)
const lines=name=>gunzipSync(readFileSync(new URL(name,batches))).toString('utf8').trim().split('\n').map(l=>JSON.parse(l))
const docs={}
const records=file=>docs[file]??=lines('conversationPlans38/'+file+'/records.jsonl.gz')
const rows=[]
for(const {id,visitor,donor} of lines('interrupted39/assignments.jsonl.gz')){
  const v=records(visitor.file)[visitor.index],d=records(donor.file)[donor.index]
  if(v.id!==visitor.id||d.id!==donor.id)throw Error('The assignment does not match the records at '+id)
  const [opener,answer]=v.turns,drawing=d.turns.find(t=>t.calls.length===1&&t.calls[0].type==='tool.draw-node')
  if(!drawing||v.turns.length!==2)throw Error('Unexpected conversation at '+id)
  const drawn=drawing.after.scene
  const turn=(t,scene,focus,after)=>({say:t.say,syntax:t.syntax,scene,focus,calls:t.calls,reply:t.reply,replySyntax:t.replySyntax,after})
  rows.push(JSON.stringify({id,parent:v.parent,split:'train',writer:'interrupted39',category:'interrupted39',opening:'visitor',
    openingAxis:v.axisFirst,
    history:[turn(opener,v.initial.scene,v.initial.focus??'',opener.after.scene),turn(drawing,opener.after.scene,opener.after.focus??'',drawn)],
    ...turn(answer,drawn,drawing.after.focus??'',drawn)}))
}
writeFileSync(process.argv[2],rows.join('\n')+'\n')
console.log(JSON.stringify({source:'interrupted39/assignments.jsonl.gz',rows:rows.length}))
