// chunker-reader.mjs: syntacticChunker drop-in for contrasts74/reader.mjs in starts162 row building and packing
// (no rVSS reader loaded). Reads weights from process.env.WEBMEET_CHUNKER and serializes readings losslessly as
// {syntax, sourceOrder, chunks} for JSONL rows.
import {readFileSync} from 'node:fs'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../../models/common/chunker-reading.mjs'
import {serialize} from '../../../wireVMTools/common/wires.mjs'

const weights=process.env.WEBMEET_CHUNKER
if(!weights)throw Error('WEBMEET_CHUNKER must point to an exported syntacticChunker weight file')
const chunker=await loadChunker(readFileSync(weights))
const cache=new Map()
export const readerId={model:'syntacticChunker',bundle:chunker.mode}
export function readChunked(text){
  if(!cache.has(text))cache.set(text,messageReading(text,chunker.read(text)))
  return cache.get(text)
}
export function packReading(reading){
  if(!reading?.length)throw Error('Rejected reading: empty chunker output')
  return {
    syntax:reading.map(u=>u.map(serialize).join('\n')).join(' || '),
    sourceOrder:reading.length>1?reading.map(u=>u.sourceOrder):reading[0].sourceOrder,
    chunks:reading.length>1?reading.map(u=>u.chunks):reading[0].chunks
  }
}
export async function aligned(text){return packReading(readChunked(text))}
export async function readReply(){return ''}
export async function close(){}
