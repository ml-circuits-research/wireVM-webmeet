// A wire as the policy reads it, for the archives that say `wires: "keys"` (from v40 on; owner, 26 December, 23:30):
//   (with `holes`, from wireVSA on, a link is KEY*what it points at, for every link, and a wire without a text of its own adds WIRE*its code: holes.mjs)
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
  const self=seed('rwire')
  // edges, held and own: the links of the wire, what every wire puts in a pair, and the code that this one says of itself.
  return (pairs,edges,held,own)=>{
    const out=[],count=new Map(),linked=new Set()
    for(const [i,[role,value]] of pairs.entries()){
      if(role===address)continue
      // A link is a key and after it the address that it names; a text may be the word "reference" itself.
      const link=held&&value===reference&&pairs[i+1]?.[0]===address
      const key=one.get(role)
      if(key===undefined){if(!link)out.push([role,value]);continue}
      count.set(key,(count.get(key)??0)+1)
      if(held?link:value===reference){
        if(held||linked.has(key))continue
        linked.add(key)
      }
      out.push([key,value])
    }
    if(held){
      for(const [to,role] of edges)out.push([one.get(role)??role,held[to]])
      if(own)out.push([self,own])
    }
    for(const [key,n] of count)if(n>1)out.push([key,number(n)])
    return out
  }
}
