// Lets chunker.mjs put wires of its own in the place of those made from a reading, without a change to the tools.
import {registerHooks} from 'node:module'
registerHooks({load(url,c,next){
  const r=next(url,c)
  if(!url.endsWith('/wireVMTools/common/chunks.mjs'))return r
  const source=String(r.source),mark='export function chunksOf('
  if(source.split(mark).length!==2)throw Error('chunksOf is not where it was')
  return {...r,source:source.replace(mark,'function chunksOfReading(')+'\nexport function chunksOf(rows,...more){return globalThis.writtenChunks?.(rows)??chunksOfReading(rows,...more)}\n'}
}})
