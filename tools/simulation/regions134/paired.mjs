// Count full, archived outputs. No routine here chooses a projection at runtime.
import assert from 'node:assert/strict'

export const projectionKeys=['B','I','C']
const by=(xs,key)=>{
  const rows=new Map()
  for(const r of xs){
    const k=r[key]
    if(!rows.has(k))rows.set(k,[])
    rows.get(k).push(r)
  }
  return rows
}

const n=(rows,test)=>rows.filter(test).length
const counts=(rows,flag)=>Object.fromEntries(projectionKeys.map(key=>[key,n(rows,r=>r[key][flag])]))
const best=(rows,flag)=>Math.max(...Object.values(counts(rows,flag)))

// Only one entire output per assignment may count. Different metrics have
// different maximizing choices. Unknown outcomes are never safety successes.
export function bounds(rows,flag){
  const matched=rows.filter(r=>projectionKeys.every(k=>r[k].observed))
  const patterns=Object.fromEntries(Array.from({length:8},(_,i)=>[i.toString(2).padStart(3,'0'),0]))
  for(const r of matched){
    const key=projectionKeys.map(k=>Number(r[k][flag])).join('')
    assert(Object.hasOwn(patterns,key))
    patterns[key]++
  }
  const wins=counts(matched,flag)
  const any=matched.length-patterns['000']
  const bestFixed=best(matched,flag)
  const grouped=key=>matched.length&&matched[0][key]!==undefined?
    [...by(matched,key).values()].reduce((s,ys)=>s+best(ys,flag),0):null
  return {assigned:rows.length,matched:matched.length,unmatched:rows.length-matched.length,patterns,wins,
    any,all:patterns['111'],none:patterns['000'],aboveB:any-wins.B,aboveBestFixed:any-bestFixed,bestFixed,
    bestPerFamily:grouped('family'),bestPerGraph:grouped('graph')}
}

function direction(rows,left,right,key){
  const both=n(rows,r=>r[left][key]&&r[right][key])
  const leftOnly=n(rows,r=>r[left][key]&&!r[right][key])
  const rightOnly=n(rows,r=>r[right][key]&&!r[left][key])
  return {both,leftOnly,rightOnly,neither:rows.length-both-leftOnly-rightOnly}
}

function families(rows,left,right,key){
  const sums=[...by(rows,'family').values()].map(xs=>
    xs.reduce((v,r)=>v+Number(r[right][key])-Number(r[left][key]),0))
  const net=sums.reduce((a,b)=>a+b,0)
  return {families:sums.length,positive:n(sums,x=>x>0),negative:n(sums,x=>x<0),tied:n(sums,x=>!x),
    net,omitOneRange:sums.length>1?[net-Math.max(...sums),net-Math.min(...sums)]:null}
}

function avoided(rows,left,right,harm,key){
  const cases=rows.filter(r=>r[left][harm]&&!r[right][harm])
  const restored=n(cases,r=>r[right][key])
  const unchanged=n(cases,r=>!r[right][key]&&r[right].unchanged)
  return {n:cases.length,restored,unchanged,other:cases.length-restored-unchanged}
}

export function pair(rows,pairId,flags,key,harmFlags){
  const [left,right]=pairId
  const both=rows.filter(r=>r[left].observed&&r[right].observed)
  const outcome=Object.fromEntries(flags.map(k=>[k,direction(both,left,right,k)]))
  const tally={paired:both.length,unpaired:rows.length-both.length,outcome}
  if(rows[0]?.family!==undefined){
    const track=[key,...harmFlags]
    tally.support=Object.fromEntries(track.map(k=>[k,families(both,left,right,k)]))
    tally.harm=Object.fromEntries(harmFlags.map(k=>[k,{avoided:avoided(both,left,right,k,key),
      introduced:avoided(both,right,left,k,key)}]))
    const same=both.filter(r=>r[left].partition===r[right].partition)
    tally.same={n:same.length,complete:direction(same,left,right,key),
      callsDiffer:n(same,r=>r[left].program!==r[right].program),
      boardDiffers:n(same,r=>r[left].result!==r[right].result)}
    const categories=['node','arrow','style']
    tally.effects=Object.fromEntries(categories.map(k=>{
      const slots=both.flatMap(r=>{
        assert.equal(r[left][k].length,r[right][k].length)
        return r[left][k].map((hit,i)=>({a:{hit},b:{hit:r[right][k][i]}}))
      })
      return [k,direction(slots,'a','b','hit')]
    }))
  }
  return tally
}

export function summarize(rows,{flags,key,harms,extra=[],otherBounds=[]}){
  const arms=projectionKeys.concat(extra)
  const totals=Object.fromEntries(arms.map(k=>[k,{observed:n(rows,r=>r[k].observed),
    ...Object.fromEntries(flags.map(f=>[f,n(rows,r=>r[k][f])]))}]))
  const result={assigned:rows.length,totals,
    paired:Object.fromEntries(['BI','BC','IC',...extra.map(k=>k+'B')].map(k=>[k,pair(rows,k,flags,key,harms)])),
    hindsight:Object.fromEntries([key,...otherBounds,...harms].map(f=>[f,bounds(rows,f)]))}
  return result
}

export function groupBy(rows,keys){
  const groups=new Map()
  for(const row of rows){
    const set=new Set(keys(row))
    for(const k of set){
      if(!groups.has(k))groups.set(k,[])
      groups.get(k).push(row)
    }
  }
  return Object.fromEntries(groups)
}
