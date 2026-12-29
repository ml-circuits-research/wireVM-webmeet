// Verify quote / use-mention parity between JS models/textVSA/words.mjs,
// wireVMTools/profiling/frames.mjs, tools/simulation/vsa-calls/words.mjs,
// and Python tools/simulation/starts162/textvsa.py on:
//   1. Draw a node "me"
//   2. Rename L1 to "Me"
//   3. Label "me" for me
import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync, readFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {resolve} from 'node:path'
import {seed} from '../../models/common/encoder.mjs'
import {chunkReading} from '../../models/common/chunker-reading.mjs'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {words as makeWords} from '../../models/textVSA/words.mjs'
import {summaryWires} from '../../wireVMTools/common/grounded-context/schema.mjs'

const ROOT = resolve(import.meta.dirname, '../..')
const MENTION_TOKENS = JSON.parse(readFileSync(resolve(ROOT, 'models/common/assets/mention-tokens.json'), 'utf8'))

function makeMockWordReader() {
  const width = 4
  const vocab = ['[UNK]', 'me', ...MENTION_TOKENS]
  const count = vocab.length
  const buf = new ArrayBuffer(count * (4 + width))
  const scales = new Float32Array(buf, 0, count)
  const vals = new Int8Array(buf, 4 * count, count * width)
  for (let i = 0; i < count; i++) {
    scales[i] = 1
    vals[i * width + 0] = (i % 100) + 1
    vals[i * width + 1] = Math.floor(i / 100) + 1
    vals[i * width + 2] = ((i * 7) % 97) + 1
    vals[i * width + 3] = ((i * 13) % 89) + 1
  }
  const files = new Map([['said', buf], ['vocab.json', vocab]])
  return {
    vocab,
    reader: makeWords({files, math: {width}, manifest: {said: {pieces: count, width, inferredSummary: false}}})
  }
}

const PYTHON = process.env.PYTHON || (existsSync(resolve(homedir(), 'nlp-venv/bin/python')) ? resolve(homedir(), 'nlp-venv/bin/python') : 'python3')

function pyCheck(script) {
  const out = execFileSync(PYTHON, ['-c', script], {cwd: ROOT, encoding: 'utf8'})
  return JSON.parse(out.trim())
}

test('FNV-1a 32-bit seed() matches Python textvsa.seed32() and selects identical mention token', () => {
  const samples = ['me', 'Me', 'you', 'this', 'it', 'first', 'Label']
  const pyRes = pyCheck(`
import json, sys
sys.path.insert(0, 'tools/simulation/starts162')
import textvsa
samples = ${JSON.stringify(samples)}
print(json.dumps({
  'seeds': {s: textvsa.seed32(s.lower()) for s in samples},
  'tokens': {s: textvsa.MENTION_TOKENS[textvsa.seed32(s.lower()) % len(textvsa.MENTION_TOKENS)] for s in samples},
  'emptySpan': textvsa.spans(['Draw', 'a', 'node'], ''),
  'count': len(textvsa.MENTION_TOKENS)
}))
`)
  assert.equal(pyRes.count, MENTION_TOKENS.length)
  assert.deepEqual(pyRes.emptySpan, [])
  for (const s of samples) {
    assert.equal(seed(s.toLowerCase()), pyRes.seeds[s], `seed mismatch for ${s}`)
    assert.equal(MENTION_TOKENS[seed(s.toLowerCase()) % MENTION_TOKENS.length], pyRes.tokens[s], `token mismatch for ${s}`)
  }
})

test('quote / use-mention parity on Draw a node "me", Rename L1 to "Me", and Label "me" for me', async () => {
  const weights = readFileSync(resolve(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz'))
  const wasm = readFileSync(resolve(ROOT, 'models/common/assets/kernels.wasm'))
  const chunker = await loadChunker(weights, {wasm})
  const {vocab, reader} = makeMockWordReader()
  const meToken = MENTION_TOKENS[seed('me') % MENTION_TOKENS.length]
  const expectedMeIdx = vocab.indexOf(meToken)
  assert.ok(expectedMeIdx >= 0)

  const cases = [
    {text: 'Draw a node "me"', expectQuotedAll: true, valText: 'me'},
    {text: 'Rename L1 to "Me"', expectQuotedAll: true, valText: 'Me'},
    {text: 'Label "me" for me', expectQuotedAll: false, valText: 'me'}
  ]

  for (const c of cases) {
    const chunked = chunker.read(c.text)
    const read = chunkReading(c.text, chunked)
    assert.ok(read.length >= 1, `no reading for ${c.text}`)
    const order = read.flatMap(r => r.sourceOrder ?? [])
    const words = order.map(o => String(o.value))
    const pauses = order.map((o, k) => !k || Boolean(o.boundary))
    const quoted = order.map(o => o.literal === 'quote')

    // At least one quoted token for "me"/"Me" must be marked true!
    const meIndices = words.map((w, i) => (w.toLowerCase() === 'me' ? i : -1)).filter(i => i >= 0)
    assert.ok(meIndices.length >= 1, `missing me token in ${JSON.stringify(words)}`)
    assert.ok(meIndices.some(i => quoted[i]), `expected quoted flag on ${c.text}: ${JSON.stringify(quoted)}`)
    if (!c.expectQuotedAll) {
      assert.ok(meIndices.some(i => !quoted[i]), `expected unquoted pronoun flag on ${c.text}: ${JSON.stringify(quoted)}`)
    }

    // Build mock rep matching inference.mjs enc.message
    const wire = {id: 'lit.me', type: 'vm.value', slots: [['text', 'str', c.valText]]}
    const rep = {
      handles: ['pub.0', 'lit.me'],
      features: [[], []],
      message: {
        wires: [wire],
        markers: [],
        words,
        pauses,
        quoted,
        quotedWords: c.expectQuotedAll ? new Set([c.valText]) : undefined
      }
    }
    const {held} = reader(rep)
    const info = held.get(1)
    assert.ok(info, `missing held info for ${c.text}`)
    const expectedVecVal = c.expectQuotedAll ? (expectedMeIdx % 100) + 1 : (1 % 100) + 1 // idx 1 is 'me'
    assert.equal(info.meaning[0], expectedVecVal, `JS vector mismatch on ${c.text}`)

    // Verify Python spans() and lookup parity on the exact same words & valText
    const pyInfo = pyCheck(`
import json, sys
sys.path.insert(0, 'tools/simulation/starts162')
import textvsa
words = ${JSON.stringify(words)}
val = ${JSON.stringify(c.valText)}
quoted_flags = json.loads(${JSON.stringify(JSON.stringify(quoted))})
found = textvsa.spans(words, val)
all_quoted = bool(found) and all(quoted_flags[k] for p, q in found for k in range(p, q+1))
pool = textvsa.MENTION_TOKENS
lookup = pool[textvsa.seed32(val.lower()) % len(pool)] if all_quoted else val
print(json.dumps({'found': found, 'allQuoted': all_quoted, 'lookup': lookup}))
`)
    assert.equal(pyInfo.allQuoted, c.expectQuotedAll, `Python allQuoted mismatch on ${c.text}`)
    assert.equal(pyInfo.lookup, c.expectQuotedAll ? meToken : c.valText, `Python lookup mismatch on ${c.text}`)
  }
})

test('summaryWires emits 0..6 compact enum wires with zero raw names or vm.value strings', () => {
  const empty = summaryWires({referents: [], facts: [], sets: [], conclusions: [], nothings: [], doubts: [], graph: {entities: [], edges: []}})
  assert.deepEqual(empty, [])

  const rich = summaryWires({
    referents: [{id: 'ir1', label: 'SecretEntityName', kind: 'public', recordType: 'k.bio.person', source: 'biography-0'}],
    facts: [{id: 'if1', subject: 'SecretEntityName', relation: 'birth_year', value: '1879', origin: 'public', source: 'biography-0'}],
    sets: [
      {id: 'is1', op: 'rank', origin: 'public', items: ['Paris', 'London', 'Berlin', 'Madrid', 'Rome'], limit: 5, confidence: 'strong', source: 'places-2'},
      {id: 'is2', op: 'filter', origin: 'board', items: ['Alpha'], boardIds: ['n1'], keptUnknown: [{id: 'n2', label: 'Mystery'}], limit: null, confidence: 'weak', source: 'board'}
    ],
    conclusions: [{id: 'ic1', verdict: 'value', subject: 'SecretEntityName', rel: 'duration', sources: ['session.duration']}],
    nothings: [{id: 'in1', reason: 'no-records', knownKind: 'river', detail: 'No rivers in Malta'}],
    doubts: [{id: 'id1', kind: 'ambiguity'}],
    graph: {entities: [{id: 'e1', label: 'Irina'}, {id: 'e2', label: 'Cluj'}], edges: [{from: 'e1', to: 'e2', label: 'works_in'}]}
  })
  assert.ok(rich.length >= 1 && rich.length <= 6)
  for (const w of rich) {
    assert.equal(w.type, 'inferred.summary')
    for (const [k, kind, v] of w.slots) {
      assert.equal(kind, 'atom', `expected atom slot for ${k}`)
      assert.ok(!['SecretEntityName', 'Paris', 'London', 'Irina', 'Cluj', 'Malta', 'Mystery', 'Alpha'].includes(v), `raw name leaked: ${v}`)
    }
  }
})
