// Training-side replay only. No fitted checkpoint, classifier or test prompts.
import {createHash} from 'node:crypto'
import {gunzipSync,gzipSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {suite,contract} from '../conversationPlans38/run.mjs'
import {initial} from '../../../wireVMTools/diagram/scene.mjs'
const [panel]=process.argv.slice(2)
const key={stories:'bound54/stories35-scene',knowledge:'conversationPlans38/knowledge',entry:'live50/entry'}[panel]
assert(key)
const folder='tests/lineage/simulation/'
const batch='../sop-llm-dataset/datasets/common/simulation/batches/'
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const digest=x=>hash(JSON.stringify(x))
const syntaxHash=panel==="stories"?digest:hash
const read=p=>JSON.parse(readFileSync(p))
const parse=b=>b.toString().trimEnd().split('\n').map(JSON.parse)
const source=panel==='stories'?'runs/stories35/scene.jsonl':batch+(panel==='entry'?'response48/entry':'conversationPlans38/knowledge')+'/records.jsonl.gz'
const packed=readFileSync('runs/'+key+'/input4.jsonl')
const expected=read(folder+'relabel54/schedule.json').sources[key]
assert.equal(hash(packed),expected.trace)
const selected=new Map(parse(packed).map(r=>[r.id,r]))
const copy=readFileSync(source)
const srcHash=panel==='stories'?read('runs/stories35/scene/input4.json').accepted:read(source.replace('records.jsonl.gz','summary.json')).archive
assert.equal(hash(copy),srcHash)
const docs=parse(panel==='stories'?copy:gunzipSync(copy))
const {run,close}=await suite()
const counts={},rows=[]
const bump=k=>counts[k]=(counts[k]??0)+1
const labels=scene=>scene.objects.map(({x,y,...o})=>o)
try{
  for(const d of docs){
    const story=panel==='stories'
    const id=story?d.id:d.id+'#0'
    if(!selected.has(id))continue
    assert.equal(d.split,'train')
    const example=selected.get(id)
    const old=story?[...d.history,d]:d.turns
    const steps=old.map(({say,calls})=>({say,calls}))
    if(example.relabel?.plan)steps.at(-1).calls=example.relabel.plan
    assert.equal(digest(steps.at(-1).calls),example.labels)
    assert.equal(syntaxHash(old.at(-1).syntax),example.input)
    const axis=d.axisFirst,question=contract.bank.find(b=>b.id===axis)?.question
    const doc=await run({id,parent:d.parent,kind:panel,axis,question,steps},{turns:old})
    assert.deepEqual(doc.initial.scene,initial([]))
    const row={id,parent:d.parent,prior:example.context,labels:example.labels,first:steps[0].calls[0].type}
    if(!doc.accepted){
      row.rejected=doc.failure?.error??'unreachable or silent'
      bump('rejected')
    }else{
      const target=doc.turns.at(-1)
      row.context=target.context
      row.initial=doc.turns[0].context.world
      row.layout=target.after.scene.layout
      row.syntax=syntaxHash(target.syntax)
      row.spoken=hash(target.replySyntax)
      row.actions=digest(target.calls)
      assert.equal(row.initial,3)
      assert.equal(row.syntax,example.input)
      assert.equal(row.actions,example.labels)
      assert.equal(target.context.history,example.context.history)
      const scene=story?d.after:old.at(-1).after.scene
      const next=target.after.scene
      row.sameGoal=isDeepStrictEqual(labels(next),labels(scene))&&isDeepStrictEqual(next.bars,scene.bars)&&
        (target.reply===old.at(-1).reply||target.replySyntax===old.at(-1).replySyntax)
      row.sameObjects=isDeepStrictEqual(next.objects,scene.objects)
      bump(row.sameGoal?'matched':'differentGoal')
      if(!row.sameObjects)bump('changedObjects')
      if(!target.context.history)bump('opening')
      else bump('later')
    }
    rows.push(row)
  }
}finally{await close()}
assert.equal(rows.length,selected.size)
const raw=rows.map(r=>JSON.stringify(r)+'\n').join('')
const dest=folder+'live55/'+panel
const info={source,srcHash,training:key,trace:expected.trace,raw:hash(raw),n:rows.length,counts}
writeFileSync(dest+'.jsonl.gz',gzipSync(raw),{flag:'wx'})
writeFileSync(dest+'.json',JSON.stringify(info,null,2)+'\n',{flag:'wx'})
console.log(info)
