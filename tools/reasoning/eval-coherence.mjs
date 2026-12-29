#!/usr/bin/env node
// eval-coherence.mjs: Run cases/dialogue/coherence.jsonl (308 Opus-style cases) through
// reasoning + smallTalk (delegated mode OR full-page textVSA -> reasoning -> smallTalk mode)
// and emit predictions JSONL compatible with nlu-demo/benchmarks/webmeet/cases/dialogue/evaluate.mjs.
// STRICTLY NEVER touches context/independent/.

import {readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync} from 'node:fs'
import {resolve, join} from 'node:path'
import {tmpdir} from 'node:os'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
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
import {dialogReply} from '../../wireVMTools/common/dialog.mjs'
import {loadCommonsense, setDefaultCommonsense} from '../../wireVMTools/misc/reasoning/commonsense.mjs'
import {openSmallTalk, openReasoning, resolveTalkMenu, defaultReasonSure} from '../../models/textVSA/smalltalk.mjs'
import {loadCandidate} from '../simulation/load.mjs'

const args = process.argv.slice(2)
const opt = (flag, fallback) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : fallback }
const ROOT = resolve(import.meta.dirname, '../..')
const WS = resolve(ROOT, '..')

const sharedPath = resolve(opt('--shared', join(ROOT, 'models/textVSA/weights/starts162.zip')))
const smallTalkPath = resolve(opt('--smalltalk', join(ROOT, 'models/textVSA/weights/smalltalk.zip')))
const reasoningPath = resolve(opt('--reasoning', join(ROOT, 'models/textVSA/weights/reasoning.zip')))
const casesPath = resolve(opt('--cases', join(WS, 'nlu-demo/benchmarks/webmeet/cases/dialogue/coherence.jsonl')))
const outPath = resolve(opt('--out', join(ROOT, 'runs/v45/coherence-preds.jsonl')))
const mode = opt('--mode', 'delegated') // 'delegated' | 'full-page'
const grounded = args.includes('--grounded')
const reasonSure = Number(opt('--reason-sure', String(defaultReasonSure)))
const labelsPath = join(WS, 'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json')
const axesPath = join(WS, 'sop-llm-dataset/worlds/profiling/discovery/axes.json')
const chunkerPath = join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz')
const wasmPath = join(ROOT, 'models/common/assets/kernels.wasm')
const csPath = join(ROOT, 'models/textVSA/weights/commonsense.json.gz')

const toBuf = p => Uint8Array.from(readFileSync(p)).buffer
const mkRd = (chunker, msg) => {
  const r = messageReading(msg, chunker.read(msg))
  for (const row of r) row.fromChunker = true
  return r
}

function makeDiskKbProvider() {
  const dir = join(ROOT, 'dist/build/knowledge')
  if (!existsSync(join(dir, 'catalog.json'))) return null
  const catalog = JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8'))
  const tmp = mkdtempSync(join(tmpdir(), 'wvm-coh-kb-'))
  const openDbs = new Map()
  const getDb = file => {
    if (openDbs.has(file)) return openDbs.get(file)
    const raw = gunzipSync(readFileSync(join(dir, file)))
    const p = join(tmp, file.replace(/\.gz$/, ''))
    writeFileSync(p, raw)
    const db = new DatabaseSync(p, {readOnly: true})
    openDbs.set(file, db)
    return db
  }
  const getDb = file => {
    if (openDbs.has(file)) return openDbs.get(file)
    const raw = gunzipSync(readFileSync(join(dir, file)))
    const p = join(tmp, file.replaceAll('/', '_').replace(/\.gz$/, ''))
    writeFileSync(p, raw)
    const db = new DatabaseSync(p, {readOnly: true})
    openDbs.set(file, db)
    return db
  }
  return {
    domains: Object.keys(catalog.domains ?? {}),
    async queryDomain(domain, sql, params = [], shardIndex = null) {
      const items = catalog.domains?.[domain]
      if (!items?.length) return []
      const slice = shardIndex === null ? items : (items[shardIndex] ? [items[shardIndex]] : [])
      const out = []
      for (const item of slice) {
        if (!existsSync(join(dir, item.file))) continue
        const db = getDb(item.file)
        for (const r of db.prepare(sql).all(...params)) out.push(r)
      }
      return out
    },
    close() {
      for (const db of openDbs.values()) try { db.close() } catch {}
      try { rmSync(tmp, {recursive: true, force: true}) } catch {}
    }
  }
}

async function main() {
  const labels = JSON.parse(readFileSync(labelsPath, 'utf8'))
  const axes = JSON.parse(readFileSync(axesPath, 'utf8'))
  const wasmBytes = readFileSync(wasmPath)
  const wasmBuf = Uint8Array.from(wasmBytes).buffer
  const chunker = await loadChunker(readFileSync(chunkerPath), {wasm: wasmBytes})
  setDefaultCommonsense(await loadCommonsense(readFileSync(csPath)))

  const sharedBuf = toBuf(sharedPath)
  const stBuf = toBuf(smallTalkPath)
  const rBuf = toBuf(reasoningPath)
  const sharedArch = await unpack(sharedBuf.slice(0))
  const stArch = await unpack(stBuf.slice(0))
  const stMenu = await resolveTalkMenu(labels, axes, stArch.get('manifest.json')?.dataset)
  const rArch = await unpack(rBuf.slice(0))
  const rMenu = await resolveTalkMenu(labels, axes, rArch.get('manifest.json')?.dataset)

  let rt, closeFn, runTurn
  let kbProvider = null
  if (mode === 'full-page') {
    const cand = await loadCandidate('textVSA', sharedPath, undefined, undefined, {
      reusePrefix: false, circuits: false, syntacticChunker: true
    })
    installCircuits(cand.model)
    if (grounded) {
      kbProvider = makeDiskKbProvider()
      if (!kbProvider) throw Error('Missing dist/build/knowledge for --grounded')
    }
    const stMod = await openSmallTalk({
      runtime: cand.runtime, menu: stMenu, hideReasonState: true,
      load: async n => n === 'kernels.wasm' ? wasmBuf : n.endsWith('smallTalk.zip') ? stBuf : sharedBuf,
      labels, axes, chunker
    })
    const rMod = await openReasoning({
      runtime: cand.runtime, sure: reasonSure, menu: rMenu,
      load: async n => n === 'kernels.wasm' ? wasmBuf : n.endsWith('reasoning.zip') || n.endsWith('smallTalk.zip') ? rBuf : sharedBuf,
      labels, axes, chunker
    })
    cand.runtime.host = {...cand.runtime.host, smallTalk: true, groundedContext: grounded}
    if (kbProvider) {
      cand.runtime.lib.knowledgeProvider = kbProvider
      cand.runtime.host.kbProvider = kbProvider
    }
    cand.runtime.dialog = [rMod, stMod]
    closeFn = () => { cand.runtime.lib.close(); kbProvider?.close() }
    runTurn = async (state, msg) => await cand.model.run(cand.runtime, state, mkRd(chunker, msg), msg)
  } else {
    const {runtime} = await openModel('wireVSS', {weights: false, tools: withAcknowledgement, observer: 'typed'})
    const run = execution(20, sharedArch.get('manifest.json').simulation.shown)
    Object.assign(runtime.host, {
      sourceOrder: true, nominalSpans: true, composeKnowledge: true, syntacticChunker: true, smallTalk: true
    }, run.host, {extensions: true, setTargets: run.setTargets})
    const active = await policy(runtime, 'frozen', [...policyConfig.bank])
    encoder(run, active.lib.config)
    const stMod = await openSmallTalk({
      runtime: active, menu: stMenu, hideReasonState: true,
      load: async n => n === 'kernels.wasm' ? wasmBuf : n.endsWith('smallTalk.zip') ? stBuf : sharedBuf,
      labels, axes, chunker
    })
    const rMod = await openReasoning({
      runtime: active, sure: reasonSure, menu: rMenu,
      load: async n => n === 'kernels.wasm' ? wasmBuf : n.endsWith('reasoning.zip') || n.endsWith('smallTalk.zip') ? rBuf : sharedBuf,
      labels, axes, chunker
    })
    rt = {...active, dialog: [rMod, stMod]}
    closeFn = () => runtime.lib.close()
    runTurn = async (state, msg) => {
      const rd = mkRd(chunker, msg)
      const circ = rd.length > 1 ? rd.map(() => ({calls: [], receipts: [], observations: [], changed: false, response: 'Noted.'})) : undefined
      const base = {
        session: {...state, index: (state?.index ?? 0) + 2},
        calls: [], receipts: [], observations: [], changed: false, response: 'Noted.',
        ...(circ ? {circuits: circ, partReadings: rd.map(r => [r])} : {})
      }
      return await dialogReply(rt, state, rd, base, {calls: [], receipts: [], observations: [], events: []}, 'Noted.')
    }
  }

  try {
    const cases = readFileSync(casesPath, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse)
    const preds = []
    for (const c of cases) {
      let state = start(initial([]))
      let lastRes = null
      const turnLog = []
      let mutatedLast = false
      for (const turn of c.turns) {
        const msg = typeof turn === 'string' ? turn : String(turn.say ?? turn.text ?? '')
        const beforeObjs = JSON.stringify((state?.scene?.objects ?? []))
        const beforeBars = JSON.stringify((state?.scene?.bars ?? []))
        lastRes = await runTurn(state, msg)
        const nextSession = (!lastRes.error && !lastRes.cancelled && lastRes.session) ? lastRes.session : state
        const afterObjs = JSON.stringify((nextSession?.scene?.objects ?? []))
        const afterBars = JSON.stringify((nextSession?.scene?.bars ?? []))
        mutatedLast = beforeObjs !== afterObjs || beforeBars !== afterBars
        turnLog.push({
          origin: lastRes?.dialog?.findLast(d => d.replaced || d.action === 'reply')?.origin ?? lastRes?.origin ?? 'none',
          mutated: mutatedLast,
          calls: (lastRes?.calls ?? []).map(x => ({type: x.type, origin: x.origin ?? 'policy'}))
        })
        if (!lastRes.error && !lastRes.cancelled && lastRes.session) state = lastRes.session
      }
      preds.push({
        id: c.id,
        reply: String(lastRes?.presentation?.text ?? lastRes?.response ?? ''),
        toolCalls: (lastRes?.calls ?? []).map(x => x.type),
        mutated: mutatedLast,
        turnLog
      })
    }
    writeFileSync(outPath, preds.map(p => JSON.stringify(p)).join('\n') + '\n')
    console.log(`Wrote ${preds.length} predictions (${mode}, grounded=${grounded}, reasonSure=${reasonSure}) to ${outPath}`)
  } finally {
    await closeFn()
  }
}

main().catch(err => { console.error('EVAL COHERENCE FAILED:', err); process.exit(1) })
