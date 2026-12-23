// Restrict only the class mask queried by allowedPointer. Leave unmodified
// encoder arrays, public rows, history, graph edges and decision features in place.
export function maskedEncoding(enc,config,blocked){
  if(!blocked.length)return {view:enc,excluded:[]}
  if(enc.context?.condition!=='input4')throw Error('Expected the full world and exchange history')
  if(config.classes[0]!==null||config.domain.some(row=>row.some(types=>types[0])))
    throw Error('The zero class must be unaddressable in every slot')
  const kind=config.classes.indexOf('vm.value')
  if(kind<=0)throw Error('Missing value class')
  const forbidden=new Set(blocked)
  const types=enc.types.slice()
  const excluded=[]
  for(const [i,id] of enc.handles.entries())if(forbidden.has(id)){
    if(types[i]!==kind||i<config.public.length+enc.worldCount||i>=enc.handles.length-1)
      throw Error('Only a current vm.value is eligible for masking')
    types[i]=0
    excluded.push(i)
  }
  if(excluded.length!==forbidden.size)throw Error('Unaccounted literal argument')
  // The original closure extends the complete arrays after every receipt,
  // rejection or committed tool call. Mirror each new class in order.
  const view={...enc,types,add(events){
    const before=enc.types.length
    enc.add(events)
    for(let i=before;i<enc.types.length;i++)types.push(enc.types[i])
  }}
  return {view,excluded}
}
