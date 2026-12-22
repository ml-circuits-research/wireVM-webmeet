// A single new visitor and three blind-rated responses to the same inquiry question.
import {readdir,writeFile} from 'node:fs/promises'
import {gunzipSync,gzipSync} from 'node:zlib'
import {assert,root,join,read,readFile,hash,digest,put} from '../profile31/common.mjs'
import {confirmed} from './annotation.mjs'
const [mode]=process.argv.slice(2)
assert(['write','check'].includes(mode))
const dir=join(root('train'),'../mixed35/annotation')
const {branches,decisions}=await confirmed(dir)
const files={},attempts=[]
for(const path of ['cases.json','intent.json','authored/01.json','subscription/inputs.jsonl','subscription/part-0.jsonl']){
  files[path]=digest(await readFile(join(dir,path)))
}
const prefix=JSON.parse(gunzipSync(await readFile(join(dir,'attempts/01/01.json.gz'))))
assert(prefix.complete&&prefix.policy==='none'&&prefix.split==='train')
assert.equal(prefix.authored,hash(await read(join(dir,'authored/01.json'))))
const start=prefix.turns.at(-1).after
const q=start.profile.questions.at(-1)
assert(q&&q.axis==='inquiry'&&!q.status)
assert.equal(prefix.turns.at(-1).reply,q.prompt)
let accepted
for(const round of (await readdir(join(dir,'attempts'))).sort()){
  const folder='attempts/'+round+'/'
  for(const name of (await readdir(join(dir,folder))).sort()){
    const file=folder+name,bytes=await readFile(join(dir,file))
    files[file]=digest(bytes)
    const item=JSON.parse(gunzipSync(bytes))
    if(name==='01.json.gz'){
      assert.deepEqual(item,prefix)
      continue
    }
    assert.equal(name,'votes.json.gz')
    assert.deepEqual(item.decisions,decisions)
    const failed=item.alternatives.filter(a=>!a.complete)
    attempts.push({file,rejected:failed.map(a=>({id:a.id,error:a.failure.error}))})
    if(!failed.length){
      assert(!accepted)
      accepted=item.alternatives
    }
  }
}
assert.equal(accepted.length,branches.length)
for(const [i,[key,[beat]]] of branches.entries()){
  const item=accepted[i]
  assert(item.complete&&item.parent===prefix.id&&item.kind===key&&item.turns.length===1)
  assert.equal(item.prefix,hash(prefix.turns))
  assert.deepEqual(item.initial,start)
  const [t]=item.turns
  assert.equal(t.before,hash(start))
  assert.equal(t.turn,prefix.turns.length)
  assert.equal(t.origin.key,key)
  assert.equal(t.origin.branch,beat.proof.branch)
  assert.equal(t.say,beat.proof.say)
  assert.equal(t.origin.question,q.prompt)
  assert.equal(t.after.profile.questions.at(-1).status,'answered')
  assert.equal(t.after.scene.objects.find(o=>o.label==='Soup').colour,'orange')
  const value=beat.proof.direction
  assert.deepEqual(t.after.profile.axes,value?{inquiry:3+value}:{})
  assert.equal(t.targets.at(-1)[1],0)
  assert.equal(t.context.history,prefix.turns.reduce((n,r)=>n+r.exchange.request.length+r.exchange.reply.length,0))
  assert(t.reply&&t.replySyntax&&t.exchange.reply.length)
}
const records=[prefix,...accepted],bytes=Buffer.from(records.map(r=>JSON.stringify(r)).join('\n')+'\n')
const archive=join(dir,'records.jsonl.gz')
if(mode==='write')await writeFile(archive,gzipSync(bytes,{level:9}),{flag:'wx'})
const raw=await readFile(archive)
assert(gunzipSync(raw).equals(bytes))
files['records.jsonl.gz']=digest(raw)
const receipt={version:1,split:'train',fictional:true,policyDecisions:0,writer:'Codex agent',
  blind:{job:'gpu-ac13f979dd53',provider:'claude-code',model:'claude-opus-5-5',decisions},
  attempts,files,total:records.reduce((n,d)=>n+d.turns.length,0)}
if(mode==='write')await put(join(dir,'lineage.json'),receipt)
else assert.deepEqual(receipt,await read(join(dir,'lineage.json')))
console.log('inquiry',receipt.total,'turns',accepted.length,'suffixes',digest(bytes))
