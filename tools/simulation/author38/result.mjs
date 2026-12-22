// Read completed batches. A command can emit an incomplete draft followed by a complete JSON correction.
export function answer(record,ids){
  if(record.output)return {items:record.output,format:'direct'}
  if(record.code===0&&record.num_turns===1&&record.model&&record.subtype==='success'&&record.raw){
    for(const [i,line] of record.raw.split('\n').entries()){
      if(!line.trim().startsWith('{'))continue
      let entries
      try{entries=JSON.parse(record.raw.split('\n').slice(i).join('\n')).messages}catch{continue}
      if(!Array.isArray(entries)||entries.length!==ids.length)continue
      const items=ids.map((_,j)=>entries.find(x=>x.key===j))
      if(items.every(x=>x&&typeof x.say==='string'))return {items,format:'complete final JSON after draft'}
    }
  }
  return {items:[],format:'invalid'}
}
