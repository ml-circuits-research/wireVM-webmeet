// syntacticChunker execution path: requests, vm.value candidates, placeholders and tool chunks without a syntax reader.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {chunkReading, messageReading} from '../../models/common/chunker-reading.mjs'
import {chunkCandidates, chunkProjector} from '../../wireVMTools/common/chunker-input.mjs'
import {groupsOf} from '../../wireVMTools/common/chunks.mjs'
import {perception, get} from '../../wireVMTools/common/wires.mjs'
import {placeholders} from '../../models/common/placeholders.mjs'
import {executions} from '../../models/common/editor-execution.mjs'
import {requestScope} from '../../wireVMTools/diagram/parameters/scope.mjs'

const baseConfig = {
  copyGroup: {type: 'syntax.nominal', head: 'head', parts: 'dependent'},
  sourceOrder: true, nominalSpans: true, adjacentValues: true, saidValues: true,
  literalParts: true, valueOrder: 'text', book: {issue: {}}
}

function sampleChunked() {
  const text = 'Delete the arrow from Mill to Kiln; paint "First Review" red.'
  const words = ['Delete', 'the', 'arrow', 'from', 'Mill', 'to', 'Kiln', 'paint', 'First', 'Review', 'red']
  const chunks = [
    {id: 'k1', text: 'Delete', kind: 'verb', request: 1, first: 0, last: 0, form: 'imperative'},
    {id: 'k2', text: 'the arrow', kind: 'nominal', request: 1, first: 1, last: 2, verb: 'k1', role: 'complement'},
    {id: 'k3', text: 'from', kind: 'marker', request: 1, first: 3, last: 3},
    {id: 'k4', text: 'Mill', kind: 'nominal', request: 1, first: 4, last: 4, verb: 'k2', marker: 'from'},
    {id: 'k5', text: 'to', kind: 'marker', request: 1, first: 5, last: 5},
    {id: 'k6', text: 'Kiln', kind: 'nominal', request: 1, first: 6, last: 6, verb: 'k2', marker: 'to'},
    {id: 'k7', text: 'paint', kind: 'verb', request: 2, first: 7, last: 7, form: 'imperative'},
    {id: 'k8', text: 'First Review', kind: 'nominal', request: 2, first: 8, last: 9, verb: 'k7', role: 'complement'},
    {id: 'k9', text: 'red', kind: 'modifier', request: 2, first: 10, last: 10, verb: 'k7'}
  ]
  return {text, chunked: {text, words, chunks}}
}

test('syntacticChunker execution setting is off by default', () => {
  assert.equal(executions[20].host.syntacticChunker, false)
})

test('chunkReading splits requests by chunk.request and preserves quoted literals and tool chunks', () => {
  const {text, chunked} = sampleChunked()
  const reading = chunkReading(text, chunked)
  assert.equal(reading.fromChunker, true)
  assert.equal(reading.length, 2)
  assert.equal(chunkProjector(reading).parts.length, 2)
  assert.deepEqual(reading[1].sourceOrder.map(p => [p.value, p.literal]), [['paint', undefined], ['First Review', 'quote'], ['red', undefined]])
  const g0 = groupsOf(reading[0])
  assert.equal(g0.find(g => g.value === 'Mill').marker, 'from')
  assert.equal(g0.find(g => g.value === 'from').ties.map(t => t.value).join(','), 'Mill')
  const scope = requestScope([reading[0]])
  assert.equal(scope.chunks[0].length, 6)
})

test('chunkCandidates offers single words, nominal/marker spans, verb+complement, adjacent and said values', () => {
  const {text, chunked} = sampleChunked()
  const reading = chunkReading(text, chunked)
  const c0 = chunkCandidates([reading[0]], baseConfig)
  for (const wanted of ['Delete', 'the arrow', 'arrow', 'Mill', 'Kiln', 'Delete the arrow', 'arrow from Mill to Kiln']) {
    assert.ok(c0.has(wanted), 'missing candidate: ' + wanted)
  }
  const c1 = chunkCandidates([reading[1]], baseConfig)
  for (const wanted of ['First Review', 'First', 'Review', 'red']) {
    assert.ok(c1.has(wanted), 'missing candidate: ' + wanted)
  }
})

test('perception with syntacticChunker enabled numbers nominal chunks as placeholders and keeps textVSA values', () => {
  const {text, chunked} = sampleChunked()
  const reading = chunkReading(text, chunked)
  const wires = perception({...baseConfig, syntacticChunker: true}, [reading[0]], 0)
  const vals = wires.filter(w => w.type === 'vm.value').map(w => get(w, 'text'))
  assert.ok(vals.includes('Mill') && vals.includes('Kiln') && vals.includes('Delete the arrow'))
  const names = placeholders(new Set(['delete', 'the', 'arrow', 'from', 'to']), new Set(['the', 'arrow']))
  names.scan(wires)
  assert.equal(names.write('Mill', 'vm.value', 'text'), 'P1')
  assert.equal(names.write('Kiln', 'vm.value', 'text'), 'P2')
  assert.equal(names.write('Delete', 'vm.value', 'text'), 'Delete')
})

test('with syntacticChunker off, perception on a standard reading is unchanged', () => {
  const row = [{id: 'x0', type: 'syntax.nominal', slots: [['head', 'str', 'Mill']]}]
  row.sourceOrder = [{value: 'Mill', first: 0, last: 0, wires: ['x0']}]
  const a = JSON.stringify(perception({...baseConfig, syntacticChunker: false}, [row], 0))
  const b = JSON.stringify(perception(baseConfig, [row], 0))
  assert.equal(a, b)
})

test('syntacticChunker WASM linear kernel matches JS output identically', async () => {
  const D = 8, NL = 1, NH = 2, FF = 8, NW = 4, NG = 3, WIDE = 64
  const shapes = [
    ['none', [3, WIDE], 'f32'], ['body.word.weight', [NW, D], 'i8'], ['body.shape.weight', [8, D], 'i8'],
    ['body.grams.weight', [20011, D], 'i8'], ['body.gb.weight', [NG, D], 'i8'], ['body.ga.weight', [NG, D], 'i8'],
    ['body.pos.weight', [256, D], 'i8'],
    ['body.enc.layers.0.self_attn.in_proj_weight', [3 * D, D], 'i8'], ['body.enc.layers.0.self_attn.in_proj_bias', [3 * D], 'f32'],
    ['body.enc.layers.0.self_attn.out_proj.weight', [D, D], 'i8'], ['body.enc.layers.0.self_attn.out_proj.bias', [D], 'f32'],
    ['body.enc.layers.0.linear1.weight', [FF, D], 'i8'], ['body.enc.layers.0.linear1.bias', [FF], 'f32'],
    ['body.enc.layers.0.linear2.weight', [D, FF], 'i8'], ['body.enc.layers.0.linear2.bias', [D], 'f32'],
    ['body.enc.layers.0.norm1.weight', [D], 'f32'], ['body.enc.layers.0.norm1.bias', [D], 'f32'],
    ['body.enc.layers.0.norm2.weight', [D], 'f32'], ['body.enc.layers.0.norm2.bias', [D], 'f32'],
    ['body.norm.weight', [D], 'f32'], ['body.norm.bias', [D], 'f32'],
    ['say.weight', [23, D], 'i8'], ['say.bias', [23], 'f32'],
    ['point.weight', [2 * WIDE * 3, D], 'i8'], ['point.bias', [2 * WIDE * 3], 'f32']
  ]
  const meta = [], chunks = []
  let off = 0, seed = 1
  const next = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed >>> 24) - 128 }
  for (const [name, shape, dt] of shapes) {
    if (off % 4) { chunks.push(new Uint8Array(4 - (off % 4))); off += 4 - (off % 4) }
    const rows = shape[0], cols = shape[1] ?? 1
    let buf
    if (dt === 'f32') {
      const a = new Float32Array(rows * cols)
      for (let i = 0; i < a.length; i++) a[i] = name.includes('norm') && name.endsWith('weight') ? 1 : next() * 0.005
      buf = new Uint8Array(a.buffer)
    } else {
      buf = new Uint8Array(rows * 4 + rows * cols)
      new Float32Array(buf.buffer, 0, rows).fill(0.01)
      const q = new Int8Array(buf.buffer, rows * 4, rows * cols)
      for (let i = 0; i < q.length; i++) q[i] = next()
    }
    meta.push({name, shape, dtype: dt, offset: off, bytes: buf.byteLength})
    chunks.push(buf); off += buf.byteLength
  }
  const hdr = new TextEncoder().encode(JSON.stringify({
    arch: 'syntactic-chunker', mode: 'i8', cfg: {d: D, layers: NL, heads: NH, ff: FF},
    words: ['<pad>', '<unk>', 'delete', 'kiln'], gaps: ['', '<unk>', '.'], tensors: meta
  }))
  const pad = (4 - (8 + hdr.byteLength) % 4) % 4
  const out = new Uint8Array(8 + hdr.byteLength + pad + off)
  out.set(new TextEncoder().encode('SC01'), 0)
  new DataView(out.buffer).setUint32(4, hdr.byteLength, true)
  out.set(hdr, 8)
  let p = 8 + hdr.byteLength + pad
  for (const c of chunks) { out.set(c, p); p += c.byteLength }
  const gz = gzipSync(out)
  const wasm = readFileSync(new URL('../../models/common/assets/kernels.wasm', import.meta.url))
  const jsCk = await loadChunker(gz)
  const wasmCk = await loadChunker(gz, {wasm})
  const a = jsCk.read('Delete Kiln.')
  const b = wasmCk.read('Delete Kiln.')
  assert.equal(a.wires, b.wires)
  assert.deepEqual(a.chunks, b.chunks)
})

test('messageReading keeps a short message whole and divides a long one only between sentences', () => {
  const chunkedOf = (text, cuts, verbs = {}) => {
    const spans = [...text.matchAll(/[\p{L}\p{N}]+/gu)].map(m => [m.index, m.index + m[0].length])
    let request = 1
    const chunks = spans.map(([a, b], i) => {
      const w = text.slice(a, b)
      const form = verbs[w]
      return {id: 'k' + (i + 1), text: w, kind: form ? 'verb' : 'nominal', ...(form ? {form} : {}), request: cuts.includes(i) ? ++request : request, first: i, last: i}
    })
    return {words: chunks.map(c => c.text), spans, chunks}
  }
  const short = 'Inbound Belt should be orange, and a diamond.'
  assert.equal(chunkReading(short, chunkedOf(short, [5])).length, 2)
  assert.equal(messageReading(short, chunkedOf(short, [5])).length, 1)
  const long = 'Add one two three four five six seven eight nine, and ten eleven. Then make Tray blue and link it to the big stand over there.'
  assert.deepEqual(messageReading(long, chunkedOf(long, [10, 13], {Add: 'imperative', make: 'imperative', link: 'imperative'})).map(r => r.sourceOrder[0].value), ['Add', 'Then'])
})
