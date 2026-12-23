// Supplemental counts on the frozen clause148 records. No SOP is read and
// no candidate is chosen here. Keep the recorded predictions unchanged.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {hash,sha,json} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/io.mjs'

const expected='6eeec4c0571cf2cdde96dab1526f9e2f6a348dfdb117a08e569978818d94d591'
const hit=state=>state==='goal'||state==='bothDirections'
const increment=(dict,key)=>dict[key]=(dict[key]??0)+1

function method(q){
  if(!q.inclusive)return 'abstain'
  assert.equal(q.bindings.length,1)
  return [...new Set(q.bindings[0].evidence.map(d=>d.kind))].sort().join('+')
}

export function explain(row,event,side,original){
  const g=event.grade
  const lookup=side==='lookup'
  const q=lookup?event.lookup.scope:event.proposed
  const name=method(q)
  const result={name,final:g.final,answer:g[side].inclusive}
  if(!q.inclusive)return {...result,state:'abstain'}
  const samePair=['kept','swapped'].includes(g.effectOrder)&&
    (!lookup||['kept','swapped'].includes(g.lookupOrder))
  if(!event.accepted||event.rolledBack||!samePair)return {...result,state:'incomparable'}
  const before=hit(result.final),after=hit(result.answer)
  if(before===after)return {...result,state:before?'both':'neither'}
  const ends=lookup?event.lookup.ends:event.command
  const labels=after?q.inclusive.map(id=>ends.find(o=>o.id===id).label):
    event.accepted.ends.map(o=>o.label)
  const index=row.goals.findIndex(([a,b])=>a===labels[0]&&b===labels[1])
  assert(index>=0)
  const goal=original.B.edges[index]
  const board=goal.hit?'hit':goal.blocked?'missingEndpoint':goal.reversed?'reverse':'miss'
  return {...result,state:after?'gained':'lost',change:{id:row.id,i:row.i,offset:row.offset,
    part:event.part,position:event.position,index,board,group:row.group,
    missingOnBoard:row.n-row.final.arrowHits,decision:event.resolution?.decision}}
}

function add(dict,row,evidence){
  const item=dict[evidence.name]??={n:0,turns:new Set(),families:new Set(),directions:{},changes:{},examples:[]}
  item.n++
  item.turns.add(row.id)
  item.families.add(row.family)
  increment(item.directions,evidence.final+' > '+evidence.answer)
  increment(item.changes,evidence.state)
  if(evidence.change)item.examples.push({...evidence.change,change:evidence.state})
}

function unpack(dir,digest){
  const raw=gunzipSync(readFileSync(join(dir,'rows.jsonl.gz')))
  assert.equal(sha(raw),digest)
  return raw.toString().trimEnd().split('\n').map(JSON.parse)
}

export function counts(path){
  assert.equal(hash(join(path,'summary.json')),expected)
  const info=json(join(path,'summary.json'))
  const rows=unpack(path,info.records.raw)
  const old=unpack(fileURLToPath(new URL('../occurrence140/evidence/',import.meta.url)),info.occurrence140.raw)
  assert.equal(rows.length,old.length)
  const groups={proposals:{},lookups:{},existingMulti:{},reverse:{},goal:{},other:{}}
  for(const [i,row] of rows.entries()){
    const parent=old[i]
    assert.equal(parent.id,row.id)
    assert.equal(parent.i,row.i)
    assert.equal(parent.offset,row.offset)
    for(const event of row.events){
      add(groups.proposals,row,explain(row,event,'proposal',parent))
      if(event.source!=='afterTwo')continue
      const lookup=explain(row,event,'lookup',parent)
      add(groups.lookups,row,lookup)
      if(row.group!=='existingMulti')continue
      add(groups.existingMulti,row,lookup)
      add(groups[event.grade.original],row,lookup)
    }
  }
  for(const [key,x] of Object.entries(groups)){
    const target=key==='proposals'?info.arrows.all:key==='lookups'?info.lookups.all:
      info.lookups[key==='existingMulti'?key:'existingMulti/'+key]
    const items=Object.values(x)
    assert.equal(items.reduce((n,r)=>n+r.n,0),target.n)
    for(const state of ['gained','lost'])
      assert.equal(items.reduce((n,r)=>n+(r.changes[state]??0),0),target.inclusive.effectChange?.[state]??0)
    for(const item of items){
      item.turns=item.turns.size
      item.families=item.families.size
    }
  }
  return {summary:expected,groups}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [dir='tests/lineage/simulation/clause148',group='proposals',method]=process.argv.slice(2)
  const {summary,groups}=counts(dir)
  assert(Object.hasOwn(groups,group))
  if(method)assert(Object.hasOwn(groups[group],method))
  console.log(JSON.stringify({summary,group,methods:method?{[method]:groups[group][method]}:groups[group]},null,2))
}
