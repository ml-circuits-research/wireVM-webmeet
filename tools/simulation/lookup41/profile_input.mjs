// Replay the later, training-only mirrored visitors on the full input4 graph.
// Earlier packs already have input4 arrays. Obtain their current values using
// the very same model encoder without rebuilding any utterance or reading.
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {openModel} from '../../../models/common/release.mjs'
import {inputValues} from '../../../models/common/encoder.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {serialize} from '../../../wireVMTools/common/wires.mjs'
import {policy} from '../arms.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {ask} from '../../interview/observations.mjs'
import {encoder} from '../../context/encode.mjs'

const lines = createInterface({input: process.stdin})
const emit = obj => console.log(JSON.stringify(obj))
const mode = process.argv[2]
if (mode === 'values') {
  for await (const line of lines) {
    const {inputs,bins} = JSON.parse(line)
    emit(inputs.map(s => inputValues(sentences(s), bins)))
  }
} else {
  assert.equal(mode,'tables')
  const {runtime} = await openModel('wireVSS',{weights:false, observer:'typed'})
  runtime.inputCondition = 'input4'
  const available = []
  const active = await policy(runtime,'frozen',available)
  const codec = encoder(active)
  async function replay(doc) {
    assert(doc.accepted && doc.split === 'train')
    available.splice(0,available.length,...doc.seed.map(id => policyConfig.bank.find(a => a.id === id)))
    const tool = active.interview
    const {world} = tool.execute(tool.initial,0,[],[ask])
    let state = {...start(initial([])), interview:world, interviewView:tool.snapshot(world)}
    const rows = []
    for (const turn of doc.turns) {
      const open = state.interviewView.questions.at(-1)
      assert.deepEqual(open,turn.open)
      const tx = request(active,state,sentences(turn.syntax))
      const {enc} = tx
      assert.equal(enc.context.condition,'input4')
      const targets = []
      for (const step of turn.steps) {
        targets.push(wireTarget(active.lib.config,enc,step.call))
        const from = tx.observations.length
        await tx.step(step.call)
        assert.deepEqual(tx.observations.slice(from).map(serialize),step.outputs)
      }
      targets.push(wireTarget(active.lib.config,enc,null))
      const result = await active.remember({...tx.finish(),observations:tx.observations,
        calls:turn.steps.map(t => t.call)})
      assert.equal(result.response,turn.response)
      state = result.session
      rows.push({enc,targets})
    }
    assert.equal(state.interview.toSOP(),doc.final.profile)
    return {...codec.encode(rows),currentValues:rows.map(r=>r.enc.currentValues)}
  }
  try {
    emit(codec.header)
    for await (const line of lines) {
      const item = JSON.parse(line)
      emit(item.seeds ? codec.atoms(item.seeds) : await replay(item))
    }
  } finally {
    await active.lib.close()
    await closeReader()
  }
}
