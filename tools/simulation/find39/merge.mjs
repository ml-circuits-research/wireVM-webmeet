// Assemble paired training streams only. Direct labels remain the control on
// turns for which the lookup has no reachable argument or no declared meaning.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {digest,file,load,mk} from '../backward31/core.mjs'
import {publish,lines,text} from '../drawPlans38/pool.mjs'
import {development,assignment} from './split.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
const lineage=new URL('../../../tests/lineage/simulation/find39/',import.meta.url)
const runs=new URL('../../../runs/find39/',import.meta.url)
const out='subscription/find39'
mk(out)
const dir=pathToFileURL(file(out)+'/')
const raw=gunzipSync(readFileSync(new URL('fresh-witnesses.jsonl.gz',lineage))).toString()
const summary=JSON.parse(readFileSync(new URL('fresh.json',lineage),'utf8'))
assert.equal(summary.witnesses,digest(raw))
const source='subscription/findauthor39/'
const drafts=load(source+'messages.jsonl')
const messages=new Map(drafts.map(t=>[t.id,t]))
const packets=load(source+'inputs.jsonl')
const traces=packets.flatMap(p=>lines(readFileSync(new URL('read-'+p.i+'.jsonl',runs),'utf8')))
assert.equal(traces.length,summary.worlds)
assert.equal(messages.size,summary.worlds)
const results=new Map(traces.map(r=>[r.id,r]))
assert.equal(results.size,messages.size)
const byPlan=new Map(),actions={},references={},byBoard={},byPosition={},errors={}
const direct=[],colour=[],both=[],rejects=[],prefixes=[],reserved=[],developmentFailures=[]
const names=new Map()
const tick=(table,key)=>table[key]=(table[key]??0)+1
const count=(table,key,state)=>{
  const t=table[key]??={worlds:0,direct:0,search:0}
  t.worlds++
  if(state.direct?.after)t.direct++
  if(state.search?.after)t.search++
}
const structure=syntax=>digest(sentences(syntax).map(rows=>rows.map(w=>[w.type,w.slots.map(([k,t,v])=>
  t==='str'?[k,t]:[k,t,t==='ref'?rows.findIndex(w=>w.id===v):v])])))
for(const w of lines(raw)){
  const draft=messages.get(w.id),r=results.get(w.id)
  assert.deepEqual(r.receipt,draft.receipt)
  assert.equal(r.say,draft.say)
  assert.equal(r.parent,w.parent)
  assert.equal(w.split,'train')
  const held=development.has(w.parent)
  if(held){
    assert.equal(w.how,'property')
    assert(!assignment.train.includes(w.parent))
    if(r.search?.after){
      assert.deepEqual(r.search.finding.objects,[w.target])
      assert.equal(r.direct.after,r.search.after)
      assert.equal(r.search.after,digest(w.after))
      reserved.push({id:w.id,parent:w.parent,split:'development',writer:'opus',writerModel:r.author,receipt:r.receipt,
        size:w.size,how:w.how,slot:w.slot,rank:w.rank,history:[],scene:w.scene,focus:'',
        say:r.say,syntax:r.syntax,calls:w.search,after:w.after,reply:w.reply,replySyntax:r.search.replySyntax,
        targets:r.search.targets})
    }else developmentFailures.push({id:w.id,parent:w.parent,split:'development',receipt:r.receipt,
      reason:r.error??r.direct?.error??r.search?.error})
    continue
  }
  assert(assignment.train.includes(w.parent))
  count(actions,w.family,r)
  count(references,w.how,r)
  count(byBoard,w.size,r)
  count(byPosition,w.size+'/'+w.rank,r)
  if(!byPlan.has(w.parent))byPlan.set(w.parent,{parent:w.parent,how:w.how,family:w.family,size:w.size,
    split:w.split,variants:[]})
  const v={id:w.id,direct:!!r.direct?.after,search:!!r.search?.after,rank:w.rank,role:w.slot}
  byPlan.get(w.parent).variants.push(v)
  if(!r.direct?.after){
    const key=r.error?'draft or reading':r.direct.error
    tick(errors,key)
    rejects.push({id:w.id,parent:w.parent,stage:r.direct?.stage??'draft or reading',reason:r.error??r.direct.error})
    continue
  }
  v.shape=structure(r.syntax)
  assert.equal(r.direct.after,digest(w.after))
  assert.equal(r.direct.targets.length,2)
  const row={id:w.id,parent:w.parent,split:w.split,writer:'opus',writerModel:r.author,receipt:r.receipt,
    size:w.size,how:w.how,slot:w.slot,rank:w.rank,history:[],scene:w.scene,focus:'',
    say:r.say,syntax:r.syntax,calls:w.calls,after:w.after,reply:w.reply,replySyntax:r.direct.replySyntax,
    targets:r.direct.targets}
  direct.push(row)
  const op=w.calls[0].type
  if(!names.has(op))names.set(op,{seen:new Set(),texts:0,repeated:0})
  const mem=names.get(op),objects=Object.values(w.calls[0].args).flatMap(id=>w.scene.objects.filter(o=>o.id===id).map(o=>o.label))
  mem.texts++
  if(objects.some(name=>mem.seen.has(name)))mem.repeated++
  for(const name of objects)mem.seen.add(name)
  let searched=row
  if(r.search?.after){
    assert.equal(r.search.after,r.direct.after)
    assert.equal(r.search.replySyntax,r.direct.replySyntax)
    assert.equal(r.search.targets.length,3)
    assert.deepEqual(r.search.finding.objects,[w.target])
    searched={...row,calls:w.search,targets:r.search.targets}
    prefixes.push({id:w.id,parent:w.parent,calls:w.search,targets:r.search.targets,finding:r.search.finding})
  }else if(w.search){
    assert(r.search.error)
    tick(errors,r.search.error)
    rejects.push({id:w.id,parent:w.parent,stage:'search '+r.search.stage,reason:r.search.error})
  }
  colour.push(w.how==='property'?searched:row)
  both.push(searched)
}
const groups=[...byPlan.values()].map(g=>{
  assert.equal(g.variants.length,8)
  return {...g,distinctShapes:new Set(g.variants.filter(v=>v.shape).map(v=>v.shape)).size}
})
const exposure=Object.fromEntries([...names].map(([k,x])=>[k,{texts:x.texts,anySeen:x.repeated,distinct:x.seen.size}]))
const hashes={}
function save(name,rows,root=dir){
  const body=text(rows)
  publish(name,body,root)
  hashes[name]=digest(body)
}
assert.equal(reserved.length+developmentFailures.length,200)
assert.equal(groups.length,275)
assert(direct.every(r=>r.split==='train'&&!development.has(r.parent)))
save('accepted.jsonl',direct)
save('development.jsonl',reserved)
if(developmentFailures.length)save('development-failed.jsonl',developmentFailures)
save('development.jsonl',reserved,runs)
publish('split.json',JSON.stringify(assignment,null,2)+'\n',dir)
save('prefixes.jsonl',prefixes)
if(rejects.length)save('failed.jsonl',rejects)
save('groups.jsonl',groups)
save('fresh.jsonl',direct,runs)
save('fresh-colour.jsonl',colour,runs)
save('fresh-both.jsonl',both,runs)
const audit=text(traces),path=new URL('replay.jsonl.gz',dir)
if(!existsSync(path))writeFileSync(path,gzipSync(audit,{level:9}),{flag:'wx'})
assert.equal(digest(gunzipSync(readFileSync(path)).toString()),digest(audit))
hashes['replay.jsonl']=digest(audit)
const report={worlds:summary.worlds-200,development:{eligible:reserved.length,failed:developmentFailures.length},plans:groups.length,admitted:direct.length,prefixes:prefixes.length,errors,references,
  actions,byBoard,byPosition,exposure,hashes}
publish('report.json',JSON.stringify(report,null,2)+'\n',dir)
console.log({admitted:direct.length,references,errors,hashes})
