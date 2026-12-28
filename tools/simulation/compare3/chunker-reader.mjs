// chunker-reader.mjs: drop-in replacement for contrasts74/reader.mjs when measuring textVSA with syntacticChunker
// or a language model (no rVSS reader loaded). Reads weights from process.env.WEBMEET_CHUNKER.
import {readFileSync} from 'node:fs'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../../models/common/chunker-reading.mjs'
import {keep} from './texts.mjs'

const weights=process.env.WEBMEET_CHUNKER
if(!weights)throw Error('WEBMEET_CHUNKER must point to an exported syntacticChunker weight file')
const wasm=readFileSync(new URL('../../../models/common/assets/kernels.wasm',import.meta.url))
const chunker=await loadChunker(readFileSync(weights),{wasm})
const cache=new Map()
export const readerId={model:'syntacticChunker',bundle:chunker.mode}
export function readChunked(text){
  if(!cache.has(text)){
    const reading=messageReading(text,chunker.read(text))
    keep(reading.flatMap(u=>u.sourceOrder),text)
    cache.set(text,reading)
  }
  return cache.get(text)
}
export async function aligned(text){
  const reading=readChunked(text)
  return {syntax:'',sourceOrder:reading}
}
export async function readReply(){return ''}
export async function close(){}
