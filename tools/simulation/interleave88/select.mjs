// Combine verified training plans, preserving the ordering of dependent edits.
// Each slot is a typed intention. Only a writer supplies the visitor message.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import {digest,rng,shuffled,file} from '../backward31/core.mjs'
import {interleaveSeeds,factCalls} from './seeds.mjs'
import {trainingSession} from '../live55/world.mjs'

const [out]=process.argv.slice(2)
assert(out)
const seed='interleave88'
const {sources,takeBoard,takeProfile,takeFact}=await interleaveSeeds({seed})
const {questions}=JSON.parse(readFileSync(file('../mixed72/allocation.json')))
const r=rng(seed+'/schedule'),rows=[]
const seen=new Set(),used=new Set(),profiles=new Set(),facts=new Set(),families=new Set()
const counts={}
function append(scope,i,board,background){
  const personal=scope!=='fact-draw',knowledge=scope!=='profile-edits'
  const profile=personal?takeProfile(board,scope):null
  const fact=knowledge?takeFact(board,scope):null
  let fact2=null
  if(knowledge&&i%6===0){
    do{fact2=takeFact(board,scope+'/two')}while(fact2&&fact2.entity===fact.entity)
    assert(fact2)
  }
  assert.equal(!!profile,personal)
  assert.equal(!!fact,knowledge)
  const order=board?board.changes.map((_,j)=>'draw'+j):[]
  for(const tag of shuffled([...(profile?['profile']:[]),...(fact?['fact']:[]),...(fact2?['fact2']:[])],r))
    order.splice(r(order.length+1),0,tag)
  let context={kind:'board'}
  if(profile)context=profile.context
  else if(i%3)context={kind:i%3===1?'visitor':'assistant',q:questions[r(questions.length)]}
  const {scene,focus}=trainingSession((board??background)?.scene,(board??background)?.focus)
  const calls=[]
  let base=0
  for(const slot of order){
    if(slot==='profile')calls.push(...profile.calls.slice(0,-1))
    else{
      const ops=slot==='fact'||slot==='fact2'?factCalls(slot==='fact'?fact:fact2,base):
        board.trail[0].intents[Number(slot.slice(4))].calls
      calls.push(...ops)
      base+=ops.length
    }
  }
  if(profile)calls.push(profile.calls.at(-1))
  const id=seed+'-'+scope+'-'+i
  const key=digest([scene,focus,context.kind,context.q?.id,calls])
  assert(!seen.has(key),'Repeated world and calls '+id)
  seen.add(key)
  if(board){assert(!used.has(board.key));used.add(board.key)}
  if(profile){profiles.add(profile.id);families.add(profile.parent)}
  for(const f of [fact,fact2])if(f)facts.add(f.id)
  const family=board?.family??background?.family??profile.parent
  rows.push({id,key,scope,family,split:'train',order,board,background:background?.id,profile,fact,fact2,
    context,scene,focus,calls})
  counts[scope]=(counts[scope]??0)+1
}

const choose=o=>{
  const b=takeBoard(o)
  assert(b,'Insufficient single-turn plans for '+JSON.stringify(o))
  assert(b.actions.every(k=>['node','rename','arrow','colour','shape','size','scale'].includes(k)))
  return b
}
// Reserve the most constrained combinations before drawing single edits.
for(let i=0;i<1000;i++)append('profile-edits',i,choose({edits:[2,3],action:'independent'}))
const operations=['node','shape','colour','size','rename','arrow','rename','arrow']
for(let i=0;i<2000;i++){
  for(const [j,scope] of ['fact-draw','three'].entries()){
    const opts=i%2?{edits:[2,3]}:{edits:1,action:operations[(i/2+j)%operations.length]}
    append(scope,i,choose(opts))
  }
}
for(let i=0;i<1000;i++)append('fact-profile',i,null,i%2?choose({edits:1,action:'arrow'}):null)
const json=shuffled(rows,r).map(p=>JSON.stringify(p)+'\n').join('')
const report={seed,count:rows.length,counts,boards:used.size,profileReplies:profiles.size,profileParents:families.size,
  facts:facts.size,questions:rows.filter(p=>p.fact).length+rows.filter(p=>p.fact2).length,
  multiEdit:rows.filter(p=>p.board?.edits>1).length,sources,sha256:digest(json)}
mkdirSync(out,{recursive:true})
writeFileSync(join(out,'candidates.jsonl.gz'),gzipSync(json,{level:3}),{flag:'wx'})
writeFileSync(join(out,'candidates.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log({...report,sources:Object.keys(sources).length})
