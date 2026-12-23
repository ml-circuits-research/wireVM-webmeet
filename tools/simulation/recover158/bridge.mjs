// Supply the original CPU packer with already committed linked symbols.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {atomBytes} from '../../../models/common/encoder.mjs'
import {digest,hash,sha,root} from './selection.mjs'

const [where,arm,signature]=process.argv.slice(2)
assert(['original','recovery'].includes(arm))
const manifest=readFileSync(where)
assert.equal(sha(manifest),signature)
const doc=JSON.parse(manifest)
const path=join(root,doc.archive)
const encoded=readFileSync(join(path,'matched.jsonl.gz'))
const header=readFileSync(join(path,'header.json'))
assert.equal(sha(header),doc.header)
assert.equal(sha(encoded),doc.physical.compressed)
assert.equal(hash(join(root,'models/common/encoder.mjs')),doc.code['models/common/encoder.mjs'])
const packed=gunzipSync(encoded)
assert.equal(sha(packed),doc.physical.raw)
const inputs=packed.toString().trimEnd().split('\n')
assert.equal(inputs.length,doc.physical.lines)
console.log(header.toString().trimEnd())
const {dim}=JSON.parse(header).config
let i=0
for await(const s of createInterface({input:process.stdin})){
  const req=JSON.parse(s)
  if(req.seeds){
    assert.equal(i,inputs.length)
    const bytes=Buffer.concat(req.seeds.map(x=>atomBytes(x,dim)))
    console.log(JSON.stringify(bytes.toString('base64')))
  }else{
    const pair=JSON.parse(inputs[i++]),item=pair[arm]
    assert.equal(pair.id,req.id)
    assert.equal(item.kind,req.kind)
    assert.equal(digest(item),req.physical)
    console.log(JSON.stringify({...item.record,memory:[item.world]}))
  }
}
assert.equal(i,inputs.length)
