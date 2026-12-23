// Vary envelope punctuation only. Every literal below is already in a receipt.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {file} from '../backward31/core.mjs'
import {registry} from './submitted.mjs'
import {where} from './unsent.mjs'
import {recovery as original} from './repair.mjs'
import {envelope,recovery} from './repair2.mjs'

const {receipt}=registry()
const raw=p=>JSON.parse(readFileSync(file(where(p.campaign)+'part-'+p.writerPart+'.jsonl'))).raw

test('earlier recovery remains byte-identical in the second reader',()=>{
  const packet=receipt(4)
  assert.deepEqual(recovery(packet),original(packet))
})

test('a damaged colon before a complete literal leaves its bytes intact',()=>{
  const packet=receipt(4)
  const prior=original(packet)
  const [first]=prior.recovery.patches
  const bytes=raw(packet)
  assert.equal(bytes.slice(first.index,first.index+4),'>":"')
  const changed=bytes.slice(0,first.index)+'>'+bytes.slice(first.index+3)
  const {items,evidence}=envelope(changed)
  assert.deepEqual(items,prior.items)
  assert.deepEqual(evidence.literals.map(t=>t.sha256),prior.recovery.literals.map(t=>t.sha256))
  assert.equal(evidence.derived,prior.recovery.derived)
  assert.equal(evidence.patches[0].from,'>')
  assert.equal(evidence.patches[0].to,':')
})

test('an incomplete packet with a second attempted document cannot be joined or guessed',()=>{
  const packet=receipt(25)
  assert.equal(packet.items.length,0)
  assert.throws(()=>envelope(raw(packet)))
  assert.equal(recovery(packet),null)
})
