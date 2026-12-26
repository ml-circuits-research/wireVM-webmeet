// A wire as the policy reads it, for the archives that say `wires: "keys"` (from v40 on; owner, 26 December, 23:30):
//   TYPE*type + SOURCE*source + for every key KEY*value and VALUE*value, a link as KEY*reference; a key that the wire repeats has one code, and once
//   more KEY*NUMBER n.
// The encoder gives the first, second and third place of a key a code each, and adds ADDRESS*session for the wire and for every link: that pair said
// nothing and took 43% of the vector of a wire with one link. tools/simulation/starts162/algebra.py does the same for a fit.
import {seed} from './encoder.mjs'
export const wireKeys=names=>{
  const one=new Map()
  for(const name of names){
    const first=seed('r'+JSON.stringify([...name,0]))
    for(let n=0;n<80;n++)one.set(seed('r'+JSON.stringify([...name,n])),first)
  }
  const address=seed('raddress'),reference=seed('vreference'),numbers=new Map()
  const number=n=>numbers.get(n)??numbers.set(n,seed('vNUMBER '+n)).get(n)
  return pairs=>{
    const out=[],count=new Map(),linked=new Set()
    for(const [role,value] of pairs){
      if(role===address)continue
      const key=one.get(role)
      if(key===undefined){out.push([role,value]);continue}
      count.set(key,(count.get(key)??0)+1)
      if(value===reference){
        if(linked.has(key))continue
        linked.add(key)
      }
      out.push([key,value])
    }
    for(const [key,n] of count)if(n>1)out.push([key,number(n)])
    return out
  }
}
