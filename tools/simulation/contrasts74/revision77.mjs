// This revision has a hard boundary at the last reserved request.
// Every sent ID keeps its author and text. No writer sees an earlier packet.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {file,load,digest,rng,put,mk} from '../backward31/core.mjs'
import {edit,verify} from './world.mjs'

const top='../contrasts74/',dir='subscription/opuscontrast74/',out=top+'revision77/'
const parent=JSON.parse(readFileSync(file(top+'allocation.json')))
const body=gunzipSync(readFileSync(file(top+'plans.jsonl.gz'))).toString()
assert.equal(digest(body),parent.sha256)
const items=body.trimEnd().split('\n').map(JSON.parse)
const input=load(dir+'inputs.jsonl')
assert.equal(digest(input),load(dir+'allocation.json')[0].inputs)
const requested=new Set(),receipts=[]
const fixed=109
const names=readdirSync(file(dir))
for(const prefix of ['sent-','part-'])assert.equal(names.filter(n=>n.startsWith(prefix)).length,fixed)
for(let i=0;i<fixed;i++){
  const packet=input[i]
  const [record]=load(dir+'part-'+i+'.jsonl')
  const [sent]=load(dir+'sent-'+i+'.json')
  assert.equal(digest(packet),sent.packet)
  assert.equal(record.request,digest(packet.body))
  assert.deepEqual(record.ids,packet.ids)
  assert.equal(record.output.length,packet.ids.length)
  receipts.push(digest(record))
  for(const id of packet.ids)requested.add(id)
}
assert.equal(requested.size,100*fixed)
const plans=new Map(items.map(p=>[p.id,p]))
const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
runtime.host.discussionFocus=true
const records=[],changes=[],stats={},seen=new Set()
const mark=k=>stats[k]=(stats[k]??0)+1
try{
  for(const packet of input){
    for(const id of packet.ids){
      const p=plans.get(id)
      assert(p&&p.split==='train')
      const old=requested.has(id)
      const guide=structuredClone(p.guide)
      const r=rng('revision77/'+p.family)
      const steps=p.trail.map(t=>structuredClone(t.intents))
      const final=steps.at(-1)
      const one=final[0]
      const changed=[]
      const nodes=p.scene.objects
      const obj=t=>nodes.find(o=>o.id===t.hints[0].objects[0])
      if(!old&&p.zone==='B'&&steps.length>2){
        const original=obj(steps[0][0])
        const goal=obj(one)
        const ref=original.id===goal.id
        const middle=r(3)
        const at=1+r(steps.length-2)
        if(middle===0){
          steps[at]=[edit('aside')]
          changed.push('unrelated remark')
        }else if(middle===1){
          const others=nodes.filter(o=>o.id!==original.id&&o.id!==goal.id&&
            (!Object.hasOwn(o,one.intent.action)||o[one.intent.action]!==one.intent.value))
          if(others.length){
            const topic=others[r(others.length)]
            steps[at]=[edit('inspect',[topic],[topic.label])]
            if(ref)final[0]=edit(one.intent.action,[topic],[one.hints[0].phrase],one.intent.value)
            guide.middle='ask a question about the new node'
            changed.push(ref?'changed focus':'other node then named edit')
          }
        }
      }
      if(!old&&p.zone==='H'){
        const twin=plans.get(id.slice(0,-1)+(id.endsWith('a')?'b':'a'))
        const other=twin.trail.at(-1).intents[0]
        if(other.intent.action==='colour'){
          assert.equal(obj(one).id,obj(other).id)
          final[0]=edit('background',[obj(one)],[one.hints[0].phrase],other.intent.value)
          changed.push('background')
        }
      }
      for(const [i,g] of final.entries()){
        if(g.intent.action!=='size')continue
        const relative=g.intent.value==='larger'
        if(!old&&r(3)===0||relative){
          const direction=relative||r(2)===1?'grow':'shrink'
          final[i]=edit('scale',[obj(g)],[g.hints[0].phrase],direction)
          if(guide.old)delete guide.old
          changed.push((old?'prior-':'')+direction)
        }
      }
      const trail=changed.length?verify(runtime,p.scene,steps):p.trail
      const key=digest([p.scene,trail.map(t=>t.calls)])
      assert.equal(changed.length===0,key===p.key)
      assert(!seen.has(key),'Duplicate situation '+id)
      seen.add(key)
      if(changed.length)changes.push({id,old,changed,original:p.key,key})
      for(const k of changed)mark(k)
      for(const t of trail.slice(1,-1))mark('middle '+t.intents[0].intent.action)
      for(const g of trail.at(-1).intents)mark('final '+g.intent.action)
      records.push({...p,key,guide,trail})
    }
  }
}finally{await runtime.lib.close()}
assert.equal(records.length,parent.count)
const raw=records.map(p=>JSON.stringify(p)+'\n').join('')
const summary={source:parent.sha256,inputs:digest(input),fixed,receipts,stats,count:records.length,
  sha256:digest(raw),changes:digest(changes)}
mk(out)
if(!existsSync(file(out+'plans.jsonl.gz')))writeFileSync(file(out+'plans.jsonl.gz'),gzipSync(raw),{flag:'wx'})
assert.equal(digest(gunzipSync(readFileSync(file(out+'plans.jsonl.gz'))).toString()),summary.sha256)
for(const [name,rows] of [['allocation.json',[summary]],['revisions.jsonl',changes]]){
  if(!existsSync(file(out+name)))put(out+name,rows)
  assert.deepEqual(load(out+name),rows)
}
console.log('Preserved',fixed,'packets, revalidated',changes.length,'changed situations',stats)
