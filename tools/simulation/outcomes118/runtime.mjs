// Only numeric graph rows already visible in this request. No labels,
// utterances or expected operations enter this extension.
export const version='visible-outcome-reference.v1'

export function indexFeatures(description,roleCount){
  if(description.version!==version||!Array.isArray(description.features)||!description.features.length)
    throw Error('Unknown outcome representation')
  const index=new Map()
  for(const [i,[role,lag]] of description.features.entries()){
    if(!Number.isSafeInteger(role)||role<0||role>roleCount+1||!Number.isSafeInteger(lag)||lag<0)
      throw Error('Invalid outcome coordinate')
    if(!index.has(role))index.set(role,new Map())
    const entries=index.get(role)
    if(entries.has(lag))throw Error('Repeated outcome coordinate')
    entries.set(lag,i)
  }
  return index
}

export function occurrences(input,features,constants,roles,index){
  const records=[]
  const first=features.findIndex(f=>f.length===1)
  if(first<0||features.at(-1).length!==1)throw Error('Expected an open choice')
  let lag=0
  for(let i=features.length-1;i>first;i--){
    if(features[i].length===1){lag++;continue}
    // Nothing before the first marker is a published event.
    const address=constants+i
    const append=(id,role)=>{
      const table=index.get(role)
      records.push([id,table?.get(0)??-1,table?.get(lag)??-1])
    }
    append(address,0)
    for(const [target,code] of input[address].edges)append(target,1+(roles.get(code)??0))
  }
  return records
}

export function outcomeKeys(description,roles,constants,arity,tensor,{width,row}){
  const index=indexFeatures(description,roles.size)
  const count=description.features.length
  if(tensor?.shape.join(',')!==[count+arity-1,width].join(','))throw Error('Outcome key dimensions differ')
  const vectors=Array.from({length:count+arity-1},(_,j)=>row('outcomes',j))
  return (input,rep)=>{
    const events=occurrences(input,rep.features,constants,roles,index)
    return (query,selected)=>{
      const scores=new Float64Array(input.length),cache=new Map()
      function project(id){
        if(id<0)return 0
        if(!cache.has(id)){
          let s=0
          const v=vectors[id]
          for(let i=0;i<width;i++)s+=v[i]*query[i]
          cache.set(id,s)
        }
        return cache.get(id)
      }
      for(const [address,plain,ordered] of events)scores[address]+=project(plain)+project(ordered)
      selected.forEach((address,i)=>{scores[address]+=project(count+i)})
      return scores
    }
  }
}
