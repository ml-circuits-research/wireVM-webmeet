// A boundary can be proposed only by syntaxCircuits. This function sees
// two closed SOP subgraphs. String contents, labels and the board are absent.
import {get} from '../../../wireVMTools/common/wires.mjs'

export function structure(units,links,index){
  const features=Object.create(null)
  const add=k=>{features[k]=(features[k]??0)+1}
  function describe(rows,prefix){
    const graph=new Map(rows.map(w=>[w.id,w]))
    const forms=[]
    const type=w=>w.type==='syntax.clause'?get(w,'form'):w.type
    for(const w of rows){
      if(!w.type.startsWith('syntax.'))throw Error('Non-syntactic input')
      const t=type(w)
      if(w.type==='syntax.clause')forms.push(t)
      add(prefix+'#'+t)
      add(prefix+'#'+w.type)
      for(const [k,kind,v] of w.slots){
        add(prefix+':'+w.type+'.'+k)
        if(kind==='ref')add(prefix+':'+t+'.'+k+'>'+type(graph.get(v)))
      }
    }
    const first=rows.sourceOrder[0]
    for(const p of rows.sourceOrder){
      if(p.literal)add(prefix+'.literal')
      if(p.symbol)add(prefix+'.symbol')
      add(prefix+'.length')
    }
    for(const id of first.wires)add(prefix+'.first.'+type(graph.get(id)))
    if(first.boundary)add(prefix+'.boundary')
    return forms
  }
  const left=describe(units[index],'L'),right=describe(units[index+1],'R')
  add(left.at(-1)+'>'+right[0])
  for(const link of links){
    if(link.units.includes(index)&&link.units.includes(index+1))
      add(link.ellipsis?'ellipsis':'coordinated')
  }
  return features
}
