// plausibility.mjs: Parameter-free VSA spherical perplexity, referent-grouped margin,
// explanatory coverage, and lightweight plausibility scoring over policy outputs.
// Zero raw-text heuristics and zero literal string lists (pure geometry + wire structure).
import {get} from '../../wireVMTools/common/wires.mjs'

// Spherical concentration for unit-sphere cosines in dimension D=1024: beta = sqrt(D).
export const VSA_BETA=32

function normSpan(value){
  return String(value??'').trim().toLowerCase().replace(/\s+/g,' ')
}

function cleanHeadWord(value){
  return String(value??'').replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi,'').toLowerCase()
}

function cleanTokens(value){
  return normSpan(value).split(' ').map(cleanHeadWord).filter(Boolean)
}

export function spansOverlap(valueA,valueB){
  const a=normSpan(valueA),b=normSpan(valueB)
  if(!a||!b)return false
  if(a===b)return true
  const ta=cleanTokens(a),tb=cleanTokens(b)
  if(!ta.length||!tb.length)return false
  if(ta.at(-1)===tb.at(-1))return true
  const [shortT,longT]=ta.length<=tb.length?[ta,tb]:[tb,ta]
  if(longT.length<=3&&shortT.every(t=>t.length>=3)){
    for(let i=0;i<=longT.length-shortT.length;i++){
      let ok=true
      for(let j=0;j<shortT.length;j++){
        if(longT[i+j]!==shortT[j]){ok=false;break}
      }
      if(ok)return true
    }
  }
  return false
}

function wireValueMap(inputWires){
  const map=new Map()
  if(!Array.isArray(inputWires))return map
  for(const w of inputWires){
    if(w?.type==='vm.value')map.set(w.id,String(get(w,'text')??''))
  }
  return map
}

// Compute Boltzmann perplexity, normalized entropy, top cluster probability, and
// referent-grouped disjoint margin over a VSA slot score map ({[handle]: cosine}).
// Overlapping vm.value spans (e.g. "my oven" and "oven") join one cluster so they
// reinforce each other instead of artificially cancelling the margin.
export function vsaFactorPerplexity(scoreMap,inputWires=null,beta=VSA_BETA){
  const raw=Array.isArray(scoreMap)
    ?scoreMap.map((s,i)=>[String(i),Number(s)])
    :Object.entries(scoreMap??{}).map(([id,s])=>[id,Number(s)])
  const entries=raw.filter(([,s])=>Number.isFinite(s)).sort((a,b)=>b[1]-a[1])
  if(entries.length<=1){
    return {ppl:1,normEntropy:0,topProb:entries.length?1:0,disjointMargin:Infinity,clusters:entries.length}
  }
  const values=wireValueMap(inputWires)
  const topScore=entries[0][1]
  let z=0
  const exps=entries.map(([,s])=>{const e=Math.exp(beta*(s-topScore));z+=e;return e})
  const clusters=[]
  for(let i=0;i<entries.length;i++){
    const [id,score]=entries[i]
    const prob=z>0?exps[i]/z:0
    const span=values.has(id)?values.get(id):null
    let target=null
    if(span!==null){
      for(const c of clusters){
        if(c.span!==null&&spansOverlap(c.span,span)){target=c;break}
      }
    }
    if(target){
      target.prob+=prob
      if(score>target.maxScore)target.maxScore=score
    }else{
      clusters.push({id,span,maxScore:score,prob})
    }
  }
  const disjointMargin=clusters.length>1?clusters[0].maxScore-clusters[1].maxScore:Infinity
  let entropy=0
  for(const c of clusters){
    if(c.prob>1e-12)entropy-=c.prob*Math.log(c.prob)
  }
  const ppl=Math.exp(entropy)
  const normEntropy=clusters.length>1?entropy/Math.log(clusters.length):0
  return {ppl,normEntropy,topProb:clusters[0].prob,disjointMargin,clusters:clusters.length}
}

// Fraction of nominal chunks in `reading` covered by any vm.value argument bound in `calls`.
export function explanatoryCoverage(reading,calls,inputWires){
  const values=wireValueMap(inputWires)
  const boundTexts=[]
  for(const call of (calls??[])){
    for(const refId of Object.values(call?.args??{})){
      if(typeof refId==='string'&&values.has(refId)){
        const v=values.get(refId)
        if(v)boundTexts.push(v)
      }
    }
  }
  let total=0,covered=0
  for(const rows of (reading??[])){
    const chunks=Array.isArray(rows?.chunks)?rows.chunks:[]
    const order=Array.isArray(rows?.sourceOrder)?rows.sourceOrder:[]
    for(const c of chunks){
      if(c?.kind!=='nominal')continue
      const chunkLabel=Array.isArray(c.parts)&&c.parts.length
        ?c.parts.map(idx=>order[idx]?.value??'').join(' ').trim()
        :String(c.value??c.head??'').trim()
      if(!chunkLabel)continue
      total++
      if(boundTexts.some(v=>spansOverlap(chunkLabel,v)))covered++
    }
  }
  return total?covered/total:1
}

// Composite parameter-light plausibility score Q in [0, 1] combining VSA clarity,
// explanatory coverage, question closure, and objective defect penalties.
export function evaluatePlausibility({
  reading=[],calls=[],inputWires=[],factorStats=[],
  question=false,answered=false,changed=false,
  repeated=false,knownFactAsked=false,toneClash=false,rejectedSteps=0
}={}){
  const validStats=(factorStats??[]).filter(Boolean)
  const meanNormEntropy=validStats.length
    ?validStats.reduce((s,f)=>s+(f.normEntropy??0),0)/validStats.length
    :0
  const clarity=Math.max(0,Math.min(1,1-meanNormEntropy))
  const meanPpl=validStats.length
    ?validStats.reduce((s,f)=>s+(f.ppl??1),0)/validStats.length
    :1
  const coverage=explanatoryCoverage(reading,calls,inputWires)
  const closure=question
    ?(answered&&!changed?1:0)
    :(calls?.length>0?1:0.5)
  const defects=(question&&changed?1:0)+(repeated?1:0)+(knownFactAsked?1:0)+(toneClash?1:0)+0.5*Math.min(2,Math.max(0,Number(rejectedSteps)||0))
  const q=Math.max(0,Math.min(1,0.40*clarity+0.35*coverage+0.25*closure-0.50*defects))
  return {q,meanPpl,clarity,coverage,closure,defects}
}
