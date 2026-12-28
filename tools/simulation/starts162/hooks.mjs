// Offline packing only: the reader of the released site (or syntacticChunker when WEBMEET_CHUNKER is set) and multi-sentence parts.
import {registerHooks} from 'node:module'
const at=p=>new URL(p,import.meta.url).href
const chunker=Boolean(process.env.WEBMEET_CHUNKER)
registerHooks({resolve(s,c,next){
  const r=next(s,c)
  if(r.url.endsWith('/contrasts74/reader.mjs'))return {...r,url:at(chunker?'./chunker-reader.mjs':'../rootcause161/reader.mjs')}
  if(r.url.endsWith('/training/translate.mjs'))return {...r,url:at('./translate.mjs')}
  return r
}})
