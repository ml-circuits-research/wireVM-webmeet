// Each SOP role and value is an input to a learned table. The gate cannot
// see output types, resolve an object or select an action.
import {hasher} from '../../../models/common/encoder.mjs'
import {structure} from '../boundary92/features.mjs'
export const bins=8193
const index=hasher(bins)
export function terms(rows){
  const keys=[]
  for(const {type,slots} of rows)for(const [role,kind,v] of slots){
    if(kind!=='str')continue
    const value=v.toLowerCase()
    keys.push(index('',value)[2],index(type+'.'+role,value)[2])
  }
  return keys
}
export function pair(units,links,i){
  return {shape:structure(units,links,i),left:terms(units[i]),right:terms(units[i+1])}
}
