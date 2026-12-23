// Opt-in, offline decoder. Only numeric scores and legal local addresses enter.
// A leaf is one tuple of arguments for an operation the policy already chose.
export const version='decoder123.v1'
const observers=new Set()

export function subscribe(observer){
  if(typeof observer!=='function')throw TypeError('Expected a decoder observer')
  observers.add(observer)
  return ()=>observers.delete(observer)
}

function snapshot(path){
  return Object.freeze({
    addresses:Object.freeze(path.addresses.slice()),
    logP:path.logP
  })
}

// Scores are normalized model logits. The network also supplies the original
// unscaled argmax to preserve ties if division rounds two scores together.
function maximum(row){
  const {addresses,logits,best}=row
  const n=addresses.length
  if(logits.length!==n||!Number.isInteger(best)||best<0||best>=n)
    throw Error('Invalid conditional scores')
  const peak=logits[best]
  let rest=0
  for(let i=0;i<n;i++){
    const score=logits[i]
    if(!Number.isFinite(score)||score>peak)throw Error('Invalid conditional logit')
    if(i!==best)rest+=Math.exp(score-peak)
  }
  // Keep small nonzero tails without first rounding 1+rest to 1.
  return -Math.log1p(rest)
}

export function decode(mode,op,arity,dependent,score){
  if(mode!=='audit'&&mode!=='joint')throw Error('Unknown argument decoder')
  if(!Number.isInteger(arity)||arity<0||!Number.isInteger(op)||op<0||(!op&&arity))
    throw Error('Invalid operation dimensions')
  const timed=observers.size>0
  const started=timed?performance.now():0
  let slotEvaluations=0,candidates=0,prunedPrefixes=0,leafEvaluations=0
  const greedy={addresses:[],rows:[],logP:0}
  const terms=[]
  function evaluate(i,prefix){
    const row=score(i,prefix)
    const {addresses}=row
    slotEvaluations++
    candidates+=addresses.length
    if(terms[i]){
      const legal=greedy.rows[i].addresses
      if(legal!==addresses&&(legal.length!==addresses.length||legal.some((a,j)=>a!==addresses[j])))
        throw Error('Legal domain changed inside a decision')
    }
    if(!addresses.length){
      if(row.best!==-1||row.logits.length)throw Error('Malformed empty domain')
      return {row,top:null}
    }
    if(i===arity-1)leafEvaluations++
    return {row,top:maximum(row)}
  }
  function finish(status,joint){
    const emitted=mode==='joint'?joint:greedy
    if(timed){
      const event=Object.freeze({
        version,mode,op,arity,status,dependent:!!dependent,
        greedy:snapshot(greedy),joint:snapshot(joint),emitted:snapshot(emitted),
        changed:joint!==greedy,gain:joint.logP===null?null:joint.logP-greedy.logP,
        domains:Object.freeze(greedy.rows.map(row=>row.addresses.length)),
        slotEvaluations,candidates,prunedPrefixes,leafEvaluations,elapsedMs:performance.now()-started
      })
      for(const observer of observers)observer(event)
    }
    return emitted
  }

  for(let i=0;i<arity;i++){
    const item=evaluate(i,greedy.addresses)
    terms.push(item)
    greedy.rows.push(item.row)
    if(item.top===null){
      greedy.logP=null
      return finish('missing',greedy)
    }
    greedy.addresses.push(item.row.addresses[item.row.best])
    greedy.logP+=item.top
  }
  if(!op)return finish('stop',greedy)
  if(!dependent||arity<2)return finish('complete',greedy)

  // Every later conditional probability is at most one. In log space a
  // partial sum is therefore an upper bound on all leaves below it. Never
  // replace an incumbent on equality, including a tie with the control.
  let winner=greedy
  const chosen=[],rows=[]
  function search(i,total,controlPrefix){
    if(controlPrefix&&i===arity-1)return // already evaluated to seed the bound
    const {row,top}=controlPrefix?terms[i]:evaluate(i,chosen)
    const {addresses,logits,best}=row
    rows[i]=row
    if(i===arity-1){
      const logP=total+top
      if(logP>winner.logP)winner={addresses:[...chosen,addresses[best]],rows:rows.slice(),logP}
      return
    }
    const order=Array.from({length:addresses.length},(_,j)=>j)
    order.sort((a,b)=>logits[b]-logits[a]||a-b)
    for(let rank=0;rank<order.length;rank++){
      const k=order[rank]
      const next=total+((logits[k]-logits[best])+top)
      if(next<=winner.logP){
        prunedPrefixes+=order.length-rank
        break
      }
      chosen.push(addresses[k])
      search(i+1,next,controlPrefix&&k===best)
      chosen.pop()
    }
  }
  search(0,0,true)
  return finish('complete',winner)
}
