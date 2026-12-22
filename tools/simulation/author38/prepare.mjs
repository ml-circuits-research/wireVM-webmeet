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
if(mode==='neutral'){
  const situations=['a recent project','at home','a weekend','the last time this came up','a friend','a team','a small decision','an unexpected change']
  const styles=['an anecdote that gives incidental details but never resolves the question','a specific example chosen for practical constraints rather than preference','a short answer about circumstances, not personal inclinations','a genuine attempt to recall, but no usable example','say how the situation arose without saying which side you prefer','reply with a detail about another person instead of yourself','say you have no experience of the situation','a conversational aside with concrete detail, but no conclusion']
  const refusal=['lighthearted','polite and private','with a brief reason','matter of fact','a little embarrassed','tired','warm and friendly','short and firm']
  system='Write independent English first-person chat replies to each supplied interview question. A neutral reply should engage with the topic naturally but give NO reliable evidence for either tendency or for a balance between them. Avoid saying you do a bit of both. A refusal means clearly choosing to skip this personal question and asking to move on. Vary length, syntax, directness and vocabulary. Make them believable and very different. No labels, ratings, diagnosis or mention of the task. Use the situation only if it fits. Return {"messages":[{"key":0,"say":"..."}]} with one answer per key.'
  const deck=policyConfig.bank.flatMap(({id,question})=>Array.from({length:40},(_,i)=>{
    const skip=i>=32
    const parent='neutral39-'+id+'-'+(skip?'decline':'neutral')
    return {id:parent+'-'+i,parent,question,intent:skip?'refusal':'neutral',voice:(skip?refusal:styles)[i%8],situation:situations[(i+Math.floor(i/8))%8]}
  }))
  enqueue(shuffled(deck,random),100)
}else if(mode==='infer'){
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
  if(mode==='pairs'){
    const families=new Map()
    for(const t of source){
      if(!families.has(t.parent))families.set(t.parent,[])
      families.get(t.parent).push(t)
    }
    let group=[]
    for(const family of shuffled([...families.values()],random)){
      if(group.length+family.length>100){
        if(group.length)enqueue(group,100)
        group=[]
      }
      group.push(...family)
    }
    enqueue(group,100)
  }else{
  const pool=shuffled(source,random)
  const rows=mode==='draw'?pool:pool.filter(t=>!t.history?.length)
  if(mode!=='draw')enqueue(pool.filter(t=>t.history?.length),15)
  const large=mode==='draw'?Math.floor(rows.length/200):Math.floor(rows.length/100)
  const groups=[]
  for(let i=0;i<large;i++)groups.push(rows.splice(0,100))
  while(rows.length)groups.push(rows.splice(0,15))
  for(const batch of shuffled(groups,random))enqueue(batch,batch.length)
  }
}
assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length)
put(path+'plans.jsonl',tasks)
put(path+'inputs.jsonl',packets)
put(path+'allocation.json',[{mode,campaign:key,split:'train',use:'candidate',rows:tasks.length,parents:new Set(tasks.map(q=>q.parent)).size,
    packets:packets.length,plans:digest(tasks),inputs:digest(packets),language:'English',writer:'pworker Claude Code subscription, Opus',secondReader:false}])
console.log(mode,tasks.length,packets.length)
