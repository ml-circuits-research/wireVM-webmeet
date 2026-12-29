import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {
  applyReasonAssert,
  emptyReasonState,
  loadCommonsense,
  renderReasoning,
  solveReasonQuery
} from '../../wireVMTools/misc/reasoning/index.mjs'

const root = resolve(import.meta.dirname, '../..')
const dsRoot = process.env.SOP_LLM_DATASET
  ? resolve(process.env.SOP_LLM_DATASET)
  : [resolve(root, '../sop-rev10'), resolve(root, '../sop-hygiene'), resolve(root, '../sop-llm-dataset')].find(p =>
      existsSync(join(p, 'datasets/common/simulation/batches/reasoning-v9-188/authored/train.jsonl'))
    )
const batchesDir = join(dsRoot, 'datasets/common/simulation/batches')
const cs = await loadCommonsense(readFileSync(join(root, 'models/textVSA/weights/commonsense.json.gz')))

const readJsonl = p => {
  const buf = readFileSync(p)
  const txt = p.endsWith('.gz') ? gunzipSync(buf).toString('utf8') : buf.toString('utf8')
  return txt.split('\n').filter(l => l.trim()).map(l => JSON.parse(l))
}

test('solver.mjs: same-turn rel.at_loc preserves Turn-0 contrast while later-turn rel.at_loc supersedes', () => {
  let rsLoc = emptyReasonState()
  rsLoc = applyReasonAssert(rsLoc, {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: 'otter', object: 'marsh'}, {cs, turn: 0}).reason
  rsLoc = applyReasonAssert(rsLoc, {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: 'otter', object: 'lagoon'}, {cs, turn: 0}).reason
  const sameTurn = solveReasonQuery(rsLoc, {op: 'rop.check', rel: 'rel.at_loc', subject: 'otter', object: ''}, {cs, isWhQuestion: true})
  assert.equal(sameTurn.verdict, 'yes')
  assert.deepEqual(sameTurn.values, ['marsh', 'lagoon'])

  rsLoc = applyReasonAssert(rsLoc, {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: 'otter', object: 'harbor'}, {cs, turn: 2}).reason
  const wh = solveReasonQuery(rsLoc, {op: 'rop.check', rel: 'rel.at_loc', subject: 'otter', object: ''}, {cs, isWhQuestion: true})
  assert.equal(wh.verdict, 'yes')
  assert.deepEqual(wh.values, ['harbor'])
  assert.doesNotMatch(renderReasoning(wh, 'rout.explain').text, /marsh|lagoon/i)

  let rsMat = emptyReasonState()
  rsMat = applyReasonAssert(rsMat, {rel: 'rel.made_of', polarity: 'mod.pos', weight: 'wt.all', subject: 'bench', object: 'wood'}, {cs, turn: 0}).reason
  rsMat = applyReasonAssert(rsMat, {rel: 'rel.made_of', polarity: 'mod.pos', weight: 'wt.all', subject: 'bench', object: 'steel'}, {cs, turn: 0}).reason
  assert.equal(solveReasonQuery(rsMat, {op: 'rop.check', rel: 'rel.made_of', subject: 'bench', object: 'wood'}, {cs}).verdict, 'yes')
  assert.equal(solveReasonQuery(rsMat, {op: 'rop.check', rel: 'rel.made_of', subject: 'bench', object: 'steel'}, {cs}).verdict, 'yes')
})

test('reasoning-v9-188 hygiene: 0 interrogative frame-set, 0 double same-subject at_loc, >=2 known fields on 5x5 contrasts, balanced has_part/made_of', () => {
  const rows = readJsonl(join(batchesDir, 'reasoning-v9-188/authored/train.jsonl'))
  assert.ok(rows.length >= 13000)
  let qFrameSet = 0
  let doubleAtLoc = 0
  let singleKnown5x5 = 0
  let checked5x5 = 0
  let hasPartAsserts = 0
  let madeOfAsserts = 0
  let coldUnknown = 0

  for (const r of rows) {
    if (r.family === 'cold_knowledge_refresh' && r.expectedVerdict === 'unknown') coldUnknown++
    for (const [ti, t] of r.turns.entries()) {
      const calls = t.calls ?? []
      if (String(t.say ?? '').includes('?')) {
        if ((t.facts ?? []).length > 0 || calls.some(c => c.type === 'tool.frame-set')) qFrameSet++
      }
      const atLocSubj = new Set()
      for (const c of calls) {
        if (c.type === 'tool.reason-assert') {
          if (c.args?.rel === 'rel.has_part') hasPartAsserts++
          if (c.args?.rel === 'rel.made_of') madeOfAsserts++
          if (c.args?.rel === 'rel.at_loc' && c.args?.polarity !== 'mod.neg') {
            const sk = String(c.args?.subject ?? '').toLowerCase()
            if (atLocSubj.has(sk)) doubleAtLoc++
            atLocSubj.add(sk)
          }
        }
      }
    }
    if (['hobby_known_contrast', 'pet_unknown_contrast', 'unasked_field_lookup', 'A_visitor_memory'].includes(r.family)) {
      checked5x5++
      const t0 = r.turns[0]
      const seededCount = Object.values(t0.known ?? {}).filter(v => v != null && String(v).trim() !== '').length
      const toldT0 = (t0.facts ?? []).length
      if (seededCount + toldT0 < 2) singleKnown5x5++
    }
  }

  assert.equal(qFrameSet, 0, 'interrogative turns must never write frame-set facts')
  assert.equal(doubleAtLoc, 0, 'Turn 0 must not emit conflicting double rel.at_loc on the same subject')
  assert.equal(singleKnown5x5, 0, `expected >=2 known fields on all ${checked5x5} 5x5 contrast rows`)
  assert.equal(coldUnknown, 0, 'unknown-entity lookups must stay on tool.knowledge-find, not cold_knowledge_refresh reason-kb')
  assert.ok(hasPartAsserts >= 900, `expected >=900 rel.has_part asserts, got ${hasPartAsserts}`)
  assert.ok(madeOfAsserts >= 800, `expected >=800 rel.made_of asserts, got ${madeOfAsserts}`)
})

test('scrubbed smalltalk-coherence186, smalltalk-plausible187, and smalltalk181 satisfy all Review #9 / afc95bba C1-C2 invariants', () => {
  // 1. sc186-g-exy-* must all emit mod.neg exception assertion and verify verdict=yes
  const typeG = readJsonl(join(batchesDir, 'smalltalk-coherence186/authored/type-g-quantifier-contrast.jsonl'))
  const exy = typeG.filter(r => String(r.id).startsWith('sc186-g-exy-'))
  assert.equal(exy.length, 500)
  for (const r of exy) {
    const rCalls = r.turns[0].reason ?? []
    assert.ok(rCalls.some(c => c.type === 'tool.reason-assert' && c.args?.polarity === 'mod.neg'), `missing mod.neg on ${r.id}`)
    let rs = emptyReasonState(), qr = null
    for (const c of rCalls) {
      if (c.type === 'tool.reason-assert') rs = applyReasonAssert(rs, c.args, {cs}).reason
      if (c.type === 'tool.reason-query') qr = solveReasonQuery(rs, c.args, {cs})
    }
    assert.equal(qr?.verdict, 'yes', `expected verdict=yes on repaired ${r.id}`)
  }

  // 2. coherence-s8-supplements must have 0 multi-knowledge-get turns
  const s8 = readJsonl(join(batchesDir, 'smalltalk-coherence186/authored/coherence-s8-supplements.jsonl'))
  const multiGets = s8.filter(r => r.turns.some(t => (t.calls ?? []).filter(c => c.type === 'tool.knowledge-get').length >= 2))
  assert.equal(multiGets.length, 0, 'coherence-s8-supplements must have 0 multi-knowledge-get rows')

  // 3. smalltalk-plausible187 visitor-facts must have 0 "My hometown is..." -> field.city writes
  const vf = readJsonl(join(batchesDir, 'smalltalk-plausible187/authored/visitor-facts.jsonl'))
  const hometownCity = vf.filter(r => r.turns.some(t =>
    /\bhometown is\b/i.test(t.say ?? '') &&
    (t.calls ?? []).some(c => c.type === 'tool.frame-set' && c.args?.field === 'field.city')
  ))
  assert.equal(hometownCity.length, 0, 'visitor-facts must have 0 hometown -> field.city writes')

  // 4. smalltalk181/fit/train.jsonl.gz & authored/conversations.jsonl must have 0 non-numeric age facts
  const stTrain = readJsonl(join(batchesDir, 'smalltalk181/fit/train.jsonl.gz'))
  let badAge = 0
  for (const r of stTrain) {
    for (const t of (r.turns ?? [])) {
      for (const pair of (t.facts ?? [])) {
        const [fld, val] = Array.isArray(pair) ? pair : [pair?.field, pair?.value]
        if (fld === 'age' && !/^\d{1,3}$/.test(String(val ?? '').trim())) badAge++
      }
    }
  }
  assert.equal(badAge, 0, 'smalltalk181/fit/train.jsonl.gz must have 0 non-numeric age facts')

  const stConvs = readJsonl(join(batchesDir, 'smalltalk181/authored/conversations.jsonl'))
  let badConvAge = 0
  for (const r of stConvs) {
    for (const turnSegs of (r.turns ?? [])) {
      for (const seg of turnSegs) {
        for (const f of (seg?.facts ?? [])) {
          if (f?.field === 'age' && !/^\d{1,3}$/.test(String(f?.value ?? '').trim())) badConvAge++
        }
      }
    }
  }
  assert.equal(badConvAge, 0, 'smalltalk181/authored/conversations.jsonl must have 0 non-numeric age facts')
})

test('Astra #10 §2: 0 Turn-0 (say, known, drawn) call-plan collisions in reasoning-v9-188 and reason-s16-train.jsonl', () => {
  const fields = ['age', 'city', 'feeling', 'goal', 'hobby', 'likes', 'name', 'work']
  const canonKnown = k => Object.fromEntries(fields.map(f => [f, k?.[f] ?? null]))
  const cleanSay = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  const canonCall = c => {
    const a = {...(c?.args ?? {})}
    if (c?.type === 'tool.knowledge-get' && (!a.batch || a.batch === 'batch.t1')) a.batch = 'batch.1'
    return {type: c?.type ?? '', args: Object.fromEntries(Object.keys(a).sort().map(k => [k, a[k]]))}
  }
  const canonToolPlan = t => {
    const list = [...(t.calls ?? []), ...(t.reason ?? [])].map(canonCall)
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
      list.push(canonCall({type: 'tool.frame-set', args: a}))
    }
    return JSON.stringify(list)
  }
  const countCollisions = rows => {
    const byKey = new Map()
    for (const r of rows) {
      const t0 = r.turns?.[0]
      if (!t0) continue
      const key = JSON.stringify([cleanSay(t0.say), canonKnown(t0.known), t0.drawn ?? 'nothing'])
      if (!byKey.has(key)) byKey.set(key, new Set())
      byKey.get(key).add(canonToolPlan(t0))
    }
    return [...byKey.values()].filter(s => s.size > 1).length
  }

  const rv9 = readJsonl(join(batchesDir, 'reasoning-v9-188/authored/train.jsonl'))
  assert.equal(countCollisions(rv9), 0, 'reasoning-v9-188 must have 0 Turn-0 call-plan collisions')

  const s16Path = join(root, 'runs/v54/reason-s16-train.jsonl')
  if (existsSync(s16Path)) {
    const s16 = readJsonl(s16Path)
    assert.equal(countCollisions(s16), 0, 'reason-s16-train.jsonl must have 0 Turn-0 call-plan collisions')
  }
})
