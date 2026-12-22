import {jobs} from './campaigns.mjs'
// Create all assignments before the writer sees them. Only structured worlds and effects enter an author packet.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {mk,put,rng,shuffled,digest} from '../backward31/core.mjs'
const mode=process.argv[2]
const key=jobs[mode][0]
assert(key)
const path='subscription/'+key+'/'
mk(path)
const random=rng('whole-menu-38/'+mode)
const read=p=>readFileSync(new URL('../../../../'+p,import.meta.url),'utf8')
const packets=[],tasks=[]
let system
function enqueue(rows,width=15){
  for(let i=0;i<rows.length;i+=width){
    const part=rows.slice(i,i+width)
    const ids=part.map(r=>r.id)
    const facts=part.map(({id,parent,...brief},key)=>({key,...brief}))
    const body={system,messages:[{role:'user',content:JSON.stringify(facts)}]}
    packets.push({i:packets.length,ids,body})
    tasks.push(...part)
  }
}
if(mode==='infer'){
  const axes=JSON.parse(read('sop-llm-dataset/worlds/profiling/discovery/axes.json')).flatMap(g=>g.axes)
  const bank=policyConfig.bank
  assert(axes.length===54&&bank.length===54)
  const styles=['short reply from a busy person','tell one small true-to-life incident in a few sentences',
    'a chatty answer with a concrete detail','start from an exception and explain the usual pattern',
    'an informal answer as if talking to a friend','tell a brief story of a choice and its consequence',
    'describe a habit indirectly through a recent example','a reflective reply with an unexpected detail']
  const situations=['a shared project','an awkward change of plans','a small win','something that went wrong',
    'work or studies','a weekend with friends','a personal project','an ordinary decision at home']
  system='Write independent, realistic visitor replies in English to a friendly chat. Each person is fictional. Answer the exact question naturally in the first person. Each assignment gives two equally respectable tendencies A and B and the intended balance. Demonstrate it with behaviour, decisions, or a specific memory. A balance means real evidence for both, not an empty or evasive answer. Use the situation only if it fits. Avoid repeating the question or category labels. Vary vocabulary, sentence length and form. No scales, numeric ratings, explanation of the assignment or mention of A or B. Do not give instructions to the assistant. Return {"messages":[{"key":0,"say":"..."}]} with exactly one answer per key.'
  const degree=['A strongly and consistently','usually A with a little B','both genuinely in balance','usually B with a little A','B strongly and consistently']
  const deck=bank.flatMap(({id,question})=>{
    const axis=axes.find(a=>a.id===id)
    assert(axis&&axis.name&&axis.low)
    return degree.map((balance,n)=>({parent:'infer38-'+id+'-'+(n+1),question,A:axis.low,B:axis.name,balance,
      voices:shuffled(styles,random),scenes:shuffled(situations,random)}))
  })
  for(let v=0;v<8;v++)enqueue(shuffled(deck,random).map(({parent,question,A,B,balance,voices,scenes})=>({
    id:parent+'-'+v,parent,question,A,B,balance,voice:voices[v],situation:scenes[v]})))
}else{
  const dir='wireVM-webmeet/runs/'+jobs[mode][1]+'/'
  system=read(dir+'system.txt').trim()
  const source=read(dir+'briefs.jsonl').trimEnd().split('\n').map(JSON.parse)
  assert(source.every(t=>t.id&&t.parent&&!t.calls))
  // Random assignment without duplicating a world. Interleave the two widths so that
  // concurrent load and the time of day cannot define the comparison.
  const rows=shuffled(source,random)
  if(mode!=='draw')enqueue(rows.splice(0).filter(t=>{if(!t.history?.length)rows.push(t);return !!t.history?.length}),15)
  const large=mode==='draw'?Math.floor(rows.length/200):Math.floor(rows.length/100)
  const groups=[]
  for(let i=0;i<large;i++)groups.push(rows.splice(0,100))
  while(rows.length)groups.push(rows.splice(0,15))
  for(const batch of shuffled(groups,random))enqueue(batch,batch.length)
}
assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length)
put(path+'plans.jsonl',tasks)
put(path+'inputs.jsonl',packets)
put(path+'allocation.json',[{mode,campaign:key,split:'train',use:'candidate',rows:tasks.length,parents:new Set(tasks.map(q=>q.parent)).size,
    packets:packets.length,plans:digest(tasks),inputs:digest(packets),language:'English',writer:'pworker Claude Code subscription, Opus',secondReader:false}])
console.log(mode,tasks.length,packets.length)
