import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {home,digest,definitions} from './sol.mjs'
import {config} from '../../models/profiling/interview/config.mjs'
export const split=JSON.parse(await readFile(new URL('../../models/splits.json',import.meta.url))).adaptiveInterviews
const rank=(key,name)=>digest(split.seed+'/'+key+'/'+name)
export const order=(list,key)=>[...list].sort((a,b)=>rank(key,a.id).localeCompare(rank(key,b.id),'en'))
export async function plans(){
  const briefs=[]
  for(const author of ['data','transfer']){
    const path=join(home,'briefs','agent-'+author+'.jsonl')
    const rows=(await readFile(path,'utf8')).trim().split('\n').map(JSON.parse)
    assert.equal(rows.length,216)
    for(const [i,b] of rows.entries()){
      assert.equal(b.id,author+'-'+String(i+1).padStart(3,'0'))
      assert.equal(typeof b.brief,'string')
      assert(b.brief.trim())
      briefs.push({id:'adaptive-'+b.id,brief:b.brief})
    }
  }
  assert.equal(new Set(briefs.map(b=>b.brief)).size,briefs.length)
  const queue=order(briefs,'briefs')
  const pairs=config.bank.flatMap(a=>[-1,1].map(side=>({id:a.id+'/'+side,axis:a.id,side})))
  const output=[]
  for(let wave=0;wave<4;wave++){
    for(const {axis,side} of order(pairs,'wave'+wave)){
      const {id,brief}=queue.shift()
      const bank=order(config.bank,id).sort((a,b)=>Number(b.id===axis)-Number(a.id===axis))
      const reference={}
      for(const a of definitions){
        const n=parseInt(rank(id+'/profile',a.id)[0],16)
        reference[a.id]=3+(a.id===axis?side:n%2===1?1:-1)*(1+((n>>1)%2))
      }
      output.push({id,brief,reference,bank,wave,split:'train'})
    }
  }
  assert.equal(queue.length,0)
  return output
}
export function writing(plan,current,turns){
  const {id,reference,brief}=plan
  const turn=turns.length
  const key=id+'/turn/'+turn
  const focal=definitions.find(a=>a.id===current.axis)
  const extra=order(definitions.filter(a=>a.id!==focal.id),key)[0]
  const pole=a=>reference[a.id]<3?a.low:a.name
  const mood=parseInt(rank(key,'style').slice(0,4),16)
  const absent=turn!==0&&mood%9===0
  const size=['a short spontaneous line','two conversational sentences','a few sentences, with an example','a chatty anecdote with a small complication'][mood%4]
  const system='Write only the next English chat message from the fictional visitor. Stay in first person and in character. '+
    'Answer the actual last question, drawing on the situation when useful. Avoid a polished essay, generic advice, personality labels, repeating the question or announcing a trait. '+
    'Use ordinary speech and a specific detail. Do not invent assistant turns or additional questions. Keep a consistent personal history. Write '+size+'.'
  const direction=absent?'The visitor has no example to offer right now and gives no fresh personal information.':
    'In this situation show a tendency toward '+pole(focal)+' through a choice or event, without quoting that description.'+
    (mood%3!==0?' A second tendency is '+pole(extra)+'. Let it come through only if it fits the story.':'')
  const history=turns.map(t=>'Interviewer: '+t.prompt+'\nVisitor: '+t.say).join('\n')
  const text='Private background: '+brief+'\n'+direction+'\n'+history+'\nInterviewer: '+current.prompt+'\nVisitor:'
  const intended=absent?[]:[focal.id,...(mood%3!==0?[extra.id]:[])]
  return {text,system,absent,intended,seed:parseInt(rank(key,'seed').slice(0,7),16),temperature:.92,maxTokens:320}
}
