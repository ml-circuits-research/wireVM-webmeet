// A binary class histogram of the encoded world at turn entry. Only numeric IDs
// in the state segment enter this layer. The public menu and the reading do not.
export function presentClasses(types,offset,length,height){
  if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(length)||
     length<0||offset+length>types.length)throw Error('Invalid world class range')
  const ids=new Set()
  for(let i=offset;i<offset+length;i++){
    const code=types[i]
    if(!Number.isInteger(code)||code<0||code>=height)throw Error('Invalid world class ID')
    ids.add(code)
  }
  return [...ids].sort((a,b)=>a-b)
}

export function worldOperations(manifest,offset,height,width,row){
  const shape=manifest.tensors['worldOps.weight']?.shape
  if(manifest.worldOperationInput!=='class-presence-v1'||shape?.length!==2||
     shape[0]!==height||shape[1]!==width)throw Error('Incompatible world operation projection')
  const table=Array.from({length:height},(_,i)=>row('worldOps',i))
  if(!table.every(v=>v.length===width&&v.every(Number.isFinite)))
    throw Error('Invalid world operation weights')
  return (types,length)=>{
    const out=new Float32Array(width)
    for(const code of presentClasses(types,offset,length,height)){
      const values=table[code]
      for(let j=0;j<width;j++)out[j]+=values[j]
    }
    return out
  }
}
