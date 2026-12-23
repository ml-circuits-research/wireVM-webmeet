// Expose recorded, verified encodings to the original Python packer.
// No reader, model or transaction runs while converting symbols to atoms.
import assert from 'node:assert/strict'
import {createReadStream,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createGunzip} from 'node:zlib'
import {createInterface} from 'node:readline'
import {sha,mod} from './source.mjs'

const [source,lane]=process.argv.slice(2)
const doc=JSON.parse(readFileSync(join(lane,'report.json')))
const header=JSON.parse(readFileSync(join(lane,'header.json')))
const path='models/common/encoder.mjs'
assert.equal(sha(readFileSync(join(source,path))),doc.provenance.sources[path])
const {atomBytes}=await mod(source,path)
const encoded=join(lane,'encoded.jsonl.gz')
assert.equal(sha(readFileSync(encoded)),doc.outputs['encoded.jsonl.gz'])
const packets=createInterface({input:createReadStream(encoded).pipe(createGunzip())})[Symbol.asyncIterator]()
console.log(JSON.stringify(header))
let n=0
for await(const line of createInterface({input:process.stdin})){
  const request=JSON.parse(line)
  if(request.seeds){
    assert.equal(n,doc.counts.activeSteps)
    const b=Buffer.concat(request.seeds.map(seed=>atomBytes(seed,header.config.dim)))
    console.log(JSON.stringify(b.toString('base64')))
  }else{
    const packet=await packets.next()
    assert(!packet.done)
    const item=JSON.parse(packet.value)
    assert.deepEqual(request.trace,item.trace)
    assert.equal(request.id,item.id)
    console.log(JSON.stringify(item.packed))
    n++
  }
}
assert.equal(n,doc.counts.activeSteps)
assert((await packets.next()).done)
