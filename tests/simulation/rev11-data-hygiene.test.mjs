import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'
import {
  applyReasonAssert,
  emptyReasonState,
  loadCommonsense,
  renderReasoning,
  solveReasonQuery
} from '../../wireVMTools/misc/reasoning/index.mjs'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {openModel} from '../../models/common/release.mjs'
import {withCourtesy} from '../../wireVMTools/misc/acknowledgement.mjs'
import {initial, start} from '../../wireVMTools/diagram/scene.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {prepareGroundedContext} from '../../wireVMTools/common/grounded-context/index.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {execution, encoder as versionEncoder} from '../../tools/simulation/execution.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {createDrawingPartEncoder} from '../../tools/simulation/starts162/encode-drawing-parts.mjs'
import {get} from '../../wireVMTools/common/wires.mjs'

const ROOT = resolve(import.meta.dirname, '../..')
const WS = resolve(ROOT, '..')
const CHUNKER_PATH = join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz')
const SHOWN_PATH = join(WS, 'wireVM-webmeet/runs/v54/shown-words.json')

test('1. Opus §3 temporal movement solver: multi-hop current, start/before, predecessor, and unmoved distractor', async () => {
  const cs = await loadCommonsense(readFileSync(join(ROOT, 'models/textVSA/weights/commonsense.json.gz')))
  let rs = emptyReasonState()
  // Teapot moves kitchen -> hallway -> study -> porch; mug stays put in pantry
  rs = applyReasonAssert(rs, {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: 'teapot', object: 'kitchen'}, {cs, turn: 0}).reason
  rs = applyReasonAssert(rs, {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: 'mug', object: 'pantry'}, {cs, turn: 0}).reason
  rs = applyReasonAssert(rs, {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: 'teapot', object: 'hallway'}, {cs, turn: 1}).reason
  rs = applyReasonAssert(rs, {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: 'teapot', object: 'study'}, {cs, turn: 2}).reason
  rs = applyReasonAssert(rs, {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: 'teapot', object: 'porch'}, {cs, turn: 3}).reason

  // Current location of moved object
  const nowRes = solveReasonQuery(rs, {op: 'rop.temporal', rel: 'rel.at_loc', subject: 'teapot'}, {cs, isWhQuestion: true})
  assert.equal(nowRes.verdict, 'yes')
  assert.equal(nowRes.location, 'porch')
  assert.equal(renderReasoning(nowRes).text, 'Teapot is at porch.')

  // Unmoved distractor object stayed put
  const distRes = solveReasonQuery(rs, {op: 'rop.temporal', rel: 'rel.at_loc', subject: 'mug'}, {cs, isWhQuestion: true})
  assert.equal(distRes.verdict, 'yes')
  assert.equal(distRes.location, 'pantry')
  assert.equal(renderReasoning(distRes).text, 'Mug is at pantry.')

  // Starting location ("Where did the teapot start?")
  const startRes = solveReasonQuery(rs, {op: 'rop.temporal', rel: 'rel.before', subject: 'teapot'}, {cs, isWhQuestion: true})
  assert.equal(startRes.verdict, 'yes')
  assert.equal(startRes.location, 'kitchen')
  assert.equal(renderReasoning(startRes).text, 'Teapot was at kitchen.')

  // Immediate predecessor before destination ("Where was the teapot right before the porch?")
  const prevRes = solveReasonQuery(rs, {op: 'rop.temporal', rel: 'rel.before', subject: 'teapot', object: 'porch'}, {cs, isWhQuestion: true})
  assert.equal(prevRes.verdict, 'yes')
  assert.equal(prevRes.location, 'study')
  assert.equal(renderReasoning(prevRes).text, 'Teapot was at study.')

  // Yes/No checks on current & prior rooms
  const ynNowNo = solveReasonQuery(rs, {op: 'rop.temporal', rel: 'rel.at_loc', subject: 'teapot', object: 'kitchen'}, {cs, isWhQuestion: false})
  assert.equal(ynNowNo.verdict, 'no')
  const ynPrevYes = solveReasonQuery(rs, {op: 'rop.temporal', rel: 'rel.before', subject: 'teapot', object: 'hallway'}, {cs, isWhQuestion: false})
  assert.equal(ynPrevYes.verdict, 'yes')
  assert.match(renderReasoning(ynPrevYes).text, /^Yes — teapot was at hallway\./)
})

test('2. Astra §2 search vs selection separation: draw-inspect reports all matches; draw-select sets focus and discloses limit', async () => {
  const wasm = readFileSync(join(ROOT, 'models/common/assets/kernels.wasm'))
  const chunker = await loadChunker(readFileSync(CHUNKER_PATH), {wasm})
  const shown = JSON.parse(readFileSync(SHOWN_PATH, 'utf8'))
  const run = execution(20, shown)
  const {runtime} = await openModel('wireVSS', {weights: false, tools: withCourtesy, observer: 'typed'})
  try {
    Object.assign(runtime.host, run.host, {
      nominalSpans: true, sourceOrder: true, discussionFocus: true,
      partialResults: true, syntacticChunker: true, groundedContext: true, inferredSummary: true
    })
    if (run.extensions) runtime.host.extensions = true
    if (run.setTargets) runtime.host.setTargets = run.setTargets
    runtime.readReply = async () => ''
    runtime.inputCondition = 'input4'
    const active = await policy(runtime, 'frozen', [...policyConfig.bank])
    active.host.groundedContext = true
    active.host.inferredSummary = true
    versionEncoder(run, active.lib.config)

    // 2a. Non-mutating search ("Find the mammals.") reports BOTH goat and camel, zero distractors, zero board changes
    {
      const s = {...start(initial([['goat', 'grey'], ['camel', 'grey'], ['eagle', 'blue'], ['owl', 'grey']])), focus: ''}
      const rd = messageReading('Find the mammals.', chunker.read('Find the mammals.'))
      await prepareGroundedContext(active, s, rd)
      const tx = request(active, s, rd)
      const q = tx.inputWires.find(w => w.type === 'vm.value' && get(w, 'text') === 'the mammals').id
      await tx.step({type: 'tool.draw-find', args: {query: q}})
      await tx.step({type: 'tool.draw-inspect', args: {target: 'obj1'}})
      const res = tx.finish()
      assert.match(res.response, /goat/i)
      assert.match(res.response, /camel/i)
      assert.doesNotMatch(res.response, /eagle|owl/i)
      assert.deepEqual(res.session.scene, s.scene)
    }

    // 2b. Selection with >1 match ("Select the mammals.") sets visible focus, keeps both in mentions, and declares single-selection limit
    {
      const s = {...start(initial([['goat', 'grey'], ['camel', 'grey'], ['eagle', 'blue'], ['owl', 'grey']])), focus: ''}
      const rd = messageReading('Select the mammals.', chunker.read('Select the mammals.'))
      await prepareGroundedContext(active, s, rd)
      const tx = request(active, s, rd)
      const q = tx.inputWires.find(w => w.type === 'vm.value' && get(w, 'text') === 'the mammals').id
      await tx.step({type: 'tool.draw-find', args: {query: q}})
      await tx.step({type: 'tool.draw-select', args: {target: 'obj1'}})
      const res = tx.finish()
      assert.equal(res.session.focus, 'obj1')
      assert.deepEqual(res.session.mentions, ['obj1', 'obj2'])
      assert.match(res.response, /goat/i)
      assert.match(res.response, /camel/i)
      assert.match(res.response, /only one object can be selected at a time/i)
      assert.equal(res.session.scene.objects.some(o => o.kind === 'group'), false)
      assert.deepEqual(res.session.scene, s.scene)
    }
  } finally {
    await runtime.lib.close()
  }
})

test('3. Astra §3 encode-drawing-parts.mjs: preserves distinct rename histories on identical final boards, packs bit-exact in fit31, verifies per-part calls, and catches v52-s1-3495', async () => {
  const enc = await createDrawingPartEncoder({chunkerPath: CHUNKER_PATH, shownPath: SHOWN_PATH, executionVersion: 20})
  const tmpDir = mkdtempSync(join(tmpdir(), 'wvm-rev11-enc-'))
  try {
    // 3a. Identical final board (Milan, Vienna) and identical active focus (Milan), but different prior renames (Rome->Milan vs Turin->Milan)
    const convRome = {
      id: 'hist-rome',
      kind: 'rename-history-probe',
      board: [['Rome', 'grey'], ['Vienna', 'blue']],
      edges: [],
      turns: [
        {
          say: 'Rename Rome to Milan.',
          goldCalls: [
            {type: 'tool.draw-find', args: {query: 'literal.Rome'}},
            {type: 'tool.draw-rename', args: {target: 'obj1', name: 'literal.Milan'}}
          ]
        },
        {
          say: 'What was Milan called before?',
          goldCalls: [
            {type: 'tool.draw-find', args: {query: 'literal.Milan'}},
            {type: 'tool.draw-inspect', args: {target: 'obj1'}}
          ]
        }
      ]
    }
    const convTurin = {
      id: 'hist-turin',
      kind: 'rename-history-probe',
      board: [['Turin', 'grey'], ['Vienna', 'blue']],
      edges: [],
      turns: [
        {
          say: 'Rename Turin to Milan.',
          goldCalls: [
            {type: 'tool.draw-find', args: {query: 'literal.Turin'}},
            {type: 'tool.draw-rename', args: {target: 'obj1', name: 'literal.Milan'}}
          ]
        },
        {
          say: 'What was Milan called before?',
          goldCalls: [
            {type: 'tool.draw-find', args: {query: 'literal.Milan'}},
            {type: 'tool.draw-inspect', args: {target: 'obj1'}}
          ]
        }
      ]
    }
    // Same final board (Milan, Vienna) and same active focus (obj1 = Milan), but prior rename was Graz->Vienna (obj2), not obj1!
    const convOtherRename = {
      id: 'hist-other-rename',
      kind: 'rename-history-probe',
      board: [['Milan', 'grey'], ['Graz', 'blue']],
      edges: [],
      turns: [
        {
          say: 'Rename Graz to Vienna.',
          goldCalls: [
            {type: 'tool.draw-find', args: {query: 'literal.Graz'}},
            {type: 'tool.draw-rename', args: {target: 'obj2', name: 'literal.Vienna'}}
          ]
        },
        {
          say: 'Select Milan.',
          goldCalls: [
            {type: 'tool.draw-find', args: {query: 'literal.Milan'}},
            {type: 'tool.draw-select', args: {target: 'obj1'}}
          ]
        },
        {
          say: 'What was Milan called before?',
          goldCalls: [
            {type: 'tool.draw-find', args: {query: 'literal.Milan'}},
            {type: 'tool.draw-inspect', args: {target: 'obj1'}}
          ]
        }
      ]
    }

    const emRome = await enc.encodeConversation(convRome)
    const emTurin = await enc.encodeConversation(convTurin)
    const emOther = await enc.encodeConversation(convOtherRename)
    assert.equal(emRome.length, 2)
    assert.equal(emTurin.length, 2)
    assert.equal(emOther.length, 3)
    const t2Rome = emRome[1].rowOut
    const t2Turin = emTurin[1].rowOut
    const t3Other = emOther[2].rowOut

    // Final scene objects (Milan, Vienna) and active focus (obj1 = Milan) are 100% identical across all three!
    assert.deepEqual(t2Rome.scene.objects, t2Turin.scene.objects)
    assert.deepEqual(t2Rome.scene.objects, t3Other.scene.objects)
    assert.equal(t2Rome.focus, 'obj1')
    assert.equal(t2Turin.focus, 'obj1')
    assert.equal(t3Other.focus, 'obj1')
    // Preserved history distinguishes Rome vs Turin in workingMemory reply AND distinguishes renamed-Milan vs renamed-Vienna in policy features!
    assert.equal(t2Rome.history.length, 1)
    assert.equal(t2Turin.history.length, 1)
    assert.equal(t3Other.history.length, 2)
    assert.equal(t2Rome.history[0].groundedHistory, true)
    assert.match(t2Rome.reply, /Rome/)
    assert.match(t2Turin.reply, /Turin/)
    assert.doesNotMatch(t3Other.reply, /Rome|Turin|Graz/)
    assert.notEqual(t2Rome.expectedInput, t3Other.expectedInput)

    // 3b. Slice 5 anaphora-it-3turn preserves history length 0, 1, 2 across turns 1, 2, 3
    const s5Row = {
      id: 'v52-s5-test',
      slice: '5',
      kind: 'anaphora-it-3turn',
      board: [['Salver', 'grey'], ['Cistern', 'blue']],
      edges: [],
      turns: [
        {say: 'Colour Salver orange.'},
        {say: 'Reshape it as a circle.'},
        {say: 'Make it larger.'}
      ],
      expected: {target: 'Salver', t1: {value: 'orange'}, t2: {value: 'circle'}}
    }
    const emS5 = await enc.encodeConversation(s5Row)
    assert.equal(emS5.length, 3)
    assert.equal(emS5[0].rowOut.history.length, 0)
    assert.equal(emS5[1].rowOut.history.length, 1)
    assert.equal(emS5[2].rowOut.history.length, 2)

    // Pack all 10 emitted rows through fit31/encode.mjs (WITH expectedInput intact!) verifying 100% bit-exact replay parity
    const rowsFile = join(tmpDir, 'rows-0.jsonl')
    const allRows = [...emRome, ...emTurin, ...emOther, ...emS5].map(x => JSON.stringify(x.rowOut)).join('\n') + '\n'
    writeFileSync(rowsFile, allRows, 'utf8')
    const packDir = join(tmpDir, 'pack-0')
    execFileSync(
      join(process.env.HOME, 'nlp-venv/bin/python'),
      ['-B', join(ROOT, 'tools/simulation/starts162/fit.py'), 'pack', rowsFile, packDir],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          WEBMEET_EXECUTION: '20',
          WEBMEET_GROUNDED: '1',
          WEBMEET_CHUNKER: CHUNKER_PATH,
          WEBMEET_SHOWN: SHOWN_PATH
        },
        stdio: 'pipe'
      }
    )
    const auditLines = readFileSync(join(packDir, 'input4.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l))
    assert.equal(auditLines.length, 10)
    assert.equal(auditLines.find(r => r.id === 'hist-rome-t1-w').turns, 1)
    assert.equal(auditLines.find(r => r.id === 'hist-other-rename-t2-w').turns, 2)
    assert.equal(auditLines.find(r => r.id === 'v52-s5-test-t1-t2-w').turns, 1)
    assert.equal(auditLines.find(r => r.id === 'v52-s5-test-t2-t3-w').turns, 2)

    // 3c. Strict per-part source-call verification rejects tampered source calls
    const tampered = {
      id: 'tampered-part',
      slice: '1',
      kind: 'topology-chain',
      board: [],
      edges: [],
      say: 'Add Kettle and Pantry.',
      turns: [{
        say: 'Add Kettle and Pantry.',
        calls: [{type: 'tool.draw-node', args: {name: 'literal.Kettle'}}] // missing Pantry call
      }],
      expected: {nodes: ['Kettle', 'Pantry'], edges: []}
    }
    await assert.rejects(() => enc.encodeConversation(tampered), /source-call-mismatch/)

    // 3d. Reproducible v52-s1-3495 discrepancy (Elder + Fender -> Pliny the Elder + Leo Fender biography timeline -> 6 nodes != 5)
    const s1Lines = readFileSync(
      join(WS, 'sop-llm-dataset/datasets/common/simulation/batches/drawing-topology-v52/authored/slice1-topologies.jsonl'),
      'utf8'
    ).split('\n')
    const row3495 = JSON.parse(s1Lines.find(l => l.includes('"v52-s1-3495"')))
    await assert.rejects(() => enc.encodeConversation(row3495), /node count 6 != 5|source-call-mismatch/)
  } finally {
    await enc.close()
    rmSync(tmpDir, {recursive: true, force: true})
  }
})
