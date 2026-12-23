import assert from 'node:assert/strict'

function tally(total,key,n=1){
  total[key]=(total[key]??0)+n
}

function area(kind){
  if(kind==='existing')return 'existing'
  if(kind==='blank'||kind==='newNetwork')return 'new'
  assert(kind==='missingStart'||kind==='missingEnd')
  return 'partial'
}

function signature(scope){
  if(scope==='source'||scope==='destination')return 'unique'
  if(scope==='repeat'||scope==='multiple')return 'nonunique'
  return scope
}

function record(map,key,id,left,right){
  const c=map[key]??={edges:0,before:0,after:0,gained:0,lost:0,net:new Map()}
  c.edges++
  c.before+=+left
  c.after+=+right
  c.gained+=+(!left&&right)
  c.lost+=+(left&&!right)
  c.net.set(id,(c.net.get(id)??0)+Number(right)-Number(left))
}

function compare(table,row){
  const {B,C,id,n}=row
  const x=B.counts,y=C.counts
  const relative=(a,b)=>a===b?'equal':b>a?'more':'fewer'
  for(const [j,b] of B.edges.entries()){
    const c=C.edges[j]
    assert.equal(b.whole,c.whole)
    const key=signature(b.local)+'->'+signature(c.local)
    record(table.strata,key,id,b.hit,c.hit)
    if(key!=='nonunique->unique')continue
    const unskipped=arm=>arm.arrowCalls-arm.retries
    const tags=[relative(x.delivered,y.delivered)+'Delivered',
      relative(x.arrowCalls,y.arrowCalls)+'Calls',
      relative(unskipped(x),unskipped(y))+'WithoutRetries',
      x.arrowCalls>=n&&y.arrowCalls>=n?'enoughCalls':'shortCalls',
      c.local+'First']
    for(const tag of tags)record(table.controls,tag,id,b.hit,c.hit)
  }
}

export function summarize(rows){
  const status={},groups={},paired={}
  for(const row of rows){
    const {kind,n,B}=row
    tally(status,B.status)
    if(!n){assert.equal(kind,'remark');continue}
    const group=area(kind)+(n===1?'Single':'Multi')
    const view=groups[group]??={assigned:0,observed:0}
    view.assigned++
    if(B.status!=='observed')continue
    view.observed++
    for(const arm of ['B','I','C']){
      const t=view[arm]??={counts:{},local:{}}
      for(const [k,v] of Object.entries(row[arm].counts))tally(t.counts,k,v)
      for(const [j,e] of row[arm].edges.entries()){
        assert.equal(e.whole,B.edges[j].whole)
        const a=t.local[e.local]??={edges:0,correct:0,reversed:0}
        a.edges++
        a.correct+=+e.hit
        a.reversed+=+e.reversed
      }
    }
    for(const e of B.edges)tally(view.whole??={},e.whole)
    if(n>1)compare(paired[group]??={strata:{},controls:{}},row)
  }
  for(const {strata,controls} of Object.values(paired)){
    for(const t of [strata,controls])for(const c of Object.values(t)){
      const moves=[...c.net.values()]
      c.turns=moves.length
      c.turnsUp=moves.filter(n=>n>0).length
      c.turnsDown=moves.filter(n=>n<0).length
      delete c.net
      assert.equal(c.after-c.before,c.gained-c.lost)
    }
  }
  return {status,groups,paired}
}
