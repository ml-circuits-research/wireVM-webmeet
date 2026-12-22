// Offline coverage only. No text or syntax tokens are used to identify a situation or action.
import assert from 'node:assert/strict'
export const slots=['shape','colour','size']
const board=s=>s.scene.objects.filter(o=>o.kind==='node')
const everyDraw=t=>t.calls.filter(c=>c.type.startsWith('tool.draw-'))
const names=(a,k)=>a.map(o=>o[k])
const fresh=(a,b)=>new Set(b.filter(x=>!a.includes(x)))
function references(t,prior){
  const after=names(board(t.after),'id')
  const refs=new Set(everyDraw(t).flatMap(c=>Object.values(c.args)).filter(x=>after.includes(x)))
  for(const x of fresh(names(board(prior),'id'),after))refs.add(x)
  return refs
}

export function* entries(doc,parents){
  const root=doc.parent?parents.get(doc.parent):null
  let state=doc.initial,prior=root?.turns[doc.fork-1]
  let older=root?.turns[doc.fork-2]?.after??root?.initial
  if(root)assert.deepEqual(prior.after,state)
  for(const turn of doc.turns){
    const existing=names(board(state),'id')
    const available=prior?[...references(prior,older)].filter(id=>existing.includes(id)):[]
    yield {turn,state,prior,available,existing}
    older=state
    state=turn.after
    prior=turn
  }
}

const flagNames=['questionOpen','scoredQuestionOpen','liveObservation','previousDraw',
  'previousNodePresent','hasNodes','duplicateColour','duplicateShape','duplicateSize']
export const outcomes=['draw','profile','mixed','drawingOnly','answerWithDrawing','drawLeavesQuestionOpen',
  'multipleDrawingCalls','inferredHigh','inferredLow','observed','noScore','declined','answerWithoutScore',
  'answered','repeatScore','reusePreviousNode','touchExistingNode','shapeExistingNode','shapeNewNode',
  'multipleScores','retractThenObserve','noNextQuestion','askNext','closedAndAsked','closeFirst','askLast']
export function vocabulary(rows,menu){
  const values=Object.fromEntries(slots.map(k=>[k,[...new Set(rows.flatMap(({state})=>names(board(state),k)))].sort()]))
  const bits=[...flagNames,...menu.classes.map((name,i)=>'class.'+i+'.'+(name??'other'))]
  const situations=['all',...bits.flatMap(k=>[k+'=yes',k+'=no'])]
  const maxima={}
  function numeric(s,limit){
    maxima[s]=limit
    for(let i=0;i<=limit;i++)situations.push(s+'='+i)
  }
  numeric('turn',Math.max(...rows.map(r=>r.turn.turn)))
  numeric('nodes',Math.max(...rows.map(r=>r.existing.length)))
  numeric('activeObservations',Math.max(...rows.map(r=>r.state.profile.observations.length)))
  for(const k of slots)for(const v of values[k]){
    numeric('matches.'+k+'.'+v,Math.max(...rows.map(r=>board(r.state).filter(x=>x[k]===v).length)))
  }
  return {situations,values,bits,maxima}
}
export function facts({turn:t,state,prior,available,existing},menu,vocab){
  const nodes=board(state)
  const q=state.profile.questions.find(q=>!q.status)
  const known=q&&Object.hasOwn(state.profile.axes,q.axis)
  const flags=[!!q,!!known,!!state.profile.observations.length,!!prior&&!!everyDraw(prior).length,
    !!available.length,!!nodes.length,...slots.map(k=>new Set(names(nodes,k)).size<nodes.length),
    ...menu.classes.map((_,i)=>t.worldClasses.includes(i))]
  assert.equal(flags.length,vocab.bits.length)
  const situations=['all',...flags.map((f,i)=>vocab.bits[i]+'='+(f?'yes':'no')),
    'turn='+t.turn,'nodes='+nodes.length,'activeObservations='+state.profile.observations.length]
  for(const k of slots)for(const v of vocab.values[k]){
    situations.push('matches.'+k+'.'+v+'='+nodes.filter(x=>x[k]===v).length)
  }
  const draws=everyDraw(t),profile=t.calls.filter(c=>c.type.startsWith('tool.profile-'))
  const refs=new Set(draws.flatMap(c=>Object.values(c.args)))
  const has=op=>profile.some(c=>c.type==='tool.profile-'+op)
  const close=profile.find(c=>c.type==='tool.profile-close')
  const asked=has('ask')
  const inferred=profile.filter(c=>c.type==='tool.profile-infer')
  const high=inferred.some(c=>c.args.score==='score.4')
  const low=inferred.some(c=>c.args.score==='score.2')
  const scores=profile.filter(c=>c.args.score)
  const shapes=draws.filter(c=>c.args.property==='p.shape')
  const tags={draw:draws.length,profile:profile.length,mixed:draws.length&&profile.length,
    drawingOnly:draws.length&&!profile.length,answerWithDrawing:draws.length&&close?.args.status==='status.answered',
    drawLeavesQuestionOpen:draws.length&&q&&!close,multipleDrawingCalls:draws.length>1,
    inferredHigh:high,inferredLow:low,observed:has('observe'),noScore:!scores.length,
    declined:close?.args.status==='status.declined',answerWithoutScore:close?.args.status==='status.answered'&&!scores.length,
    answered:close?.args.status==='status.answered',repeatScore:scores.some(c=>Object.hasOwn(state.profile.axes,c.args.axis.slice(5))),
    reusePreviousNode:available.some(id=>refs.has(id)),touchExistingNode:existing.some(id=>refs.has(id)),
    shapeExistingNode:shapes.some(c=>existing.includes(c.args.target)),shapeNewNode:shapes.some(c=>!existing.includes(c.args.target)),
    multipleScores:scores.length>1,retractThenObserve:has('retract')&&has('observe'),noNextQuestion:!asked,
    askNext:asked,closedAndAsked:close&&asked,closeFirst:t.calls[0].type==='tool.profile-close',
    askLast:t.calls.at(-1).type==='tool.profile-ask'}
  assert.deepEqual(Object.keys(tags),outcomes)
  return {situations,labels:outcomes.filter(k=>tags[k])}
}
