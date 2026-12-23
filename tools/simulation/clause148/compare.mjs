// Grade the structural measurements after extraction. Every assignment,
// every call and every original control event stays in the record.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {board,direction,requested} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/first145/trace.mjs'
import {observe} from '../occurrence140/measure.mjs'

const stamp=ids=>JSON.stringify(ids)
const match=(set,a,b)=>set.has(stamp([a,b]))
const live=(id,label)=>({id,label,origin:'initial'})
const score=(pair,goals)=>direction(pair[0],pair[1],goals)

function named(ids,ends,goals){
  if(!ids)return 'abstain'
  const pair=ids.map(id=>ends.find(e=>e?.id===id))
  if(pair.some(e=>!e))return 'unknown'
  return score(pair,goals)
}

export function order(ids,other){
  if(!ids||!other)return 'missing'
  if(ids[0]===ids[1])return 'sameId'
  return same(ids,other)?'kept':same([...ids].reverse(),other)?'swapped':'replaced'
}

function answer(evidence,ends,goals){
  return {explicit:named(evidence.explicit,ends,goals),inclusive:named(evidence.inclusive,ends,goals)}
}

function verdict(e,goals,initial){
  const {command,proposed,accepted,lookup,resolution}=e
  const final=!accepted?'notEmitted':e.rolledBack?'rollback':score(accepted.ends,goals)
  const resolved=resolution?.ids?
    named(resolution.ids,[...command,...(accepted?.ends??[]),...(lookup?.ends??[])],goals):
    resolution?'undecided':'notRecorded'
  const status={raw:score(command,goals),proposal:answer(proposed,command,goals),
    resolved,final,resolutionOrder:order(proposed.ids,resolution?.ids),
    effectOrder:order(proposed.ids,accepted?.ids)}
  if(lookup){
    status.lookupOrder=order(lookup.ids,proposed.ids)
    status.lookup=answer(lookup.scope,lookup.ends,goals)
    status.lookupNow=score(lookup.ends,goals)
  }
  if(e.source==='afterTwo'){
    const [a,b]=lookup.ids.map(id=>initial.get(id))
    const labels=new Set(goals.map(stamp))
    const forward=match(labels,a,b),reverse=match(labels,b,a)
    status.lookupAtStart=score(lookup.ids.map(id=>live(id,initial.get(id))),goals)
    status.original=forward?'goal':reverse?'reverse':'other'
  }
  return status
}

export function compare(snapshot,input,record,plan,grade,expected){
  assert.equal(input.id,plan.id)
  assert.equal(expected.id,plan.id)
  assert.equal(snapshot.observed,grade.observed)
  const goals=plan.arrows,n=goals.length
  const {id,family,kind}=plan
  const names=goals.flat()
  const shared=names.length!==new Set(names).size
  const old=n?observe(input,plan,record,grade):{status:grade.status}
  assert.deepEqual(old,expected.B)
  const initial=board(input.scene)
  const events=snapshot.events.map(e=>({...e,grade:verdict(e,goals,initial)}))
  if(grade.observed&&n){
    const two=events.filter(e=>e.source==='afterTwo')
    const original=two.map(({part,position,grade:g})=>({part,position,lookup:g.original,kept:g.lookupOrder==='kept'}))
    assert.deepEqual(original,old.events)
    assert.equal(events.length,old.counts.arrowCalls)
    assert.equal(events.filter(e=>e.retry).length,old.counts.retries)
    for(const label of ['newEnd','repeatedEnd','afterTwo'])
      assert.equal(events.filter(e=>e.source===label).length,old.counts[label])
  }
  const {i,offset}=expected
  const area=kind==='existing'?'existing':kind==='blank'||kind==='newNetwork'?'new':'partial'
  const group=n?area+(n===1?'Single':'Multi'):'remarks'
  const final=Object.fromEntries(['status','observed','invoked','completeSemantic','unasked','allArrows',
    'arrowHits','reverse','missingEndpoint','extraArrows'].map(k=>[k,grade[k]]))
  return {id,i,offset,family,kind,group,n,shared,goals,final,...snapshot,events}
}

const bump=(t,k,n=1)=>{t[k]=(t[k]??0)+n}
const histogram=(t,h,k)=>bump(t[h]??={},k)
const entry=(t,k)=>t[k]??={}
const result=(left,right)=>left+' > '+right
const change=(a,b)=>requested(a)?requested(b)?'both':'lost':requested(b)?'gained':'neither'

function turns(t,row){
  bump(t,'assigned')
  bump(t,'requested',row.n)
  histogram(t,'status',row.final.status)
  if(!row.observed)return
  bump(t,'observed')
  bump(t,'requestedOnObserved',row.n)
  bump(t,'noProposal',+!row.events.length)
  bump(t,'uncertain',+!!row.uncertain.length)
  bump(t,'incomplete',+!!row.incomplete.length)
  for(const k of ['completeSemantic','unasked','allArrows','arrowHits','reverse','missingEndpoint','extraArrows'])
    bump(t,k,+row.final[k]||0)
}

function tools(t,e){
  const g=e.grade
  bump(t,'proposals')
  for(const k of ['retry','rolledBack','issue','previousFailure','overrode'])bump(t,k,+e[k])
  for(const k of ['status','source'])histogram(t,k,e[k])
  for(const k of ['raw','resolved','final','resolutionOrder','effectOrder'])histogram(t,k,g[k])
  histogram(t,'decision',e.resolution?.decision??'unrecorded')
  histogram(t,'confidence',e.resolution?.confidence??'unrecorded')
  histogram(t,'reason',e.resolution?.reason??'unrecorded')
  histogram(t,'proposalToResolved',result(g.raw,g.resolved))
  histogram(t,'proposalToEmitted',result(g.raw,g.final))
  if(e.resolution?.ids)histogram(t,'resolvedChanges',change(g.raw,g.resolved))
  if(e.accepted&&!e.rolledBack){
    histogram(t,'deliveredChanges',change(g.raw,g.final))
    if(g.effectOrder==='swapped')histogram(t,'swappedChanges',change(g.raw,g.final))
  }
}

function tests(t,e,side){
  const {grade:g}=e
  const lookup=side==='lookup'
  const q=lookup?e.lookup.scope:e.proposed,choices=g[side]
  const before=lookup?g.lookupAtStart:g.raw
  bump(t,'n')
  histogram(t,'before',before)
  histogram(t,'local',q.local)
  histogram(t,'whole',q.whole)
  histogram(t,'reason',q.reason)
  if(lookup){
    histogram(t,'kept',g.lookupOrder)
    histogram(t,'live',g.lookupNow)
    bump(t,'unlinked',+!e.lookup.linked)
  }
  if(q.bindings.length===1){
    const [caseData]=q.bindings
    const methods=[...new Set(caseData.evidence.map(a=>a.kind))].sort().join('+')||'none'
    histogram(t,'mechanisms',result(methods,choices.inclusive))
    for(const code of caseData.blockers)histogram(t,'blockers',code)
  }
  const samePair=['kept','swapped'].includes(g.effectOrder)&&
    (!lookup||['kept','swapped'].includes(g.lookupOrder))
  const committed=e.accepted&&!e.rolledBack&&samePair
  for(const mode of ['explicit','inclusive']){
    const answer=choices[mode]
    const z=entry(t,mode)
    histogram(z,'direction',answer)
    histogram(z,'vsInitial',result(before,answer))
    if(answer!=='abstain'){
      histogram(z,'initialChange',change(before,answer))
      histogram(z,'actualProposal',g.raw)
      histogram(z,'actualEffect',g.final)
    }
    if(!committed)bump(z,'noComparableEffect')
    else if(answer==='abstain')bump(z,'abstainedOnComparableEffect')
    else{
      histogram(z,'actualToReading',result(g.final,answer))
      histogram(z,'effectChange',change(g.final,answer))
    }
  }
}

export function summarize(rows){
  const outcome={turns:{},tools:{},lookups:{},arrows:{}}
  for(const row of rows){
    const groups=['all',row.group]
    if(row.n>0)groups.push('drawing')
    if(row.n>1)groups.push(row.group+'/'+(row.shared?'shared':'disjoint'))
    for(const k of groups)turns(entry(outcome.turns,k),row)
    for(const e of row.events){
      const paths=[...groups]
      if(e.source==='afterTwo')paths.push(row.group+'/two',row.group+'/two/'+e.grade.original)
      for(const k of paths)tools(entry(outcome.tools,k),e)
      for(const side of ['lookup','proposal']){
        if(side==='lookup'&&e.source!=='afterTwo')continue
        const set=side==='lookup'?outcome.lookups:outcome.arrows
        const q=side==='lookup'?e.lookup.scope:e.proposed
        const slice=side==='lookup'?e.grade.original:e.grade.raw
        const slices=[...groups,row.group+'/'+slice]
        for(const axis of ['local','whole']){
          const tag=axis+'/'+q[axis]
          slices.push(tag,row.group+'/'+tag,row.group+'/'+slice+'/'+tag)
        }
        for(const k of slices)tests(entry(set,k),e,side)
      }
    }
  }
  return outcome
}
