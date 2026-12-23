// Generic observations of the exact groups already identified by soplang-nlu.
// This layer knows no drawing vocabulary, protected name or operation.
import {seed} from '../../../models/common/encoder.mjs'

export function appearance(value){
  const units=Array.from(value)
  const upper=c=>c.toLowerCase()!==c
  const lower=c=>c.toUpperCase()!==c
  let caps=0,small=0,digits=0,spaces=0
  for(const c of units){
    caps+=Number(upper(c))
    small+=Number(lower(c))
    digits+=Number(/\p{Nd}/u.test(c))
    spaces+=Number(!c.trim())
  }
  const n=units.length
  if(!n)throw Error('Empty source group')
  return [Number(upper(units[0])),Number(lower(units[0])),caps/n,small/n,digits/n,
    Number(spaces>0),Number(caps>0&&small>0),Math.log1p(n)]
}

export function encode(order){
  return order.map(({value})=>[seed('v'+value),seed('v'+value.toLowerCase()),...appearance(value)])
}
