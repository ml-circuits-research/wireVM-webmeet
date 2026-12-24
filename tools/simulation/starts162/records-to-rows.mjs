// records-to-rows.mjs RECORDS.jsonl.gz OUT.jsonl
// Conversations of the earlier profile pipelines (conversationPlans38, response48), recorded whole with the calls
// of each turn, written as one row a taught turn with the turns before it, the format of batch repair112. Which
// turns are taught follows tools/simulation/conversationPlans38/pack.py. Nothing is read again or run here:
// reread.mjs gives the rows the reading of today, packable.py tells which still run.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const [source,out]=process.argv.slice(2)
const docs=gunzipSync(readFileSync(source)).toString('utf8').trim().split('\n').map(l=>JSON.parse(l)).filter(d=>d.accepted)
const afterOpening=['infer','observe','multi','neutral','refusal']
const starters=new Set(),prefixes=new Set(),rows=[],counts={}
for(const doc of docs){
  if(doc.split!=='train'||doc.policyUsed)throw Error('Not a training conversation '+doc.id)
  let taught
  if(doc.kind==='entry')taught=[0]
  else if(afterOpening.includes(doc.kind))taught=[1]
  else if(doc.kind==='returns'){
    taught=[0,2,3,4]
    // The first reply is already in the pack of explicit ratings; an opening read twice is taught once.
    if(starters.has(doc.turns[0].syntax))taught.shift()
    starters.add(doc.turns[0].syntax)
  }else{
    // A conversation that begins like an earlier one teaches only the turns after the shared beginning.
    taught=[]
    const prefix=[]
    for(const [i,t] of doc.turns.entries()){
      prefix.push(JSON.stringify([t.before,t.syntax,t.calls,t.replySyntax]))
      const key=prefix.join('\n')
      if(!prefixes.has(key)){prefixes.add(key);taught.push(i)}
    }
  }
  const state=i=>i?doc.turns[i-1].after:doc.initial
  const turn=i=>{
    const t=doc.turns[i],before=state(i)
    return {say:t.say,syntax:t.syntax,scene:before.scene,focus:before.focus??'',calls:t.calls,reply:t.reply,
      replySyntax:t.replySyntax,after:t.after.scene}
  }
  for(const i of taught){
    if(!doc.turns[i]?.calls?.length)continue
    rows.push(JSON.stringify({id:doc.id+'#'+i,parent:doc.parent,split:'train',writer:doc.origin?.source?.campaign??doc.kind,
      category:doc.kind,opening:'visitor',openingAxis:doc.axisFirst,...(doc.bankOrder?{bankOrder:doc.bankOrder}:{}),history:Array.from({length:i},(_,k)=>turn(k)),...turn(i)}))
    counts[doc.kind]=(counts[doc.kind]??0)+1
  }
}
writeFileSync(out,rows.length?rows.join('\n')+'\n':'')
console.log(JSON.stringify({source:source.split('/').slice(-2).join('/'),conversations:docs.length,rows:rows.length,...counts}))
