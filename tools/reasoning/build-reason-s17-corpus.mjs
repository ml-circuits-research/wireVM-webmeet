#!/usr/bin/env node
// build-reason-s17-corpus.mjs: Reproducible builder & full hygiene/collision auditor for
// Review #11 runs/v55/reason-s17/reason-s17-train.jsonl (Opus #11 §3 + Astra #11 §7).
//
// 1. Starts read-only from runs/v54/reason-s16-train.jsonl (never modifying runs/v54/).
// 2. Deduplicates & caps repetitive public-knowledge lookup phrasings:
//    - Caps every exact public-lookup follow-up sentence (ti > 0 KB turn) at <= 15 occurrences
//      (cutting "Now share its capital city." and "Now check its population size." from 450x to 15x,
//       and "Now check a <animal>." from 50x to 15x).
//    - Caps non-rv9 Turn-0 exact public-lookup repeats at <= 15, drops duplicate -m1 copies of s2-id KB rows,
//      stratifies sc186-e single-turn KB lookups to 600, and stratifies v42-kb single-turn KB lookups to s13's 3,808,
//      bringing public knowledge lookups back from 20.06% (s16) to ~10.5% (10-11% target, matching s13's ~9-10%)
//      while keeping >2.2x s13's diverse multi-turn B_followon_register phrasings and 100% of rv9 KB coverage.
// 3. Appends moved-objects-v53 (1,800 varied 1/2/3-hop moved-object & distractor stories + 600 Astra §7
//    unknown-property act.no-answer abstentions).
// 4. Enforces & audits all s16 invariants:
//    - 0 Turn-0 (say, known, drawn) tool or full call-plan collisions
//    - 0% Turn-0 single-known-field frame-lookup shortcut (100% multi-known >= 2 fields)
//    - 0 spurious dialog-say on tool turns (reason-*, knowledge-*, frame-*)
//    - 0 multi-knowledge-get turns
//    - Max exact public-lookup follow-up sentence repeat <= 15
//    - 0 evaluation leaks verified via tools/check-batch.py across cases/reasoning, cases/dialogue, cases/context.

import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'

const ROOT = resolve(import.meta.dirname, '../..')
const WS = resolve(ROOT, '..')

const args = process.argv.slice(2)
const opt = (flag, fallback) => {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : fallback
}

const DS_ROOT = resolve(opt('--dataset-root', process.env.SOP_LLM_DATASET || join(WS, 'sop-llm-dataset')))
const CASES_DIR = resolve(opt('--cases-dir', process.env.CASES_DIR || join(WS, 'nlu-demo/benchmarks/webmeet/cases')))
const S13_PATH = resolve(opt('--s13', join(WS, 'wireVM-webmeet/runs/v51/reason-s13-train.jsonl')))
const S16_PATH = resolve(opt('--s16', join(WS, 'wireVM-webmeet/runs/v54/reason-s16-train.jsonl')))
const MOV53_PATH = resolve(opt('--mov53', join(DS_ROOT, 'datasets/common/simulation/batches/moved-objects-v53/authored/train.jsonl')))
const OUT_DIR = resolve(opt('--out-dir', join(WS, 'wireVM-webmeet/runs/v55/reason-s17')))
const OUT_PATH = join(OUT_DIR, 'reason-s17-train.jsonl')
const REPORT_PATH = join(OUT_DIR, 'reason-s17-audit.json')

const MAX_KB_FOLLOWUP_REPEATS = 15
const V42_KB_QUOTA = 3808
const SC186_E_KB_QUOTA = 600
const ALL_VISITOR_FIELDS = ['name', 'age', 'city', 'work', 'hobby', 'likes', 'feeling', 'goal']

const sha256Hex = buf => createHash('sha256').update(buf).digest('hex')
const checkBatchClean = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

function makeRng(seedVal = 20261230) {
  let s = seedVal >>> 0
  return {
    next() {
      s = (s + 0x6D2B79F5) | 0
      let t = Math.imul(s ^ (s >>> 15), 1 | s)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    },
    shuffle(arr) {
      const out = [...arr]
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1))
        ;[out[i], out[j]] = [out[j], out[i]]
      }
      return out
    }
  }
}

function readJsonl(filePath) {
  const txt = readFileSync(filePath, 'utf8')
  return txt.split('\n').filter(l => l.trim()).map(l => JSON.parse(l))
}

function writeJsonl(filePath, rows) {
  const txt = rows.map(r => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '')
  writeFileSync(filePath, txt, 'utf8')
}

function turnCalls(t) {
  return [...(t?.calls ?? []), ...(t?.reason ?? [])].filter(c => c && typeof c === 'object')
}

function isKbTurn(t) {
  return turnCalls(t).some(c => c.type === 'tool.knowledge-find' || c.type === 'tool.knowledge-get')
}

function classifyTurn(t) {
  const calls = turnCalls(t)
  const types = new Set(calls.map(c => c.type))
  if (types.has('tool.knowledge-find') || types.has('tool.knowledge-get')) return 'public_kb_lookup'
  if ([...types].some(tp => tp?.startsWith('tool.reason-'))) return 'reasoning_story'
  if ([...types].some(tp => tp?.startsWith('tool.frame-')) || (t?.facts?.length ?? 0) > 0) return 'visitor_frame'
  if (t?.act === 'no-answer') return 'no_answer_abstention'
  return 'social_passthrough'
}

function kbFieldBucket(r) {
  for (const t of (r.turns ?? [])) {
    for (const c of turnCalls(t)) {
      if (c.type === 'tool.knowledge-get') {
        return `${c.args?.field ?? 'kb.none'}|${c.args?.direction ?? 'dir.out'}`
      }
    }
  }
  return r.sub ?? 'kb.find_only'
}

function stratifiedSample(rows, quota, rng) {
  if (rows.length <= quota) return rows
  const buckets = new Map()
  for (const r of rows) {
    const b = kbFieldBucket(r)
    if (!buckets.has(b)) buckets.set(b, [])
    buckets.get(b).push(r)
  }
  const keys = [...buckets.keys()].sort()
  for (const k of keys) buckets.set(k, rng.shuffle(buckets.get(k)))
  const out = []
  let idx = 0
  while (out.length < quota) {
    let progressed = false
    for (const k of keys) {
      const arr = buckets.get(k)
      if (idx < arr.length) {
        out.push(arr[idx])
        progressed = true
        if (out.length >= quota) break
      }
    }
    if (!progressed) break
    idx++
  }
  return out
}

const canonKnownObj = k => {
  const base = {name: null, age: null, city: null, work: null, hobby: null, likes: null, feeling: null, goal: null}
  const merged = {...base, ...(k ?? {})}
  return Object.fromEntries(ALL_VISITOR_FIELDS.slice().sort().map(f => [f, merged[f] ?? null]))
}

const canonSingleCall = c => {
  const a = {...(c?.args ?? {})}
  if (c?.type === 'tool.knowledge-get' && (!a.batch || a.batch === 'batch.t1')) a.batch = 'batch.1'
  return {
    type: c?.type ?? '',
    args: Object.fromEntries(Object.keys(a).sort().map(k => [k, a[k]]))
  }
}

const canonToolPlan = t => {
  const list = turnCalls(t).map(canonSingleCall)
  const seenFs = new Set(
    list
      .filter(c => c.type === 'tool.frame-set')
      .map(c => `${c.args.subject ?? 'party.user'}|${String(c.args.role ?? '').toLowerCase()}|${String(c.args.field ?? '').replace(/^field\./, '')}|${String(c.args.value ?? '').trim().toLowerCase()}`)
  )
  for (const pair of (t.facts ?? [])) {
    const [fld, val, role] = Array.isArray(pair) ? pair : [pair?.field, pair?.value, pair?.role]
    if (!fld || val == null) continue
    const fk = `party.user|${String(role ?? '').toLowerCase()}|${fld}|${String(val).trim().toLowerCase()}`
    if (seenFs.has(fk)) continue
    seenFs.add(fk)
    const a = {field: 'field.' + fld, subject: 'party.user', value: String(val)}
    if (role) a.role = String(role)
    list.push(canonSingleCall({type: 'tool.frame-set', args: a}))
  }
  for (const pair of (t.traits ?? [])) {
    const [axis, score] = Array.isArray(pair) ? pair : [pair?.axis, pair?.score]
    if (axis != null && score != null) {
      list.push(canonSingleCall({type: 'tool.profile-infer', args: {axis: 'axis.' + axis, score: 'score.' + Number(score)}}))
    }
  }
  const skList = Array.isArray(t.sketches) ? t.sketches : (t.sketch ? [t.sketch] : [])
  for (const sk of skList) {
    if (sk && String(sk).trim()) list.push(canonSingleCall({type: 'tool.draw-sketch', args: {subject: String(sk).trim()}}))
  }
  return JSON.stringify(list)
}

const canonFullPlan = t => JSON.stringify({
  tools: JSON.parse(canonToolPlan(t)),
  say: t.act != null ? {
    act: t.act ?? null,
    topic: t.topic ?? null,
    tone: t.tone ?? null,
    move: t.move ?? null,
    field: t.move === 'ask' ? (t.field ?? null) : null,
    kind: t.about ? (t.kind ?? 'none') : 'none',
    about: t.about ?? null
  } : null
})

const turn0KeyOf = t => JSON.stringify([checkBatchClean(t.say), canonKnownObj(t.known), t.drawn ?? 'nothing'])

function summarizeCorpus(name, rows) {
  const catCounts = {
    public_kb_lookup: 0,
    reasoning_story: 0,
    visitor_frame: 0,
    no_answer_abstention: 0,
    social_passthrough: 0
  }
  let turns = 0
  let movedStoryFamilyConvs = 0
  let movesToConvs = 0
  let bFollowonConvs = 0
  let visitorMemConvs = 0
  let toolTurnsWithSpuriousSay = 0
  let multiGetTurns = 0
  let turn0LookupTotal = 0
  let turn0LookupSingleKnown = 0
  let turn0LookupMultiKnown = 0

  const kbFollowupCounts = new Map()
  const exactSayCounts = new Map()
  const verifyT0 = new Map()

  for (const r of rows) {
    if (r.family === 'temporal_movement_stories') movedStoryFamilyConvs++
    if (r.family === 'B_followon_register') bFollowonConvs++
    if (['A_visitor_memory', 'unasked_field_lookup', 'multi_known_lookup', 'origin_and_residence', 'third_party_lookup', 'pet_unknown_contrast', 'hobby_known_contrast'].includes(r.family)) {
      visitorMemConvs++
    }
    let hasMovesTo = false
    for (let ti = 0; ti < (r.turns ?? []).length; ti++) {
      const t = r.turns[ti]
      turns++
      const cat = classifyTurn(t)
      catCounts[cat]++
      const sayRaw = String(t.say ?? '')
      exactSayCounts.set(sayRaw, (exactSayCounts.get(sayRaw) ?? 0) + 1)

      const calls = turnCalls(t)
      if (calls.some(c => c.type === 'tool.reason-assert' && c.args?.rel === 'rel.moves_to')) hasMovesTo = true
      const hasTool = calls.some(c =>
        c.type?.startsWith('tool.reason-') ||
        c.type?.startsWith('tool.knowledge-') ||
        c.type?.startsWith('tool.frame-')
      )
      if (hasTool && t.act != null) toolTurnsWithSpuriousSay++
      if (calls.filter(c => c.type === 'tool.knowledge-get').length >= 2) multiGetTurns++

      if (ti > 0 && cat === 'public_kb_lookup') {
        kbFollowupCounts.set(sayRaw, (kbFollowupCounts.get(sayRaw) ?? 0) + 1)
      }
      if (ti === 0) {
        const key = turn0KeyOf(t)
        if (!verifyT0.has(key)) verifyT0.set(key, {tools: new Set(), full: new Set()})
        const ent = verifyT0.get(key)
        ent.tools.add(canonToolPlan(t))
        ent.full.add(canonFullPlan(t))

        const lk = calls.find(c => c.type === 'tool.frame-lookup' && c.args?.subject === 'party.user' && !c.args?.role)
        if (lk) {
          turn0LookupTotal++
          const knownCount = ALL_VISITOR_FIELDS.filter(f => t.known?.[f] != null && String(t.known[f]).trim() !== '').length
          const askedFld = String(lk.args?.field ?? '').replace(/^field\./, '')
          if (knownCount === 1 && t.known?.[askedFld] != null) turn0LookupSingleKnown++
          else if (knownCount >= 2) turn0LookupMultiKnown++
        }
      }
    }
    if (hasMovesTo) movesToConvs++
  }

  let turn0ToolCollisions = 0
  let turn0FullCollisions = 0
  for (const ent of verifyT0.values()) {
    if (ent.tools.size > 1) turn0ToolCollisions++
    if (ent.full.size > 1) turn0FullCollisions++
  }

  const topKbFollowups = [...kbFollowupCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
  const maxKbFollowupRepeat = topKbFollowups[0]?.[1] ?? 0
  const pct = n => turns ? +(100 * n / turns).toFixed(2) : 0

  return {
    corpus: name,
    conversations: rows.length,
    turns,
    turnCategories: {
      public_kb_lookup: {turns: catCounts.public_kb_lookup, pct: pct(catCounts.public_kb_lookup)},
      reasoning_story: {turns: catCounts.reasoning_story, pct: pct(catCounts.reasoning_story)},
      visitor_frame: {turns: catCounts.visitor_frame, pct: pct(catCounts.visitor_frame)},
      no_answer_abstention: {turns: catCounts.no_answer_abstention, pct: pct(catCounts.no_answer_abstention)},
      social_passthrough: {turns: catCounts.social_passthrough, pct: pct(catCounts.social_passthrough)}
    },
    movedStoryFamilyConvs,
    totalMovesToConvs: movesToConvs,
    bFollowonRegisterConvs: bFollowonConvs,
    visitorMemoryFamilyConvs: visitorMemConvs,
    repeatedProbeSentences: {
      nowShareItsCapitalCity: exactSayCounts.get('Now share its capital city.') ?? 0,
      nowCheckItsPopulationSize: exactSayCounts.get('Now check its population size.') ?? 0,
      maxKbFollowupRepeat,
      kbFollowupsOver15: [...kbFollowupCounts.values()].filter(c => c > 15).length,
      topKbFollowups
    },
    hygiene: {
      turn0ToolCollisions,
      turn0FullCollisions,
      toolTurnsWithSpuriousDialogSay: toolTurnsWithSpuriousSay,
      multiKnowledgeGetTurns: multiGetTurns,
      turn0FrameLookup: {
        total: turn0LookupTotal,
        singleKnownShortcut: turn0LookupSingleKnown,
        singleKnownPct: turn0LookupTotal ? +(100 * turn0LookupSingleKnown / turn0LookupTotal).toFixed(2) : 0,
        multiKnown2Plus: turn0LookupMultiKnown,
        multiKnownPct: turn0LookupTotal ? +(100 * turn0LookupMultiKnown / turn0LookupTotal).toFixed(2) : 0
      }
    }
  }
}

function runCheckBatchOnFile(jsonlPath) {
  const checkScript = join(ROOT, 'tools/check-batch.py')
  const tmpBatch = mkdtempSync(join(tmpdir(), 'wvm-s17-check-'))
  try {
    mkdirSync(join(tmpBatch, 'authored'), {recursive: true})
    const buf = readFileSync(jsonlPath)
    const rowsCount = buf.toString('utf8').split('\n').filter(l => l.trim()).length
    writeFileSync(join(tmpBatch, 'authored/train.jsonl'), buf)
    writeFileSync(join(tmpBatch, 'README.md'), '# reason-s17 temporary leak-verification wrapper\n')
    writeFileSync(join(tmpBatch, 'manifest.json'), JSON.stringify({
      batch: 'reason-s17-verify',
      split: 'train',
      files: {'authored/train.jsonl': {sha256: sha256Hex(buf), rows: rowsCount}}
    }, null, 1) + '\n')

    const suites = ['reasoning', 'dialogue', 'context']
    const results = {}
    for (const s of suites) {
      const target = join(CASES_DIR, s)
      if (!existsSync(target)) continue
      const out = execFileSync('python3', [checkScript, tmpBatch, target], {encoding: 'utf8'}).trim()
      results[s] = {exitCode: 0, output: out.split('\n').at(-1)}
    }
    return results
  } finally {
    rmSync(tmpBatch, {recursive: true, force: true})
  }
}

function main() {
  assert.ok(existsSync(S16_PATH), `Missing s16 corpus: ${S16_PATH}`)
  assert.ok(existsSync(MOV53_PATH), `Missing moved-objects-v53 batch: ${MOV53_PATH}`)

  const rng = makeRng(20261230)
  const s16Rows = readJsonl(S16_PATH)
  const mov53Rows = readJsonl(MOV53_PATH)

  // Partition s16 rows into non-KB (kept 100%) and KB (deduplicated & rebalanced)
  const nonKbRows = []
  const kbRows = []
  for (const r of s16Rows) {
    const rid = String(r.id ?? '')
    const hasKb = (r.turns ?? []).some(isKbTurn)
    if (!hasKb) {
      nonKbRows.push({...r, _prio: rid.startsWith('rv9-') ? 0 : 1})
      continue
    }
    // Drop mult=2 duplicate copies (-m1) on s2-id KB rows
    if (rid.startsWith('s2-id-') && rid.endsWith('-m1')) continue
    kbRows.push(r)
  }

  // Priority ordering among KB rows so rv9-* and s8-b get first claim on the <=15 follow-up cap
  const kbPrio = r => {
    const rid = String(r.id ?? '')
    if (rid.startsWith('rv9-')) return 0
    if (rid.startsWith('s8-b')) return 1
    if (rid.startsWith('sc186-b')) return 2
    if (rid.startsWith('s8-k')) return 3
    if (rid.startsWith('s8-c')) return 4
    if (rid.startsWith('sc186-c')) return 5
    if (rid.startsWith('s2-id')) return 6
    if (rid.startsWith('sc186-e')) return 7
    if (rid.startsWith('v42-kb')) return 8
    return 9
  }

  const sortedKb = [...kbRows].sort((a, b) => kbPrio(a) - kbPrio(b))
  const kbFollowupSeen = new Map()
  const kbTurn0Seen = new Map()
  const keptCoreKb = []
  const poolSc186E = []
  const poolV42Kb = []

  for (const r of sortedKb) {
    const rid = String(r.id ?? '')
    const isRv9 = rid.startsWith('rv9-')
    const turns = r.turns ?? []

    // Enforce global <= 15 cap on ALL public-lookup follow-up sentences (ti > 0)
    // and <= 15 cap on non-rv9 Turn-0 exact public-lookup repeats
    let cappedOut = false
    for (let ti = 0; ti < turns.length; ti++) {
      const t = turns[ti]
      if (!isKbTurn(t)) continue
      const sayExact = String(t.say ?? '')
      if (ti > 0) {
        if ((kbFollowupSeen.get(sayExact) ?? 0) >= MAX_KB_FOLLOWUP_REPEATS) {
          cappedOut = true
          break
        }
      } else if (!isRv9) {
        if ((kbTurn0Seen.get(sayExact) ?? 0) >= MAX_KB_FOLLOWUP_REPEATS) {
          cappedOut = true
          break
        }
      }
    }
    if (cappedOut) continue

    for (let ti = 0; ti < turns.length; ti++) {
      const t = turns[ti]
      if (!isKbTurn(t)) continue
      const sayExact = String(t.say ?? '')
      if (ti > 0) kbFollowupSeen.set(sayExact, (kbFollowupSeen.get(sayExact) ?? 0) + 1)
      else kbTurn0Seen.set(sayExact, (kbTurn0Seen.get(sayExact) ?? 0) + 1)
    }

    if (rid.startsWith('v42-kb')) poolV42Kb.push({...r, _prio: 2})
    else if (rid.startsWith('sc186-e')) poolSc186E.push({...r, _prio: 1})
    else keptCoreKb.push({...r, _prio: isRv9 ? 0 : 1})
  }

  const sampledSc186E = stratifiedSample(poolSc186E, SC186_E_KB_QUOTA, rng)
  const sampledV42Kb = stratifiedSample(poolV42Kb, V42_KB_QUOTA, rng)

  // Combine: non-KB s16 + rebalanced KB + new moved-objects-v53 (priority 0)
  const combined = [
    ...mov53Rows.map(r => ({...r, _prio: 0})),
    ...keptCoreKb,
    ...sampledSc186E,
    ...sampledV42Kb,
    ...nonKbRows
  ]

  // Global Turn-0 (say, known, drawn) collision canonicalizer (ensuring 0 collisions after adding mov53)
  const t0Groups = new Map()
  for (let i = 0; i < combined.length; i++) {
    const k = turn0KeyOf(combined[i].turns[0])
    if (!t0Groups.has(k)) t0Groups.set(k, [])
    t0Groups.get(k).push(i)
  }

  let canonicalizedRows = 0
  for (const indices of t0Groups.values()) {
    if (indices.length <= 1) continue
    const fullPlans = new Set(indices.map(i => canonFullPlan(combined[i].turns[0])))
    if (fullPlans.size <= 1) continue
    const planStats = new Map()
    for (const i of indices) {
      const r = combined[i]
      const t0 = r.turns[0]
      const fp = canonFullPlan(t0)
      const prio = r._prio ?? 9
      const toolLen = JSON.parse(canonToolPlan(t0)).length
      if (!planStats.has(fp)) planStats.set(fp, {minPrio: prio, count: 0, toolLen, templateTurn: t0})
      const st = planStats.get(fp)
      if (prio < st.minPrio) {
        st.minPrio = prio
        st.templateTurn = t0
      }
      st.count++
    }
    const ranked = [...planStats.entries()].sort((a, b) =>
      (a[1].minPrio - b[1].minPrio) ||
      (b[1].count - a[1].count) ||
      (b[1].toolLen - a[1].toolLen) ||
      a[0].localeCompare(b[0])
    )
    const [winPlan, winMeta] = ranked[0]
    const winT0 = winMeta.templateTurn
    for (const i of indices) {
      const r = combined[i]
      if (canonFullPlan(r.turns[0]) === winPlan) continue
      const nextT0 = {...r.turns[0]}
      for (const fld of ['calls', 'reason', 'act', 'topic', 'tone', 'move', 'field', 'kind', 'about', 'sketches']) {
        delete nextT0[fld]
      }
      if (Array.isArray(winT0.calls)) nextT0.calls = structuredClone(winT0.calls)
      if (Array.isArray(winT0.reason)) nextT0.reason = structuredClone(winT0.reason)
      nextT0.facts = structuredClone(winT0.facts ?? [])
      nextT0.traits = structuredClone(winT0.traits ?? [])
      nextT0.sketch = winT0.sketch ?? null
      if (Array.isArray(winT0.sketches)) nextT0.sketches = structuredClone(winT0.sketches)
      if (winT0.act != null) {
        nextT0.act = winT0.act
        nextT0.topic = winT0.topic
        nextT0.tone = winT0.tone
        nextT0.move = winT0.move
        nextT0.field = winT0.field ?? null
        nextT0.kind = winT0.kind ?? 'none'
        nextT0.about = winT0.about ?? null
      }
      const nextTurns = [...r.turns]
      nextTurns[0] = nextT0
      combined[i] = {...r, turns: nextTurns}
      canonicalizedRows++
    }
  }

  const s17Clean = rng.shuffle(combined.map(({_prio, ...rest}) => rest))

  mkdirSync(OUT_DIR, {recursive: true})
  writeJsonl(OUT_PATH, s17Clean)

  const s13Summary = existsSync(S13_PATH) ? summarizeCorpus('reason-s13', readJsonl(S13_PATH)) : null
  const s16Summary = summarizeCorpus('reason-s16', s16Rows)
  const s17Summary = summarizeCorpus('reason-s17', s17Clean)

  // Hard invariant assertions on reason-s17
  const kbPct = s17Summary.turnCategories.public_kb_lookup.pct
  assert.ok(kbPct >= 9.8 && kbPct <= 11.2, `Expected public_kb_lookup in ~10-11%, got ${kbPct}%`)
  assert.ok(s17Summary.repeatedProbeSentences.maxKbFollowupRepeat <= MAX_KB_FOLLOWUP_REPEATS,
    `KB follow-up repeat exceeded ${MAX_KB_FOLLOWUP_REPEATS}: ${s17Summary.repeatedProbeSentences.maxKbFollowupRepeat}`)
  assert.equal(s17Summary.repeatedProbeSentences.kbFollowupsOver15, 0)
  assert.equal(s17Summary.hygiene.turn0ToolCollisions, 0)
  assert.equal(s17Summary.hygiene.turn0FullCollisions, 0)
  assert.equal(s17Summary.hygiene.toolTurnsWithSpuriousDialogSay, 0)
  assert.equal(s17Summary.hygiene.multiKnowledgeGetTurns, 0)
  assert.equal(s17Summary.hygiene.turn0FrameLookup.singleKnownShortcut, 0)

  const checkBatchResults = runCheckBatchOnFile(OUT_PATH)

  const outSha = sha256Hex(readFileSync(OUT_PATH))
  const report = {
    outPath: OUT_PATH,
    sha256: outSha,
    settings: {
      maxKbFollowupRepeats: MAX_KB_FOLLOWUP_REPEATS,
      v42KbQuota: V42_KB_QUOTA,
      sc186EKbQuota: SC186_E_KB_QUOTA,
      mov53AddedConversations: mov53Rows.length,
      turn0RowsCanonicalized: canonicalizedRows
    },
    comparison: {
      s13: s13Summary,
      s16: s16Summary,
      s17: s17Summary
    },
    checkBatch: checkBatchResults
  }
  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8')

  console.log('=== Reason Corpus Mix Comparison (s13 vs s16 vs s17) ===')
  for (const sum of [s13Summary, s16Summary, s17Summary].filter(Boolean)) {
    const tc = sum.turnCategories
    console.log(
      `${sum.corpus.padEnd(11)} | convs=${String(sum.conversations).padStart(6)} | turns=${String(sum.turns).padStart(6)} | ` +
      `KB=${tc.public_kb_lookup.pct.toFixed(2)}% (${tc.public_kb_lookup.turns}) | ` +
      `Reason=${tc.reasoning_story.pct.toFixed(2)}% (${tc.reasoning_story.turns}) | ` +
      `Frame=${tc.visitor_frame.pct.toFixed(2)}% (${tc.visitor_frame.turns}) | ` +
      `NoAns=${tc.no_answer_abstention.pct.toFixed(2)}% (${tc.no_answer_abstention.turns}) | ` +
      `Social=${tc.social_passthrough.pct.toFixed(2)}% (${tc.social_passthrough.turns}) | ` +
      `movFam=${sum.movedStoryFamilyConvs} (movesTo=${sum.totalMovesToConvs}) | ` +
      `maxKbFollowup=${sum.repeatedProbeSentences.maxKbFollowupRepeat}`
    )
  }
  console.log('\n=== s17 Hygiene & Leak Audit ===')
  console.log(JSON.stringify({
    outPath: OUT_PATH,
    sha256: outSha,
    hygiene: s17Summary.hygiene,
    repeatedProbeSentences: s17Summary.repeatedProbeSentences,
    checkBatch: checkBatchResults
  }, null, 2))
}

main()
