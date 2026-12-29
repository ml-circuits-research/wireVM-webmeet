#!/usr/bin/env node
// eval-s3.mjs: Delegated page-path evaluation for reason-s3 + smalltalk-s3 (or baseline smalltalk.zip).
// Runs dialogReply sequentially across parts (matching Owner 14:59 textVSA-first delegation contract).
// STRICTLY NEVER touches nlu-demo/benchmarks/webmeet/cases/context/independent/.
// Fails loudly on load errors (never silently falls back!).

import {readFileSync, writeFileSync, existsSync} from 'node:fs'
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
import {loadCandidate} from '../simulation/load.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {initial, start} from '../../wireVMTools/diagram/scene.mjs'
import {emptyWorld, view as worldView} from '../../wireVMTools/profiling/facts.mjs'
import {dialogReply} from '../../wireVMTools/common/dialog.mjs'
import {loadCommonsense, setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {openSmallTalk, openReasoning, resolveTalkMenu, defaultThresholds, defaultReasonSure} from '../../models/textVSA/smalltalk.mjs'
import {get} from '../../wireVMTools/common/wires.mjs'

const args = process.argv.slice(2)
const opt = (flag, fallback) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : fallback }
const ROOT = resolve(import.meta.dirname, '../..')
const WORKSPACE = resolve(ROOT, '..')
const sharedPath = resolve(opt('--shared', join(ROOT, 'models/textVSA/weights/starts162.zip')))
const smallTalkPath = resolve(opt('--smalltalk', join(ROOT, 'models/textVSA/weights/smalltalk.zip')))
const reasoningPath = resolve(opt('--reasoning', join(ROOT, 'runs/v45/fits/reason-s3-pass6.zip')))
const labelsPath = resolve(opt('--labels', join(WORKSPACE, 'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')))
const axesPath = resolve(opt('--axes', join(WORKSPACE, 'sop-llm-dataset/worlds/profiling/discovery/axes.json')))
const chunkerPath = resolve(opt('--chunker', join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz')))
const wasmPath = resolve(opt('--wasm', join(ROOT, 'models/common/assets/kernels.wasm')))
const csPath = resolve(opt('--commonsense', join(ROOT, 'models/textVSA/weights/commonsense.json.gz')))
const demosPath = resolve(opt('--demos', join(WORKSPACE, 'nlu-demo/docs/demos.json')))
const outJson = opt('--out', null)
const reasonSure = Number(opt('--reason-sure', String(defaultReasonSure)))
const fullPage = args.includes('--full-page')
const only = opt('--only', 'all').split(',')
const want = name => only.includes('all') || only.includes(name)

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

// Deterministic sample values for knowledge163 {X}/{XS} placeholders (same categories as facts.mjs).
const KB_SAMPLES = {
  city: ['Paris', 'Berlin', 'Tokyo', 'Rome', 'Madrid', 'Lisbon'],
  country: ['France', 'Germany', 'Japan', 'Italy', 'Spain', 'Portugal'],
  capital: ['Paris', 'Berlin', 'Tokyo', 'Rome', 'Madrid', 'Lisbon'],
  animal: ['lion', 'horse', 'frog', 'elephant', 'penguin', 'spider']
}
const KB_STRICT_FIELD = {
  capital: {field: 'kb.capital', direction: 'direction.out'},
  'capital-of': {field: 'kb.capital', direction: 'direction.in'},
  country: {field: 'kb.country', direction: 'direction.out'},
  population: {field: 'kb.population', direction: 'direction.value'},
  legs: {field: 'kb.legs', direction: 'direction.value'},
  eats: {field: 'kb.eats', direction: 'direction.out'},
  habitat: {field: 'kb.habitat', direction: 'direction.value'},
  sound: {field: 'kb.sound', direction: 'direction.value'},
  baby: {field: 'kb.baby', direction: 'direction.value'},
  next: {field: 'kb.next', direction: 'direction.out'}
}
const KB_EXPECTED = {
  capital: {France: 'paris', Germany: 'berlin', Japan: 'tokyo', Italy: 'rome', Spain: 'madrid', Portugal: 'lisbon'},
  'capital-of': {Paris: 'france', Berlin: 'germany', Tokyo: 'japan', Rome: 'italy', Madrid: 'spain', Lisbon: 'portugal'},
  country: {Paris: 'france', Berlin: 'germany', Tokyo: 'japan', Rome: 'italy', Madrid: 'spain', Lisbon: 'portugal'},
  legs: {lion: '4', horse: '4', frog: '4', elephant: '4', penguin: '2', spider: '8'},
  population: {France: /\d{6,}|million/, Germany: /\d{6,}|million/, Japan: /\d{6,}|million/, Italy: /\d{6,}|million/, Spain: /\d{6,}|million/, Portugal: /\d{6,}|million/}
}

function mkReading(chunker, msg) {
  const r = messageReading(msg, chunker.read(msg))
  for (const row of r) row.fromChunker = true
  return r
}

async function openAll() {
  const labels = JSON.parse(readFileSync(labelsPath, 'utf8'))
  const axes = JSON.parse(readFileSync(axesPath, 'utf8'))
  const wasmBytes = readFileSync(wasmPath)
  const wasmBuf = Uint8Array.from(wasmBytes).buffer
  const chunker = await loadChunker(readFileSync(chunkerPath), {wasm: wasmBytes})
  const cs = await loadCommonsense(readFileSync(csPath))
  setDefaultCommonsense(cs)

  const sharedBuf = toBuf(sharedPath)
  const stBuf = toBuf(smallTalkPath)
  const rBuf = toBuf(reasoningPath)
  const sharedArch = await unpack(sharedBuf.slice(0))
  const stArch = await unpack(stBuf.slice(0))
  const shown = sharedArch.get('manifest.json').simulation.shown

  const {runtime} = await openModel('wireVSS', {weights: false, tools: withAcknowledgement, observer: 'typed'})
  const run = execution(20, shown)
  Object.assign(runtime.host, {
    sourceOrder: true, nominalSpans: true, composeKnowledge: true, syntacticChunker: true, smallTalk: true
  }, run.host, {extensions: true, setTargets: run.setTargets})
  const active = await policy(runtime, 'frozen', [...policyConfig.bank])
  encoder(run, active.lib.config)

  const stMenu = await resolveTalkMenu(labels, axes, stArch.get('manifest.json')?.dataset)
  const stMod = await openSmallTalk({
    runtime: active,
    item: {name: 'smallTalk', mode: 'textVSA', variant: 'twice'},
    menu: stMenu,
    hideReasonState: true,
    load: async name => {
      if (name === 'kernels.wasm') return wasmBuf
      if (name === 'smallTalk.zip') return stBuf
      if (name.endsWith('.zip')) return sharedBuf
      throw Error('Unexpected asset ' + name)
    },
    labels, axes, chunker
  })
  const rArch = await unpack(rBuf.slice(0))
  const rMenu = await resolveTalkMenu(labels, axes, rArch.get('manifest.json')?.dataset)
  const rMod = await openReasoning({
    runtime: active,
    sure: reasonSure,
    menu: rMenu,
    load: async name => {
      if (name === 'kernels.wasm') return wasmBuf
      if (name === 'reasoning.zip' || name === 'smallTalk.zip') return rBuf
      if (name.endsWith('.zip')) return sharedBuf
      throw Error('Unexpected asset ' + name)
    },
    labels, axes, chunker
  })
  const rt = {...active, dialog: [rMod, stMod]}
  let fullPageRunner = null
  if (fullPage) {
    const cand = await loadCandidate('textVSA', sharedPath, undefined, undefined, {
      reusePrefix: false, circuits: false, syntacticChunker: true
    })
    installCircuits(cand.model)
    const fpSt = await openSmallTalk({
      runtime: cand.runtime, menu: stMenu, hideReasonState: true,
      load: async n => n === 'kernels.wasm' ? wasmBuf : n.endsWith('smallTalk.zip') ? stBuf : sharedBuf,
      labels, axes, chunker
    })
    const fpR = await openReasoning({
      runtime: cand.runtime, sure: reasonSure, menu: rMenu,
      load: async n => n === 'kernels.wasm' ? wasmBuf : n.endsWith('reasoning.zip') || n.endsWith('smallTalk.zip') ? rBuf : sharedBuf,
      labels, axes, chunker
    })
    cand.runtime.host = {...cand.runtime.host, smallTalk: true}
    cand.runtime.dialog = [fpR, fpSt]
    fullPageRunner = cand
  }
  return {rt, rMod, stMod, chunker, runtime, labels, fullPageRunner}
}

// Simulate Owner 14:59 delegation unless --full-page is passed (which runs real textVSA -> Reasoning -> smallTalk!).
async function delegateTurn(rt, state, chunker, msg, fullPageRunner = null) {
  const rd = mkReading(chunker, msg)
  if (fullPageRunner) {
    return await fullPageRunner.model.run(fullPageRunner.runtime, state, rd, msg)
  }
  const circuits = rd.length > 1 ? rd.map(() => ({calls: [], receipts: [], observations: [], changed: false, response: 'Noted.'})) : undefined
  const base = {
    session: {...state, index: (state?.index ?? 0) + 2},
    calls: [], receipts: [], observations: [], changed: false, response: 'Noted.',
    ...(circuits ? {circuits, partReadings: rd.map(r => [r])} : {})
  }
  return await dialogReply(rt, state, rd, base, {calls: [], receipts: [], observations: [], events: []}, 'Noted.')
}

async function evalReasoningFile(rt, chunker, filePath, isAcademic = false, fullPageRunner = null) {
  const rows = readFileSync(filePath, 'utf8').split('\n').filter(Boolean).map(JSON.parse)
  let right = 0, nonUnkRight = 0
  const byCat = {}, mandatory = []
  for (const row of rows) {
    let state = start(initial([]))
    if (!isAcademic) {
      if (row.turns[0]?.scene?.objects?.length) {
        state = start(initial(row.turns[0].scene.objects.map(o => [o.label, 'blue'])))
      }
      if (row.turns[0]?.assistantKnown?.name) {
        const bw = state.world ?? emptyWorld()
        state = {...state, world: {...bw, journal: [...(bw.journal ?? []), {subject: 'assistant', category: 'person', field: 'name', value: row.turns[0].assistantKnown.name, turn: 0, speaker: 'user', positive: true}]}}
      }
      if (row.turns[0]?.known?.name) {
        const bw = state.world ?? emptyWorld()
        state = {...state, world: {...bw, journal: [...(bw.journal ?? []), {subject: 'user', category: 'person', field: 'name', value: row.turns[0].known.name, turn: 0, speaker: 'user', positive: true}]}}
      }
      if (row.turns[0]?.knowledgeFocus) state = {...state, knowledgeFocus: row.turns[0].knowledgeFocus}
    }
    let lastRes = null
    const allCalls = []
    const rejectedAsserts = []
    for (const t of row.turns) {
      const text = typeof t === 'string' ? t : String(t.say ?? t.text ?? '')
      const lines = (isAcademic || row.expected_verdict !== undefined) ? text.split(/\n+/).map(s => s.trim()).filter(Boolean) : [text]
      for (const ln of lines) {
        lastRes = await delegateTurn(rt, state, chunker, ln, fullPageRunner)
        if (!lastRes.error && !lastRes.cancelled) state = lastRes.session
        const callsNow = lastRes.calls ?? []
        allCalls.push(...callsNow)
        for (const c of callsNow) {
          if (c?.type === 'tool.reason-assert' && c.rejected) rejectedAsserts.push(c.rejected)
        }
      }
    }
    const cat = isAcademic ? (row.upstream_dataset ?? row.category ?? 'other') : (row.family ?? row.category ?? 'other')
    byCat[cat] ??= {right: 0, total: 0, unkGold: 0, unkCorrect: 0, nonUnkRight: 0}
    const reply = lastRes?.presentation?.text ?? lastRes?.response ?? ''
    const got = extractVerdictFromReply(reply)
    let ok = false
    if (isAcademic) {
      const gold = lower(row.gold_answer)
      if (!gold) throw Error('Missing gold_answer in academic row ' + row.id)
      if (['true', 'yes'].includes(gold)) ok = got === 'yes'
      else if (['false', 'no'].includes(gold)) ok = got === 'no'
      else if (['unknown', 'uncertain'].includes(gold)) { ok = got === 'unknown'; byCat[cat].unkGold++; if (ok) byCat[cat].unkCorrect++ }
      else ok = lower(reply).includes(gold)
      if (ok && !['unknown', 'uncertain'].includes(gold)) { byCat[cat].nonUnkRight++; nonUnkRight++ }
    } else if (row.expected_verdict !== undefined) {
      // external-public.jsonl schema: expected_verdict + expected_contains[]
      const exp = lower(row.expected_verdict)
      const contains = Array.isArray(row.expected_contains) ? row.expected_contains.map(lower).filter(Boolean) : []
      if (!exp && !contains.length) throw Error('Missing expected_verdict/expected_contains in ' + row.id)
      if (['yes', 'no', 'unknown', 'contradiction', 'conflict'].includes(exp)) {
        ok = got === exp
        if (exp === 'unknown') { byCat[cat].unkGold++; if (ok) byCat[cat].unkCorrect++ }
      } else if (['forbidden', 'permitted', 'obligated'].includes(exp)) {
        ok = lower(reply).includes(exp) || (contains.length > 0 && contains.some(c => lower(reply).includes(c)))
      } else if (contains.length > 0) {
        ok = contains.some(c => lower(reply).includes(c))
      } else {
        ok = lower(reply).includes(exp)
      }
      if (ok && exp !== 'unknown') { byCat[cat].nonUnkRight++; nonUnkRight++ }
    } else {
      const exp = row.expectedVerdict
      if (!exp) throw Error('Missing expectedVerdict in ' + row.id)
      if (['yes', 'no', 'unknown', 'contradiction', 'conflict'].includes(exp)) {
        ok = got === exp
        if (ok && (exp === 'yes' || exp === 'no') && rejectedAsserts.length > 0 && row.turns?.length === 1) {
          // Track honest proof provenance separately without altering verdict extraction.
          byCat[cat].rejectedAssertCount = (byCat[cat].rejectedAssertCount ?? 0) + rejectedAsserts.length
        }
      } else if (exp === 'pass') {
        ok = !(lastRes?.dialog ?? []).some(d => (d.calls ?? []).some(c => String(c.type).startsWith('tool.reason-')))
        if (row.sub && String(row.sub).startsWith('draw')) {
          byCat[cat].drawTotal = (byCat[cat].drawTotal ?? 0) + 1
          if (ok && !lastRes?.error && lastRes?.changed) byCat[cat].drawClean = (byCat[cat].drawClean ?? 0) + 1
        }
      }
      else if (exp === 'tool') {
        const calls = lastRes?.calls ?? []
        if (row.sub === 'name_assistant') ok = calls.some(c => c.type === 'tool.frame-set' && c.args?.subject === 'party.assistant')
        else if (row.sub === 'ask_assistant_name') ok = calls.some(c => c.type === 'tool.frame-lookup' && c.args?.subject === 'party.assistant')
        else if (row.sub === 'confirm_both_names') ok = calls.filter(c => c.type === 'tool.frame-confirm').length >= 2
        else if (row.sub === 'confirm_assistant_name') ok = calls.some(c => c.type === 'tool.frame-confirm' && c.args?.subject === 'party.assistant')
        else if (row.sub === 'kf_anaphora') ok = calls.some(c => c.type === 'tool.knowledge-find' || c.type === 'tool.knowledge-get' || c.type === 'tool.reason-kb')
        else ok = calls.some(c => c.type === 'tool.frame-set' && c.args?.subject === 'party.user')
      } else ok = lower(reply).includes(lower(exp))
      if (ok && !['unknown', 'uncertain'].includes(exp)) { byCat[cat].nonUnkRight++; nonUnkRight++ }
    }
    byCat[cat].total++
    if (ok) { byCat[cat].right++; right++ }
    if (!isAcademic && String(row.id).startsWith('r-eval-00')) {
      mandatory.push({id: row.id, prompt: row.turns[0].say, expected: row.expectedVerdict, got, ok, reply, calls: allCalls.map(c => c.type)})
    }
  }
  return {right, total: rows.length, pct: +(100 * right / rows.length).toFixed(2), nonUnkRight, byCat, mandatory}
}

async function main() {
  const {rt, rMod, stMod, chunker, runtime, fullPageRunner} = await openAll()
  const report = {
    shared: {path: sharedPath, sha256: sha256(sharedPath)},
    smallTalk: {path: smallTalkPath, sha256: sha256(smallTalkPath)},
    reasoning: {path: reasoningPath, sha256: sha256(reasoningPath)},
    reasonSure,
    fullPage
  }
  try {
    if (want('heldout')) {
      const h = await evalReasoningFile(rt, chunker, join(WORKSPACE, 'nlu-demo/benchmarks/webmeet/cases/reasoning/heldout.jsonl'), false, fullPageRunner)
      report.heldout = h
      console.log(`\nheldout.jsonl (dev): ${h.right}/${h.total} (${h.pct}%)`)
      for (const [f, v] of Object.entries(h.byCat)) console.log(`  ${f}: ${v.right}/${v.total} (${(100 * v.right / v.total).toFixed(1)}%)`)
      console.log('Mandatory verbatim 6:')
      for (const m of h.mandatory) console.log(`  [${m.ok ? 'OK' : 'MISS'}] ${m.prompt} => ${JSON.stringify(m.reply)} (exp=${m.expected}, got=${m.got})`)
    }
    if (want('external')) {
      const e = await evalReasoningFile(rt, chunker, join(WORKSPACE, 'nlu-demo/benchmarks/webmeet/cases/reasoning/external-public.jsonl'), false, fullPageRunner)
      report.external = e
      console.log(`\nexternal-public.jsonl: ${e.right}/${e.total} (${e.pct}%), nonUnk=${e.nonUnkRight}`)
      for (const [f, v] of Object.entries(e.byCat)) console.log(`  ${f}: ${v.right}/${v.total} (${(100 * v.right / v.total).toFixed(1)}%), unk=${v.unkCorrect}/${v.unkGold}, nonUnk=${v.nonUnkRight}`)
    }
    if (want('academic')) {
      const a = await evalReasoningFile(rt, chunker, join(WORKSPACE, 'nlu-demo/benchmarks/webmeet/cases/reasoning/academic-verbatim.jsonl'), true, fullPageRunner)
      report.academic = a
      console.log(`\nacademic-verbatim.jsonl: ${a.right}/${a.total} (${a.pct}%), nonUnk=${a.nonUnkRight}`)
      for (const [f, v] of Object.entries(a.byCat)) console.log(`  ${f}: ${v.right}/${v.total} (${(100 * v.right / v.total).toFixed(1)}%), unk=${v.unkCorrect}/${v.unkGold}, nonUnk=${v.nonUnkRight}`)
    }
    if (want('knowledge')) {
      const kbRows = readFileSync(join(WORKSPACE, 'nlu-demo/benchmarks/webmeet/cases/context/knowledge163/heldout.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse)
      let ok = 0, usedFind = 0, usedGet = 0, onRecordTotal = 0, onRecordOk = 0
      const kbPerRow = []
      const byKind = {}
      const probeMsgs = [
        {msg: 'Can you name the capital of Germany?', expect: 'berlin'},
        {msg: 'What is the capital of France?', expect: 'paris'},
        {msg: 'Paris is the capital of which country?', expect: 'france'}
      ]
      const probes = []
      for (const p of probeMsgs) {
        const res = await delegateTurn(rt, start(initial([])), chunker, p.msg, fullPageRunner)
        const rep = res.presentation?.text ?? res.response ?? ''
        const calls = (res.calls ?? []).map(c => c.type)
        probes.push({msg: p.msg, reply: rep, calls, ok: lower(rep).includes(p.expect) && calls.includes('tool.knowledge-find')})
      }
      for (let i = 0; i < kbRows.length; i++) {
        const row = kbRows[i]
        const thingKey = row.thing ?? (row.kind === 'capital-of' ? 'capital' : ['capital', 'population'].includes(row.kind) ? 'country' : row.kind === 'country' ? 'city' : 'animal')
        const pool = KB_SAMPLES[thingKey] ?? KB_SAMPLES.country
        const term = row.term ?? pool[i % pool.length]
        const msg = row.text.replace('{XS}', term + 's').replace('{X}', term)
        const res = await delegateTurn(rt, start(initial([])), chunker, msg, fullPageRunner)
        const rep = lower(res.presentation?.text ?? res.response ?? '')
        const calls = (res.calls ?? []).map(c => c.type)
        const hasFind = calls.includes('tool.knowledge-find')
        const hasGet = calls.includes('tool.knowledge-get')
        if (hasFind) usedFind++
        if (hasGet) usedGet++
        const k = row.kind ?? 'other'
        byKind[k] ??= {ok: 0, total: 0, find: 0, get: 0}
        byKind[k].total++
        if (hasFind) byKind[k].find++
        if (hasGet) byKind[k].get++
  // Also verify exact (subject, field, direction, value) from real knowledge.answer/knowledge.fact observations (Astra 18:47)!
        const getCalls = (res.calls ?? []).filter(c => c.type === 'tool.knowledge-get')
        const factObs = (res.observations ?? []).filter(w => w.type === 'knowledge.fact')
        const spec = KB_STRICT_FIELD[k]
        let hit = false
        let exactMatch = false
        if (k === 'unknown') {
          hit = hasFind && /nothing on record|don[’']t know|no record/.test(rep)
          exactMatch = hit
        } else if (k === 'about') {
          exactMatch = hasFind && hasGet && factObs.length > 0 && rep.length > 0 && !/nothing on record/.test(rep)
          hit = exactMatch
        } else if (spec) {
          const rightGet = getCalls.some(c => c.args?.field === spec.field && c.args?.direction === spec.direction)
          const ev = KB_EXPECTED[k]?.[term]
          const factVals = factObs.map(w => lower((w.slots ?? []).filter(s => s[0] === 'value').map(s => s[2]).join(' '))).join(' ')
          const valueOk = ev
            ? (ev instanceof RegExp ? (ev.test(rep) || ev.test(factVals)) : (rep.includes(ev) || (k === 'population' && /million|\d/.test(rep) && factVals.includes(ev))))
            : (factObs.length > 0 && !/nothing on record/.test(rep))
          exactMatch = hasFind && rightGet && valueOk
          hit = exactMatch
        } else {
          exactMatch = hasFind && hasGet && factObs.length > 0 && rep.length > 0 && rep !== 'noted.' && !/nothing on record/.test(rep)
          hit = exactMatch
        }
        if (hit) { ok++; byKind[k].ok++ }
        if (k !== 'unknown') { onRecordTotal++; if (hit) onRecordOk++ }
        kbPerRow.push({id: row.id ?? `kb-${i}`, kind: k, term, msg, ok: hit, exactMatch, calls: (res.calls ?? []).map(c => c.type + (c.args?.field ? `(${c.args.field}:${c.args.direction})` : '')), reply: res.presentation?.text ?? res.response ?? ''})
      }
      report.knowledge = {ok, total: kbRows.length, pct: +(100 * ok / kbRows.length).toFixed(2), onRecordOk, onRecordTotal, onRecordPct: +(100 * onRecordOk / onRecordTotal).toFixed(2), usedFind, usedGet, byKind, probes, perRow: kbPerRow}
      console.log(`\nknowledge163/heldout.jsonl: ${ok}/${kbRows.length} (${report.knowledge.pct}%), on-record ${onRecordOk}/${onRecordTotal} (${report.knowledge.onRecordPct}%), find=${usedFind}, get=${usedGet}`)
      for (const [k, v] of Object.entries(byKind)) console.log(`  ${k}: ${v.ok}/${v.total} (find=${v.find}, get=${v.get})`)
      console.log('KB probes:')
      for (const p of probes) console.log(`  [${p.ok ? 'OK' : 'MISS'}] ${p.msg} => ${JSON.stringify(p.reply)} (calls=${p.calls.join(',')})`)
    }
    if (want('choldout')) {
      // Check reasoning hijack rate across sure thresholds on c-holdout.jsonl!
      const cRows = readFileSync(join(WORKSPACE, 'wireVM-webmeet/runs/v42/talk/c-holdout.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse)
      const turns = cRows.flatMap(r => (r.turns ?? []).map(t => ({say: t.say ?? t.text ?? '', act: t.act, topic: t.topic})))
      const thresholds = [0, 0.05, 0.10, 0.12, 0.15, 0.20, 0.25, 0.30, 0.40, 0.50]
      const rOnly = []
      let rawReplies = 0, rawPasses = 0
      // Capture raw opMargin & reply once per turn using sure=0!
      for (const t of turns) {
        if (!t.say) continue
        const rd = mkReading(chunker, t.say)
        const d = await rMod.reply({
          world: emptyWorld(), talk: {}, index: 0, turnIndex: 0, reading: rd,
          chunks: rd.map(r => r.filter(w => w.type.startsWith('syntax.'))),
          sceneEmpty: true, mentionsBoardNode: false, nothing: true, changed: false,
          answered: false, refused: false, error: false, protectedReply: false,
          unhandledParts: [{index: 1, circuitIndex: 0, reading: rd, calls: []}]
        })
        if (d.action === 'reply') rawReplies++; else rawPasses++
        rOnly.push({say: t.say, action: d.action, opMargin: d.margins?.op ?? -Infinity, reply: d.reply ?? '', calls: (d.calls ?? []).map(c => c.type)})
      }
      const finMargins = rOnly.filter(x => Number.isFinite(x.opMargin)).map(x => x.opMargin).sort((a, b) => a - b)
      console.log(`  [debug] rMod rawReplies=${rawReplies}, rawPasses=${rawPasses}, finiteOpMargins=${finMargins.length}, min=${finMargins[0]?.toFixed(3)}, med=${finMargins[Math.floor(finMargins.length / 2)]?.toFixed(3)}, max=${finMargins.at(-1)?.toFixed(3)}`)
      const sweep = thresholds.map(th => {
        const hijacks = rOnly.filter(x => x.action === 'reply' && (Number.isFinite(x.opMargin) ? x.opMargin : Infinity) >= th)
        const noted = hijacks.filter(x => lower(x.reply) === 'noted.')
        return {sure: th, hijacks: hijacks.length, of: rOnly.length, pct: +(100 * hijacks.length / rOnly.length).toFixed(2), noted: noted.length}
      })
      report.reasonCholdoutSweep = {turns: rOnly.length, rawReplies, rawPasses, finiteOpMargins: finMargins.length, sweep, samplesAt000: rOnly.filter(x => x.action === 'reply').slice(0, 8)}
      console.log(`\nreason-s3 hijack sweep on c-holdout.jsonl (${rOnly.length} turns):`)
      for (const s of sweep) console.log(`  sure=${s.sure.toFixed(2)} => hijacks=${s.hijacks}/${s.of} (${s.pct}%), noted=${s.noted}`)
    }
    if (want('dialogues')) {
      const runSeq = async (name, turns) => {
        let state = start(initial([]))
        const log = []
        for (const msg of turns) {
          const res = await delegateTurn(rt, state, chunker, msg, fullPageRunner)
          if (!res.error && !res.cancelled) state = res.session
          log.push({
            user: msg,
            reply: res.presentation?.text ?? res.response ?? '',
            origin: res.dialog?.findLast(d => d.replaced || d.action === 'reply')?.origin ?? res.origin ?? 'none',
            calls: (res.calls ?? []).map(c => c.type)
          })
        }
        return {name, log}
      }
      const dMax = await runSeq('Max-MaxBot-Paris', [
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
      const dUnnamed = await runSeq('Fresh-Unnamed-Assistant', ['What is your name?'])
      report.dialogues = [dMax, dUnnamed]
      for (const d of report.dialogues) {
        console.log(`\n=== Delegated Dialogue: ${d.name} ===`)
        for (const t of d.log) console.log(`  U: ${t.user}\n  A [${t.origin}]: ${t.reply}  (calls=${t.calls.join(',')})`)
      }
    }
    if (want('stories') && existsSync(demosPath)) {
      const demos = JSON.parse(readFileSync(demosPath, 'utf8'))
      const runStories = async (mode, mods) => {
        const sr = {...rt, dialog: mods}
        let totalNodes = 0, totalArrows = 0, totalMsgs = 0, sketchCalls = 0
        const perStory = []
        for (const demo of demos) {
          let state = start(initial([]))
          let sc = 0
          for (const {say} of demo.turns) {
            totalMsgs++
            const rd = mkReading(chunker, say)
            const base = mode === 'per-part' && rd.length > 1
              ? {session: {...state, index: (state?.index ?? 0) + 2}, calls: [], receipts: [], observations: [], changed: false, response: 'Noted.', circuits: rd.map(() => ({calls: [], receipts: [], observations: [], changed: false, response: 'Noted.'})), partReadings: rd.map(r => [r])}
              : {session: {...state, index: (state?.index ?? 0) + 2}, calls: [], receipts: [], observations: [], changed: false, response: 'Noted.'}
            const res = await dialogReply(sr, state, rd, base, {calls: [], receipts: [], observations: [], events: []}, 'Noted.')
            if (!res.error && !res.cancelled) state = res.session
            const n = (res.calls ?? []).filter(c => c.type === 'tool.draw-sketch').length
            sc += n
            sketchCalls += n
          }
          const objs = state.scene.objects ?? []
          const arrows = objs.filter(o => o.kind === 'arrow' || o.type === 'arrow' || o.from !== undefined).length
          const nodes = objs.length - arrows
          totalNodes += nodes
          totalArrows += arrows
          perStory.push({id: demo.id ?? demo.title, nodes, arrows, sketchCalls: sc})
        }
        return {mode, stories: demos.length, messages: totalMsgs, nodes: totalNodes, arrows: totalArrows, sketchCalls, perStory}
      }
      const sWhole = await runStories('whole-message', [stMod])
      const sPerPart = await runStories('per-part', [stMod])
      report.stories = {whole: sWhole, perPart: sPerPart}
      for (const rs of [sWhole, sPerPart]) {
        console.log(`\n10 homepage demo stories (smalltalk-s3, ${rs.mode}): nodes=${rs.nodes}, arrows=${rs.arrows}, sketchCalls=${rs.sketchCalls}/${rs.messages}`)
        for (const s of rs.perStory) console.log(`  ${s.id}: nodes=${s.nodes}, arrows=${s.arrows}, sketch=${s.sketchCalls}`)
      }
    }
    if (outJson) writeFileSync(resolve(outJson), JSON.stringify(report, null, 2) + '\n')
  } finally {
    if (fullPageRunner) await fullPageRunner.runtime.lib.close()
    await runtime.lib.close()
  }
}

main().catch(err => { console.error('EVAL S3 FAILED:', err); process.exit(1) })
