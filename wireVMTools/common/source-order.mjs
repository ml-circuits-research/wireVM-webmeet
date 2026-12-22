// Coordinates are supplied only by soplang-nlu. The projection receives no
// visitor message and knows nothing about operations, object names or values.
export function sourceValues(sentences,proposed){
  const result=new Map()
  for(const [i,rows] of sentences.entries()){
    const parts=rows.sourceOrder
    if(!parts?.length)throw Error('Missing syntax source coordinates')
    const types=new Map(rows.map(w=>[w.id,w.type]))
    const clauses=new Map(rows.filter(w=>w.type==='syntax.clause').map(w=>[w.id,
      new Set(w.slots.filter(([role,kind])=>role==='complement'&&kind==='ref').map(x=>x[2]))]))
    const id=k=>'u'+i+'.'+k
    const include=(value,ids)=>{
      if(!result.has(value))result.set(value,new Set())
      for(const k of ids)result.get(value).add(id(k))
    }
    let expected=0
    for(const [j,p] of parts.entries()){
      if(!p.wires.length||p.wires.some(k=>!types.has(k))||p.first!==expected||p.last<p.first||
          !Number.isInteger(p.last)||typeof p.value!=='string'||!p.value)throw Error('Invalid syntax source coordinates')
      expected=p.last+1
      include(p.value,p.wires)
      if(p.symbol)continue
      const ids=new Set(p.wires)
      const group=k=>types.get(k)==='syntax.nominal'||types.get(k)==='syntax.relation'
      let value=p.value
      let nominal=p.wires.every(group)
      const anchor=p.wires.length===1?clauses.get(p.wires[0]):null
      let complement=!!anchor
      for(let next=j+1;next<parts.length;next++){
        const other=parts[next]
        if(other.boundary||other.symbol)break
        for(const k of other.wires)ids.add(k)
        value+=' '+other.value
        nominal=nominal&&other.wires.every(group)
        // Keep only contiguous readings of prior alternatives. A consecutive
        // nominal chain may have a non-final head or contain multiple links.
        // A clause followed by its direct complement can itself be a
        // quoted or unquoted title. Never join a clause across an intervening slot.
        complement=complement&&other.wires.every(group)&&
          (next>j+1||other.wires.some(k=>anchor.has(k)))
        if(nominal||proposed.has(value)||(complement&&(j>0||next+1<parts.length)))include(value,ids)
      }
    }
  }
  return result
}
