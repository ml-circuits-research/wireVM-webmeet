// Log of the independent Bernoulli probability that the component supplies
// at least one current literal. Stable for strongly unequal finite logits.
export function logOwner(logits){
  if(logits.length!==2||!logits.every(Number.isFinite))throw Error('Missing gate logits')
  const gap=logits[0]-logits[1]
  const value=-Math.max(gap,0)-Math.log1p(Math.exp(-Math.abs(gap)))
  if(!Number.isFinite(value))throw Error('Non-finite logarithm')
  return value
}

// No decision threshold. Shared and unassigned values get zero adjustment.
// The earlier transcript and execution results have no current input owner.
export function priorEncoding(enc,config,ownership,scores,{zero=false}={}){
  if(enc.context?.condition!=='input4')throw Error('Missing the world or request and reply history')
  const kind=config.classes.indexOf('vm.value')
  if(kind<=0||enc.types.length!==enc.handles.length)throw Error('Unexpected value contract')
  const offsets=scores.map(logOwner)
  const literalLogPrior=new Float64Array(enc.handles.length)
  const entries=[]
  for(const [i,id] of enc.handles.entries()){
    if(!ownership.has(id))continue
    if(enc.types[i]!==kind||i<config.public.length+enc.worldCount||i>=enc.handles.length-1)
      throw Error('Only current vm.value rows can receive a prior')
    const owner=ownership.get(id)
    if(owner!==null){
      if(!Number.isInteger(owner)||owner<0||owner>=offsets.length)throw Error('Missing literal owner')
      if(!zero)literalLogPrior[i]=offsets[owner]
    }
    entries.push([i,id,owner,literalLogPrior[i]])
  }
  if(entries.length!==ownership.size)throw Error('Missing input value')
  return {view:{...enc,literalLogPrior},entries,offsets}
}
