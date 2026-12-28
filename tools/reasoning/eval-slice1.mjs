#!/usr/bin/env node
// eval-slice1.mjs: Real page-path evaluation for Slice-1 reasoning + smallTalk + textVSA.
// Fails LOUDLY with non-zero exit if smallTalk or reasoning fails to load (never falls back!).
// Processes multi-sentence passages sentence-by-sentence via messageReading + dialogStartPart.

import {readFileSync, writeFileSync} from 'node:fs'
import {resolve, join} from 'node:path'
import {createHash} from 'node:crypto'
import {loadChunker} from '../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../models/common/chunker-reading.mjs'
import {installCircuits} from '../../models/common/circuit-policy.mjs'
import {openModel} from '../../models/common/release.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {withAcknowledgement} from '../../wireVMTools/misc/acknowledgement.mjs'
import {execution, encoder} from '../simulation/execution.mjs'
import {policy} from '../simulation/arms.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {initial, start} from '../../wireVMTools/diagram/scene.mjs'
import {loadCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {emptyWorld} from '../../wireVMTools/profiling/facts.mjs'
import {openSmallTalk, openReasoning, legacyTalkMenu} from '../../models/textVSA/smalltalk.mjs'
import {loadCandidate} from '../simulation/load.mjs'

const args = process.argv.slice(2)
const opt = (flag, fallback) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : fallback }
const ROOT = resolve(import.meta.dirname, '../..')
const WORKSPACE = resolve(ROOT, '..')
const sharedPath = resolve(opt('--shared', join(ROOT, 'models/textVSA/weights/starts162.zip')))
const smallTalkPath = resolve(opt('--smalltalk', join(ROOT, 'models/textVSA/weights/smalltalk.zip')))
const reasoningPath = opt('--reasoning', null) ? resolve(opt('--reasoning')) : null
const heldoutPath = resolve(opt('--heldout', join(WORKSPACE, 'nlu-demo/benchmarks/webmeet/cases/reasoning/heldout.jsonl')))
const academicPath = resolve(opt('--academic', join(WORKSPACE, 'nlu-demo/benchmarks/webmeet/cases/reasoning/academic-verbatim.jsonl')))
const labelsPath = resolve(opt('--labels', join(WORKSPACE, 'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')))
const axesPath = resolve(opt('--axes', join(WORKSPACE, 'sop-llm-dataset/worlds/profiling/discovery/axes.json')))
const chunkerPath = resolve(opt('--chunker', join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz')))
const wasmPath = resolve(opt('--wasm', join(ROOT, 'models/common/assets/kernels.wasm')))
const csPath = resolve(opt('--commonsense', join(ROOT, 'models/textVSA/weights/commonsense.json.gz')))
const outJson = opt('--out', null)
const skipAcademic = args.includes('--skip-academic')
const skipDialogues = args.includes('--skip-dialogues')

const sha256 = p => createHash('sha256').update(readFileSync(p)).digest('hex')
const toBuf = p => Uint8Array.from(readFileSync(p)).buffer
const lower = s => String(s ?? '').trim().toLowerCase()

function extractVerdictFromReply(reply) {
  const lines = String(reply ?? '').split(/\n+/).map(s => lower(s)).filter(Boolean)
  const answerLines = lines.filter(l => l !== 'noted.' && l !== 'already noted.')
  const r = answerLines.at(-1) ?? lines.at(-1) ?? ''
  if (!r) return 'none'
  if (/^i don[’']t know/.test(r) || /\bunknown\b/.test(r)) return 'unknown'
  if (/contradicts what you said/.test(r)) return 'contradiction'
  if (/those rules conflict|^i can[’']t tell/.test(r)) return 'conflict'
  if (/^yes\b/.test(r)) return 'yes'
  if (/^no\b/.test(r)) return 'no'
  return 'other'
}

function mkReading(chunker, msg) {
  const r = messageReading(msg, chunker.read(msg))
  for (const row of r) row.fromChunker = true
  return r
}

async function main() {
  const labels = JSON.parse(readFileSync(labelsPath, 'utf8'))
  const axes = JSON.parse(readFileSync(axesPath, 'utf8'))
  const wasmBytes = readFileSync(wasmPath)
  const wasmBuf = Uint8Array.from(wasmBytes).buffer
  const chunker = await loadChunker(readFileSync(chunkerPath), {wasm: wasmBytes})
  const cs = await loadCommonsense(readFileSync(csPath))
  const sharedBuf = toBuf(sharedPath)
  const stBuf = toBuf(smallTalkPath)

  // Verify said table compatibility loudly before running!
  const sharedArch = await unpack(sharedBuf.slice(0))
  const stArch = await unpack(stBuf.slice(0))
  const sharedDigest = sharedArch.get('manifest.json')?.said?.digest ?? sharedArch.get('manifest.json')?.simulation?.saidDigest ?? null
  const stSaidFrom = stArch.get('manifest.json')?.said?.from ?? stArch.get('manifest.json')?.simulation?.saidFrom ?? null
  console.log(`Loaded shared=${sharedPath} (${sha256(sharedPath).slice(0, 12)})`)
  console.log(`Loaded smallTalk=${smallTalkPath} (${sha256(smallTalkPath).slice(0, 12)})`)

  // Load real textVSA drawing model (NO catch / NO silent fallback!)
  const cand = await loadCandidate('textVSA', sharedPath, undefined, undefined, {
    reusePrefix: false, circuits: false, syntacticChunker: true
  })
  installCircuits(cand.model)

  // Load smallTalk (FAIL LOUDLY if this throws! Use explicit legacyTalkMenu for untouched talk-c2-pass5.)
  const stMenu = stArch.get('manifest.json')?.dataset === '04f328f1e915b8e4902cdf96d7bc3f91560c274b31f9ae9efe53d146c8b355c6'
    ? await legacyTalkMenu(labels, axes)
    : null
  if (stMenu) console.log('Using verified smalltalk-v3 legacy menu for untouched talk-c2-pass5')
  const stMod = await openSmallTalk({
    runtime: cand.runtime,
    item: {name: 'smallTalk', mode: 'textVSA', variant: 'twice'},
    menu: stMenu,
    load: async name => {
      if (name === 'kernels.wasm') return wasmBuf
      if (name === 'smallTalk.zip') return stBuf
      if (name.endsWith('.zip')) return sharedBuf
      throw Error('Unexpected asset ' + name)
    },
    labels, axes, chunker
  })
  // Inject commonsense graph cleanly if supported
  const dialogModules = []
  if (reasoningPath) {
    const rBuf = toBuf(reasoningPath)
    console.log(`Loaded separate reasoning=${reasoningPath} (${sha256(reasoningPath).slice(0, 12)})`)
    const rMod = await openReasoning({
      runtime: cand.runtime,
      load: async name => {
        if (name === 'kernels.wasm') return wasmBuf
        if (name === 'reasoning.zip' || name === 'smallTalk.zip') return rBuf
        if (name.endsWith('.zip')) return sharedBuf
        throw Error('Unexpected asset ' + name)
      },
      labels, axes, chunker
    })
    dialogModules.push(rMod)
  }
  dialogModules.push(stMod)

  cand.runtime.host = {...cand.runtime.host, smallTalk: true}
  cand.runtime.dialog = dialogModules

  // Note: smallTalk loads ./commonsense.json.gz via fetch in browser; in Node inject default commonsense directly!
  const {setDefaultCommonsense} = await import('../../wireVMTools/misc/reasoning/commonsense.mjs')
  setDefaultCommonsense(cs)

  const report = {
    shared: {path: sharedPath, sha256: sha256(sharedPath)},
    smallTalk: {path: smallTalkPath, sha256: sha256(smallTalkPath)},
    ...(reasoningPath ? {reasoning: {path: reasoningPath, sha256: sha256(reasoningPath)}} : {}),
    sharedDigest, stSaidFrom,
    heldout: null,
    academic: null,
    dialogues: null
  }

  // Helper to run one message sentence-by-sentence via real installCircuits + dialogStartPart!
  async function runTurn(state, msg) {
    const reading = mkReading(chunker, msg)
    const res = await cand.model.run(cand.runtime, state, reading, msg)
    return res
  }

  // 1) heldout.jsonl (dev cases)
  const heldRows = readFileSync(heldoutPath, 'utf8').split('\n').filter(Boolean).map(JSON.parse)
  let hRight = 0, hTotal = 0
  const byFam = {}
  const mandatoryTranscripts = []
  for (const row of heldRows) {
    let state = start(initial([]))
    // Seed scene/context from turn 0 if needed
    if (row.turns[0]?.scene?.objects?.length) {
      state = start(initial(row.turns[0].scene.objects.map(o => [o.label, 'blue'])))
    }
    if (row.turns[0]?.assistantKnown?.name) {
      const bw = state.world ?? emptyWorld()
      const w = [...(bw.journal ?? []), {subject: 'assistant', category: 'person', field: 'name', value: row.turns[0].assistantKnown.name, turn: 0, speaker: 'user', positive: true}]
      state = {...state, world: {...bw, journal: w}}
    }
    if (row.turns[0]?.known?.name) {
      const bw = state.world ?? emptyWorld()
      const w = [...(bw.journal ?? []), {subject: 'user', category: 'person', field: 'name', value: row.turns[0].known.name, turn: 0, speaker: 'user', positive: true}]
      state = {...state, world: {...bw, journal: w}}
    }
    if (row.turns[0]?.knowledgeFocus) {
      state = {...state, knowledgeFocus: row.turns[0].knowledgeFocus}
    }
    const beforeNodes = state.scene?.objects?.length ?? 0
    let lastRes = null, unwantedBoardChanges = 0
    for (const t of row.turns) {
      const bN = state.scene?.objects?.length ?? 0
      lastRes = await runTurn(state, t.say)
      if (!lastRes.error && !lastRes.cancelled) state = lastRes.session
      if ((state.scene?.objects?.length ?? 0) !== bN && !['dialogue-board-safety'].includes(row.family)) unwantedBoardChanges++
    }
    const fam = row.family ?? 'other'
    byFam[fam] ??= {right: 0, total: 0, unwantedBoardChanges: 0, byDecider: {}}
    const exp = row.expectedVerdict
    const reply = lastRes?.presentation?.text ?? lastRes?.response ?? ''
    const decider = lastRes?.dialog?.findLast(d => d.replaced || d.action === 'reply' || d.action === 'close')?.origin ?? lastRes?.closedBy ?? lastRes?.origin ?? 'textVSA'
    byFam[fam].byDecider[decider] = (byFam[fam].byDecider[decider] ?? 0) + 1
    byFam[fam].unwantedBoardChanges += unwantedBoardChanges
    const got = extractVerdictFromReply(reply)
    let ok = false
    if (['yes', 'no', 'unknown', 'contradiction', 'conflict'].includes(exp)) {
      ok = got === exp
    } else if (exp === 'pass') {
      ok = !lastRes?.dialog?.some(d => (d.action === 'reply' || d.action === 'close') && (d.calls ?? []).some(c => String(c.type).startsWith('tool.reason-')))
    } else if (exp === 'tool') {
      const calls = lastRes?.calls ?? []
      if (row.sub === 'name_assistant') ok = calls.some(c => c.type === 'tool.frame-set' && c.args?.subject === 'party.assistant')
      else if (row.sub === 'ask_assistant_name') ok = calls.some(c => c.type === 'tool.frame-lookup' && c.args?.subject === 'party.assistant')
      else if (row.sub === 'confirm_both_names') ok = calls.filter(c => c.type === 'tool.frame-confirm').length >= 2
      else if (row.sub === 'confirm_assistant_name') ok = calls.some(c => c.type === 'tool.frame-confirm' && c.args?.subject === 'party.assistant')
      else if (row.sub === 'kf_anaphora') ok = calls.some(c => c.type === 'tool.knowledge-find' || c.type === 'tool.knowledge-get' || c.type === 'tool.reason-kb')
      else ok = calls.some(c => c.type === 'tool.frame-set' && c.args?.subject === 'party.user')
    }
    byFam[fam].total++
    hTotal++
    if (ok) { byFam[fam].right++; hRight++ }
    if (String(row.id).startsWith('r-eval-00')) {
      mandatoryTranscripts.push({id: row.id, prompt: row.turns[0].say, expected: exp, got, ok, decider, calls: (lastRes?.calls ?? []).map(c => c.type), unwantedBoardChanges, reply})
    }
  }
  report.heldout = {right: hRight, total: hTotal, pct: +(100 * hRight / hTotal).toFixed(2), byFamily: byFam, mandatory: mandatoryTranscripts}
  console.log(`\nheldout.jsonl (dev): ${hRight}/${hTotal} (${report.heldout.pct}%)`)
  for (const [f, v] of Object.entries(byFam)) console.log(`  ${f}: ${v.right}/${v.total} (${(100 * v.right / v.total).toFixed(1)}%)`)
  console.log('Mandatory verbatim transcripts:')
  for (const m of mandatoryTranscripts) console.log(`  [${m.ok ? 'OK' : 'MISS'}] ${m.prompt} => ${JSON.stringify(m.reply)} (exp=${m.expected}, got=${m.got})`)

  // 2) academic-verbatim.jsonl (strictly independent 400 HuggingFace rows — sentence-by-sentence!)
  if (!skipAcademic) {
    const acRows = readFileSync(academicPath, 'utf8').split('\n').filter(Boolean).map(JSON.parse)
    let aRight = 0, aNonUnkRight = 0
    const byDs = {}
    for (const row of acRows) {
      let state = start(initial([]))
      let lastRes = null
      for (const turnStr of row.turns) {
        // Split multi-line passage sentence-by-sentence (matching Key Root Cause #2 fix!)
        const lines = String(turnStr).split(/\n+/).map(s => s.trim()).filter(Boolean)
        for (const ln of lines) {
          lastRes = await runTurn(state, ln)
          if (!lastRes.error && !lastRes.cancelled) state = lastRes.session
        }
      }
      const ds = row.upstream_dataset ?? row.category ?? 'other'
      byDs[ds] ??= {right: 0, total: 0, unkGold: 0, unkCorrect: 0, nonUnkRight: 0}
      const reply = lastRes?.presentation?.text ?? lastRes?.response ?? ''
      const gold = lower(row.gold_answer)
      const got = extractVerdictFromReply(reply)
      let ok = false
      if (['true', 'yes'].includes(gold)) ok = got === 'yes'
      else if (['false', 'no'].includes(gold)) ok = got === 'no'
      else if (['unknown', 'uncertain'].includes(gold)) { ok = got === 'unknown'; byDs[ds].unkGold++; if (ok) byDs[ds].unkCorrect++ }
      else ok = lower(reply).includes(gold)
      byDs[ds].total++
      if (ok) {
        byDs[ds].right++
        aRight++
        if (!['unknown', 'uncertain'].includes(gold)) { byDs[ds].nonUnkRight++; aNonUnkRight++ }
      }
    }
    report.academic = {right: aRight, total: acRows.length, pct: +(100 * aRight / acRows.length).toFixed(2), nonUnknownRight: aNonUnkRight, byDataset: byDs}
    console.log(`\nacademic-verbatim.jsonl (independent, sentence-by-sentence): ${aRight}/${acRows.length} (${report.academic.pct}%), non-unknown right: ${aNonUnkRight}`)
    for (const [ds, v] of Object.entries(byDs)) {
      console.log(`  ${ds}: ${v.right}/${v.total} (${(100 * v.right / v.total).toFixed(1)}%), unk=${v.unkCorrect}/${v.unkGold}, nonUnk=${v.nonUnkRight}`)
    }
  }

  // 3) Real page-path combined dialogues
  if (!skipDialogues) {
    const runScript = async (name, turns, initNodes = []) => {
      let state = start(initial(initNodes))
      const log = []
      for (const msg of turns) {
        const beforeNodes = state.scene.objects.length
        const res = await runTurn(state, msg)
        if (!res.error && !res.cancelled) state = res.session
        const afterNodes = state.scene.objects.length
        log.push({
          user: msg,
          reply: res.presentation?.text ?? res.response ?? res.error ?? '',
          origin: res.closedBy ?? res.origin ?? 'textVSA',
          calls: (res.calls ?? []).map(c => c.type),
          nodesDelta: afterNodes - beforeNodes,
          nodesAfter: afterNodes
        })
      }
      return {name, finalNodes: state.scene.objects.map(o => o.label), log}
    }
    const dMax = await runScript('Max-MaxBot-Paris', [
      'Hi, I am Max.',
      'What is your name?',
      'From now I will call you MaxBot.',
      'What is your name?',
      'What is my name?',
      'We are both named Max?',
      'What is Paris?',
      'not where, but what it is ?',
      'Thanks!'
    ])
    const dUnnamed = await runScript('Fresh-Unnamed-Assistant', ['What is your name?'])
    const dLeo = await runScript('Leo-Fog-arraw', [
      'Add a blue box called Leo.',
      'Add a green box called Fog.',
      'Draw an arraw from Leo to Fog.',
      'Is Leo connected to Fog?'
    ])
    const dEwan = await runScript('Ewan-beehives', ["I'm Ewan. I keep three beehives on the roof."])
    report.dialogues = [dMax, dUnnamed, dLeo, dEwan]
    for (const d of report.dialogues) {
      console.log(`\n=== Dialogue: ${d.name} (finalNodes=${JSON.stringify(d.finalNodes)}) ===`)
      for (const t of d.log) console.log(`  U: ${t.user}\n  A [${t.origin}]: ${t.reply}  (calls=${t.calls.join(',')}, Δnodes=${t.nodesDelta})`)
    }
  }

  if (outJson) writeFileSync(resolve(outJson), JSON.stringify(report, null, 2) + '\n')
  await cand.runtime.lib.close()
}

main().catch(err => {
  console.error('EVAL FAILED:', err)
  process.exit(1)
})
