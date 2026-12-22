// Reuse archived readings and assigned actions. Regenerate targets and observations
// from the same initial state used by the browser with an empty board.
import {gunzipSync,gzipSync} from 'node:zlib'
import {writeFile,mkdir} from 'node:fs/promises'
import {suite,contract} from '../conversationPlans38/run.mjs'
import {read,readFile,workspace,audit,assert,join,digest,put,hash} from '../profile31/common.mjs'
const [kind,output]=process.argv.slice(2)
assert(['entry','infer','refusal','neutral'].includes(kind)&&output)
const dir=join(workspace,'sop-llm-dataset/datasets/common/simulation/batches/response48',kind)
const bytes=await readFile(join(dir,'records.jsonl.gz'))
const summary=await read(join(dir,'summary.json'))
assert.equal(summary.archive,digest(bytes))
assert.equal(summary.contract,hash(contract))
const exposure=await read(join(audit,'../response48/exposure.json'))
const check=exposure.results[kind]
assert.equal(exposure.sources['sop-llm-dataset/datasets/common/simulation/batches/response48/'+kind+'/records.jsonl.gz'],digest(bytes))
const omit=new Set(check.quarantine)
const input=gunzipSync(bytes).toString().trimEnd().split('\n')
const {run,close}=await suite({interactive:true})
const rows=[]
try{
  for(const line of input){
    const d=JSON.parse(line)
    if(!d.accepted||omit.has(d.parent))continue
    assert(d.split==='train'&&!d.policyUsed&&!d.initial.scene.layout)
    const steps=d.turns.map(({say,calls})=>({say,calls}))
    const question=contract.bank.find(a=>a.id===d.axisFirst).question
    const updated=await run({id:d.id,kind,parent:d.parent,origin:d.origin,axis:d.axisFirst,question,steps},d)
    assert(updated.accepted,JSON.stringify(updated.failure?.error))
    assert(updated.initial.scene.layout)
    for(const [i,t] of updated.turns.entries()){
      const old=d.turns[i]
      for(const key of ['say','syntax','calls','reply','replySyntax','exchange','published'])assert.deepEqual(t[key],old[key])
      assert.equal(t.context.world,old.context.world+1)
      assert.equal(t.context.history,old.context.history)
    }
    rows.push(JSON.stringify(updated)+'\n')
  }
}finally{await close()}
assert.equal(rows.length,check.accepted-check.affectedRows)
const archive=gzipSync(rows.join(''),{level:6})
await mkdir(output,{recursive:true})
await writeFile(join(output,'records.jsonl.gz'),archive,{flag:'wx'})
const meta={kind,contract:summary.contract,inputs:summary.archive,archive:digest(archive),initial:'initial([])',
  quarantine:check.quarantine,total:{admitted:rows.length}}
await put(join(output,'summary.json'),meta)
console.log(meta)
