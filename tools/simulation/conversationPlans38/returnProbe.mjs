// Freeze genuine follow-ups for each initial axis, using one admitted source per row as a witness.
import {readFile,writeFile} from 'node:fs/promises'
import {gunzipSync,gzipSync} from 'node:zlib'
import {join,read,assert,digest,hash} from '../profile31/common.mjs'
import {contract,folder,opening,close,score,retract,ask,suite} from './run.mjs'
const [source,mode]=process.argv.slice(2)
const {run,close:end}=await suite()
const witnesses=new Map(),groups=new Map(),answers=[]
const body=gunzipSync(await readFile(join(source,'records.jsonl.gz')))
try{
  for(const line of body.toString().trimEnd().split('\n')){
    const doc=JSON.parse(line)
    if(!doc.accepted)continue
    assert(doc.kind==='observe'&&doc.split==='train')
    const [start,sample]=doc.turns
    const a=sample.after.profile.observations[0]
    const axis=a.axis
    const set=groups.get(axis)??[]
    set.push({id:doc.id,rating:a.score,reply:sample.say,prompt:start.reply,next:sample.reply})
    groups.set(axis,set)
    if(witnesses.has(axis))continue
    const steps=[
      opening(doc.id,start.say),
      {say:sample.say,calls:[close(),score('observe',axis,a.score),ask()]},
      {say:'1',calls:[retract(),close('declined'),ask('switch')]}
    ]
    const result=await run({id:doc.id,parent:axis,kind:'probe',axis,question:start.reply,steps})
    assert(result.accepted,result.failure?.error)
    assert.equal(result.turns[1].reply,sample.reply)
    const switched=result.turns[2]
    assert.deepEqual(switched.after.profile.axes,{})
    assert.equal(switched.after.profile.questions[1].status,'declined')
    const {accepted,...rest}=result
    witnesses.set(axis,{...rest,split:'audit',typedAndSpoken:accepted})
  }
  assert.equal(groups.size,54)
  for(const {id:axis} of contract.bank){
    const cases=groups.get(axis),third=witnesses.get(axis).turns.at(-1)
    const open=third.after.profile.questions.at(-1)
    const question=contract.bank.find(b=>b.id===open.axis)
    assert.equal(third.reply,question.question)
    for(const [i,number] of [1,2,3,4,5,1,3,5].entries()){
      const index=cases.findIndex(c=>c.rating===number)
      assert(index>=0)
      const [sample]=cases.splice(index,1)
      assert.equal(sample.next,witnesses.get(axis).turns[1].reply)
      answers.push({id:'return.'+axis+'.'+i,axis,i,source:sample.id,first:sample.prompt,
        say:sample.reply,rating:number,second:sample.next,third:third.reply,nextAxis:open.axis})
    }
  }
  const raw=[...witnesses.values()].map(r=>JSON.stringify(r)).join('\n')+'\n'
  const meta={sourceUncompressed:digest(body),witnesses:digest(raw),cases:answers}
  const path=join(folder,'return.json'),log=join(folder,'return.jsonl.gz')
  if(mode==='--check'){
    assert.deepEqual(meta,await read(path))
    assert.equal(digest(raw),digest(gunzipSync(await readFile(log))))
  }else{
    await writeFile(log,gzipSync(raw),{flag:'wx'})
    await writeFile(path,JSON.stringify(meta,null,2)+'\n',{flag:'wx'})
  }
  console.log('returned questions',witnesses.size,answers.length,hash(meta))
}finally{await end()}
