// Combine immutable receipts and executor replays without losing failed attempts.
// A retry can supply missing wording only. Never replace a failed semantic replay.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {file,digest,load} from '../backward31/core.mjs'
import {answer} from '../author38/result.mjs'
const [scratch,writer,split]=process.argv.slice(2)
const partial=process.argv[5]==='partial'
if(partial)assert(split==='train'&&['terra','sol'].includes(writer))
const train=split==='train',claude=['opus','sonnet','haiku'].includes(writer)
assert(train||split==='writer-transfer')
assert(claude||['sol','terra','luna'].includes(writer))
const root=file('../mixed72')
const read=k=>JSON.parse(readFileSync(k))
const readLines=(path,sha)=>{
  const text=gunzipSync(readFileSync(path)).toString()
  assert.equal(digest(text),sha)
  return text.trimEnd().split('\n').map(JSON.parse)
}
const lock=read(join(root,'allocation.json'))
const plans=readLines(join(root,'plans.jsonl.gz'),lock.sha256).filter(p=>p.split===split)
const assigned=new Map(plans.map(p=>[p.id,p]))
const order=new Map(),attempts=[],selected=new Map(),sources=[],models=new Set(),formalizers=new Set()
function campaign(suffix,retry){
  const id=writer+suffix
  const folder='subscription/'+id+'/'
  if(retry&&!existsSync(file(folder+'allocation.json')))return
  const [assignment]=load(folder+'allocation.json')
  const packets=load(folder+'inputs.jsonl')
  assert.equal(assignment.plans,lock.sha256)
  assert.equal(assignment.inputs,digest(packets))
  assert.equal(assignment.writer,writer)
  assert.equal(assignment.split,split)
  if(retry){
    assert.equal(assignment.original,sources[0].inputs)
    const omitted=plans.filter(p=>!selected.get(p.id)?.say?.trim()).map(p=>p.id)
    assert.deepEqual(omitted.sort(),packets.flatMap(p=>p.ids).sort())
  }else assert.deepEqual([...assigned.keys()].sort(),packets.flatMap(p=>p.ids).sort())
  const source={id,inputs:assignment.inputs,receipts:[],missing:[],replays:[]}
  sources.push(source)
  for(const p of packets){
    if(!retry)for(const [index,key] of p.ids.entries())order.set(key,{packet:p.i,index})
    const receiptPath=folder+(claude?'part':writer)+'-'+p.i+'.jsonl'
    if(!existsSync(file(receiptPath))){
      source.missing.push(p.i)
      continue
    }
    const [record]=load(receiptPath)
    assert.deepEqual(record.ids,p.ids)
    assert.equal(record.request,digest(p.body))
    source.receipts.push([p.i,digest(record)])
    const base=join(scratch,split+(retry?'-refill':''),writer+'-'+p.i)
    const r=read(base+'.json')
    assert.equal(r.inputs,assignment.inputs)
    assert.equal(r.receipt,digest(record))
    assert.equal(r.packet,p.i)
    assert.equal(r.split,split)
    assert.equal(r.writer,writer)
    formalizers.add(r.bundle)
    const rows=readLines(base+'.jsonl.gz',r.raw)
    assert.equal(rows.length,p.ids.length)
    assert.equal(rows.filter(x=>x.accepted).length,r.accepted)
    const valid=!claude||record.num_turns===1&&record.code===0&&record.model?.includes(writer)
    const {items}=valid?answer(record,p.ids):{items:[]}
    source.replays.push([p.i,r.raw])
    for(const [index,row] of rows.entries()){
      const parent=p.ids[index],plan=assigned.get(parent)
      assert.equal(row.parent,parent)
      assert.equal(row.id,parent+'-'+writer)
      assert.equal(row.say,items[index]?.say)
      assert.equal(row.writer,record.model)
      assert.equal(row.index,index)
      if(row.accepted){
        assert(row.say.trim()&&row.replySyntax&&row.opening.replySyntax)
        assert.equal(row.after,plan.effect)
        assert.equal(row.axis,plan.profile.axis)
        assert.equal(row.method,plan.profile.method)
        assert.equal(row.observation.score,plan.profile.score)
        assert.equal(row.calls.length,plan.calls.length)
      }
      if(row.say)models.add(row.writer)
      const entry={...row,campaign:id}
      if(selected.has(parent)){
        const old=selected.get(parent)
        assert(retry&&!old.say?.trim())
        attempts.push(old)
      }
      selected.set(parent,entry)
    }
  }
}
campaign(train?'mixed72':'mixdev72',false)
campaign(train?'mixfill72':'mixcatch72',true)
if(!partial)assert.equal(selected.size,plans.length)
else assert(selected.size<plans.length)
assert.equal(formalizers.size,1)
assert.equal(models.size,1)
const unavailable=[...order.keys()].filter(k=>!selected.get(k)?.say?.trim())
const rows=[...order.keys()].map(k=>selected.get(k)).filter(r=>!partial||r?.say?.trim())
if(partial){
  assert(unavailable.length>0&&unavailable.length+rows.length===plans.length)
  for(const id of unavailable)if(selected.has(id))attempts.push(selected.get(id))
}
const counts={}
for(const row of rows){
  assert(row.say?.trim(),'Missing author wording for '+row.id)
  const k=assigned.get(row.parent).profile.method
  const c=counts[k]??={n:0,accepted:0,errors:{}}
  c.n++
  if(row.accepted)c.accepted++
  else{
    const issue=row.error.split('\n')[0]
    c.errors[issue]=(c.errors[issue]??0)+1
  }
}
const folder=join(root,split)
mkdirSync(folder,{recursive:true})
function store(name,list){
  const path=join(folder,name+'.jsonl.gz')
  const text=list.map(r=>JSON.stringify(r)+'\n').join('')
  if(existsSync(path))assert.equal(gunzipSync(readFileSync(path)).toString(),text)
  else writeFileSync(path,gzipSync(text,{level:9}),{flag:'wx'})
  return digest(text)
}
const raw=store(writer,rows)
const report={writer,split,model:[...models][0],formalizer:[...formalizers][0],plans:lock.sha256,
  ...partial?{stopped:'One writer per plan from now on',unavailable}:{},
  raw,counts,sources,previous:attempts.length,attempts:attempts.length?store(writer+'-attempts',attempts):null}
const path=join(folder,writer+'.json')
if(!existsSync(path))writeFileSync(path,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
assert.deepEqual(read(path),report)
console.log(writer,split,counts)
