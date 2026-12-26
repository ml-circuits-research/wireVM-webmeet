// Lets the measuring scripts of starts162 run the three models without a change to them: their loader is replaced by
// the one of this folder, and their reader by one that notes the text of a message.
import '../starts162/hooks.mjs'
import {registerHooks} from 'node:module'
const at=p=>new URL(p,import.meta.url).href
registerHooks({resolve(s,c,next){
  const r=next(s,c)
  if(r.url.endsWith('/tools/simulation/load.mjs'))return {...r,url:at('./load.mjs')}
  if(r.url.endsWith('/rootcause161/reader.mjs'))return {...r,url:at('./reader.mjs')}
  return r
}})
