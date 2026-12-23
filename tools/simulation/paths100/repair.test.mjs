// Exercise the archived, invalid JSON packet. No regenerated author replies.
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {file} from '../backward31/core.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {registry} from './submitted.mjs'
import {where} from './unsent.mjs'
import {envelope,recovery} from './repair.mjs'

const {receipt}=registry()
const packet=receipt(4)
const raw=JSON.parse(readFileSync(file(where(packet.campaign)+'part-'+packet.writerPart+'.jsonl'))).raw

test('raw Sonnet packet 4 has 100 original literals and exactly two damaged JSON separators',()=>{
  assert.equal(packet.items.length,0)
  assert.throws(()=>JSON.parse(raw),SyntaxError)
  const {items,recovery:proof}=recovery(packet)
  assert.deepEqual(proof.patches.map(p=>p.offset),[2749,9724])
  assert.equal(proof.literals.length,100)
  const bytes=Buffer.from(raw)
  for(const [j,token] of proof.literals.entries()){
    const value=bytes.subarray(token.offset,token.offset+token.bytes)
    assert.equal(token.sha256,checksum(value))
    assert.equal(token.key,j)
    assert.deepEqual(items[j],{key:j,say:JSON.parse(value)})
  }
})

test('recovery refuses complete writer output, truncated JSON and missing content',()=>{
  assert.equal(recovery(receipt(0)),null)
  assert.throws(()=>envelope(raw.slice(0,-1)))
  const {evidence}=envelope(raw)
  const {offset,bytes}=evidence.literals[2]
  const source=Buffer.from(raw)
  const missing=Buffer.concat([source.subarray(0,offset),source.subarray(offset+bytes)]).toString()
  assert.throws(()=>envelope(missing))
})
