// What $x puts in the pair KEY*value (owner, 27 December 2026, 07:30): the text of x, for a wire that only carries one (vm.value; a name is P1, P2 already);
// a fixed code of its own, for a wire known to every message; for any other a hole, counted from 1 among the wires of its class in the message.
//   @d1 draw.outcome by=$t1 status="found" object=$obj3      TYPE*draw.outcome + BY*HOLE3 + STATUS*found + OBJECT*HOLE2, and WIRE*HOLE4 for the wire itself
// tools/simulation/starts162/calls.py does the same for a fit.
import {seed} from './encoder.mjs'
export function holes(names,known){
  const text=new Set(names.filter(([type,key])=>type==='vm.value'&&key==='text').map(name=>seed('r'+JSON.stringify([...name,0]))))
  const carried=wire=>{let own=0;for(const [role,value] of wire)if(text.has(role))own=value;return own}
  const constants=known.map((wire,k)=>carried(wire)||seed('vKNOWN '+k))
  return {constants,begin(){
    // held: the code that every wire puts; own: whether the wire says it with WIRE*code, as every wire without a text does.
    const held=constants.slice(),own=held.map(()=>true),count=new Map()
    return rep=>{
      while(held.length<constants.length+rep.features.length){
        const at=held.length,value=carried(rep.features[at-constants.length]),type=rep.types[at]
        if(!value)count.set(type,(count.get(type)??0)+1)
        held.push(value||seed('vHOLE '+type+' '+count.get(type)));own.push(!value)
      }
      return {held,own}
    }
  }}
}
