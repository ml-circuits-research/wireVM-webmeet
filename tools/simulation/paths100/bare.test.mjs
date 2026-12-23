// The additional punctuation case operates only on immutable writer records.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {file} from '../backward31/core.mjs'
import {registry} from './submitted.mjs'
import {where} from './unsent.mjs'
import {envelope,recovery} from './repair2.mjs'

const packet=registry().receipt(70)
const source=JSON.parse(readFileSync(file(where(packet.campaign)+'part-'+packet.writerPart+'.jsonl'))).raw

test('bare payload remains byte-identical with a reversible envelope',()=>{
  const {items,evidence}=envelope(source)
  assert.equal(items.length,100)
  assert.deepEqual(items,recovery(packet).items)
  const bare=evidence.literals.filter(l=>l.bare)
  assert.equal(bare.length,1)
  const [{key,offset,bytes}]=bare
  assert.deepEqual(Buffer.from(items[key].say),Buffer.from(source).subarray(offset,offset+bytes))
})

test('a nontrivial annotation, expression, or ambiguous content cannot become a training label',()=>{
  const marker='".replace(">","")'
  for(const other of ['>'+marker,'X" + run()','".replace(">","?")','" + ""'])
    assert.throws(()=>envelope(source.replace(marker,other)))
})
