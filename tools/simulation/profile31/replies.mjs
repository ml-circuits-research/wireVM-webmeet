import {readdir} from 'node:fs/promises'
import {assert,root,put,read,join,hash,lines,digest,readFile,writers,branches,categories,families} from './common.mjs'
import {prompts,validate} from './write.mjs'
import {decode} from '../writer-json.mjs'

export async function collect(split,kind){
  const dir=join(root(split),kind)
  const records=new Map(),attempts=[],cost={}
  for(const file of (await readdir(dir)).filter(n=>n.endsWith('.json')).sort()){
    const meta=await read(join(dir,file))
    assert.equal(file,meta.id+'.json')
    const {family,tasks,total}=meta
    const raw=await lines(join(dir,meta.id+'.jsonl'))
    assert.equal(raw.length,total,'Job incomplete '+meta.id)
    assert.equal(new Set(raw.map(r=>r.key)).size,total)
    for(const r of raw){
      const k=tasks.find(t=>t.key===r.key)
      assert.equal(hash(k.body),r.request)
      const body=k.body
      const item={id:r.id,author:family,key:r.key,accepted:r.accepted,reason:r.reason}
      attempts.push(item)
      const c=cost[family]??={calls:0,timedCalls:0,success:0,inputTokens:0,outputTokens:0,requestMs:0}
      c.calls++
      if(r.elapsedMs!==undefined){
        c.timedCalls++
        c.requestMs+=r.elapsedMs
      }
      c.inputTokens+=r.usage?.input_tokens??r.usage?.prompt_tokens??0
      c.outputTokens+=r.usage?.output_tokens??r.usage?.completion_tokens??0
      if(!r.accepted)continue
      c.success++
      assert.equal(r.model,families[family][1])
      const answer=decode(r.raw.trim())
      const input=JSON.parse(body.messages.at(-1).content)
      const system=body.system??body.messages[0].content
      const key=family+'/'+r.key
      assert(!records.has(key),'Two accepted responses for '+key)
      records.set(key,{...item,answer,input,system,request:r.request})
    }
  }
  return {attempts,cost,records}
}
export async function authored(split){
  const {attempts,cost,records}=await collect(split,'writers')
  const folder=root(split)
  const {visitors}=await read(join(folder,'manifest.json'))
  const result=[]
  for(const v of visitors){
    assert(writers(split).includes(v.writer))
    for(const item of prompts(v)){
      const generated=records.get(v.writer+'/'+item.key)
      assert(generated,'Missing '+item.key)
      const {answer,input,system,id}=generated
      assert.deepEqual(input,item.input)
      assert.equal(system,item.system)
      validate(answer,input)
      const base={split,visitor:v.id,writer:v.writer,job:id,fragment:item.key}
      for(const q of input.items)for(const b of branches){
        const say=answer.answers.find(a=>a.axis===q.axis)[b]
        const {axis,question,group,state}=v.questions.find(a=>a.axis===q.axis)
        result.push({...base,key:hash([v.id,axis,b]),axis,group,question,state,branch:b,hash:digest(say),say})
      }
      if(input.openings)for(const category of categories){
        const say=answer.openings[category]
        result.push({...base,key:hash([v.id,category]),category,
          nodeName:category==='drawing'?input.openings.nodeName:undefined,hash:digest(say),say})
      }
    }
  }
  assert.equal(result.length,visitors.length*28)
  return {attempts,cost,result}
}
if(import.meta.main){
  const split=process.argv[2]
  const data=await authored(split)
  const name=join(root(split),'replies.json')
  if(process.argv[3]==='--check')assert.deepEqual(await read(name),JSON.parse(JSON.stringify(data)))
  else await put(name,data)
  console.log(split,digest(await readFile(name)),data.result.length,data.cost)
}
