import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'

const wasm=readFileSync(new URL('../../models/common/assets/kernels.wasm',import.meta.url))
const weights=readFileSync(new URL('../../models/textVSA/weights/chunker-i8.sc.gz',import.meta.url))
const chunker=await loadChunker(weights,{wasm})
const partTexts=s=>messageReading(s,chunker.read(s)).map(rows=>rows.sourceOrder.map(o=>o.value).join(' '))

test('messageReading splits independent speech acts, questions, and unpunctuated run-ons without WHOLE=20 cap',()=>{
  assert.deepEqual(
    partTexts('Hello! My name is Max From now i will call you MaxBot. What is my name? What is your name?'),
    ['Hello','My name is Max','From now i will call you MaxBot','What is my name','What is your name']
  )
  assert.deepEqual(partTexts('I\'m Ewan. I keep three beehives on the roof.'),['I \'m Ewan','I keep three beehives on the roof'])
  assert.deepEqual(partTexts('What is my name? What is your name?'),['What is my name','What is your name'])
})

test('messageReading keeps elliptical continuations and complex single sentences whole',()=>{
  assert.equal(partTexts('Inbound Belt should be orange actually, and a diamond.').length,1)
  assert.equal(partTexts('Grouping Stock and Checkout shows they share the same cabinet while Bakery stands outside.').length,1)
  assert.equal(partTexts('My name is Nora and I live in Bergen.').length,1)
})
