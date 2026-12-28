// chunker-hooks.mjs: Node loader hooks to run the starts162/compare3 evaluation scripts with syntacticChunker and no
// syntax reader (set WEBMEET_CHUNKER=<weights file> and pass --import ./tools/simulation/compare3/chunker-hooks.mjs).
import {registerHooks} from 'node:module'
const at=p=>new URL(p,import.meta.url).href
registerHooks({resolve(s,c,next){
  const r=next(s,c)
  if(r.url.endsWith('/tools/simulation/load.mjs'))return {...r,url:at('./load.mjs')}
  if(r.url.endsWith('/contrasts74/reader.mjs'))return {...r,url:at('./chunker-reader.mjs')}
  if(r.url.endsWith('/training/translate.mjs'))return {...r,url:at('./chunker-translate.mjs')}
  return r
}})
