import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'
import {talkMenu, legacyV9TalkMenu, encodeTalkTurn, encodeTalkReading} from '../../models/textVSA/smalltalk.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'

const root = resolve(import.meta.dirname, '../..')
const ws = existsSync(resolve(root, '../sop-llm-dataset')) ? resolve(root, '..') : resolve(root, '../..')
const {loadChunker} = await import(pathToFileURL(resolve(ws, 'soplang-nlu/strategies/syntactic-chunk/chunker.mjs')).href)
const labels = JSON.parse(readFileSync(resolve(ws, 'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json'), 'utf8'))
const axes = JSON.parse(readFileSync(resolve(ws, 'sop-llm-dataset/worlds/profiling/discovery/axes.json'), 'utf8'))
const wasm = readFileSync(resolve(root, 'models/common/assets/kernels.wasm'))
const chunker = await loadChunker(readFileSync(resolve(root, 'models/textVSA/weights/chunker-i8.sc.gz')), {wasm})

const hasRef = (stateWires, key, val) => stateWires.some(w =>
  w.id === 'talk.context' && (w.slots ?? []).some(([k, kind, v]) => k === key && kind === 'ref' && v === val)
)

test('encodeTalkTurn drops kb.other and kb.currency refs missing from legacyV9TalkMenu without crashing', async () => {
  const v9 = await legacyV9TalkMenu(labels, axes)
  const v10 = await talkMenu(labels, axes)

  for (const field of ['kb.other', 'kb.currency']) {
    const session = {
      index: 2,
      turnIndex: 2,
      world: emptyWorld(),
      talk: {},
      knowledgeFocus: {term: 'Chile', source: 'knowledge.places', field, direction: 'direction.value', turn: 0}
    }
    const encV9 = encodeTalkTurn(v9, session, 'Thanks!', 'nothing', chunker)
    assert.equal(hasRef(encV9.stateWires, 'lastKbField', field), false, `${field} must be dropped on legacy v9 menu`)
    assert.equal(hasRef(encV9.stateWires, 'lastKbSource', 'knowledge.places'), true, 'valid lastKbSource must be preserved')

    const rd = messageReading('Thanks!', chunker.read('Thanks!'))
    const encV9Rd = encodeTalkReading(v9, session, rd, 'nothing')
    assert.equal(hasRef(encV9Rd.stateWires, 'lastKbField', field), false, `${field} must be dropped on encodeTalkReading for v9`)

    const encV10 = encodeTalkTurn(v10, session, 'Thanks!', 'nothing', chunker)
    assert.equal(hasRef(encV10.stateWires, 'lastKbField', field), true, `${field} must be kept on v10 menu`)
  }
})

test('encodeTalkTurn drops missing topic/lastAct/lastMove refs on custom reduced menus', async () => {
  const v9 = await legacyV9TalkMenu(labels, axes)
  const reduced = {...v9, public: v9.public.filter(w => w.id !== 'kb.capital')}
  const session = {
    index: 0,
    turnIndex: 0,
    world: emptyWorld(),
    talk: {},
    knowledgeFocus: {term: 'France', source: 'knowledge.places', field: 'kb.capital', direction: 'direction.out', turn: 0}
  }
  const enc = encodeTalkTurn(reduced, session, 'What about it?', 'nothing', chunker)
  assert.equal(hasRef(enc.stateWires, 'lastKbField', 'kb.capital'), false)
})
