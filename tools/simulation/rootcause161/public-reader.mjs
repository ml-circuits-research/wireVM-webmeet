// Resolve the pinned training reader to the reader on the released site.
import {registerHooks} from 'node:module'
const target=new URL('./reader.mjs',import.meta.url).href
registerHooks({resolve(s,c,next){
  const r=next(s,c)
  return r.url.endsWith('/contrasts74/reader.mjs')?{...r,url:target}:r
}})
