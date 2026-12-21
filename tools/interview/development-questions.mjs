// Fixed development questions only. No scoring policy, answers or training cases.
import {writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {home,digest,definitions} from './sol.mjs'
import {config} from '../../models/profiling/interview/config.mjs'
import {ask} from './observations.mjs'
import {interviewTools} from '../../wireVMTools/profiling/interview.mjs'
const dir=join(home,'development')
await mkdir(dir,{recursive:true})
const surveys=new Map(config.bank.map(a=>[a.id,interviewTools(config,[a])]))
const tasks=[]
const n=definitions.length
// Independent permutations per turn. Each axis is asked in both directions at
// each turn while never repeating an axis for the same person.
const schedule=[]
for(let j=0;j<5;j++){
  for(let seed=0;;seed++){
    const cells=definitions.flatMap(a=>[-1,1].map(direction=>({a,direction,
      priority:digest('dev/731/'+j+'/'+seed+'/'+a.id+'/'+direction)})))
      .sort((a,b)=>a.priority.localeCompare(b.priority,'en'))
    if(cells.some(({a},i)=>schedule.some(column=>column[i].a===a)))continue
    schedule.push(cells)
    break
  }
}
for(let i=0;i<2*n;i++){
  const id='dev-'+String(i+1).padStart(3,'0')
  const turns=[]
  let world
  for(let j=0;j<5;j++){
    const {a,direction}=schedule[j][i]
    const below=direction<0
    const tool=surveys.get(a.id)
    const previous=world&&tool.snapshot(world).questions.at(-1)
    const close=previous?[{type:'tool.profile-close',args:{question:previous.id,status:'status.answered'}}]:[]
    const result=tool.execute(world??tool.initial,j,[],[...close,ask])
    world=result.world
    assert.equal(result.question,a.question)
    turns.push({question:result.question,axis:a.id,direction:below?-1:1,meaning:below?a.low:a.name,opposite:below?a.name:a.low})
  }
  assert.equal(new Set(turns.map(t=>t.axis)).size,5)
  tasks.push({id,split:'dev',turns})
}
for(let j=0;j<5;j++)assert.equal(new Set(tasks.map(t=>t.turns[j].axis+'/'+t.turns[j].direction)).size,108)
await writeFile(join(dir,'balanced.jsonl'),tasks.map(t=>JSON.stringify(t)).join('\n')+'\n',{flag:'wx'})
