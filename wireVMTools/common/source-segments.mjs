// A model may point to an entire reading. Expose only contiguous groups which
// soplang-nlu actually attached to one nominal, relation or clause. No board,
// domain vocabulary or target call is available in this projection.
export function sourceSegments(sentences){
  const result=new Map()
  let offset=0
  for(const [sentence,rows] of sentences.entries()){
    const source=rows.sourceOrder
    if(!source?.length)throw Error('Missing segment coordinates')
    const graph=new Map(rows.map(w=>[w.id,w]))
    const members=id=>graph.get(id).slots.filter(([,kind,to])=>kind==='ref'&&graph.has(to))
    const relations=new Map()
    for(const w of rows){
      if(w.type!=='syntax.relation')continue
      for(const [role,,id] of members(w.id)){
        if(role!=='from')continue
        if(!relations.has(id))relations.set(id,[])
        relations.get(id).push(w.id)
      }
    }
    function offer(first,last,kind,anchor){
      if(last<=first)return
      const id='segment.'+sentence+'.'+first+'.'+last
      if(result.has(id))return
      const parts=source.slice(first,last+1)
      const wires=[...new Set(parts.flatMap(p=>p.wires))]
      if(!wires.includes(anchor)||wires.some(k=>!graph.has(k)))return
      const surface=parts.map(p=>p.value).join(' ')
      result.set(id,{id,surface,kind,anchor,sentence,first:offset+first,last:offset+last,
        wires:wires.map(k=>'u'+sentence+'.'+k)})
    }
    function runs(ids,kind,anchor){
      let first
      for(let pos=0;pos<source.length;pos++){
        const part=source[pos]
        const member=part.wires.every(id=>ids.has(id))
        if(first!==undefined&&(!member||part.boundary&&!part.literal&&!source[pos-1]?.literal)){
          offer(first,pos-1,kind,anchor)
          first=undefined
        }
        if(member)first??=pos
      }
      if(first!==undefined)offer(first,source.length-1,kind,anchor)
    }
    function linked(anchor){
      const ids=new Set([anchor])
      for(const id of ids){
        for(const [role,,to] of members(id)){
          if(role!=='from'&&graph.get(to).type==='syntax.nominal')ids.add(to)
        }
        for(const relation of relations.get(id)??[])ids.add(relation)
      }
      return ids
    }
    // List the smaller attachments first. Overlapping and repeated phrases
    // keep their own offsets even when their surfaces are identical.
    for(const w of rows)if(w.type==='syntax.nominal')runs(new Set([w.id]),'nominal',w.id)
    for(const w of rows)if(w.type==='syntax.nominal'&&relations.has(w.id))
      runs(linked(w.id),'linked',w.id)
    for(const w of rows)if(w.type==='syntax.clause')runs(linked(w.id),'clause',w.id)
    offset+=source.length
  }
  return result
}
