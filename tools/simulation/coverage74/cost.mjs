// Attribute actual outputs and router estimates separately from nominal assignments.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs'
import {file,load,digest} from '../backward31/core.mjs'
import {answer} from '../author38/result.mjs'
const base='subscription/'
const names=readdirSync(file(base)).filter(x=>/mix(ed|dev|fill|catch)72$/.test(x)).sort()
const jobs=new Set(),totals={},sources=[]
for(const id of names){
  const dir=base+id+'/'
  const [allocation]=load(dir+'allocation.json')
  const {writer,split}=allocation
  const packets=load(dir+'inputs.jsonl')
  assert.equal(digest(packets),allocation.inputs)
  const group=totals[split]??={all:new Map(),writers:{}}
  const by=group.writers[writer]??={commands:0,slots:0,wordings:0,bySize:{},provider:null}
  const source={id,inputs:allocation.inputs,receipts:[],absent:[]}
  for(const p of packets){
    const key=dir+(['opus','haiku','sonnet'].includes(writer)?'part':writer)+'-'+p.i+'.jsonl'
    if(!existsSync(file(key))){source.absent.push(p.i);continue}
    const [r]=load(key)
    assert.deepEqual(r.ids,p.ids)
    assert.equal(r.request,digest(p.body))
    if(r.job)jobs.add(r.job)
    by.provider??=r.provider
    assert.equal(r.provider,by.provider)
    source.receipts.push([p.i,digest(r)])
    by.commands++
    by.slots+=p.ids.length
    by.bySize[p.ids.length]=(by.bySize[p.ids.length]??0)+1
    const {items}=answer(r,p.ids)
    for(const [i,parent] of p.ids.entries()){
      if(!items[i]?.say?.trim())continue
      const authors=group.all.get(parent)??new Set()
      assert(!authors.has(writer))
      authors.add(writer)
      group.all.set(parent,authors)
      by.wordings++
    }
  }
  sources.push(source)
}
const ledger=new URL('../../../tests/lineage/simulation/coverage74/mixed72-cost.json',import.meta.url)
const previous=existsSync(ledger)?JSON.parse(readFileSync(ledger)):null
const api=[...jobs].sort().map(id=>{
  const path=new URL('../../../../.pworker-home/control/jobs/'+id+'.json',import.meta.url)
  if(!existsSync(path))return previous.api.find(x=>x.id===id)
  const {name,state,stats:{requests,ok,errors,inTokens,outTokens,usd}}=JSON.parse(readFileSync(path))
  assert(['completed','cancelled','failed'].includes(state))
  return {id,name,state,requests,ok,errors,inTokens,outTokens,usd}
})
for(const group of Object.values(totals)){
  const {all,writers}=group
  group.plans=all.size
  group.wordings=Object.values(writers).reduce((n,x)=>n+x.wordings,0)
  group.byAuthorCount={}
  for(const s of all.values())group.byAuthorCount[s.size]=(group.byAuthorCount[s.size]??0)+1
  delete group.all
}
const result={totals,api,estimatedUSD:+api.reduce((n,x)=>n+x.usd,0).toFixed(6),sources}
if(previous)assert.deepEqual(previous,result)
else writeFileSync(ledger,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify(totals),result.estimatedUSD)
