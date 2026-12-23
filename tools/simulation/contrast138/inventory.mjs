// Count assignments and witnesses separately. Neither count is a model score.
import assert from 'node:assert/strict'
import {digest} from '../backward31/core.mjs'
import {themes} from '../pairs96/world.mjs'
import {stage,packets,fold,allocateFamilies,campaigns,categories,operations,group,kinds} from './design.mjs'
import {validatePlan} from './verify.mjs'

const add=(dst,key)=>dst[key]=(dst[key]??0)+1
const number=(k,i)=>stage+'-'+String(i).padStart(k,'0')

// Focus, storage order and serial numbers cannot turn an existing board
// into a new one. Include labelled directed connections in the signature.
export function drawing(scene){
  const nodes=scene.objects.filter(o=>o.kind==='node')
  const names=new Map(nodes.map(o=>[o.id,o.label]))
  const labels=nodes.map(o=>[o.label,o.x,o.y,o.shape,o.size,o.colour,o.background??null])
  const links=scene.objects.filter(o=>o.kind==='edge').map(o=>[names.get(o.start),names.get(o.end)])
  const sorted=rows=>rows.map(row=>JSON.stringify(row)).sort()
  return digest([sorted(labels),sorted(links)])
}

export function checkPair(pair,[a,b]){
  assert.equal(a.twin,b.id)
  assert.equal(b.twin,a.id)
  assert.notEqual(a.family,b.family)
  assert.notEqual(a.key,b.key)
  assert.notEqual(drawing(a.scene),drawing(b.scene))
  assert.deepEqual(a.mention,b.mention)
  assert.deepEqual(a.sources,b.sources)
  assert.equal(a.goal.value,b.goal.value)
  assert.equal(a.goal.references.length,b.goal.references.length)
  const owner=pair[pair.spec.owner]
  assert.equal(a.sources.nameFamily,owner.family)
  if(a.sources.rename)assert(owner.labels.includes(a.sources.rename.label))
  for(const [j,x] of a.goal.references.entries()){
    const y=b.goal.references[j]
    for(const k of ['role','mode','phrase'])assert.equal(x[k],y[k])
    if(x.mode==='name'){
      assert.equal(x.label,y.label)
      assert(owner.labels.includes(x.label))
    }else{
      assert.notEqual(x.label.toLowerCase(),y.label.toLowerCase(),'Same implicit target label in both families')
      if(group(x.mode)==='place')assert.equal(x.rankLeft,y.rankLeft)
    }
  }
  for(const [i,p] of [a,b].entries()){
    const kind=kinds[i],theme=pair[kind]
    assert.equal(p.id,number(5,pair.indices[i]))
    assert.equal(p.pair,pair.pair)
    assert.equal(p.kind,kind)
    assert.deepEqual(p.spec,{...pair.spec,kind})
    assert.equal(p.fold,fold(theme.family))
    assert.equal(p.family,theme.family)
    assert.equal(p.context.topic,theme.setting)
    assert.equal(p.context.voice,pair.spec.register)
    assert.equal(p.context.remark,kind==='remark'?pair.spec.category:undefined)
    for(const node of p.scene.objects.filter(o=>o.kind==='node')){
      const ref=p.goal.references.find(r=>r.object===node.id)
      const source=ref?.mode==='name'?owner:theme
      assert(source.labels.includes(node.label))
      if(ref)assert.equal(ref.source,source.family)
    }
  }
}

const bucket=()=>({plans:0,kinds:{},operations:{},categories:{},asides:{},order:{},subject:{},group:{},
  destination:{},focus:{},linked:{},nodes:{},register:{},hypotheticalQuestions:0,selected:{},alternative:{}})
function observe(t,p){
  const s=p.spec
  t.plans++
  for(const [key,value] of Object.entries({kinds:p.kind,operations:p.operation,categories:s.category,
    asides:s.aside,order:p.orderCell,subject:s.subject,group:group(s.subject),destination:s.destination,
    focus:s.focus,linked:s.linked,nodes:s.n,register:s.register}))add(t[key],value)
  t.hypotheticalQuestions+=Number(s.hypotheticalQuestion)
  for(const call of p.trail[0].calls)add(t.selected,call.type)
  for(const call of p.alternative.calls)add(t.alternative,call.type)
}

export function inventory(plans,attempts,roster){
  const n=plans.length/100
  assert(n===1||n===packets)
  const {pool,sources}=themes()
  assert.deepEqual(sources,roster.themeSources)
  const eligible=pool.filter(t=>roster.eligible.includes(t.family))
  assert.deepEqual(eligible.map(t=>t.family),roster.eligible)
  const slots=allocateFamilies(eligible)
  const perPacket=[],total=bucket(),byFold={},byWriter={},byKind={},familyFolds={},families={},failures={}
  const seen={id:new Set(),pair:new Set(),key:new Set(),drawing:new Set(),programsWithAlternatives:new Set()}
  const cross={},covered={},failByPair=new Map(),writerPairs={},foldPairs={}
  const unique=(k,v)=>{
    assert(v&&!seen[k].has(v),'Repeated '+k)
    seen[k].add(v)
  }
  for(const family of roster.eligible){
    assert.equal(roster.folds[family],fold(family))
    assert(!roster.locks.excludedParents.includes(family))
    families[family]={fold:fold(family),plans:0,edit:0,remark:0,nameSource:0,renameSource:0}
    add(familyFolds,fold(family))
  }
  for(const attempt of attempts){
    add(failures,attempt.reason)
    const k=failByPair.get(attempt.pair)??0
    assert.equal(attempt.attempt,k)
    failByPair.set(attempt.pair,k+1)
  }
  for(let i=0;i<n;i++){
    const writer=campaigns[i%3],stats=bucket()
    const packet=plans.slice(i*100,i*100+100)
    assert.equal(new Set(packet.map(p=>p.family)).size,100)
    for(const pair of slots[i]){
      const [edit,remark]=pair.indices.map(index=>plans[index])
      checkPair(pair,[edit,remark])
      unique('pair',pair.pair)
      const attempts=failByPair.get(pair.pair)??0
      assert.equal(edit.sources.seed,digest([stage,pair.pair,edit.family,remark.family,attempts]))
      const s=pair.spec
      observe(writerPairs[writer]??=bucket(),edit)
      observe(foldPairs[s.fold]??=bucket(),edit)
      add(cross,[s.category,s.op].join('/'))
      add(covered,[s.category,s.op,s.subject,s.fold].join('/'))
    }
    for(const p of packet){
      validatePlan(p)
      const family=families[p.family]
      assert.equal(family.fold,p.fold)
      family.plans++
      family[p.kind]++
      for(const ref of p.goal.references)if(ref.mode==='name')families[ref.source].nameSource++
      if(p.sources.rename)families[p.sources.rename.family].renameSource++
      unique('id',p.id)
      unique('drawing',drawing(p.scene))
      unique('key',p.key)
      unique('programsWithAlternatives',p.key)
      unique('programsWithAlternatives',p.alternative.program)
      for(const row of [stats,total,byFold[p.fold]??=bucket(),byWriter[writer]??=bucket(),byKind[p.kind]??=bucket()])observe(row,p)
    }
    assert.deepEqual(stats.kinds,{edit:50,remark:50})
    perPacket.push({packet:i,writer,stats})
  }
  for(const pair of failByPair.keys())assert(seen.pair.has(pair))
  const exposure=Object.values(families).map(f=>f.plans)
  if(n===packets){
    assert.equal(Math.min(...exposure),20)
    assert.equal(Math.max(...exposure),21)
    for(const r of Object.values(writerPairs)){
      assert.equal(r.plans,1000)
      assert.equal(r.hypotheticalQuestions,125)
      for(const k of categories)assert.equal(r.categories[k],250)
      for(const k of operations)assert([166,167].includes(r.operations[k]))
      for(const k of ['V1','O1','V0','O0'])assert.equal(r.order[k],250)
      assert.deepEqual(r.asides,{none:500,negative:250,affirmative:250})
    }
    for(const category of categories)for(const op of operations){
      assert.equal(cross[[category,op].join('/')],125)
      for(const mode of ['name','left','right','shape','colour'])for(const f of ['train','development'])
        assert(covered[[category,op,mode,f].join('/')]>0)
    }
    for(const kind of kinds){
      assert.deepEqual(byKind[kind].group,{place:1000,attribute:1000,name:1000})
      for(const op of operations)assert.equal(byKind[kind].operations[op],500)
    }
  }
  const counts=Object.fromEntries(Object.entries(seen).map(([key,set])=>[key,set.size]))
  return {perPacket,families,summary:{total,byFold,byWriter,byKind,unique:counts,familyFolds,failures,
    attempts:attempts.length,exposure:[Math.min(...exposure),Math.max(...exposure)],
    pairs:{cross,covered,byFold:foldPairs,byWriter:writerPairs}}}
}
