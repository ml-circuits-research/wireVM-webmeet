import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {digest,literal} from '../backward31/core.mjs'
import {themes} from '../pairs96/world.mjs'
import {inherited} from '../pairs96/roster.mjs'
import {checksum,sources} from '../pairs96/verify.mjs'
import {design,schedule} from './design.mjs'
import {jointTeacher,witness,validatePlan} from './verify.mjs'
import {inventory} from './inventory.mjs'
import {allocate,publicBrief} from './assign.mjs'
import {catalog,own} from './plans.mjs'

function eligible(){
  const prior=new Set(inherited().excludedParents)
  const pool=themes().pool.filter(t=>t.split==='train'&&!prior.has(t.family))
  assert.equal(pool.length,299)
  return pool
}

function checkLayout(p){
  const {kind,vertices}=p.context
  const labels=new Map(vertices.map(v=>[v.label,v]))
  const old=p.scene.objects.filter(o=>o.kind==='node')
  const present=v=>old.some(o=>o.id===v.id&&o.label===v.label)
  assert(vertices.length>=2&&vertices.length<=5)
  assert.equal(labels.size,vertices.length)
  assert(vertices.every(v=>v.old===present(v)))
  assert.equal(!old.length,kind==='blank')
  const first=p.goals.find(g=>g.kind==='relation'||g.kind==='remark')
  const a=labels.get(first.from),b=labels.get(first.to)
  if(kind==='existing'||kind==='remark'){
    assert(vertices.every(v=>v.old))
    assert.equal(Number(a.id.slice(3))>Number(b.id.slice(3)),p.spec.sourceLater)
    assert.equal(old.find(o=>o.id===a.id).x>old.find(o=>o.id===b.id).x,p.spec.sourceRight)
  }else if(kind==='missingStart'||kind==='missingEnd'){
    assert.equal(vertices.filter(v=>!v.old).length,1)
    assert.equal(!a.old,kind==='missingStart')
    assert.equal(!b.old,kind==='missingEnd')
  }else assert(vertices.every(v=>!v.old))
  assert.equal(first.mention==='destination first',p.spec.mentionTo)
  const introduced=new Set(p.goals.flatMap(g=>g.create))
  assert.deepEqual(introduced,new Set(vertices.filter(v=>!v.old).map(v=>v.label)))
  if(p.context.layout==='grouped')assert.deepEqual(new Set(p.goals[0].create),introduced)
  else assert(!p.goals.some(g=>g.kind==='introduce'))
}

// Check the graph directly in terms of the requested labels, independently
// of the typed draft's goal-to-intent mapping and of editor state hashes.
function checkProgram(p,turns){
  let serial=p.scene.serial
  const names=new Map(p.scene.objects.filter(o=>o.kind==='node').map(o=>[o.id,o.label]))
  const drawn=[],styled=[],introduced=[]
  for(const t of turns){
    const known=new Map(names)
    let hints=[]
    assert.deepEqual(t.calls,t.intents.flatMap(i=>i.calls))
    for(const {type,args} of t.calls){
      if(type==='tool.draw-find')hints.push(args.query)
      else if(type==='tool.draw-node'){
        const id='obj'+(++serial)
        const {label}=p.context.vertices.find(v=>v.id===id&&!v.old)
        assert.equal(args.name,literal(label))
        introduced.push(label)
        names.set(id,label)
      }else if(type==='tool.draw-set'){
        assert(names.has(args.target)&&!known.has(args.target))
        styled.push([names.get(args.target),args.property,args.value])
      }else if(type==='tool.draw-arrow'){
        assert(names.has(args.from)&&names.has(args.to)&&args.from!==args.to)
        const ids=[args.from,args.to]
        assert.deepEqual(hints,ids.filter(id=>known.has(id)).map(id=>literal(known.get(id))))
        hints=[]
        drawn.push(ids.map(id=>names.get(id)))
        serial++
      }else{
        assert.equal(p.context.kind,'remark')
        assert.equal(type,'tool.dialog-reply')
        assert.deepEqual(args,{choice:'speech.ack',source:'user'})
        assert.equal(t.calls.length,1)
      }
    }
    assert.equal(hints.length,0)
  }
  assert.deepEqual(introduced,p.goals.flatMap(g=>g.create))
  assert.deepEqual(drawn,p.goals.filter(g=>g.kind==='relation').map(g=>[g.from,g.to]))
  assert.deepEqual(styled,p.goals.flatMap(g=>g.styles.map(s=>[s.label,'p.'+s.property,literal(s.value)])))
}

test('every packet balances ownership, direction, physical order and ID order',()=>{
  const pool=eligible()
  const graphs=new Set(),properties={}
  for(let i=0;i<100;i++){
    const rows=schedule(i)
    const counts={},roles={}
    assert.deepEqual(rows,schedule(i))
    for(const [j,s] of rows.entries()){
      const p=design(s,pool[(i+j)%pool.length],100*i+j,0)
      checkLayout(p)
      checkProgram(p,[p.whole])
      checkProgram(p,p.pieces)
      graphs.add(s.graph)
      counts[s.kind]=(counts[s.kind]??0)+1
      if(s.style)properties[s.style]=(properties[s.style]??0)+1
      if(s.kind==='existing'){
        const key=JSON.stringify([s.mentionTo,s.sourceLater,s.sourceRight])
        roles[key]=(roles[key]??0)+1
      }
    }
    assert.deepEqual(counts,{blank:10,newNetwork:10,missingStart:10,missingEnd:10,existing:40,remark:20})
    assert.equal(Object.keys(roles).length,8)
    assert(Object.values(roles).every(n=>n===5))
    assert.equal(rows.filter(s=>s.kind==='blank'&&s.layout==='interleaved').length,5)
  }
  assert.equal(graphs.size,12)
  assert.deepEqual(properties,{colour:500,background:500,size:500,shape:500})
})

function checkCard(plan,key){
  const card=publicBrief(plan,key)
  assert.equal(card.key,key)
  assert.equal(card.parts.length,plan.steps.length)
  assert(!['scene','focus','family','calls','steps','proof','id','program'].some(k=>k in card))
  for(const [i,g] of plan.goals.entries()){
    const part=card.parts[i]
    if(g.kind==='introduce')assert.deepEqual(part.introduce,g.create)
    else{
      const detail=part.link??part.remark
      assert.equal(detail.from,g.from)
      assert.equal(detail.to,g.to)
      assert.equal(detail.mention,g.mention)
      assert.equal(detail.shown,g.shown)
    }
    assert.deepEqual(part.styles??[],g.styles)
  }
}

test('joint typed targets and executor effects include long intact programs',async()=>{
  const pool=eligible()
  await jointTeacher((active,limits)=>{
    const plans=schedule(0).map((s,i)=>witness(active,design(s,pool[i],i,0)))
    assert(plans.some(p=>p.trail[0].calls.length>limits.original))
    assert(plans.every(p=>p.trail[0].calls.length<=limits.limit))
    assert(plans.some(p=>p.steps.length>4))
    for(const [i,p] of plans.entries()){
      checkCard(p,i)
      const invalid=structuredClone(p)
      invalid.steps.at(-1).effect='integrity check'
      assert.throws(()=>publicBrief(invalid,i))
    }
    assert.throws(()=>allocate(plans,new Set(pool.map(q=>q.family))))
  })
})

const directory=process.env.PATHS100_VERIFY
if(directory)test('frozen ledger, prior programs, grouped and implicit cards and allocation',()=>{
  const get=name=>readFileSync(join(directory,name))
  const doc=name=>JSON.parse(get(name))
  const rows=name=>gunzipSync(get(name+'.jsonl.gz')).toString().trimEnd().split('\n').filter(Boolean).map(JSON.parse)
  const manifest=doc('manifest.json')
  for(const [name,token] of Object.entries(manifest.files))assert.equal(checksum(get(name)),token,name)
  assert.deepEqual(manifest.own,own())
  assert.deepEqual(manifest.dependencies,sources())
  const meta=doc(manifest.preview?'preview.json':'allocation.json')
  assert.equal(digest(gunzipSync(get('plans.jsonl.gz')).toString()),meta.sha256)
  const source=catalog()
  assert.deepEqual(doc('roster.json'),source.roster)
  const themes=new Map(source.eligible.map(t=>[t.family,t]))
  const plans=rows('plans'),attempts=rows('attempts'),choices=rows('choices')
  assert.equal(plans.length,manifest.preview?100:10000)
  assert.equal(attempts.length,meta.attempts)
  assert.equal(choices.length,plans.length)
  const seen=new Set()
  let rejected=0
  for(const [i,p] of plans.entries()){
    const choice=choices[i]
    assert.equal(choice.index,i)
    assert.equal(choice.id,p.id)
    assert.equal(choice.family,p.family)
    assert.equal(choice.packet,Math.floor(i/100))
    for(let attempt=0;attempt<choice.attempt;attempt++){
      const row=attempts[rejected++]
      assert.equal(row.index,i)
      assert.equal(row.attempt,attempt)
      assert(row.reason)
    }
    const draft=design(schedule(choice.packet)[i%100],themes.get(p.family),i,choice.attempt)
    assert.equal(p.program,draft.program)
    assert.deepEqual(p.goals,draft.goals)
    assert(!source.programs.has(p.key)&&!seen.has(p.semantic))
    source.programs.add(p.key)
    seen.add(p.semantic)
    if(p.context.kind!=='remark'){
      assert(!source.argumentsSeen.has(p.arguments))
      source.argumentsSeen.add(p.arguments)
    }
    validatePlan(p)
    checkLayout(p)
    checkProgram(p,p.trail)
    checkProgram(p,p.steps)
    checkCard(p,i%100)
  }
  assert.equal(rejected,attempts.length)
  const totals=inventory(plans,attempts,manifest.summary.limits,source.roster)
  assert.deepEqual(totals.distribution,manifest.summary)
  assert.deepEqual(totals.balance,manifest.balance)
  assert.deepEqual(totals.names,doc('names.json'))
  assert.deepEqual(totals.parents,doc('families.json'))
  if(!manifest.preview)assert.equal(allocate(plans,new Set(themes.keys())).packets.length,100)
})
