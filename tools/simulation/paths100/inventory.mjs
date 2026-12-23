// Coverage of the proposed supervision. No author text or benchmark inputs.
import assert from 'node:assert/strict'

const count=items=>items.reduce((out,x)=>{out[x]=(out[x]??0)+1;return out},{})
const one=(obj,k)=>obj[k]=(obj[k]??0)+1
const rank=(a,b)=>a<b?'first':'last'

export function inventory(plans,attempts,limits,roster){
  const byName=new Map()
  const sourceFirst={},firstLink={},allLinks={},freshLinks={},nameOrder={},byTemplate={}
  const degree={},styles={},parents={},initial={},mentions={},reference={},ordered={},allocated={}
  let fresh=0,edges=0,direct=0,existing=0,repeated=0
  for(const p of plans){
    const {context,goals,scene}=p
    const key=[context.kind,context.graph,context.layout,context.traversal].join('/')
    one(byTemplate,key)
    one(parents,p.family)
    one(initial,scene.objects.filter(o=>o.kind==='node').length)
    const placements=new Map(scene.objects.map(o=>[o.id,o.x]))
    const orderedIds=context.vertices.map(v=>[v.label,{...v,serial:Number(v.id.slice(3))}])
    const subjects=new Map(orderedIds)
    const seen=new Set()
    let n=0
    for(const g of goals){
      for(const s of g.styles)one(styles,s.property)
      fresh+=g.create.length
      if(g.kind==='introduce')continue
      const a=subjects.get(g.from),b=subjects.get(g.to)
      const prior=a.old&&b.old
      const naming=g.mention==='source first'
      for(const [who,obj] of [['from',a],['to',b]]){
        if(!byName.has(obj.label))byName.set(obj.label,{from:0,to:0,created:0,remark:0})
        const row=byName.get(obj.label)
        if(g.kind==='remark')row.remark++
        else{
          row[who]++
          if(obj.old){
            existing++
            if(seen.has(obj.id))repeated++
          }else direct++
        }
        if(g.create.includes(obj.label))row.created++
        seen.add(obj.id)
      }
      if(g.kind==='remark')continue
      edges++
      const direction=rank(a.serial,b.serial)
      const position=prior?rank(placements.get(a.id),placements.get(b.id)):'new'
      one(nameOrder,rank(a.label,b.label))
      one(mentions,g.mention)
      one(reference,[a.old?'old':'created',b.old?'old':'created'].join('/'))
      one(ordered,[direction,g.mention].join('/'))
      if(prior){
        const cell=[g.mention,direction,position].join('/')
        one(allLinks,cell)
        if(n===0)one(firstLink,cell)
      }else if(!a.old&&!b.old)one(freshLinks,[context.layout,g.mention,direction].join('/'))
      if(!n++)one(sourceFirst,[context.kind,naming?'from':'to'].join('/'))
    }
    for(const g of goals.filter(g=>g.kind==='introduce')){
      for(const name of g.create)byName.get(name).created++
    }
    one(degree,n)
    one(allocated,p.context.vertices.length)
    assert.equal(p.trail[0].proof.lookups,goals.filter(g=>g.kind==='relation')
      .reduce((s,g)=>s+Number(subjects.get(g.from).old)+Number(subjects.get(g.to).old),0))
  }
  const names=Object.fromEntries([...byName].sort(([a],[b])=>a<b?-1:a>b?1:0))
  const roles=Object.values(names)
  const sum=f=>roles.reduce((n,v)=>n+f(v),0)
  assert.equal(sum(v=>v.from),edges)
  assert.equal(sum(v=>v.to),edges)
  assert.equal(sum(v=>v.created),fresh)
  assert.equal(existing+direct,edges*2)
  const complete=plans.map(p=>p.trail[0]),parts=plans.flatMap(p=>p.steps)
  const sizes=turns=>({turns:turns.length,calls:count(turns.map(t=>t.calls.length)),
    decisions:turns.reduce((n,t)=>n+t.proof.targets.length,0),
    operations:count(turns.flatMap(t=>t.calls.map(c=>c.type))),maxCalls:Math.max(...turns.map(t=>t.calls.length)),
    aboveOriginal:turns.filter(t=>t.calls.length>limits.original).length,
    aboveJoint:turns.filter(t=>t.calls.length>limits.limit).length,
    maxControlPositions:Math.max(...turns.map(t=>t.proof.positions))})
  const distribution={count:plans.length,packets:plans.length/100,steps:parts.length,limits,
    kinds:count(plans.map(p=>p.context.kind)),layouts:count(plans.map(p=>p.context.layout)),
    graphs:count(plans.map(p=>p.context.graph)),labels:allocated,existingNodes:initial,relations:degree,
    templates:byTemplate,styles,groupSizes:count(plans.map(p=>p.goals.length)),whole:sizes(complete),parts:sizes(parts),
    families:Object.keys(parents).length,familyExposure:count(roster.eligible.map(k=>parents[k]??0)),
    remarks:count(plans.filter(p=>p.context.kind==='remark').map(p=>p.goals[0].shown?'drawn':'outside')),
    attempts:attempts.length,reasons:count(attempts.map(t=>t.reason.split('\n')[0])),
    attemptedLengths:count(attempts.map(t=>t.draft?.whole.calls.length??'no draft')),
    programKeys:new Set(plans.map(p=>p.key)).size,semanticKeys:new Set(plans.map(p=>p.semantic)).size,
    typedArguments:new Set(plans.map(p=>p.arguments)).size,restoredOldLookups:existing,repeatedOldLookups:repeated,
    freshDirectEndpoints:direct,newNodes:fresh,edges}
  const balance={roleOrder:'Each cell is first mentioned role / source ID relative to destination / source x relative to destination.',
    firstLink,allLinks,freshLinks,ordered,sourceFirst,nameOrder,mentions,reference,
    totalVariation:sum(v=>Math.abs(v.from-v.to))/(2*edges),distinct:byName.size,
    bothRoles:sum(v=>Number(v.from>0&&v.to>0)),sourceOnly:sum(v=>Number(v.from>0&&!v.to)),
    destinationOnly:sum(v=>Number(v.to>0&&!v.from)),maxSource:Math.max(...roles.map(v=>v.from)),
    maxDestination:Math.max(...roles.map(v=>v.to))}
  return {distribution,balance,names,parents}
}
