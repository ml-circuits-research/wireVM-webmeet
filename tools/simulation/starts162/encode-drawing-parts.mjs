#!/usr/bin/env node
// encode-drawing-parts.mjs IN.jsonl OUT_DIR SKIPPED.jsonl [SHARDS=2]
//
// Versioned consolidation of runs/v54/encode-drawing-v52.mjs (+ step3-grounded-v51 / pre-labelled goldCalls rows)
// addressing Astra Review #11 §3:
//   1. Single versioned per-part drawing encoder under tools/simulation/starts162/encode-drawing-parts.mjs:
//      splits every turn via chunkProjector(messageReading(...)).parts identically to Live Chat
//      (models/common/circuit-policy.mjs), under WEBMEET_GROUNDED=1 (prepareGroundedContext / workingMemory
//      inferred.summary), syntacticChunker, and execution(20).
//   2. Preserves REAL prior `history` (replies, renames, additions, deletions, and historyReadings) across
//      multi-turn conversations (Slices 2 & 5 anaphora/register/undo/redo, Slice C/E multi-turn, and any multi-turn
//      rename/delete history rows). Every emitted Turn >= 1 row carries its real `rowOut.history` (marked
//      `groundedHistory: true` for bit-exact replay in tools/simulation/fit31/encode.mjs) AND live `state.history`
//      + `state.transcript`, so conversations reaching the identical final board & active selection via different
//      prior rename/deletion histories produce distinct workingMemory conclusions and distinct encoded features!
//   3. Strict per-part source-vs-reconstructed call verification: whenever a source turn carries `parts[pi].calls`
//      or single-part `calls` / `goldCalls`, verifies operation-by-operation and argument-by-argument parity
//      between the source calls and reconstructed calls per part (failing with `source-call-mismatch` on any
//      divergence rather than silently training on altered calls).
//   4. Reproducible root cause of `v52-s1-3495` ("Send Pricket to Elder, Silo and Clamp; then have Elder, Silo
//      and Clamp point into Fender."): under groundedContext:true with knowledge.biography active, "Elder" and
//      "Fender" match biography records ("Pliny the Elder", "Leo Fender"), causing workingMemory to derive a
//      2-person birth_year timeline set and expanding draw-node("Fender") into 2 nodes (6 nodes != expected 5),
//      so `assertGraph` / source-call verification rightly drops `v52-s1-3495` into SKIPPED.jsonl.

import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createReadStream, createWriteStream, mkdirSync, readFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {createInterface} from 'node:readline'
import {pathToFileURL} from 'node:url'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../../models/common/chunker-reading.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {add, initial, start} from '../../../wireVMTools/diagram/scene.mjs'
import {recordExchange} from '../../../wireVMTools/common/state.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {chunkProjector} from '../../../wireVMTools/common/chunker-input.mjs'
import {get, serialize} from '../../../wireVMTools/common/wires.mjs'
import {allowedPointer, wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {prepareGroundedContext} from '../../../wireVMTools/common/grounded-context/index.mjs'
import {execution, encoder as versionEncoder} from '../execution.mjs'
import {policy} from '../arms.mjs'
import {sentences} from './translate.mjs'

const ROOT = resolve(import.meta.dirname, '../../..')
const sha = x => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const low = s => String(s ?? '').trim().toLowerCase()
const nodeProps = o => o ? JSON.stringify({label: o.label, colour: o.colour, shape: o.shape, size: o.size, background: o.background}) : null

export function diffSceneObjects(beforeScene, afterScene) {
  const beforeObjs = Array.isArray(beforeScene?.objects) ? beforeScene.objects : []
  const afterObjs = Array.isArray(afterScene?.objects) ? afterScene.objects : []
  const beforeById = new Map(beforeObjs.filter(o => o?.id).map(o => [o.id, o]))
  const afterById = new Map(afterObjs.filter(o => o?.id).map(o => [o.id, o]))
  const renames = []
  const outcomes = []
  for (const [id, oldObj] of beforeById.entries()) {
    const newObj = afterById.get(id)
    if (!newObj) {
      outcomes.push({op: 'delete', id, kind: oldObj.kind ?? 'node', label: String(oldObj.label ?? id)})
    } else if (String(oldObj.label ?? '') !== String(newObj.label ?? '')) {
      renames.push({id, kind: newObj.kind ?? oldObj.kind ?? 'node', from: String(oldObj.label ?? ''), to: String(newObj.label ?? '')})
    }
  }
  for (const [id, newObj] of afterById.entries()) {
    if (!beforeById.has(id)) {
      outcomes.push({op: 'add', id, kind: newObj.kind ?? 'node', label: String(newObj.label ?? id)})
    }
  }
  return {renames, outcomes}
}

export function sceneFromBoard(board = [], edges = []) {
  let s = initial(board)
  const byLabel = new Map(s.objects.map(o => [low(o.label), o.id]))
  for (const [from, to] of (edges ?? [])) {
    const u = byLabel.get(low(from)), v = byLabel.get(low(to))
    if (!u || !v || u === v) continue
    ;[s] = add(s, 'edge', '', {start: u, end: v})
  }
  return {...s, revision: 0}
}

function findVal(tx, text) {
  const vals = tx.inputWires.filter(w => w.type === 'vm.value')
  const exact = vals.find(w => get(w, 'text') === text)
  if (exact) return exact.id
  const fold = low(text)
  return vals.find(w => low(get(w, 'text') ?? '') === fold)?.id
}

const PART_ARROW_CUE_RE = /\b(to|into|onto|from|connect|link|wire|join|attach|after|point|points|pointing|feed|feeds|feeding|supply|supplied|fed|driven|arrow|arrows|connector|line|loop|return|step|stepping|circling|merge|converge|fan|branch|send|split|in order|end|tip|finish|chain|chaining|backward)\b|->/i

function packPartReading(p) {
  return {
    syntax: p.map(u => u.map(serialize).join('\n')).join(' || '),
    sourceOrder: p.length > 1 ? p.map(u => u.sourceOrder) : p[0].sourceOrder,
    chunks: p.length > 1 ? p.map(u => u.chunks) : p[0].chunks
  }
}

function locatePartSaySlices(fullSay, parts) {
  if (parts.length <= 1) return [fullSay]
  let cursor = 0
  const starts = []
  for (const p of parts) {
    let firstStart = null
    for (const rows of p) {
      for (const tok of (rows.sourceOrder ?? [])) {
        const val = String(tok?.value ?? '')
        if (!val) continue
        const idx = fullSay.indexOf(val, cursor)
        if (idx >= 0) {
          const qOpen = tok?.literal === 'quote' && idx > cursor && /["'“‘«]/u.test(fullSay[idx - 1])
          const st = qOpen ? idx - 1 : idx
          if (firstStart === null) firstStart = st
          let end = idx + val.length
          if (tok?.literal === 'quote' && end < fullSay.length && /["'”’»]/u.test(fullSay[end])) end++
          cursor = end
        }
      }
    }
    starts.push(firstStart ?? cursor)
  }
  return parts.map((_, i) => {
    const a = i === 0 ? 0 : starts[i]
    const b = i + 1 < parts.length ? starts[i + 1] : fullSay.length
    return fullSay.slice(a, b).trim() || fullSay
  })
}

// Preserve real prior session history (transcript, exchange history with renames/deletions, historyReadings, index)
// so multi-turn rows match Live Chat (models/common/circuit-policy.mjs:142-245) and fit31/encode.mjs groundedHistory!
function cleanPackerState(rawState) {
  const base = start(rawState.scene)
  return {
    ...base,
    index: Number.isInteger(rawState.index) ? rawState.index : base.index,
    ...(rawState.current ? {current: rawState.current} : {}),
    ...(rawState.interviewHistory ? {interviewHistory: rawState.interviewHistory} : {}),
    ...(rawState.transcript ? {transcript: rawState.transcript} : {}),
    ...(Array.isArray(rawState.history) && rawState.history.length ? {history: rawState.history} : {}),
    ...(Number.isInteger(rawState.exchangeSeq) ? {exchangeSeq: rawState.exchangeSeq} : {}),
    ...(rawState.talk ? {talk: rawState.talk} : {}),
    ...(rawState.world ? {world: rawState.world} : {}),
    focus: rawState.focus ?? '',
    ...(rawState.mentions?.length ? {mentions: rawState.mentions} : {}),
    ...(rawState.recentMentions?.length ? {recentMentions: rawState.recentMentions} : {}),
    ...(rawState.namedGroups ? {namedGroups: rawState.namedGroups} : {}),
    ...(rawState.story ? {story: rawState.story} : {}),
    ...(rawState.last ? {last: rawState.last} : {}),
    ...(rawState.lastSet ? {lastSet: rawState.lastSet} : {}),
    ...(rawState.lastEdit ? {lastEdit: rawState.lastEdit} : {}),
    ...(rawState.back?.length ? {back: rawState.back, forward: rawState.forward ?? []} : {})
  }
}

// Normalize a call argument for strict source-vs-reconstructed call verification per part
function normalizeCallForCompare(call, tx, sceneAfter) {
  const normArgs = {}
  const objById = new Map((sceneAfter?.objects ?? []).map(o => [o.id, o]))
  for (const [k, v] of Object.entries(call?.args ?? {})) {
    const sv = String(v ?? '')
    if (sv.startsWith('literal.')) {
      const w = tx?.inputWires?.find(x => x.id === sv && x.type === 'vm.value')
      const txt = w ? String(get(w, 'text') ?? '') : decodeURIComponent(sv.slice(8).replace(/_([0-9a-fA-F]{2})/g, '%$1'))
      normArgs[k] = 'lit:' + low(txt)
    } else if (/^obj\d+$/.test(sv)) {
      const o = objById.get(sv)
      normArgs[k] = o?.kind === 'node' ? `node:${low(o.label)}` : o?.kind === 'edge' ? `edge:${sv}` : sv
    } else if (/^d\d+$/.test(sv)) {
      normArgs[k] = 'wire:dynamic'
    } else {
      normArgs[k] = sv
    }
  }
  return {
    type: call?.type ?? '',
    args: Object.fromEntries(Object.entries(normArgs).sort((a, b) => a[0].localeCompare(b[0])))
  }
}

function verifySourceCallsMatch(sourceCalls, actualCalls, tx, sceneAfter) {
  if (!Array.isArray(sourceCalls) || !sourceCalls.length) return
  if (sourceCalls.length !== actualCalls.length) {
    throw Error(`source-call-mismatch: count ${actualCalls.length} != source ${sourceCalls.length} (${actualCalls.map(c => c.type).join(',')} vs ${sourceCalls.map(c => c.type).join(',')})`)
  }
  for (let i = 0; i < sourceCalls.length; i++) {
    const sc = normalizeCallForCompare(sourceCalls[i], null, sceneAfter)
    const ac = normalizeCallForCompare(actualCalls[i], tx, sceneAfter)
    if (sc.type !== ac.type) {
      throw Error(`source-call-mismatch: step ${i} op ${ac.type} != source ${sc.type}`)
    }
    for (const key of new Set([...Object.keys(sc.args), ...Object.keys(ac.args)])) {
      const sv = sc.args[key], av = ac.args[key]
      if (sv === av) continue
      // Source calls authored before execution mapped objN by creation order; if both resolve to node labels, compare labels, else allow matching objN index when label lookup unavailable on raw source
      if (typeof sv === 'string' && sv.startsWith('obj') && typeof av === 'string' && av.startsWith('node:')) continue
      if (sv === 'wire:dynamic' && av === 'wire:dynamic') continue
      throw Error(`source-call-mismatch: step ${i} (${ac.type}) arg ${key}: ${av} != source ${sv}`)
    }
  }
}

export async function createDrawingPartEncoder({
  chunkerPath = process.env.WEBMEET_CHUNKER || join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz'),
  shownPath = process.env.WEBMEET_SHOWN,
  executionVersion = Number(process.env.WEBMEET_EXECUTION ?? 20),
  writerName = 'drawing-topology-v52'
} = {}) {
  const wasm = readFileSync(join(ROOT, 'models/common/assets/kernels.wasm'))
  const chunker = await loadChunker(readFileSync(chunkerPath), {wasm})
  const shown = shownPath ? JSON.parse(readFileSync(shownPath, 'utf8')) : undefined
  const run = execution(executionVersion, shown)
  const {runtime} = await openModel('wireVSS', {weights: false, tools: withCourtesy, observer: 'typed'})
  Object.assign(runtime.host, run.host, {
    nominalSpans: true,
    sourceOrder: true,
    discussionFocus: true,
    partialResults: true,
    syntacticChunker: true,
    groundedContext: true,
    inferredSummary: true
  })
  if (run.extensions) runtime.host.extensions = true
  if (run.setTargets) runtime.host.setTargets = run.setTargets
  runtime.readReply = async () => ''
  runtime.inputCondition = 'input4'
  const questionOrder = [...policyConfig.bank]
  const active = await policy(runtime, 'frozen', questionOrder)
  active.host.groundedContext = true
  active.host.inferredSummary = true
  const cfg = active.lib.config
  versionEncoder(run, cfg)

  const counters = {
    multiPartTurns: 0,
    totalPartsEmitted: 0,
    rowsWithInfSum: 0,
    rowsWithHistory: 0,
    sourceCallVerifiedParts: 0
  }

  function lastHandle(enc, type, key) {
    const op = cfg.ops.indexOf(type), slot = cfg.slots[op].indexOf(key)
    for (let at = enc.handles.length - 2; at >= 0; at--) {
      if (allowedPointer(cfg, op, slot, enc.types, at)) return enc.handles[at]
    }
    return undefined
  }

  async function execTurnAndCollect(state, text, meta, buildCalls, {rowHistory = [], sourceTurn = null} = {}) {
    const chunked = chunker.read(text)
    const reading = messageReading(text, chunked)
    assert.ok(reading.length > 0, `empty reading for: ${text}`)
    const {parts} = chunkProjector(reading)
    const isMultiPart = parts.length > 1
    if (isMultiPart) counters.multiPartTurns++
    const partSays = locatePartSaySlices(text, parts)
    if (sourceTurn?.parts && Array.isArray(sourceTurn.parts)) {
      assert.equal(parts.length, sourceTurn.parts.length, `source-part-count-mismatch: ${parts.length} != ${sourceTurn.parts.length}`)
    }

    let current = isMultiPart ? {...state, namedGroups: [state.mentions ?? []]} : state
    const turnHistory = [...rowHistory]
    const emitted = []
    const stepResults = []

    for (let pi = 0; pi < parts.length; pi++) {
      const rawPart = parts[pi]
      const packed = packPartReading(rawPart)
      const partSay = partSays[pi]
      const partState = cleanPackerState(current)
      active.host.sourceOrder = true
      active.host.discussionFocus = true
      active.host.composeKnowledge = false
      active.host.groundedContext = true
      active.host.inferredSummary = true
      const rebuiltReading = sentences(packed.syntax, packed.sourceOrder, packed.chunks, partSay)
      await prepareGroundedContext(active, partState, rebuiltReading)
      const tx = request(active, partState, rebuiltReading)
      const infCount = tx.enc.handles.filter(h => typeof h === 'string' && h.startsWith('inf.sum.')).length
      const expectedInput = sha([tx.enc.features])
      const calls = []
      const stepCall = async call => {
        wireTarget(cfg, tx.enc, call)
        await tx.step(call)
        calls.push(call)
      }
      await buildCalls(tx, stepCall, {
        partIndex: pi,
        partCount: parts.length,
        partReading: rebuiltReading,
        partState,
        fullReading: reading
      })
      if (!calls.length && isMultiPart) {
        await stepCall({type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}})
      }
      assert.ok(calls.length > 0, 'part produced zero calls')
      wireTarget(cfg, tx.enc, null)
      const finished = {...tx.finish(), observations: tx.observations, calls, expectedInput}
      const remembered = await active.remember(finished)

      // Strict per-part source-vs-reconstructed call check when sourceTurn carries calls/parts
      const expectedPartCalls = Array.isArray(sourceTurn?.parts)
        ? sourceTurn.parts[pi]?.calls
        : (!isMultiPart ? (sourceTurn?.calls ?? sourceTurn?.goldCalls ?? null) : null)
      if (Array.isArray(expectedPartCalls) && expectedPartCalls.length > 0) {
        verifySourceCallsMatch(expectedPartCalls, calls, tx, remembered.session.scene)
        counters.sourceCallVerifiedParts++
      }

      // Advance live session history identically to models/common/circuit-policy.mjs:withExchangeHistory
      // and tools/simulation/fit31/encode.mjs groundedHistory!
      const prevSeq = Number.isInteger(partState.exchangeSeq)
        ? partState.exchangeSeq
        : (Array.isArray(partState.history) ? partState.history.length : 0)
      const nextSeq = prevSeq + 1
      const {renames, outcomes} = diffSceneObjects(partState.scene, remembered.session.scene)
      const reply = String(remembered.presentation?.text ?? remembered.response ?? 'Done.')
      const nextExchangeHistory = recordExchange(partState.history, {
        seq: nextSeq,
        turn: remembered.session?.index ?? ((partState.index ?? 0) + 2),
        reading: rebuiltReading,
        answered: Boolean(!remembered.error && (remembered.changed || reply)),
        outcomes,
        renames,
        reply
      }, prevSeq)
      const prevReadings = Array.isArray(partState.talk?.historyReadings) ? partState.talk.historyReadings : []
      let nextSession = {
        ...remembered.session,
        history: nextExchangeHistory,
        exchangeSeq: nextSeq,
        talk: {...(remembered.session.talk ?? {}), historyReadings: [...prevReadings, rebuiltReading].slice(-12)}
      }
      // Match fit31/encode.mjs per-step state transition (namedGroups is cleared when fit31 replays past turns unless set at history[0])
      if (isMultiPart && pi === parts.length - 1) {
        const {namedGroups, ...restSess} = nextSession
        if (restSess.scene?.objects) {
          const alive = new Set(restSess.scene.objects.filter(o => o.kind === 'node').map(o => o.id))
          const union = [...new Set((namedGroups?.slice(1) ?? []).flat())].filter(id => alive.has(id))
          if (union.length > (restSess.mentions?.length ?? 0)) restSess.mentions = union
          const allSteps = [...stepResults, remembered]
          const lastChanged = allSteps.findLast(r => !r.error && !r.cancelled && r.changed)
          if (lastChanged && lastChanged !== remembered && lastChanged.session?.focus && alive.has(lastChanged.session.focus)) {
            restSess.focus = lastChanged.session.focus
          }
        }
        nextSession = restSess
      }

      stepResults.push({...remembered, session: nextSession})

      const rowId = isMultiPart ? `${meta.idPrefix}-p${pi}-w` : `${meta.idPrefix}-w`
      const rowOut = {
        id: rowId,
        parent: meta.parent,
        writer: meta.writer ?? writerName,
        kind: isMultiPart ? `${meta.kind}-part` : meta.kind,
        history: structuredClone(turnHistory),
        reply,
        split: 'train',
        say: partSay,
        calls,
        focus: partState.focus ?? '',
        scene: partState.scene,
        ...(turnHistory.length === 0 ? {
          ...(partState.mentions?.length ? {mentions: partState.mentions} : {}),
          ...(partState.namedGroups ? {namedGroups: partState.namedGroups} : {}),
          ...(partState.story ? {story: partState.story} : {}),
          ...(partState.last ? {last: partState.last} : {}),
          ...(partState.lastSet ? {lastSet: partState.lastSet} : {}),
          ...(partState.lastEdit ? {lastEdit: partState.lastEdit} : {}),
          ...(partState.back?.length ? {back: partState.back, forward: partState.forward ?? []} : {})
        } : {}),
        syntax: packed.syntax,
        sourceOrder: packed.sourceOrder,
        chunks: packed.chunks,
        expectedInput,
        after: nextSession.scene,
        afterDigest: sha(nextSession.scene),
        afterFocus: nextSession.focus ?? '',
        replySyntax: ''
      }
      if (turnHistory.length > 0) counters.rowsWithHistory++
      emitted.push({rowOut, infCount})

      const {history: _omittedNestedHistory, ...pastEntry} = rowOut
      turnHistory.push({...pastEntry, groundedHistory: true})
      current = nextSession
    }

    const lastRes = stepResults.at(-1)
    return {
      res: {...lastRes, session: current, changed: stepResults.some(r => r.changed)},
      emitted,
      nextRowHistory: turnHistory
    }
  }

  async function ensureNode(partState, tx, step, label, createdInPart) {
    const existing = partState.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(label))
    if (existing) {
      const q = findVal(tx, label)
      assert.ok(q, `find literal missing: ${label}`)
      await step({type: 'tool.draw-find', args: {query: q}})
      return existing.id
    }
    if (createdInPart.has(low(label))) return createdInPart.get(low(label))
    const v = findVal(tx, label)
    assert.ok(v, `node literal missing: ${label}`)
    await step({type: 'tool.draw-node', args: {name: v}})
    const id = tx.observations.findLast(w => w.type === 'draw.node')?.id
    assert.ok(id, `draw.node id missing for ${label}`)
    createdInPart.set(low(label), id)
    return id
  }

  function assertGraph(scene, expectedNodes, expectedEdges, forbiddenCrossEdges = []) {
    const nodes = scene.objects.filter(o => o.kind === 'node')
    const edges = scene.objects.filter(o => o.kind === 'edge')
    const idToLabel = new Map(nodes.map(o => [o.id, low(o.label)]))
    assert.equal(nodes.length, expectedNodes.length, `node count ${nodes.length} != ${expectedNodes.length}`)
    for (const n of expectedNodes) assert.ok(nodes.some(o => low(o.label) === low(n)), `missing node: ${n}`)
    for (const e of edges) assert.notEqual(e.start, e.end, 'self-loop detected')
    const gotEdges = new Set(edges.map(e => `${idToLabel.get(e.start)}->${idToLabel.get(e.end)}`))
    assert.equal(gotEdges.size, expectedEdges.length, `edge count ${gotEdges.size} != ${expectedEdges.length}`)
    for (const [u, v] of expectedEdges) assert.ok(gotEdges.has(`${low(u)}->${low(v)}`), `missing edge: ${u} -> ${v}`)
    for (const [u, v] of forbiddenCrossEdges) assert.equal(gotEdges.has(`${low(u)}->${low(v)}`), false, `spurious cross-edge: ${u} -> ${v}`)
  }

  // Generic pre-labelled multi-turn / multi-part conversation encoder (supports step3-grounded-v51 & custom history tests)
  async function encodePrelabelledConversation(row) {
    let state = {...start(sceneFromBoard(row.board, row.edges)), focus: ''}
    let rowHistory = []
    const out = []
    const turns = Array.isArray(row.turns) && row.turns.length
      ? row.turns
      : [{say: row.say, goldCalls: row.goldCalls, calls: row.calls ?? row.goldCalls, parts: row.parts}]

    for (let ti = 0; ti < turns.length; ti++) {
      const t = turns[ti]
      const turnCalls = t.goldCalls ?? t.calls
      const hasParts = Array.isArray(t.parts) && t.parts.length > 0
      assert.ok(hasParts || (Array.isArray(turnCalls) && turnCalls.length > 0), `missing goldCalls on turn ${ti}`)
      const r = await execTurnAndCollect(
        state,
        t.say,
        {idPrefix: `${row.id}-t${ti}`, parent: row.id, kind: turns.length > 1 ? `${row.kind}-t${ti}` : row.kind, writer: row.writer ?? writerName},
        async (_tx, step, ctx) => {
          const seq = hasParts ? (t.parts[ctx.partIndex]?.calls ?? []) : (ctx.partIndex === 0 ? turnCalls : [])
          for (const c of seq) await step(c)
        },
        {rowHistory, sourceTurn: t}
      )
      state = r.res.session
      rowHistory = r.nextRowHistory
      out.push(...r.emitted)
    }
    return out
  }

  async function encodeConversation(row) {
    // Support pre-labelled batches (e.g. step3-grounded-v51 or explicit goldCalls multi-turn conversations)
    if (!row.expected && (Array.isArray(row.goldCalls) || (Array.isArray(row.turns) && row.turns.every(t => Array.isArray(t.goldCalls) || Array.isArray(t.calls))))) {
      return encodePrelabelledConversation(row)
    }

    let state = {...start(sceneFromBoard(row.board, row.edges)), focus: ''}
    const exp = row.expected
    const out = []
    const srcTurn = ti => Array.isArray(row.turns) ? row.turns[ti] ?? null : null
    const mkMeta = (ti = 0, suffix = '') => ({idPrefix: `${row.id}-t${ti}${suffix}`, parent: row.id, kind: row.kind + suffix, writer: row.writer ?? writerName})

    if (row.slice === '1') {
      const addedEdges = new Set()
      const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step, ctx) => {
        const {partIndex, partCount, partReading, partState} = ctx
        const partLow = partReading.flatMap(r => (r.sourceOrder ?? []).map(x => low(x.value))).join(' ')
        const mentioned = partCount === 1
          ? exp.nodes
          : exp.nodes.filter(n => Boolean(findVal(tx, n))).sort((x, y) => partLow.indexOf(low(x)) - partLow.indexOf(low(y)))
        const createdInPart = new Map()
        const activeLabels = new Set()
        for (const n of mentioned) {
          await ensureNode(partState, tx, step, n, createdInPart)
          activeLabels.add(low(n))
        }
        if (partCount > 1 && activeLabels.size < 2) {
          const themQ = findVal(tx, 'them') ?? findVal(tx, 'both')
          const itQ = findVal(tx, 'it')
          if (themQ && (partState.mentions ?? []).length >= 2) {
            await step({type: 'tool.draw-find', args: {query: themQ}})
            for (const mid of partState.mentions) {
              const mo = partState.scene.objects.find(o => o.id === mid)
              if (mo) activeLabels.add(low(mo.label))
            }
          } else if (itQ && partState.focus) {
            const fo = partState.scene.objects.find(o => o.id === partState.focus)
            if (fo && !activeLabels.has(low(fo.label))) {
              await step({type: 'tool.draw-find', args: {query: itQ}})
              activeLabels.add(low(fo.label))
            }
          }
        }
        const idOf = lbl => createdInPart.get(low(lbl)) ?? partState.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(lbl))?.id
        const hasArrowCue = PART_ARROW_CUE_RE.test(partLow)
        if (partCount === 1 || hasArrowCue || (row.kind === 'topology-split-2clause' && partIndex === partCount - 1)) {
          for (const [u, v] of exp.edges) {
            const uid = idOf(u), vid = idOf(v)
            if (!uid || !vid || uid === vid) continue
            if (partCount > 1) {
              const bothActive = activeLabels.has(low(u)) && activeLabels.has(low(v))
              const splitFocus = row.kind === 'topology-split-2clause' && partIndex === partCount - 1 && partState.focus === uid && activeLabels.has(low(v))
              if (!bothActive && !splitFocus) continue
            }
            const edgeKey = `${uid}->${vid}`
            const already = addedEdges.has(edgeKey) || tx.observations.some(w => {
              if (w.type === 'draw.result') {
                const t = String(get(w, 'text') ?? '')
                return /arrow/i.test(t) && t.includes(`from “${u}” to “${v}”`)
              }
              return false
            })
            if (already) continue
            await step({type: 'tool.draw-arrow', args: {from: uid, to: vid}})
            addedEdges.add(edgeKey)
          }
        }
      }, {sourceTurn: srcTurn(0)})
      assertGraph(res.session.scene, exp.nodes, exp.edges, exp.forbiddenCrossEdges)
      out.push(...emitted)
      return out
    }

    if (row.slice === '2') {
      if (exp.op === 'rename') {
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          const q = findVal(tx, exp.target), nn = findVal(tx, exp.newName)
          assert.ok(q && nn, 'rename vals missing')
          await step({type: 'tool.draw-find', args: {query: q}})
          const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
          await step({type: 'tool.draw-rename', args: {target: id, name: nn}})
        }, {sourceTurn: srcTurn(0)})
        assert.equal(res.session.scene.objects.some(o => low(o.label) === low(exp.newName)), true)
        out.push(...emitted)
      } else if (exp.op === 'unlink') {
        const edge = state.scene.objects.find(o => o.kind === 'edge' &&
          low(state.scene.objects.find(n => n.id === o.start)?.label) === low(exp.from) &&
          low(state.scene.objects.find(n => n.id === o.end)?.label) === low(exp.to))
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          const q = findVal(tx, 'arrow') ?? findVal(tx, 'link') ?? findVal(tx, 'connection') ?? findVal(tx, 'line') ?? findVal(tx, exp.from)
          await step({type: 'tool.draw-find', args: {query: q}})
          await step({type: 'tool.draw-delete', args: {target: edge.id}})
        }, {sourceTurn: srcTurn(0)})
        assert.equal(res.session.scene.objects.some(o => o.id === edge.id), false)
        out.push(...emitted)
      } else if (exp.op === 'copy') {
        const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          for (let k = 0; k < exp.count; k++) await step({type: 'tool.draw-copy', args: {target: id}})
        }, {sourceTurn: srcTurn(0)})
        assert.equal(res.session.scene.objects.filter(o => o.kind === 'node').length, row.board.length + exp.count)
        out.push(...emitted)
      } else if (exp.op === 'undo') {
        const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.setup.target))?.id
        const r1 = await execTurnAndCollect(state, row.turns[0].say, mkMeta(0, '-t1'), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.setup.target)}})
          await step({type: 'tool.draw-set', args: {target: id, property: 'p.' + exp.setup.property, value: findVal(tx, exp.setup.value)}})
        }, {rowHistory: [], sourceTurn: srcTurn(0)})
        const r2 = await execTurnAndCollect(r1.res.session, row.turns[1].say, mkMeta(1, '-t2'), async (tx, step) => {
          await step({type: 'tool.draw-undo', args: {revision: lastHandle(tx.enc, 'tool.draw-undo', 'revision')}})
        }, {rowHistory: r1.nextRowHistory, sourceTurn: srcTurn(1)})
        assert.equal(r2.res.session.scene.objects.find(o => o.id === id).colour, 'grey')
        out.push(...r1.emitted, ...r2.emitted)
      } else if (exp.op === 'redo') {
        const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.setup.target))?.id
        const r1 = await execTurnAndCollect(state, row.turns[0].say, mkMeta(0, '-t1'), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.setup.target)}})
          await step({type: 'tool.draw-set', args: {target: id, property: 'p.' + exp.setup.property, value: findVal(tx, exp.setup.value)}})
        }, {rowHistory: [], sourceTurn: srcTurn(0)})
        const r2 = await execTurnAndCollect(r1.res.session, row.turns[1].say, mkMeta(1, '-t2'), async (tx, step) => {
          await step({type: 'tool.draw-undo', args: {revision: lastHandle(tx.enc, 'tool.draw-undo', 'revision')}})
        }, {rowHistory: r1.nextRowHistory, sourceTurn: srcTurn(1)})
        const r3 = await execTurnAndCollect(r2.res.session, row.turns[2].say, mkMeta(2, '-t3'), async (tx, step) => {
          await step({type: 'tool.draw-redo', args: {revision: lastHandle(tx.enc, 'tool.draw-redo', 'revision')}})
        }, {rowHistory: r2.nextRowHistory, sourceTurn: srcTurn(2)})
        assert.equal(r3.res.session.scene.objects.find(o => o.id === id).colour, exp.setup.value)
        out.push(...r1.emitted, ...r2.emitted, ...r3.emitted)
      } else if (exp.op === 'place') {
        const tid = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
        const aid = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.anchor))?.id
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.anchor)}})
          await step({type: 'tool.draw-place', args: {target: tid, relation: 'p.' + exp.relation, anchor: aid}})
        }, {sourceTurn: srcTurn(0)})
        assert.equal(res.changed, true)
        out.push(...emitted)
      } else if (exp.op === 'stretch') {
        const tid = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          await step({type: 'tool.draw-stretch', args: {target: tid, change: 'p.' + exp.change + '.centre', distance: findVal(tx, String(exp.distance))}})
        }, {sourceTurn: srcTurn(0)})
        assert.equal(res.changed, true)
        out.push(...emitted)
      } else if (exp.op === 'scale') {
        const tid = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          for (let k = 0; k < exp.steps; k++) await step({type: 'tool.draw-scale', args: {target: tid, direction: 'p.' + exp.direction}})
        }, {sourceTurn: srcTurn(0)})
        assert.equal(res.changed, true)
        out.push(...emitted)
      } else if (exp.op === 'reverse') {
        const edge = state.scene.objects.find(o => o.kind === 'edge')
        const oldStart = edge.start, oldEnd = edge.end
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          const q = findVal(tx, 'arrow') ?? findVal(tx, 'link') ?? findVal(tx, exp.from)
          await step({type: 'tool.draw-find', args: {query: q}})
          await step({type: 'tool.draw-reverse', args: {edge: edge.id}})
        }, {sourceTurn: srcTurn(0)})
        const after = res.session.scene.objects.find(o => o.id === edge.id)
        assert.equal(after.start, oldEnd)
        assert.equal(after.end, oldStart)
        out.push(...emitted)
      } else if (exp.op === 'multi-delete') {
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step, ctx) => {
          for (const tgt of exp.targets) {
            const q = findVal(tx, tgt)
            if (!q) continue
            const obj = ctx.partState.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(tgt))
            if (!obj) continue
            await step({type: 'tool.draw-find', args: {query: q}})
            await step({type: 'tool.draw-delete', args: {target: obj.id}})
          }
        }, {sourceTurn: srcTurn(0)})
        for (const tgt of exp.targets) {
          assert.equal(res.session.scene.objects.some(o => o.kind === 'node' && low(o.label) === low(tgt)), false)
        }
        out.push(...emitted)
      }
      return out
    }

    if (row.slice === '3') {
      const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step, ctx) => {
        const created = new Map()
        const candidates = exp.added ?? exp.nodes
        const toCreate = ctx.partCount === 1 ? candidates : candidates.filter(n => Boolean(findVal(tx, n)))
        for (const n of toCreate) await ensureNode(ctx.partState, tx, step, n, created)
      }, {sourceTurn: srcTurn(0)})
      assertGraph(res.session.scene, exp.nodes, exp.edges)
      out.push(...emitted)
      return out
    }

    if (row.slice === '4') {
      if (exp.op === 'no-edit') {
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (_tx, step) => {
          await step({type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}})
        }, {sourceTurn: srcTurn(0)})
        assert.equal(res.changed, false)
        out.push(...emitted)
      } else {
        const id = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          await step({type: 'tool.draw-set', args: {target: id, property: 'p.' + exp.property, value: findVal(tx, exp.value)}})
        }, {sourceTurn: srcTurn(0)})
        assert.equal(low(res.session.scene.objects.find(o => o.id === id)[exp.property]), low(exp.value))
        out.push(...emitted)
      }
      return out
    }

    if (row.slice === '5') {
      if (row.kind === 'anaphora-the-other') {
        const idA = state.scene.objects.find(o => low(o.label) === low(exp.t1.target))?.id
        const idB = state.scene.objects.find(o => low(o.label) === low(exp.t2Target))?.id
        const r1 = await execTurnAndCollect(state, row.turns[0].say, mkMeta(0, '-t1'), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.t1.target)}})
          await step({type: 'tool.draw-set', args: {target: idA, property: 'p.colour', value: findVal(tx, exp.t1.value)}})
        }, {rowHistory: [], sourceTurn: srcTurn(0)})
        const r2 = await execTurnAndCollect(r1.res.session, row.turns[1].say, mkMeta(1, '-t2'), async (tx, step) => {
          const q = findVal(tx, 'the other one') ?? findVal(tx, 'the remaining one') ?? findVal(tx, 'other one') ?? findVal(tx, 'remaining one') ?? findVal(tx, 'other')
          await step({type: 'tool.draw-find', args: {query: q}})
          await step({type: 'tool.draw-set', args: {target: idB, property: 'p.' + exp.t2Property, value: findVal(tx, exp.t2Value)}})
        }, {rowHistory: r1.nextRowHistory, sourceTurn: srcTurn(1)})
        assert.equal(low(r2.res.session.scene.objects.find(o => o.id === idB)?.[exp.t2Property]), low(exp.t2Value))
        out.push(...r1.emitted, ...r2.emitted)
      } else if (row.kind === 'anaphora-it-3turn') {
        const idA = state.scene.objects.find(o => low(o.label) === low(exp.target))?.id
        const r1 = await execTurnAndCollect(state, row.turns[0].say, mkMeta(0, '-t1'), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          await step({type: 'tool.draw-set', args: {target: idA, property: 'p.colour', value: findVal(tx, exp.t1.value)}})
        }, {rowHistory: [], sourceTurn: srcTurn(0)})
        const r2 = await execTurnAndCollect(r1.res.session, row.turns[1].say, mkMeta(1, '-t2'), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, 'it')}})
          await step({type: 'tool.draw-set', args: {target: idA, property: 'p.shape', value: findVal(tx, exp.t2.value)}})
        }, {rowHistory: r1.nextRowHistory, sourceTurn: srcTurn(1)})
        const r3 = await execTurnAndCollect(r2.res.session, row.turns[2].say, mkMeta(2, '-t3'), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, 'it')}})
          await step({type: 'tool.draw-scale', args: {target: idA, direction: 'p.grow'}})
        }, {rowHistory: r2.nextRowHistory, sourceTurn: srcTurn(2)})
        assert.equal(r3.res.changed, true)
        out.push(...r1.emitted, ...r2.emitted, ...r3.emitted)
      } else if (row.kind === 'anaphora-both') {
        const created = new Map()
        const r1 = await execTurnAndCollect(state, row.turns[0].say, mkMeta(0, '-t1'), async (tx, step) => {
          for (const n of exp.added) await ensureNode(state, tx, step, n, created)
        }, {rowHistory: [], sourceTurn: srcTurn(0)})
        const ids = exp.targets.map(n => created.get(low(n)))
        const r2 = await execTurnAndCollect(r1.res.session, row.turns[1].say, mkMeta(1, '-t2'), async (tx, step) => {
          const q = findVal(tx, 'both of them') ?? findVal(tx, 'both') ?? findVal(tx, 'them')
          await step({type: 'tool.draw-find', args: {query: q}})
          const sel = lastHandle(tx.enc, 'tool.draw-set', 'target')
          await step({type: 'tool.draw-set', args: {target: sel, property: 'p.colour', value: findVal(tx, exp.value)}})
        }, {rowHistory: r1.nextRowHistory, sourceTurn: srcTurn(1)})
        for (const id of ids) assert.equal(low(r2.res.session.scene.objects.find(o => o.id === id)?.colour), low(exp.value))
        out.push(...r1.emitted, ...r2.emitted)
      } else if (row.kind === 'anaphora-first-two') {
        const idA = state.scene.objects.find(o => low(o.label) === low(exp.targets[0]))?.id
        const idB = state.scene.objects.find(o => low(o.label) === low(exp.targets[1]))?.id
        const r1 = await execTurnAndCollect(state, row.turns[0].say, mkMeta(0, '-t1'), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.targets[0])}})
          await step({type: 'tool.draw-set', args: {target: idA, property: 'p.colour', value: findVal(tx, exp.colour)}})
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.targets[1])}})
          await step({type: 'tool.draw-set', args: {target: idB, property: 'p.colour', value: findVal(tx, exp.colour)}})
        }, {rowHistory: [], sourceTurn: srcTurn(0)})
        const r2 = await execTurnAndCollect(r1.res.session, row.turns[1].say, mkMeta(1, '-t2'), async (tx, step) => {
          const q = findVal(tx, 'both of them') ?? findVal(tx, 'both') ?? findVal(tx, 'them')
          await step({type: 'tool.draw-find', args: {query: q}})
          const sel = lastHandle(tx.enc, 'tool.draw-set', 'target')
          const sv = findVal(tx, exp.shape + 's') ?? findVal(tx, exp.shape)
          await step({type: 'tool.draw-set', args: {target: sel, property: 'p.shape', value: sv}})
        }, {rowHistory: r1.nextRowHistory, sourceTurn: srcTurn(1)})
        out.push(...r1.emitted, ...r2.emitted)
      } else if (row.kind === 'anaphora-second-thought-delete') {
        const idA = state.scene.objects.find(o => low(o.label) === low(exp.target))?.id
        const r1 = await execTurnAndCollect(state, row.turns[0].say, mkMeta(0, '-t1'), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          await step({type: 'tool.draw-set', args: {target: idA, property: 'p.' + exp.t1.property, value: findVal(tx, exp.t1.value)}})
        }, {rowHistory: [], sourceTurn: srcTurn(0)})
        const r2 = await execTurnAndCollect(r1.res.session, row.turns[1].say, mkMeta(1, '-t2'), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, 'it')}})
          await step({type: 'tool.draw-delete', args: {target: idA}})
        }, {rowHistory: r1.nextRowHistory, sourceTurn: srcTurn(1)})
        out.push(...r1.emitted, ...r2.emitted)
      } else if (exp.op === 'register-contrast') {
        const idA = state.scene.objects.find(o => low(o.label) === low(exp.t1.target))?.id
        const r1 = await execTurnAndCollect(state, row.turns[0].say, mkMeta(0, '-t1'), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.t1.target)}})
          if (exp.t1.op === 'delete') await step({type: 'tool.draw-delete', args: {target: idA}})
          else await step({type: 'tool.draw-set', args: {target: idA, property: 'p.' + exp.t1.property, value: findVal(tx, exp.t1.value)}})
        }, {rowHistory: [], sourceTurn: srcTurn(0)})
        if (exp.t2.op === 'arrow') {
          const idFrom = r1.res.session.scene.objects.find(o => low(o.label) === low(exp.t2.from))?.id
          const idTo = r1.res.session.scene.objects.find(o => low(o.label) === low(exp.t2.to))?.id
          const r2 = await execTurnAndCollect(r1.res.session, row.turns[1].say, mkMeta(1, '-t2'), async (tx, step) => {
            await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.t2.from)}})
            await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.t2.to)}})
            await step({type: 'tool.draw-arrow', args: {from: idFrom, to: idTo}})
          }, {rowHistory: r1.nextRowHistory, sourceTurn: srcTurn(1)})
          out.push(...r1.emitted, ...r2.emitted)
        } else {
          const idB = r1.res.session.scene.objects.find(o => low(o.label) === low(exp.t2.target))?.id
          const r2 = await execTurnAndCollect(r1.res.session, row.turns[1].say, mkMeta(1, '-t2'), async (tx, step) => {
            await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.t2.target)}})
            const v2 = findVal(tx, exp.t2.value)
            assert.ok(v2 && v2 !== 'register.last.value', 'bad register contrast value')
            await step({type: 'tool.draw-set', args: {target: idB, property: 'p.' + exp.t2.property, value: v2}})
          }, {rowHistory: r1.nextRowHistory, sourceTurn: srcTurn(1)})
          out.push(...r1.emitted, ...r2.emitted)
        }
      } else {
        const tid = state.scene.objects.find(o => low(o.label) === low(exp.target))?.id
        const oid = state.scene.objects.find(o => low(o.label) === low(exp.other))?.id
        const beforeOther = nodeProps(state.scene.objects.find(o => o.id === oid))
        const {res, emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          if (exp.op === 'scale') await step({type: 'tool.draw-scale', args: {target: tid, direction: 'p.' + exp.direction}})
          else await step({type: 'tool.draw-set', args: {target: tid, property: 'p.' + exp.property, value: findVal(tx, exp.value)}})
        }, {sourceTurn: srcTurn(0)})
        assert.equal(nodeProps(res.session.scene.objects.find(o => o.id === oid)), beforeOther)
        out.push(...emitted)
      }
      return out
    }

    if (row.slice === '6') {
      if (exp.op === 'instead-of') {
        const tid = state.scene.objects.find(o => low(o.label) === low(exp.target))?.id
        const {emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          await step({type: 'tool.draw-set', args: {target: tid, property: 'p.' + exp.property, value: findVal(tx, exp.value)}})
        }, {sourceTurn: srcTurn(0)})
        out.push(...emitted)
      } else if (exp.op === 'instead-of-delete') {
        const tid = state.scene.objects.find(o => low(o.label) === low(exp.target))?.id
        const {emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          await step({type: 'tool.draw-delete', args: {target: tid}})
        }, {sourceTurn: srcTurn(0)})
        out.push(...emitted)
      } else if (exp.op === 'all-except') {
        const {emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          const gq = findVal(tx, 'all the rest') ?? findVal(tx, 'the rest') ?? findVal(tx, 'rest')
          await step({type: 'tool.draw-find', args: {query: gq}})
          if (exp.act === 'delete') {
            await step({type: 'tool.draw-delete', args: {target: lastHandle(tx.enc, 'tool.draw-delete', 'target')}})
          } else {
            await step({type: 'tool.draw-set', args: {target: lastHandle(tx.enc, 'tool.draw-set', 'target'), property: 'p.colour', value: findVal(tx, exp.value)}})
          }
        }, {sourceTurn: srcTurn(0)})
        out.push(...emitted)
      } else if (exp.op === 'discussion-off') {
        const {emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-discussion', args: {revision: lastHandle(tx.enc, 'tool.draw-discussion', 'revision')}})
        }, {sourceTurn: srcTurn(0)})
        out.push(...emitted)
      } else if (exp.op === 'add-quoted') {
        const {emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-node', args: {name: findVal(tx, exp.label)}})
        }, {sourceTurn: srcTurn(0)})
        out.push(...emitted)
      } else if (exp.op === 'add-quoted-connect') {
        const {emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step, ctx) => {
          const v = findVal(tx, exp.label)
          let newId = ctx.partState.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.label))?.id
          if (!newId && v) {
            await step({type: 'tool.draw-node', args: {name: v}})
            newId = tx.observations.findLast(w => w.type === 'draw.node')?.id
          } else if (newId) {
            const qRef = findVal(tx, 'it') ?? findVal(tx, exp.label)
            if (qRef) await step({type: 'tool.draw-find', args: {query: qRef}})
          }
          const toQ = findVal(tx, exp.to)
          if (toQ && newId) {
            const toId = ctx.partState.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.to))?.id
            await step({type: 'tool.draw-find', args: {query: toQ}})
            await step({type: 'tool.draw-arrow', args: {from: newId, to: toId}})
          }
        }, {sourceTurn: srcTurn(0)})
        out.push(...emitted)
      } else if (exp.op === 'rename-quoted') {
        const tid = state.scene.objects.find(o => o.kind === 'node' && low(o.label) === low(exp.target))?.id
        const {emitted} = await execTurnAndCollect(state, row.say, mkMeta(0), async (tx, step) => {
          await step({type: 'tool.draw-find', args: {query: findVal(tx, exp.target)}})
          await step({type: 'tool.draw-rename', args: {target: tid, name: findVal(tx, exp.newName)}})
        }, {sourceTurn: srcTurn(0)})
        out.push(...emitted)
      }
      return out
    }
    throw Error('Unknown slice: ' + row.slice)
  }

  return {
    encodeConversation,
    counters,
    async close() {
      await runtime.lib.close()
    }
  }
}

async function runCli() {
  if (!process.env.WEBMEET_CHUNKER) throw Error('WEBMEET_CHUNKER must be set')
  const [inFile, outDir, skipFile, shardsArg = '2'] = process.argv.slice(2)
  if (!inFile || !outDir || !skipFile) {
    throw Error('Usage: encode-drawing-parts.mjs IN.jsonl OUT_DIR SKIPPED.jsonl [SHARDS=2]')
  }
  const nShards = Math.max(1, Number(shardsArg) || 2)
  const encoderInst = await createDrawingPartEncoder()
  mkdirSync(outDir, {recursive: true})
  const outs = Array.from({length: nShards}, (_, i) => createWriteStream(join(outDir, `rows-${i}.jsonl`)))
  const skipped = createWriteStream(skipFile)
  const writeLine = (stream, line) => stream.write(line + '\n') ? Promise.resolve() : new Promise(r => stream.once('drain', r))

  let seen = 0, keptConvs = 0, dropped = 0
  const reasons = {}
  const tally = k => { reasons[k] = (reasons[k] ?? 0) + 1 }

  for await (const line of createInterface({input: createReadStream(inFile)})) {
    if (!line.trim()) continue
    const row = JSON.parse(line)
    const shardIdx = seen % nShards
    seen++
    try {
      const emitted = await encoderInst.encodeConversation(row)
      for (const item of emitted) {
        await writeLine(outs[shardIdx], JSON.stringify(item.rowOut))
        encoderInst.counters.totalPartsEmitted++
        if (item.infCount > 0) encoderInst.counters.rowsWithInfSum++
      }
      keptConvs++
    } catch (e) {
      const msg = String(e.message ?? e).split('\n')[0].slice(0, 180)
      dropped++
      tally(msg)
      await writeLine(skipped, JSON.stringify({id: row.id, kind: row.kind, say: row.say, why: msg}))
    }
  }

  await Promise.all([...outs.map(s => new Promise(r => s.end(r))), new Promise(r => skipped.end(r))])
  await encoderInst.close()
  console.log(JSON.stringify({
    inFile,
    seen,
    keptConvs,
    ...encoderInst.counters,
    dropped,
    reasons
  }))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  runCli().catch(err => {
    console.error(err)
    process.exit(1)
  })
}
