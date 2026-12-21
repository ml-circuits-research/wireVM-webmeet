// Offline training authoring. No writer, reader, policy or evaluation data.
// Run with --write once. The default checks the exact roster on disk.
// short = 1–12 words, medium = 13–65, long = 66 or more.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {settings} from './roster-briefs.mjs'

const dataset=new URL('../../../../sop-llm-dataset/',import.meta.url)
const bank=readFileSync(new URL('worlds/profiling/discovery/axes.json',dataset))
const target=new URL('datasets/common/simulation/authors/tables-v1/roster.jsonl',dataset)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
assert.equal(sha(bank),'20b6e5db9979a7e79392c73a5f4403fe538db723d04fe0fe1e582a22ade3ab93')
const groups=JSON.parse(bank)
const axes=groups.flatMap(g=>g.axes.map(a=>a.id))
assert.equal(axes.length,54)
assert.equal(new Set(axes).size,54)
const seed=731
let state=seed
function shuffled(values){
  const a=Array.from(values)
  for(let i=a.length-1;i>0;i--){
    state^=state<<13
    state^=state>>>17
    state^=state<<5
    const j=Math.floor(((state>>>0)/4294967296)*(i+1))
    const t=a[i];a[i]=a[j];a[j]=t
  }
  return a
}
const range=n=>Array.from({length:n},(_,i)=>i)
const total=v=>v.reduce((a,b)=>a+b,0)
const sizes=['short','medium','long']
const bios=shuffled(Object.values(settings).flatMap((rows,sector)=>{
  assert.equal(rows.length,5)
  return rows.map((brief,band)=>{
    const age=Number(brief.match(/\b[2-7][0-9]\b/)[0])
    assert.equal(Math.min(4,Math.floor(age/10)-2),band)
    // Spread the larger profiles and the odd short/long slot over both strata.
    const k=(band-sector%5+5)%5
    const active=k<2||k===2&&sector<4?28:24
    return {brief,active,short:13+(sector+band)%2}
  })
}))
assert.equal(bios.length,50)
assert.equal(new Set(bios.map(b=>b.brief)).size,50)

// Sample a bipartite graph with exact left and right degrees. Unit-capacity
// links correspond to available assignments. Reverse links allow earlier
// choices to move when necessary to fill both margins.
function allocate(left,right,cells,from,to){
  const source=left.length+right.length,sink=source+1
  const graph=range(sink+1).map(()=>[])
  function link(u,v,n){
    const f={v,n},b={v:u,n:0}
    f.rev=b;b.rev=f
    graph[u].push(f);graph[v].push(b)
    return f
  }
  assert.equal(total(left),total(right))
  for(const i of shuffled(left.keys()))link(source,i,left[i])
  for(const j of shuffled(right.keys()))link(left.length+j,sink,right[j])
  const edges=shuffled(cells).map(c=>[c,link(from(c),left.length+to(c),1)])
  let sent=0
  for(;;){
    const dist=new Int32Array(graph.length).fill(-1),queue=[source]
    dist[source]=0
    for(const u of queue)for(const e of graph[u])if(e.n&&dist[e.v]<0){
      dist[e.v]=dist[u]+1
      queue.push(e.v)
    }
    if(dist[sink]<0)break
    const pos=new Int32Array(graph.length)
    function advance(u){
      if(u===sink)return true
      for(;pos[u]<graph[u].length;pos[u]++){
        const e=graph[u][pos[u]]
        if(e.n&&dist[e.v]===dist[u]+1&&advance(e.v)){
          e.n--;e.rev.n++
          return true
        }
      }
      return false
    }
    while(advance(source))sent++
  }
  assert.equal(sent,total(left),'Infeasible margins')
  return new Set(edges.filter(([,e])=>!e.n).map(([cell])=>cell))
}

const byVisitor=c=>c.i,byAxis=c=>c.a
const cells=bios.flatMap((_,i)=>groups.flatMap((g,j)=>g.axes.map(({id})=>({i,j,id,a:axes.indexOf(id)}))))
const quotas=bios.map(({active})=>groups.map(g=>Math.floor(active*g.axes.length/axes.length)))
const remainders=allocate(
  bios.map(({active},i)=>active-total(quotas[i])),
  groups.map((g,j)=>24*g.axes.length-total(quotas.map(row=>row[j]))),
  bios.flatMap((_,i)=>groups.map((_,j)=>({i,j}))),byVisitor,c=>c.j)
for(const {i,j} of remainders)quotas[i][j]++
for(const [j,g] of groups.entries()){
  const local=cells.filter(c=>c.j===j)
  const selected=allocate(quotas.map(q=>q[j]),axes.map(id=>g.axes.some(a=>a.id===id)?24:0),
    local,byVisitor,byAxis)
  for(const c of local)c.active=selected.has(c)
}
const present=cells.filter(c=>c.active),absent=cells.filter(c=>!c.active)
function assignLength(pool,left,right,tag){
  for(const c of allocate(left,right,pool.filter(c=>!c.length),byVisitor,byAxis))c.length=tag
}
for(const tag of ['short','long'])assignLength(present,bios.map(b=>b.active/4),axes.map(()=>6),tag)
for(const c of present)c.length??='medium'
assignLength(absent,bios.map(b=>(54-b.active)/2),axes.map(()=>13),'medium')
const extraShort=new Set(shuffled(axes).slice(0,27))
assignLength(absent,bios.map(b=>b.short-b.active/4),axes.map(id=>extraShort.has(id)?7:6),'short')
for(const c of absent)c.length??='long'

// Mix directions within every domain, including novice business experience.
// Balance the first visitor of each pair as well as the full inverted pairs.
const strongByGroup=quotas.map(q=>q.map(n=>Math.floor(n/2)))
const extraHigh=allocate(
  bios.map(({active},i)=>active/2-total(strongByGroup[i])),
  groups.map((g,j)=>12*g.axes.length-total(strongByGroup.map(row=>row[j]))),
  bios.flatMap((_,i)=>groups.map((_,j)=>({i,j})).filter(c=>quotas[i][c.j]%2)),
  byVisitor,c=>c.j)
for(const {i,j} of extraHigh)strongByGroup[i][j]++
const byAxisLength=c=>3*c.a+sizes.indexOf(c.length)
const halves=axes.flatMap(()=>[3,6,3])
const high=allocate(strongByGroup.flat(),halves,present,c=>c.i*groups.length+c.j,byAxisLength)
const extreme=allocate(bios.flatMap(b=>[b.active/4,b.active/4]),halves,present,
  c=>2*c.i+Number(high.has(c)),byAxisLength)
for(const c of present)c.value=(high.has(c)?4:2)+(extreme.has(c)?(high.has(c)?1:-1):0)

const number=i=>String(i).padStart(3,'0')
const roster=bios.flatMap(({brief},i)=>{
  const visitor=cells.filter(c=>c.i===i)
  const lengths=Object.fromEntries(visitor.map(c=>[c.id,c.length]))
  return [0,1].map(side=>{
    const reference=Object.fromEntries(visitor.filter(c=>c.active).map(c=>[c.id,side?6-c.value:c.value]))
    return {id:'table-'+number(2*i+1+side),pair:'pair-'+number(i+1),split:'train',brief,reference,lengths}
  })
})

const counts={},perAxis={}
for(const [i,v] of roster.entries()){
  assert.deepEqual(Object.keys(v.lengths),axes)
  const n=Object.keys(v.reference).length
  assert.equal(n,bios[Math.floor(i/2)].active)
  for(const mark of [1,2,4,5])assert.equal(Object.values(v.reference).filter(x=>x===mark).length,n/4)
  for(const {axes:domain} of groups){
    const scores=domain.map(a=>v.reference[a.id]).filter(Boolean)
    assert(Math.min(...scores)<3&&Math.max(...scores)>3)
  }
  const first=roster[i-i%2]
  assert.equal(v.pair,first.pair)
  assert.equal(v.brief,first.brief)
  assert.deepEqual(v.lengths,first.lengths)
  for(const id of axes){
    const value=v.reference[id],bucket=value??'absent'
    if(i%2)assert.equal(value,first.reference[id]?6-first.reference[id]:undefined)
    for(const t of [counts,perAxis[id]??={}]){
      const bins=t[bucket]??=[0,0,0]
      bins[sizes.indexOf(v.lengths[id])]++
    }
  }
}
for(const axis of Object.values(perAxis)){
  for(const mark of [1,2,4,5])assert.deepEqual(axis[mark],[3,6,3])
  assert.deepEqual(axis.absent.toSorted((a,b)=>a-b),[12,14,26])
}
assert.deepEqual(counts.absent,[702,1404,702])
const data=Buffer.from(roster.map(v=>JSON.stringify(v)).join('\n')+'\n')
if(process.argv[2]==='--write'){
  mkdirSync(new URL('.',target),{recursive:true})
  writeFileSync(target,data,{flag:'wx'})
}else assert(!process.argv[2]||process.argv[2]==='--check')
assert(readFileSync(target).equals(data),'The frozen roster differs from its sources')
console.log(JSON.stringify({seed,sha256:sha(data),bankSha256:sha(bank),visitors:roster.length,
  pairs:bios.length,lengthOrder:sizes,counts,active24:bios.filter(b=>b.active===24).length*2,
  active28:bios.filter(b=>b.active===28).length*2},null,2))
