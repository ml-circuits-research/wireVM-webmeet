import {groupBy,summarize} from './paired.mjs'
import {nameCounts} from './names.mjs'
import {options} from './inspect.mjs'

function groups(r){
  if(!r.edits)return ['all','noEdit']
  const keys=['all','edit','setup/'+r.kind,'graph/'+r.graph,'joint/'+r.kind+'/'+r.graph,
    'edits/'+r.edits,r.edits===1?'single':'multi','teacher/'+(r.teacher?'accepted':'failed')]
  for(const k of ['B','C']){
    if(!r[k].observed)continue
    const h=r[k].exposure
    const tag=r[k].parts===1?'whole':'split'
    keys.push(k+'/'+tag,k+'/parts/'+r[k].parts)
    if(h.separated)keys.push(k+'/separated',k+'/separated/'+r.kind)
    if(h.lost)keys.push(k+'/lost')
    if(tag==='split'&&!h.separated&&!h.lost)keys.push(k+'/otherSplit')
  }
  if(r.B.observed&&r.C.observed)
    keys.push('partition/'+(r.B.partition===r.C.partition?'B=C':r.B.parts===1?'B=I':'three'))
  return keys
}

const transition=(l,r)=>l?(r?'both':'leftOnly'):(r?'rightOnly':'neither')
const bump=(o,k,v=1)=>o[k]=(o[k]??0)+v

// Edge pairs are reported for interpretation only. No edge recombination
// contributes towards any graph or oracle outcome.
export function exposureCounts(rows,arm){
  const totals={observed:0,split:0,labels:0,intact:0,lost:0,arrows:0,separated:0,byStatus:{}}
  for(const r of rows){
    const armResult=r[arm]
    if(!armResult.observed||!r.edits)continue
    const h=armResult.exposure
    totals.observed++
    if(armResult.parts>1)totals.split++
    for(const name of h.names){
      totals.labels++
      if(name.intact){
        totals.intact++
        if(!name.positions.length)totals.lost++
      }
    }
    for(const [i,x] of h.edges.entries()){
      totals.arrows++
      const separated=x==='sourceFirst'||x==='targetFirst'
      if(separated)totals.separated++
      for(const k of separated?[x,'separated']:[x]){
        const out=totals.byStatus[k]??={assigned:0,delivered:0,versus:{}}
        out.assigned++
        if(armResult.arrow[i])out.delivered++
        for(const other of ['B','I','C']){
          if(other===arm)continue
          const counts=out.versus[other]??={both:0,leftOnly:0,rightOnly:0,neither:0,unknown:0}
          bump(counts,r[other].observed?transition(armResult.arrow[i],r[other].arrow[i]):'unknown')
        }
      }
    }
  }
  return totals
}

export function analyze(rows){
  const tables={}
  for(const [k,group] of Object.entries(groupBy(rows,groups))){
    const t=tables[k]=summarize(group,options)
    if(k==='edit'||k==='noEdit'||k==='all'||k.startsWith('setup/'))t.labels=nameCounts(group)
    if(k==='edit'||k.startsWith('setup/')||k.startsWith('graph/')){
      t.exposure={B:exposureCounts(group,'B'),C:exposureCounts(group,'C')}
    }
  }
  return tables
}
