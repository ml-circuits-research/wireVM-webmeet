// syntacticChunker execution path: requests, vm.value candidates, placeholders and tool chunks without a syntax reader.
import test from 'node:test'
import assert from 'node:assert/strict'
import {chunkReading, chunkCandidates, chunkProjector} from '../../wireVMTools/common/chunker-input.mjs'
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
