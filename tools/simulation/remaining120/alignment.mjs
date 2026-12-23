// Assignment alignment is diagnostic only. The projector is called on
// the intact reading before any information about other representations.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {describe,canonical} from './features.mjs'

const values=rows=>rows.sourceOrder.map(t=>t.value)

// Source IDs survive local renumbering of token positions. Conjunctions
// can be omitted and ellipses can copy tokens. Keep those changes visible.
function mapping(input,parts,teachers){
  const whole=values(input),tokens=teachers.flatMap(x=>values(x.reading))
  if(!same(whole,tokens))return {aligned:false,reason:'differentSourceSequence'}
  const owners=teachers.flatMap((r,i)=>r.reading.sourceOrder.map(()=>i))
  const keys=parts.map(g=>new Set(g.flatMap(rows=>rows.map(w=>w.id))))
  const loc=input.sourceOrder.map(t=>keys.flatMap((ids,i)=>t.wires.some(id=>ids.has(id))?[i]:[]))
  const omitted=loc.filter(at=>!at.length).length,shared=loc.filter(at=>at.length>1).length
  if(shared)return {aligned:false,reason:'multipleOwners',shared,omitted}
  const byTeacher=teachers.map(()=>new Set()),byPart=parts.map(()=>new Set())
  let prior=-1
  for(const [i,[actual]] of loc.entries()){
    if(actual===undefined)continue
    if(actual<prior)return {aligned:false,reason:'outOfOrder',omitted}
    prior=actual
    byTeacher[owners[i]].add(actual)
    byPart[actual].add(owners[i])
  }
  if([...byTeacher,...byPart].some(x=>!x.size))return {aligned:false,reason:'emptyOwner',omitted}
  const extra=byTeacher.reduce((n,v)=>n+v.size-1,0),missed=byPart.reduce((n,v)=>n+v.size-1,0)
  assert.equal(parts.length-teachers.length,extra-missed)
  return {aligned:true,omitted,extra,missed,partition:extra===0&&missed===0}
}

export function alignment(host,project,group){
  const {whole,pieces}=group
  if(!whole)return {status:'piecesOnly'}
  const {parts,original}=project([whole.reading])
  const info={predicted:parts.length,potential:original[0].units.length,
    intact:parts.length===1,firstExample:whole.meta.id}
  if(info.intact)whole.meta.runtime='intact'
  if(whole.meta.goals===1){
    assert(!pieces.length)
    return {...info,status:info.intact?'singleKept':'singleSplit',extra:parts.length-1,missed:0,aligned:true}
  }
  if(!pieces.length)return {...info,status:'wholeOnly'}
  assert.equal(pieces.length,whole.meta.goals)
  const aligned=mapping(whole.reading,parts,pieces)
  Object.assign(info,aligned)
  if(!aligned.aligned)return {...info,status:'uncertain'}
  if(!aligned.partition)return {...info,status:aligned.extra&&aligned.missed?'both':aligned.extra?'extra':'missed'}
  assert.equal(pieces.length,parts.length)
  const compared=[]
  for(const [index,rows] of parts.entries()){
    const p=pieces[index],source=p.reading
    const projected=describe(host,rows,p.state)
    const missing=p.labels.filter(({pointer})=>!projected.values.has(pointer)).map(x=>x.slot)
    const checks={
      sameTokens:same(rows.flatMap(values),values(source)),
      sameSOP:same(canonical(rows),canonical([source])),
      sameValues:same(projected.values,p.values),
      sameFeatures:same(projected.features,p.meta.features),
      missing
    }
    compared.push(checks)
    // Teacher state and preceding exchanges are held fixed for this paired
    // reading diagnostic. Do not claim an executed rollout or verified calls.
    p.meta.runtime='alignedPiece'
    p.meta.projected=projected.features
    p.meta.comparison=checks
  }
  return {...info,status:'aligned',compared,allSOP:compared.every(x=>x.sameSOP),
    allValues:compared.every(x=>x.sameValues),allLiterals:compared.every(x=>!x.missing.length)}
}
