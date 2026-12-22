// Offline training inputs only. The caller proves the composed calls in a fresh
// transaction before any writer receives a guide. No generated utterances here.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {root,digest,rng,shuffled} from '../backward31/core.mjs'
import {factCandidates,factCalls} from './seeds-facts.mjs'
export {factCalls}

const path=name=>join(root,'..',name)
const read=name=>JSON.parse(readFileSync(path(name)))
function* rows(name,hash){
  const raw=gunzipSync(readFileSync(path(name+'.jsonl.gz'))).toString()
  assert.equal(digest(raw),hash,name)
  for(const line of raw.trimEnd().split('\n'))yield JSON.parse(line)
}
function planRows(name,sources){
  const lock=read(name+'/allocation.json')
  sources[name]=lock.sha256
  const plans=new Map()
  for(const plan of rows(name+'/plans',lock.sha256)){
    if(plan.split!=='train')continue
    assert(!plans.has(plan.id))
    plans.set(plan.id,plan)
  }
  if(lock.count!==undefined)assert.equal(plans.size,lock.count)
  return {lock,plans}
}

const guideChanges=intents=>intents.map(({intent,hints})=>
  [intent.action,...hints.map(h=>h.phrase),...intent.value!==undefined?[intent.value]:[]])
function boardSeed(p,source){
  const {intents,calls}=p.trail.at(-1)
  assert.deepEqual(calls,intents.flatMap(t=>t.calls))
  const actions=intents.map(t=>t.intent.action)
  const subjects=intents.flatMap(t=>t.hints.flatMap(h=>h.objects))
  const independent=intents.length>1&&new Set(subjects).size===subjects.length
  const key=digest([p.scene,p.focus,p.trail.map(t=>t.calls)])
  assert.equal(key,p.key,p.id)
  return {...p,source,edits:intents.length,actions,independent,changes:guideChanges(intents)}
}
function originalBoard(p){
  // mixed72 already verified the drawing in isolation, before adding the profile.
  const {id,scene,intents,effect}=p
  const calls=intents.flatMap(t=>t.calls)
  assert.deepEqual(calls,p.calls.filter(c=>c.type.startsWith('tool.draw-')))
  const key=digest([scene,'',[calls]])
  return boardSeed({id,family:p.parent,zone:'A',split:'train',key,scene,focus:'',
    guide:{setting:'',kind:'named objects'},trail:[{intents,calls,effect}]},'mixed72')
}

function profileSeeds(sources){
  const {lock,plans}=planRows('mixed72',sources)
  const questions=new Map(lock.questions.map(q=>[q.id,q]))
  const profiles=[],accepted=new Set()
  for(const writer of ['haiku','luna','opus','sol','sonnet','terra']){
    const file='mixed72/train/'+writer
    const report=read(file+'.json')
    assert.equal(report.split,'train')
    assert.equal(report.plans,lock.sha256)
    sources[file]=report.raw
    let count=0
    for(const r of rows(file,report.raw)){
      assert.equal(r.split,'train')
      if(!r.accepted)continue
      const p=plans.get(r.parent)
      assert(p)
      assert.equal(r.after,p.effect)
      accepted.add(p.id)
      if(r.method!=='infer')continue
      const {axis,method,score}=p.profile
      assert.equal(axis,r.axis)
      assert.equal(method,r.method)
      assert.deepEqual(r.context.turns,['user','assistant'])
      const q=questions.get(axis)
      for(const k of ['calls','reply','replySyntax'])assert.deepEqual(r.opening[k],q.opening[k])
      assert.equal(q.opening.reply,q.question)
      const calls=p.calls.filter(c=>c.type.startsWith('tool.profile-'))
      assert.deepEqual(calls.map(c=>c.type),['tool.profile-close','tool.profile-infer','tool.profile-ask'])
      assert.equal(calls[0].args.question,'@question')
      const actual=r.calls.filter(c=>c.type.startsWith('tool.profile-'))
      const boundQuestion=actual[0].args.question
      assert(boundQuestion&&boundQuestion!=='@question')
      assert.deepEqual(actual,[{...calls[0],args:{...calls[0].args,question:boundQuestion}},...calls.slice(1)])
      assert.equal(r.observation.axis,axis)
      assert.equal(r.observation.score,score)
      assert.equal(r.observation.basis,'inferred')
      profiles.push({id:r.id,parent:p.id,writer:r.writer,axis,method,score,opening:q.opening,
        context:{kind:'visitor',q},question:q.question,story:r.say,calls,
        guide:{question:q.question,earlierMessage:r.say,earlierChanges:guideChanges(p.intents)},
        archive:{file,index:r.index,packet:r.packet,exchange:r.exchange,opening:r.opening.exchange,boundQuestion}})
      count++
    }
    assert.equal(count,report.counts.infer.accepted)
  }
  const boards=[...plans.values()].filter(p=>accepted.has(p.id)).map(originalBoard)
  return {profiles,boards}
}

// Use only corpus overlap for offline assignment. The archived answer stays
// intact as an author guide, including an explicit list of its superseded edits.
// No action or argument label is inferred from any text.
const words=s=>new Set(s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[])
function themeWords(board){
  if(!board)return []
  return words([board.guide.setting,...board.scene.objects.map(o=>o.label)].join(' '))
}
function deck(pool,seed,group,text,identity){
  const terms=new Map(),df=new Map()
  for(const row of pool){
    const tokens=words(text(row))
    terms.set(row,tokens)
    for(const token of tokens)df.set(token,(df.get(token)??0)+1)
  }
  const scopes=new Map(),used=new Map(),assigned=new Set()
  const allParents=new Set(pool.map(identity))
  function distribute(scope){
    const groups=new Map()
    for(const row of shuffled(pool,rng(seed+'/'+scope))){
      const id=group(row)
      if(!groups.has(id))groups.set(id,[])
      groups.get(id).push(row)
    }
    return {groups:[...groups.values()],taken:new Set(),i:0}
  }
  return (board,scope='default')=>{
    if(!scopes.has(scope))scopes.set(scope,distribute(scope))
    const d=scopes.get(scope),topic=themeWords(board)
    // Cover every distinct fact or profile plan before reusing one elsewhere.
    // A new writer's archived story can then supply the same profile direction.
    for(const fresh of assigned.size===allParents.size?[false]:[true,false]){
      for(let k=0;k<d.groups.length;k++){
        const candidates=d.groups[d.i++%d.groups.length]
        let best,score=-Infinity,uses=Infinity
        for(const r of candidates){
          const id=identity(r)
          if(fresh&&assigned.has(id)||d.taken.has(id)||board&&r.parent===board.id)continue
          const n=used.get(r.id)??0
          if(n>uses)continue
          let overlap=0
          for(const t of topic)if(terms.get(r).has(t))overlap+=Math.log(pool.length/df.get(t))
          if(n<uses||overlap>score){best=r;score=overlap;uses=n}
        }
        if(best){
          assigned.add(identity(best))
          d.taken.add(identity(best))
          used.set(best.id,uses+1)
          return best
        }
      }
    }
    return null
  }
}

export async function interleaveSeeds({seed='interleave88'}={}){
  const sources={}
  const {profiles,boards}=profileSeeds(sources)
  for(const source of ['connections86','renames86']){
    const {plans}=planRows(source,sources)
    for(const p of plans.values())boards.push(boardSeed(p,source))
  }
  const facts=await factCandidates(sources)
  assert.equal(new Set(facts.map(f=>f.id)).size,facts.length)
  assert.equal(new Set(profiles.map(p=>p.id)).size,profiles.length)
  assert.equal(new Set(boards.map(b=>b.key)).size,boards.length)
  const takeFact=deck(facts,seed+'/fact',f=>f.field+'/'+f.direction,f=>f.entity,f=>f.id)
  const takeProfile=deck(profiles,seed+'/profile',p=>p.axis+'/'+p.score,p=>p.story,p=>p.parent)
  const order=shuffled(boards,rng(seed+'/board')),taken=new Set(),offset=new Map()
  function takeBoard({edits,action,turns=1,independent,source}={}){
    const key=JSON.stringify([edits,action,turns,independent,source])
    for(let i=offset.get(key)??0;i<order.length;i++){
      const p=order[i]
      if(taken.has(p.key)||p.trail.length!==turns||source&&p.source!==source)continue
      if(edits!==undefined&&![edits].flat().includes(p.edits))continue
      if(independent!==undefined&&p.independent!==independent)continue
      if(action&&(action==='independent'?!p.independent:!p.actions.includes(action)))continue
      offset.set(key,i+1)
      taken.add(p.key)
      return p
    }
    offset.set(key,order.length)
    return null
  }
  return {sources,facts,profiles,boards,takeFact,takeProfile,takeBoard}
}
