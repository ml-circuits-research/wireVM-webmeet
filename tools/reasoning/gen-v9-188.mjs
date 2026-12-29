#!/usr/bin/env node
// gen-v9-188.mjs: Generate oracle-verified Milestone 3B training batches:
//   - sop-llm-dataset/datasets/common/simulation/batches/reasoning-v9-188/authored/train.jsonl
//       * used_for & at_loc questions grounded in commonsense.json.gz (Opus §4.2)
//       * more_than / less_than transitive comparative chains with prop (Milestone 3 / Opus §3)
//       * narrative calc word problems (time_add, time_diff, add, sub, mul, div, compare; Astra §2)
//       * if...then & either_or with matching verbs (Astra §4B)
//       * third-party frame-lookup / frame-confirm with role (Opus §3)
//   - sop-llm-dataset/datasets/common/simulation/batches/smalltalk-v9-188/authored/train.jsonl
//       * multi-turn visitor + third-party memory with role (aunt, uncle, boss, sister, dog, etc.)
//       * diverse everyday conversation, follow-ups after answered/refused, declarative sketch stories, complaints
// Strictly excludes nlu-demo/benchmarks/webmeet/cases/context/independent/ and enforces zero 5-gram overlap.

import {readFileSync, writeFileSync, mkdirSync, readdirSync, statSync} from 'node:fs'
import {resolve, join} from 'node:path'
import {loadCommonsense, emptyReasonState, applyReasonAssert, solveReasonQuery} from '../../wireVMTools/misc/reasoning/index.mjs'

const ROOT = resolve(import.meta.dirname, '../..')
const WS = resolve(ROOT, '..')
const DS_ROOT = process.env.SOP_LLM_DATASET ? resolve(process.env.SOP_LLM_DATASET) : join(WS, 'sop-llm-dataset')
const CASES_DIR = process.env.CASES_DIR ? resolve(process.env.CASES_DIR) : join(WS, 'nlu-demo/benchmarks/webmeet/cases')
const ONLY_REASONING = process.argv.includes('--only-reasoning')
const BATCH_R = join(DS_ROOT, 'datasets/common/simulation/batches/reasoning-v9-188/authored')
const BATCH_S = join(DS_ROOT, 'datasets/common/simulation/batches/smalltalk-v9-188/authored')
mkdirSync(BATCH_R, {recursive: true})
if (!ONLY_REASONING) mkdirSync(BATCH_S, {recursive: true})

const csRaw = readFileSync(join(ROOT, 'models/textVSA/weights/commonsense.json.gz'))
const cs = await loadCommonsense(csRaw)

// Deterministic PRNG (Mulberry32)
let seed = 20261228
const rand = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const pick = arr => arr[Math.floor(rand() * arr.length)]
const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

const blankKnown = () => ({name: null, age: null, city: null, work: null, hobby: null, likes: null, feeling: null, goal: null})
const art = w => (/^[aeiou]/i.test(String(w).trim()) ? 'an' : 'a')
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s

// Collect eligible evaluation 5-grams (STRICTLY skipping cases/context/independent/)
function collectEvalNgrams() {
  const exact = new Set()
  const grams = new Set()
  const tok = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean)
  const addText = s => {
    const t = tok(s)
    if (t.length >= 3) exact.add(t.join(' '))
    for (let i = 0; i <= t.length - 5; i++) grams.add(t.slice(i, i + 5).join(' '))
  }
  const walk = dir => {
    let entries
    try { entries = readdirSync(dir) } catch { return }
    for (const e of entries) {
      if (e === 'independent') continue
      if (e === 'external-public.jsonl' || e === 'academic-verbatim.jsonl' || e === 'references.jsonl') continue
      const p = join(dir, e)
      const st = statSync(p)
      if (st.isDirectory()) walk(p)
      else if (p.endsWith('.jsonl') && !p.includes('opus') && !p.includes('sol')) {
        for (const ln of readFileSync(p, 'utf8').split('\n')) {
          if (!ln.trim()) continue
          try {
            const obj = JSON.parse(ln)
            if (obj.text) addText(obj.text)
            if (obj.say) addText(obj.say)
            if (Array.isArray(obj.turns)) {
              for (const t of obj.turns) addText(typeof t === 'string' ? t : (t?.say ?? t?.text ?? ''))
            }
          } catch {}
        }
      }
    }
  }
  walk(CASES_DIR)
  return {exact, grams, tok}
}

const evalCheck = collectEvalNgrams()
const leaksEval = txt => {
  const t = evalCheck.tok(txt)
  if (t.length >= 3 && evalCheck.exact.has(t.join(' '))) return true
  for (let i = 0; i <= t.length - 5; i++) {
    if (evalCheck.grams.has(t.slice(i, i + 5).join(' '))) return true
  }
  return false
}

// ---------- 1. Everyday used_for & at_loc from commonsense.json.gz ----------
import {gunzipSync} from 'node:zlib'
const csJson = JSON.parse(gunzipSync(csRaw).toString('utf8'))
const isCleanTerm = s => /^[a-z][a-z -]{2,20}$/.test(s) && s.split(' ').length <= 2
const isCleanObj = s => /^[a-z][a-z -]{2,24}$/.test(s) && s.split(' ').length <= 3

const usedForFacts = shuffle(csJson.triples.filter(t => t[1] === 6 && t[3] === 1 && isCleanTerm(t[0]) && isCleanObj(t[2])))
const atLocFacts = shuffle(csJson.triples.filter(t => t[1] === 4 && t[3] === 1 && isCleanTerm(t[0]) && isCleanObj(t[2])))
const hasPartFacts = shuffle(csJson.triples.filter(t => t[1] === 2 && t[3] === 1 && isCleanTerm(t[0]) && isCleanObj(t[2])))
const madeOfFacts = shuffle(csJson.triples.filter(t => t[1] === 5 && t[3] === 1 && isCleanTerm(t[0]) && isCleanObj(t[2])))

const USED_FOR_YES_TPL = [
  (x, y) => `What is ${art(x)} ${x} used for?`,
  (x, y) => `What is ${art(x)} ${x} for?`,
  (x, y) => `What do people use ${art(x)} ${x} for?`,
  (x, y) => `Why would I need ${art(x)} ${x}?`,
  (x, y) => `Is ${art(x)} ${x} used for ${y}?`,
  (x, y) => `Can people use ${art(x)} ${x} for ${y}?`,
  (x, y) => `Do you normally use ${art(x)} ${x} for ${y}?`,
  (x, y) => `Would ${art(x)} ${x} help with ${y}?`,
  (x, y) => `Does ${art(x)} ${x} serve the purpose of ${y}?`,
  (x, y) => `Are ${x}s meant for ${y}?`,
  (x, y) => `For ${y}, is ${art(x)} ${x} suitable?`,
  (x, y) => `Tell me whether ${art(x)} ${x} is good for ${y}.`,
  (x, y) => `Could I grab ${art(x)} ${x} for ${y}?`
]
const AT_LOC_TPL = [
  (x, y) => `Where would you usually find ${art(x)} ${x}?`,
  (x, y) => `Is ${art(x)} ${x} typically located in ${art(y)} ${y}?`,
  (x, y) => `Could you find ${art(x)} ${x} at ${art(y)} ${y}?`,
  (x, y) => `Does ${art(x)} ${x} belong in ${art(y)} ${y}?`,
  (x, y) => `Would I spot ${art(x)} ${x} inside ${art(y)} ${y}?`,
  (x, y) => `Where is ${art(x)} ${x} kept?`,
  (x, y) => `Is ${art(y)} ${y} a place where you see ${art(x)} ${x}?`,
  (x, y) => `Do people keep ${art(x)} ${x} in ${art(y)} ${y}?`,
  (x, y) => `If I look in ${art(y)} ${y}, might I find ${art(x)} ${x}?`,
  (x, y) => `Check if ${art(x)} ${x} is found in ${art(y)} ${y}.`
]

const HAS_PART_TPL = [
  (x, y) => `What parts does ${art(x)} ${x} have?`,
  (x, y) => `Does ${art(x)} ${x} have ${art(y)} ${y}?`,
  (x, y) => `Would ${art(x)} ${x} typically have ${art(y)} ${y}?`,
  (x, y) => `Tell me if ${art(x)} ${x} has ${art(y)} ${y}.`,
  (x, y) => `Is ${art(y)} ${y} part of ${art(x)} ${x}?`,
  (x, y) => `Do you find ${art(y)} ${y} on ${art(x)} ${x}?`
]
const MADE_OF_TPL = [
  (x, y) => `What is ${art(x)} ${x} made of?`,
  (x, y) => `Is ${art(x)} ${x} made of ${y}?`,
  (x, y) => `Could ${art(x)} ${x} be made of ${y}?`,
  (x, y) => `Tell me whether ${art(x)} ${x} is made from ${y}.`,
  (x, y) => `Is ${y} what ${art(x)} ${x} is made of?`
]

const reasonRows = []
let rIdx = 0

// Emit balanced used_for, at_loc, has_part, and made_of rows verified by solver
const seenPairs = new Set()
const famByRel = {
  'rel.used_for': 'commonsense_used_for',
  'rel.at_loc': 'commonsense_at_loc',
  'rel.has_part': 'commonsense_has_part',
  'rel.made_of': 'commonsense_made_of'
}
for (const [pool, rel, tpls, capN] of [
  [usedForFacts, 'rel.used_for', USED_FOR_YES_TPL, 320],
  [atLocFacts, 'rel.at_loc', AT_LOC_TPL, 320],
  [hasPartFacts, 'rel.has_part', HAS_PART_TPL, 320],
  [madeOfFacts, 'rel.made_of', MADE_OF_TPL, 240]
]) {
  let made = 0
  for (const [subj, , obj] of pool) {
    if (made >= capN) break
    const key = `${rel}|${subj}|${obj}`
    if (seenPairs.has(key)) continue
    const tplIdx = made % tpls.length
    const isOpen = (rel === 'rel.used_for' && tplIdx <= 3) ||
      (rel === 'rel.at_loc' && (tplIdx === 0 || tplIdx === 5)) ||
      (rel === 'rel.has_part' && tplIdx === 0) ||
      (rel === 'rel.made_of' && tplIdx === 0)
    const say = tpls[tplIdx](subj, obj)
    if (leaksEval(say)) continue
    // Verify with real solver (both open WH and closed yes/no queries!)
    const res = solveReasonQuery(emptyReasonState(), {op: 'rop.check', rel, subject: subj, object: isOpen ? '' : obj}, {cs, isWhQuestion: isOpen})
    if (res.verdict !== 'yes') continue
    seenPairs.add(key)
    const calls = [
      {type: 'tool.reason-kb', args: {domain: 'kbdom.general', subject: subj, rel}},
      {type: 'tool.reason-query', args: {op: 'rop.check', rel, subject: subj, ...(isOpen ? {} : {object: obj})}},
      {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
    ]
    reasonRows.push({
      id: `rv9-kb-${++rIdx}`,
      family: famByRel[rel],
      turns: [{say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls}]
    })
    made++
  }
}

// ---------- 1b. Everyday taxonomic is_a questions from backfilled commonsense.json.gz (Opus §3.4) ----------
const isaFacts = shuffle(csJson.triples.filter(t => t[1] === 0 && t[3] === 1 && isCleanTerm(t[0]) && isCleanTerm(t[2]) && !t[2].includes(' ') && t[0] !== t[2]))
const isaByParent = new Map()
for (const [s, , o] of isaFacts) {
  if (!isaByParent.has(o)) isaByParent.set(o, [])
  isaByParent.get(o).push(s)
}
const commonParents = [...isaByParent.entries()].filter(([, kids]) => kids.length >= 12).map(([p]) => p)
const ISA_POS_TPL = [
  (x, y) => `Is ${art(x)} ${x} ${art(y)} ${y}?`,
  (x, y) => `Would you say ${art(x)} ${x} is ${art(y)} ${y}?`,
  (x, y) => `Does ${art(x)} ${x} count as ${art(y)} ${y}?`,
  (x, y) => `Tell me if ${art(x)} ${x} is a kind of ${y}.`,
  (x, y) => `Is it true that ${art(x)} ${x} is ${art(y)} ${y}?`
]
let isaMade = 0
const isaSeen = new Set()
for (const [subj, , obj] of isaFacts) {
  if (isaMade >= 240) break
  if (isaByParent.get(obj)?.length < 8) continue
  const key = `${subj}|${obj}`
  if (isaSeen.has(key)) continue
  const say = ISA_POS_TPL[isaMade % ISA_POS_TPL.length](subj, obj)
  if (leaksEval(say)) continue
  const res = solveReasonQuery(emptyReasonState(), {op: 'rop.check', rel: 'rel.is_a', subject: subj, object: obj}, {cs})
  if (res.verdict !== 'yes') continue
  isaSeen.add(key)
  reasonRows.push({
    id: `rv9-isa-${++rIdx}`,
    family: 'commonsense_isa',
    verdict: 'yes',
    turns: [{
      say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
      calls: [
        {type: 'tool.reason-kb', args: {domain: 'kbdom.taxonomy', subject: subj, rel: 'rel.is_a'}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: subj, object: obj}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
      ]
    }]
  })
  isaMade++
}
// Disjoint negative is_a pairs (verified 'no' by solver)
const NEG_ISA_PAIRS = [
  ['salmon', 'mammal'], ['eagle', 'mammal'], ['whale', 'fish'], ['shark', 'mammal'], ['penguin', 'fish'],
  ['crocodile', 'mammal'], ['lizard', 'bird'], ['turtle', 'fish'], ['sparrow', 'reptile'], ['trout', 'bird'],
  ['robin', 'reptile'], ['dolphin', 'reptile'], ['bat', 'bird'], ['pig', 'bird'], ['dog', 'reptile'],
  ['cat', 'fish'], ['oak', 'animal'], ['pine', 'animal'], ['daisy', 'animal'], ['fern', 'animal']
]
for (let i = 0; i < 80; i++) {
  const [subj, obj] = NEG_ISA_PAIRS[i % NEG_ISA_PAIRS.length]
  const say = ISA_POS_TPL[i % ISA_POS_TPL.length](subj, obj)
  if (leaksEval(say)) continue
  const res = solveReasonQuery(emptyReasonState(), {op: 'rop.check', rel: 'rel.is_a', subject: subj, object: obj}, {cs})
  if (res.verdict !== 'no') continue
  reasonRows.push({
    id: `rv9-isaneg-${++rIdx}`,
    family: 'commonsense_isa_neg',
    verdict: 'no',
    turns: [{
      say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
      calls: [
        {type: 'tool.reason-kb', args: {domain: 'kbdom.taxonomy', subject: subj, rel: 'rel.is_a'}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: subj, object: obj}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
      ]
    }]
  })
}

// ---------- 2. Transitive comparative chains (more_than / less_than with prop) ----------
const COMP_SPECS = [
  {base: 'tall', pos: 'taller', neg: 'shorter', items: ['Nora', 'Felix', 'Leo', 'Maya', 'Owen', 'Clara', 'Hugo', 'Iris', 'Bram', 'Tessa', 'Ruth', 'Jules', 'Mina', 'Theo']},
  {base: 'old', pos: 'older', neg: 'younger', items: ['Elena', 'Victor', 'Soren', 'Talia', 'Gideon', 'Priya', 'Caleb', 'Dina', 'Arthur', 'Lina', 'Pietro', 'Hana']},
  {base: 'big', pos: 'bigger', neg: 'smaller', items: ['crate', 'box', 'trunk', 'parcel', 'basket', 'hamper', 'satchel', 'folder', 'bin', 'carton', 'chest', 'pouch']},
  {base: 'large', pos: 'larger', neg: 'smaller', items: ['hall', 'loft', 'study', 'pantry', 'studio', 'garage', 'cellar', 'porch', 'den', 'annex']},
  {base: 'heavy', pos: 'heavier', neg: 'lighter', items: ['anvil', 'stone', 'beam', 'plank', 'kettle', 'mug', 'bottle', 'jar', 'plate', 'brick', 'spool']},
  {base: 'quick', pos: 'quicker', neg: 'slower', items: ['red van', 'blue van', 'tram', 'ferry', 'barge', 'cart', 'glider', 'bike', 'moped', 'shuttle']},
  {base: 'fast', pos: 'faster', neg: 'slower', items: ['coupe', 'sedan', 'rover', 'skiff', 'yacht', 'canoe', 'train', 'bus', 'coach', 'sprint']},
  {base: 'warm', pos: 'warmer', neg: 'colder', items: ['attic', 'kitchen', 'lobby', 'foyer', 'vault', 'tunnel', 'balcony', 'terrace', 'shed', 'cabin']},
  {base: 'hot', pos: 'hotter', neg: 'cooler', items: ['broth', 'tea', 'cocoa', 'cider', 'coffee', 'soup', 'gravy', 'milk', 'syrup']},
  {base: 'cheap', pos: 'cheaper', neg: 'expensive', items: ['pencil', 'pen', 'brush', 'tape', 'glue', 'chalk', 'string', 'clip', 'pin', 'pad']},
  {base: 'wide', pos: 'wider', neg: 'narrower', items: ['lane', 'path', 'alley', 'bridge', 'ramp', 'deck', 'aisle', 'trail', 'road', 'arch']},
  {base: 'strong', pos: 'stronger', neg: 'weaker', items: ['cable', 'rope', 'chain', 'strap', 'cord', 'wire', 'belt', 'band', 'thread', 'twine']},
  {base: 'deep', pos: 'deeper', neg: 'shallower', items: ['canal', 'pond', 'well', 'trench', 'basin', 'pool', 'creek', 'lake', 'harbour', 'cove']},
  {base: 'loud', pos: 'louder', neg: 'quieter', items: ['horn', 'bell', 'drum', 'gong', 'chime', 'flute', 'whistle', 'siren', 'alarm', 'buzzer']},
  {base: 'early', pos: 'earlier', neg: 'later', items: ['shift', 'ferry', 'flight', 'session', 'lesson', 'call', 'meetup', 'bus', 'check', 'audit']}
]

const COMP_PREMISE_TPL = [
  (a, b, p) => `${cap(a)} is ${p} than ${b}.`,
  (a, b, p) => `The ${a} turns out to be ${p} than the ${b}.`,
  (a, b, p) => `Clearly ${a} is ${p} than ${b}.`,
  (a, b, p) => `Measured today, ${a} is ${p} than ${b}.`,
  (a, b, p) => `Compared directly, ${a} is ${p} than ${b}.`,
  (a, b, p) => `We know ${a} is ${p} than ${b}.`
]
const COMP_LESS_TPL = [
  (a, b, p) => `${cap(a)} is less ${p} than ${b}.`,
  (a, b, p) => `Clearly ${a} is less ${p} than ${b}.`
]
const COMP_Q_TPL = [
  (a, b, p) => `Is ${a} ${p} than ${b}?`,
  (a, b, p) => `Would you say ${a} is ${p} than ${b}?`,
  (a, b, p) => `So is ${a} ${p} than ${b}?`,
  (a, b, p) => `Does that mean ${a} is ${p} than ${b}?`,
  (a, b, p) => `Can we conclude ${a} is ${p} than ${b}?`
]
const COMP_Q_LESS_TPL = [
  (a, b, p) => `Is ${a} less ${p} than ${b}?`,
  (a, b, p) => `Does that make ${a} less ${p} than ${b}?`
]

for (let i = 0; i < 600; i++) {
  const spec = pick(COMP_SPECS)
  const k = pick([2, 3, 4])
  const chosen = shuffle(spec.items).slice(0, k + (i % 5 === 4 ? 1 : 0))
  const chain = chosen.slice(0, k)
  const turns = []
  let rs = emptyReasonState()
  for (let j = 0; j < chain.length - 1; j++) {
    const a = chain[j], b = chain[j + 1]
    const useLess = (j + i) % 7 === 0 && spec.neg !== 'expensive'
    const pWord = useLess ? spec.base : spec.pos
    const rel = useLess ? 'rel.less_than' : 'rel.more_than'
    const say = useLess ? pick(COMP_LESS_TPL)(a, b, pWord) : pick(COMP_PREMISE_TPL)(a, b, pWord)
    const call = {type: 'tool.reason-assert', args: {rel, polarity: 'mod.pos', weight: 'wt.all', subject: a, object: b, prop: pWord}}
    rs = applyReasonAssert(rs, {rel, polarity: 'mod.pos', weight: 'wt.all', subject: a, object: b, prop: pWord}, {cs, turn: j}).reason
    turns.push({say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [call]})
  }
  const mode = i % 5 // 0=fwd yes, 1=rev no, 2=antonym yes, 3=less_than yes, 4=disconnected unknown
  let qa, qb, qRel, qProp, expVerdict
  if (mode === 0) { qa = chain[0]; qb = chain[k - 1]; qRel = 'rel.more_than'; qProp = spec.pos; expVerdict = 'yes' }
  else if (mode === 1) { qa = chain[k - 1]; qb = chain[0]; qRel = 'rel.more_than'; qProp = spec.pos; expVerdict = 'no' }
  else if (mode === 2) { qa = chain[k - 1]; qb = chain[0]; qRel = 'rel.more_than'; qProp = spec.neg; expVerdict = 'yes' }
  else if (mode === 3) { qa = chain[k - 1]; qb = chain[0]; qRel = 'rel.less_than'; qProp = spec.base; expVerdict = 'yes' }
  else { qa = chain[0]; qb = chosen[k]; qRel = 'rel.more_than'; qProp = spec.pos; expVerdict = 'unknown' }
  if (!qa || !qb || qa === qb || String(qa).includes('undefined') || String(qb).includes('undefined')) {
    throw Error(`Invalid comparative pair qa=${qa} qb=${qb} mode=${mode}`)
  }
  const qRes = solveReasonQuery(rs, {op: 'rop.check', rel: qRel, subject: qa, object: qb, prop: qProp}, {cs})
  if (qRes.verdict !== expVerdict) continue
  const qSay = qRel === 'rel.less_than' ? pick(COMP_Q_LESS_TPL)(qa, qb, qProp) : pick(COMP_Q_TPL)(qa, qb, qProp)
  if (turns.some(t => leaksEval(t.say)) || leaksEval(qSay)) continue
  const singleComp = i % 5 === 2 || i % 5 === 4 // 40% single-message (Opus #3)
  if (singleComp) {
    const allCalls = [...turns.flatMap(t => t.calls), {type: 'tool.reason-query', args: {op: 'rop.check', rel: qRel, subject: qa, object: qb, prop: qProp}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: `verdict.${turns.length + 1}`}}]
    const fullSay = [...turns.map(t => t.say), qSay].join(' ')
    if (leaksEval(fullSay)) continue
    reasonRows.push({id: `rv9-comp-${++rIdx}`, family: 'comparative_transitive', verdict: expVerdict, turns: [{say: fullSay, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: allCalls}]})
  } else {
    turns.push({
      say: qSay, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
      calls: [
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: qRel, subject: qa, object: qb, prop: qProp}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
      ]
    })
    reasonRows.push({id: `rv9-comp-${++rIdx}`, family: 'comparative_transitive', verdict: expVerdict, turns})
  }
}

// ---------- 3. Narrative calculation word problems (NO draw-sketch!) ----------
const CALC_SCENARIOS = [
  () => {
    const h = 8 + Math.floor(rand() * 12), m = pick([10, 15, 20, 25, 30, 35, 40, 45, 50])
    const dur = pick([15, 20, 25, 30, 35, 40, 45, 50, 55, 70, 90])
    const hh = String(h).padStart(2, '0'), mm = String(m).padStart(2, '0')
    const item = pick(['bread', 'pie', 'roast', 'wash', 'bus', 'charge', 'soup', 'cake', 'kiln', 'simmer'])
    const say = pick([
      `I started the ${item} at ${hh}:${mm} for ${dur} minutes. When will it be done?`,
      `The ${item} began at ${hh}:${mm} and takes ${dur} minutes. What time does it finish?`,
      `If I put the ${item} on at ${hh}:${mm} for ${dur} minutes, when is it ready?`,
      `Our ${item} goes in at ${hh}:${mm} for ${dur} minutes. At what time should I check?`
    ])
    return {say, calls: [{type: 'tool.reason-calc', args: {op: 'calcop.time_add', a: `${hh}:${mm}`, b: `${dur} minutes`}}]}
  },
  () => {
    const h1 = 7 + Math.floor(rand() * 8), m1 = pick([0, 15, 20, 30, 45])
    const gap = pick([25, 40, 55, 65, 90, 110, 135])
    const t2 = h1 * 60 + m1 + gap
    const a = `${String(h1).padStart(2, '0')}:${String(m1).padStart(2, '0')}`
    const b = `${String(Math.floor(t2 / 60)).padStart(2, '0')}:${String(t2 % 60).padStart(2, '0')}`
    const say = pick([
      `The train left at ${a} and arrived at ${b}. How long was the trip?`,
      `Between ${a} and ${b}, how many minutes passed?`,
      `I worked from ${a} until ${b}. How much time was that?`
    ])
    return {say, calls: [{type: 'tool.reason-calc', args: {op: 'calcop.time_diff', a, b}}]}
  },
  () => {
    const a = 12 + Math.floor(rand() * 80), b = 5 + Math.floor(rand() * 45)
    const noun = pick(['tickets', 'notebooks', 'chairs', 'apples', 'packets', 'candles', 'maps', 'mugs'])
    const say = pick([
      `We sold ${a} ${noun} yesterday and ${b} today. How many ${noun} in total?`,
      `There were ${a} ${noun} in the crate, and I added ${b}. What is the total now?`,
      `Count ${a} plus ${b} ${noun} altogether.`
    ])
    return {say, calls: [{type: 'tool.reason-calc', args: {op: 'calcop.add', a: String(a), b: String(b)}}]}
  },
  () => {
    const a = 40 + Math.floor(rand() * 90), b = 8 + Math.floor(rand() * 35)
    const noun = pick(['stickers', 'coins', 'tiles', 'bolts', 'pages', 'berries', 'envelopes'])
    const say = pick([
      `I had ${a} ${noun} and gave away ${b}. How many are left?`,
      `Out of ${a} ${noun}, ${b} were used. What remains?`,
      `Subtract ${b} from ${a} to see how many ${noun} stay.`
    ])
    return {say, calls: [{type: 'tool.reason-calc', args: {op: 'calcop.sub', a: String(a), b: String(b)}}]}
  },
  () => {
    const a = 3 + Math.floor(rand() * 14), b = 4 + Math.floor(rand() * 16)
    const box = pick(['crates', 'trays', 'rows', 'packs', 'shelves', 'bundles'])
    const say = pick([
      `Each of the ${a} ${box} holds ${b} items. How many items altogether?`,
      `With ${a} ${box} of ${b} each, what is the full count?`,
      `Multiply ${a} by ${b} for me.`
    ])
    return {say, calls: [{type: 'tool.reason-calc', args: {op: 'calcop.mul', a: String(a), b: String(b)}}]}
  },
  () => {
    const q = 3 + Math.floor(rand() * 15), b = 2 + Math.floor(rand() * 9), a = q * b
    const say = pick([
      `Splitting ${a} leaflets evenly across ${b} volunteers gives how many each?`,
      `If ${a} oranges are shared between ${b} baskets, how many go in each?`,
      `What is ${a} divided by ${b}?`
    ])
    return {say, calls: [{type: 'tool.reason-calc', args: {op: 'calcop.div', a: String(a), b: String(b)}}]}
  },
  () => {
    const a = 10 + Math.floor(rand() * 90), b = 10 + Math.floor(rand() * 90)
    const say = pick([
      `Which number is bigger, ${a} or ${b}?`,
      `Compare ${a} and ${b} for me.`,
      `Between ${a} and ${b}, which one is larger?`
    ])
    return {say, calls: [{type: 'tool.reason-calc', args: {op: 'calcop.compare', a: String(a), b: String(b)}}]}
  }
]

for (let i = 0; i < 420; i++) {
  const sc = CALC_SCENARIOS[i % CALC_SCENARIOS.length]()
  if (leaksEval(sc.say)) continue
  reasonRows.push({
    id: `rv9-calc-${++rIdx}`,
    family: 'narrative_calc',
    turns: [{say: sc.say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: sc.calls}]
  })
}

// ---------- 4. Matching-verb either_or + if...then + quantifiers + Category E + non-motion + third-party ----------
const HUMAN_ROLES = ['aunt', 'uncle', 'boss', 'sister', 'brother', 'cousin', 'friend', 'colleague', 'partner', 'mother', 'father', 'wife', 'husband', 'neighbour', 'coach', 'landlord']
const PET_ROLES = ['dog', 'cat']
const ROLES = [...HUMAN_ROLES, ...PET_ROLES]
const NAMES = ['Beatrix', 'Viktor', 'Nadia', 'Marco', 'Tessa', 'Owen', 'Freya', 'Rami', 'Sonia', 'Tariq', 'Bram', 'Klara', 'Pietro', 'Ingrid', 'Lukas', 'Dina', 'Emil', 'Hana', 'Jonas', 'Mina']
const CITIES = ['Oslo', 'Lisbon', 'Prague', 'Bern', 'Tallinn', 'Porto', 'Ghent', 'Turin', 'Graz', 'Cork', 'Lyon', 'Basel', 'Split', 'Bruges', 'Leeds', 'Riga']
const JOBS = ['carpenter', 'chemist', 'pilot', 'florist', 'nurse', 'baker', 'lawyer', 'tailor', 'editor', 'coach', 'vet', 'welder']
const HOBBIES = ['rowing', 'pottery', 'cycling', 'baking', 'sailing', 'sketching', 'chess', 'gardening', 'hiking', 'knitting']
const LIKES = ['jazz', 'espresso', 'history', 'mountains', 'tea', 'cinema', 'pasta', 'woodwork', 'poetry', 'running']

// Add 100 single-person + 140 two-person scoped either_or conversations (Astra §5)
for (let i = 0; i < 240; i++) {
  const person = pick(NAMES)
  const person2 = pick(NAMES.filter(n => n !== person))
  const [optA, optB] = pick([['tea', 'coffee'], ['bus', 'train'], ['jazz', 'rock'], ['blue', 'green'], ['soup', 'salad'], ['cash', 'card'], ['walk', 'cycle'], ['stay', 'leave']])
  const elimA = i % 2 === 0
  const ask = elimA ? optB : optA
  const neg = elimA ? optA : optB
  const twoPerson = i >= 100
  const say1 = `For ${person}, it is either ${optA} or ${optB}.`
  const actor = twoPerson ? person2 : person
  const say2 = `${actor} did not choose ${neg}.`
  const say3 = `Did ${actor} choose ${ask}?`
  if (leaksEval(say1) || leaksEval(say2) || leaksEval(say3)) continue
  let rs = emptyReasonState()
  rs = applyReasonAssert(rs, {rel: 'rel.either_or', polarity: 'mod.pos', weight: 'wt.all', subject: optA, object: optB, prop: person}, {cs, turn: 0}).reason
  rs = applyReasonAssert(rs, {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: actor, object: neg}, {cs, turn: 1}).reason
  const exp = twoPerson ? 'unknown' : 'yes'
  const qRes = solveReasonQuery(rs, {op: 'rop.check', rel: 'rel.has_prop', subject: actor, object: ask}, {cs})
  if (qRes.verdict !== exp) throw Error(`either_or mismatch twoPerson=${twoPerson} got=${qRes.verdict} exp=${exp}`)
  const eoSingle = i % 3 === 0 // ~33% single-message (Opus #3)
  const eoCalls = [
    {type: 'tool.reason-assert', args: {rel: 'rel.either_or', polarity: 'mod.pos', weight: 'wt.all', subject: optA, object: optB, prop: person}},
    {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: actor, object: neg}},
    {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: actor, object: ask}},
    {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}
  ]
  const eoTurns = eoSingle
    ? [{say: `${say1} ${say2} ${say3}`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: eoCalls}]
    : [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [eoCalls[0]]},
      {say: say2, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [eoCalls[1]]},
      {say: say3, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [eoCalls[2], {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}
    ]
  reasonRows.push({
    id: `rv9-eo-${++rIdx}`,
    family: twoPerson ? 'either_or_two_person' : 'either_or_scoped',
    verdict: exp,
    turns: eoTurns
  })
}

// ---------- 4b. wt.some vs wt.all vs mod.neg on rel.is_a and rel.has_prop (Astra §0 & Opus §3.1) ----------
const QUANT_ISA_PAIRS = [
  ['teacher', 'teachers', 'singer', 'singers'],
  ['baker', 'bakers', 'cyclist', 'cyclists'],
  ['nurse', 'nurses', 'painter', 'painters'],
  ['driver', 'drivers', 'swimmer', 'swimmers'],
  ['student', 'students', 'pianist', 'pianists'],
  ['writer', 'writers', 'runner', 'runners'],
  ['gardener', 'gardeners', 'musician', 'musicians'],
  ['tailor', 'tailors', 'hiker', 'hikers'],
  ['pilot', 'pilots', 'cook', 'cooks'],
  ['carpenter', 'carpenters', 'skier', 'skiers'],
  ['chemist', 'chemists', 'poet', 'poets'],
  ['doctor', 'doctors', 'artist', 'artists']
]
const QUANT_PROP_PAIRS = [
  ['crate', 'crates', 'heavy'],
  ['shed', 'sheds', 'painted'],
  ['shirt', 'shirts', 'soft'],
  ['lamp', 'lamps', 'brass'],
  ['bench', 'benches', 'wet'],
  ['bowl', 'bowls', 'cracked'],
  ['coat', 'coats', 'warm'],
  ['brick', 'bricks', 'hollow']
]
const QUANT_MODES = [
  {quant: 'Some', weight: 'wt.some', polarity: 'mod.pos', exp: 'unknown'},
  {quant: 'All', weight: 'wt.all', polarity: 'mod.pos', exp: 'yes'},
  {quant: 'No', weight: 'wt.all', polarity: 'mod.neg', exp: 'no'}
]
for (let i = 0; i < 360; i++) {
  const person = pick(NAMES)
  const [aSg, aPl, bSg, bPl] = QUANT_ISA_PAIRS[i % QUANT_ISA_PAIRS.length]
  const qm = QUANT_MODES[i % 3]
  const reverseOrder = Math.floor(i / 3) % 2 === 1
  const singleTurn = i % 3 === 0 // ~33% single-message (Opus #3)
  const sRule = `${qm.quant} ${aPl} are ${bPl}.`
  const sInst = `${person} is ${art(aSg)} ${aSg}.`
  const sQ = `Is ${person} ${art(bSg)} ${bSg}?`
  if (leaksEval(sRule) || leaksEval(sInst) || leaksEval(sQ)) continue
  const ruleCall = {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: qm.polarity, weight: qm.weight, subject: aPl, object: bPl}}
  const instCall = {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: person, object: aSg}}
  const qCalls = [
    {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: person, object: bSg}},
    {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
  ]
  let rs = emptyReasonState()
  const ordered = reverseOrder ? [instCall, ruleCall] : [ruleCall, instCall]
  for (const c of ordered) rs = applyReasonAssert(rs, c.args, {cs, turn: 0}).reason
  const res = solveReasonQuery(rs, {op: 'rop.check', rel: 'rel.is_a', subject: person, object: bSg}, {cs})
  if (res.verdict !== qm.exp) throw Error(`quant is_a mismatch ${qm.quant} rev=${reverseOrder} got=${res.verdict} exp=${qm.exp}`)
  const turns = singleTurn
    ? [{say: `${reverseOrder ? sInst + ' ' + sRule : sRule + ' ' + sInst} ${sQ}`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [...ordered, {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: person, object: bSg}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}]}]
    : [
      {say: reverseOrder ? sInst : sRule, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [ordered[0]]},
      {say: reverseOrder ? sRule : sInst, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [ordered[1]]},
      {say: sQ, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: qCalls}
    ]
  reasonRows.push({id: `rv9-qisa-${++rIdx}`, family: `quant_isa_${qm.quant.toLowerCase()}`, verdict: qm.exp, turns})
}
for (let i = 0; i < 120; i++) {
  const [aSg, aPl, adj] = QUANT_PROP_PAIRS[i % QUANT_PROP_PAIRS.length]
  const qm = QUANT_MODES[i % 3]
  const label = `parcel ${i % 9 + 1}`
  const sRule = `${qm.quant} ${aPl} are ${adj}.`
  const sInst = `${cap(label)} is ${art(aSg)} ${aSg}.`
  const sQ = `Is ${label} ${adj}?`
  if (leaksEval(sRule) || leaksEval(sInst) || leaksEval(sQ)) continue
  const ruleCall = {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: qm.polarity, weight: qm.weight, subject: aPl, object: adj}}
  const instCall = {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: label, object: aSg}}
  let rs = emptyReasonState()
  rs = applyReasonAssert(rs, ruleCall.args, {cs, turn: 0}).reason
  rs = applyReasonAssert(rs, instCall.args, {cs, turn: 1}).reason
  const res = solveReasonQuery(rs, {op: 'rop.check', rel: 'rel.has_prop', subject: label, object: adj}, {cs})
  if (res.verdict !== qm.exp) throw Error(`quant prop mismatch ${qm.quant} got=${res.verdict} exp=${qm.exp}`)
  const qSingle = i % 3 === 0
  reasonRows.push({
    id: `rv9-qprop-${++rIdx}`, family: `quant_prop_${qm.quant.toLowerCase()}`, verdict: qm.exp,
    turns: qSingle
      ? [{say: `${sRule} ${sInst} ${sQ}`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [ruleCall, instCall, {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: label, object: adj}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}]}]
      : [
        {say: sRule, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [ruleCall]},
        {say: sInst, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [instCall]},
        {say: sQ, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: label, object: adj}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}
      ]
  })
}

// ---------- 4b2. Existential syllogisms ("Some A are B. All B are C. Are some A C?", Opus #3, 240 convs) ----------
const EXIST_GROUPS = [
  ['bakers', 'dancers', 'athletes'], ['teachers', 'singers', 'artists'], ['nurses', 'runners', 'swimmers'],
  ['painters', 'cyclists', 'hikers'], ['writers', 'pianists', 'musicians'], ['drivers', 'chefs', 'gardeners'],
  ['pilots', 'skiers', 'climbers'], ['chemists', 'poets', 'readers'], ['tailors', 'rowers', 'sailors'],
  ['doctors', 'flutists', 'composers'], ['lawyers', 'fencers', 'archers'], ['welders', 'divers', 'campers'],
  ['barbers', 'potters', 'sculptors'], ['florists', 'violinists', 'soloists'], ['editors', 'skaters', 'jumpers'],
  ['butchers', 'drummers', 'performers'], ['clerks', 'joggers', 'sprinters'], ['vets', 'knitters', 'crafters'],
  ['plumbers', 'surfers', 'paddlers'], ['glaziers', 'cellists', 'maestros'], ['cobblers', 'bikers', 'trekkers'],
  ['masons', 'jugglers', 'acrobats'], ['printers', 'harpists', 'singers'], ['weavers', 'bowlers', 'players'],
  ['rangers', 'anglers', 'kayakers'], ['coopers', 'gliders', 'flyers'], ['joiners', 'tutors', 'mentors'],
  ['tanners', 'coaches', 'trainers'], ['carvers', 'guides', 'scouts'], ['millers', 'actors', 'speakers']
]
let exMade = 0, exTries = 0
const seenEx = new Set()
while (exMade < 240 && exTries < 8000) {
  exTries++
  const [aPl, bPl, cPl] = pick(EXIST_GROUPS)
  const askAll = exTries % 2 === 1
  const s1 = pick([`Some ${aPl} are ${bPl}.`, `A few ${aPl} are ${bPl}.`, `Certain ${aPl} are ${bPl}.`])
  const s2 = pick([`All ${bPl} are ${cPl}.`, `Every one of the ${bPl} is ${cPl}.`])
  const sQ = askAll
    ? pick([`Are all ${aPl} ${cPl}?`, `Must all ${aPl} be ${cPl}?`])
    : pick([`Are some ${aPl} ${cPl}?`, `Does that mean some ${aPl} are ${cPl}?`])
  const sig = `${s1}||${s2}||${sQ}`
  if (seenEx.has(sig) || leaksEval(s1) || leaksEval(s2) || leaksEval(sQ)) continue
  const c1 = {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.some', subject: aPl, object: bPl}}
  const c2 = {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: bPl, object: cPl}}
  let rs = applyReasonAssert(emptyReasonState(), c1.args, {cs, turn: 0}).reason
  rs = applyReasonAssert(rs, c2.args, {cs, turn: 1}).reason
  const qr = solveReasonQuery(rs, {op: 'rop.check', rel: 'rel.is_a', subject: aPl, object: cPl}, {cs})
  if (qr.verdict !== 'unknown') continue // solver marks existential chain partial/unknown
  seenEx.add(sig)
  const singleEx = exTries % 3 !== 0 // 67% single-message!
  const exTurns = singleEx
    ? [{say: `${s1} ${s2} ${sQ}`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [c1, c2, {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: aPl, object: cPl}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}]}]
    : [
      {say: s1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [c1]},
      {say: s2, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [c2]},
      {say: sQ, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: aPl, object: cPl}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}
    ]
  reasonRows.push({id: `rv9-exsyl-${++rIdx}`, family: 'quant_existential_syllogism', turns: exTurns})
  exMade++
}
if (exMade !== 240) throw Error(`quant_existential_syllogism fell short: ${exMade}/240`)

// ---------- 4c. Category E multi-turn conversational property memory (480 DISTINCT convs, Opus §B2) ----------
const E_OBJECTS = [
  'cabin', 'lantern', 'bench', 'satchel', 'table', 'kiosk', 'chest', 'bridge',
  'stove', 'fountain', 'barrel', 'cart', 'cradle', 'desk', 'easel', 'fence',
  'gable', 'hatch', 'keg', 'loom', 'mantel', 'paddle', 'rack', 'saddle',
  'trunk', 'wheel', 'shutter', 'drawer', 'cabinet', 'mirror', 'bucket', 'kettle',
  'coop', 'shed', 'greenhouse', 'porch', 'cellar', 'dock', 'trolley', 'wagon'
]
const E_PARTS = ['slate roof', 'brass handle', 'iron legs', 'side pocket', 'round top', 'glass door', 'copper latch', 'stone arch', 'oak frame', 'steel hinge', 'canvas strap', 'tin spout', 'pine rail', 'leather grip', 'curved rim', 'heavy lid', 'wide shelf', 'maple knob', 'carved post', 'woven seat', 'arched beam', 'flat base']
const E_MATS = ['cedar', 'copper', 'pine', 'canvas', 'walnut', 'steel', 'oak', 'granite', 'brick', 'glass', 'maple', 'stone', 'birch', 'timber', 'iron', 'brass', 'bamboo', 'clay', 'leather', 'wool', 'linen', 'slate', 'bronze', 'ash']
const E_PROPS = ['drafty', 'dim', 'damp', 'worn', 'wobbly', 'locked', 'heavy', 'narrow', 'warm', 'bright', 'dry', 'new', 'steady', 'open', 'light', 'wide', 'dusty', 'sturdy', 'crooked', 'clean', 'rusty', 'smooth', 'chipped', 'quiet']
const E_LOCS = ['hillside', 'porch', 'garden', 'closet', 'kitchen', 'square', 'loft', 'creek', 'valley', 'cellar', 'attic', 'trunk', 'garage', 'station', 'pantry', 'canal', 'hallway', 'yard', 'barn', 'courtyard', 'landing', 'terrace', 'alcove', 'harbor']
const seenCateSigs = new Set()
let cateCount = 0, cateTries = 0
while (cateCount < 480 && cateTries < 20000) {
  cateTries++
  const subj = pick(E_OBJECTS)
  const slot = cateCount % 4
  const mode = Math.floor(cateCount / 4) % 4
  let rel, val, wrongVal, updVal, s1, qOpen, qYes, qNo, qUpd
  if (slot === 0) {
    rel = 'rel.has_part'
    val = pick(E_PARTS); wrongVal = pick(E_PARTS.filter(x => x !== val)); updVal = pick(E_PARTS.filter(x => x !== val && x !== wrongVal))
    s1 = pick([`The ${subj} has a ${val}.`, `Our ${subj} features a ${val}.`, `Notice the ${subj} has a ${val}.`])
    qOpen = pick([`What part does the ${subj} have?`, `Which feature is on the ${subj}?`])
    qYes = `Does the ${subj} have a ${val}?`
    qNo = `Does the ${subj} have a ${wrongVal}?`
    qUpd = `Actually, the ${subj} has a ${updVal}.`
  } else if (slot === 1) {
    rel = 'rel.made_of'
    val = pick(E_MATS); wrongVal = pick(E_MATS.filter(x => x !== val)); updVal = pick(E_MATS.filter(x => x !== val && x !== wrongVal))
    s1 = pick([`Our ${subj} is made of ${val}.`, `The ${subj} is built from ${val}.`, `That ${subj} is crafted of ${val}.`])
    qOpen = pick([`What is the ${subj} made of?`, `Which material is the ${subj} built from?`])
    qYes = `Is the ${subj} made of ${val}?`
    qNo = `Is the ${subj} made of ${wrongVal}?`
    qUpd = `Correction, the ${subj} is made of ${updVal}.`
  } else if (slot === 2) {
    rel = 'rel.has_prop'
    val = pick(E_PROPS); wrongVal = pick(E_PROPS.filter(x => x !== val)); updVal = pick(E_PROPS.filter(x => x !== val && x !== wrongVal))
    s1 = pick([`The ${subj} is ${val}.`, `Right now our ${subj} feels ${val}.`, `The old ${subj} looks ${val}.`])
    qOpen = pick([`How is the ${subj}?`, `What is the ${subj} like?`])
    qYes = `Is the ${subj} ${val}?`
    qNo = `Is the ${subj} ${wrongVal}?`
    qUpd = `Now the ${subj} is ${updVal}.`
  } else {
    rel = 'rel.at_loc'
    val = pick(E_LOCS); wrongVal = pick(E_LOCS.filter(x => x !== val)); updVal = pick(E_LOCS.filter(x => x !== val && x !== wrongVal))
    s1 = pick([`The ${subj} is in the ${val}.`, `We keep the ${subj} out by the ${val}.`, `Right now the ${subj} sits in the ${val}.`])
    qOpen = pick([`Where is the ${subj}?`, `Where do we keep the ${subj}?`])
    qYes = `Is the ${subj} in the ${val}?`
    qNo = `Is the ${subj} in the ${wrongVal}?`
    qUpd = `We moved the ${subj} to the ${updVal}.`
  }
  const cAssert = {type: 'tool.reason-assert', args: {rel, polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: val}}
  let rs = applyReasonAssert(emptyReasonState(), cAssert.args, {cs, turn: 0}).reason
  const turns = [{say: s1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [cAssert]}]
  if (cateCount % 2 === 1) {
    const oSubj = pick(E_OBJECTS.filter(x => x !== subj))
    const oMat = pick(E_MATS)
    const dAssert = {type: 'tool.reason-assert', args: {rel: 'rel.made_of', polarity: 'mod.pos', weight: 'wt.all', subject: oSubj, object: oMat}}
    rs = applyReasonAssert(rs, dAssert.args, {cs, turn: 1}).reason
    turns.push({say: `The ${oSubj} is made of ${oMat}.`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [dAssert]})
  }
  if (mode === 0) {
    const qr = solveReasonQuery(rs, {op: 'rop.check', rel, subject: subj, object: ''}, {cs, isWhQuestion: true})
    if (qr.verdict !== 'yes') continue
    turns.push({say: qOpen, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel, subject: subj}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
  } else if (mode === 1) {
    const qr = solveReasonQuery(rs, {op: 'rop.check', rel, subject: subj, object: val}, {cs})
    if (qr.verdict !== 'yes') continue
    turns.push({say: qYes, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel, subject: subj, object: val}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
  } else if (mode === 2) {
    turns.push({say: qNo, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel, subject: subj, object: wrongVal}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
  } else {
    const cUpd = {type: 'tool.reason-assert', args: {rel, polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: updVal}}
    const rsUpd = applyReasonAssert(rs, cUpd.args, {cs, turn: 2}).reason
    const qrUpd = solveReasonQuery(rsUpd, {op: 'rop.check', rel, subject: subj, object: ''}, {cs, isWhQuestion: true})
    if (qrUpd.verdict !== 'yes') continue
    turns.push({say: qUpd, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [cUpd]})
    turns.push({say: qOpen, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel, subject: subj}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]})
  }
  const sig = turns.map(t => t.say).join(' || ')
  if (seenCateSigs.has(sig) || turns.some(t => leaksEval(t.say))) continue
  seenCateSigs.add(sig)
  reasonRows.push({id: `rv9-cate-${++rIdx}`, family: 'category_e_property_memory', turns})
  cateCount++
}

// ---------- 4c2. Multi-clause & named-person facts (480 distinct convs, solver-verified + pronouns, Opus #2 / Astra #6/#7) ----------
const FEMALE_NAMES = new Set(['Beatrix', 'Nadia', 'Tessa', 'Freya', 'Sonia', 'Klara', 'Ingrid', 'Dina', 'Hana', 'Mina', 'Nora', 'Maya', 'Clara', 'Iris', 'Ruth', 'Elena', 'Talia', 'Priya', 'Lina'])
const PRO_CITY_Q = [
  p => `Which city is ${p} based in?`,
  p => `And ${p === 'she' ? 'her' : 'his'} home town, where is that?`,
  p => `What city does ${p} call home?`,
  p => `In which city is ${p} living?`
]
const PRO_JOB_Q = [
  p => `What is ${p === 'she' ? 'her' : 'his'} line of work?`,
  p => `What trade is ${p} in?`,
  p => `Which job does ${p} hold?`,
  p => `What is ${p === 'she' ? 'her' : 'his'} occupation?`
]
let mcCount = 0, mcTries = 0
const seenMc = new Set()
while (mcCount < 720 && mcTries < 30000) {
  mcTries++
  let turns, qArgs, qWh = true
  const kind = mcTries % 4 // Rotate by mcTries, NOT mcCount (Opus #2 fix!)
  const singleMc = mcTries % 3 === 0 // ~33% single-message
  if (kind === 0) {
    // 2-3 facts in one sentence about an object (Astra #8; Math.floor(mcTries/4)%2 balances made_of & has_part!)
    const obj = pick(E_OBJECTS), mat = pick(E_MATS), part = pick(E_PARTS), loc = pick(E_LOCS)
    const threeFacts = mcTries % 12 === 0
    const say1 = threeFacts
      ? `The ${obj} is made of ${mat}, has a ${part}, and sits in the ${loc}.`
      : `The ${obj} is made of ${mat} and has a ${part}.`
    const pickSlot = threeFacts ? (Math.floor(mcTries / 12) % 3) : (Math.floor(mcTries / 4) % 2)
    const t0Calls = [
      {type: 'tool.reason-assert', args: {rel: 'rel.made_of', polarity: 'mod.pos', weight: 'wt.all', subject: obj, object: mat}},
      {type: 'tool.reason-assert', args: {rel: 'rel.has_part', polarity: 'mod.pos', weight: 'wt.all', subject: obj, object: part}},
      ...(threeFacts ? [{type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: obj, object: loc}}] : [])
    ]
    const relQ = pickSlot === 0 ? 'rel.made_of' : (pickSlot === 1 ? 'rel.has_part' : 'rel.at_loc')
    const q = pickSlot === 0 ? `What is the ${obj} made of?` : (pickSlot === 1 ? `What part does the ${obj} have?` : `Where is the ${obj}?`)
    qArgs = {op: 'rop.check', rel: relQ, subject: obj}
    turns = singleMc
      ? [{say: `${say1} ${q}`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [...t0Calls, {type: 'tool.reason-query', args: qArgs}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: `verdict.${t0Calls.length + 1}`}}]}]
      : [
        {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: t0Calls},
        {say: q, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
          {type: 'tool.reason-query', args: qArgs},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
        ]}
      ]
  } else if (kind === 1) {
    // Named person job + city (solver-verified incl. openQuery is_a, Astra #7)
    const person = pick(NAMES), job = pick(JOBS), city = pick(CITIES)
    const say1 = pick([`${person} is ${art(job)} ${job} based in ${city}.`, `${person} works as ${art(job)} ${job} and lives in ${city}.`])
    const askCity = Math.floor(mcTries / 4) % 2 === 1
    qArgs = {op: 'rop.check', rel: askCity ? 'rel.at_loc' : 'rel.is_a', subject: person}
    const q = askCity ? `Which city is ${person} based in?` : `What job does ${person} do?`
    const t0Calls = [
      {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: person, object: job}},
      {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: person, object: city}}
    ]
    turns = singleMc
      ? [{say: `${say1} ${q}`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [...t0Calls, {type: 'tool.reason-query', args: qArgs}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}]}]
      : [
        {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: t0Calls},
        {say: q, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
          {type: 'tool.reason-query', args: qArgs},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
        ]}
      ]
  } else if (kind === 2) {
    // Two distinct objects in one turn with made_of + has_part (NO double rel.at_loc on Turn 0!)
    const o1 = pick(E_OBJECTS), o2 = pick(E_OBJECTS.filter(x => x !== o1))
    const m1 = pick(E_MATS), part2 = pick(E_PARTS)
    const say1 = `The ${o1} is made of ${m1} and the ${o2} has a ${part2}.`
    const askFirst = Math.floor(mcTries / 4) % 2 === 0
    qArgs = askFirst
      ? {op: 'rop.check', rel: 'rel.made_of', subject: o1}
      : {op: 'rop.check', rel: 'rel.has_part', subject: o2}
    const q = askFirst ? `What is the ${o1} made of?` : `What part does the ${o2} have?`
    const t0Calls = [
      {type: 'tool.reason-assert', args: {rel: 'rel.made_of', polarity: 'mod.pos', weight: 'wt.all', subject: o1, object: m1}},
      {type: 'tool.reason-assert', args: {rel: 'rel.has_part', polarity: 'mod.pos', weight: 'wt.all', subject: o2, object: part2}}
    ]
    turns = singleMc
      ? [{say: `${say1} ${q}`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [...t0Calls, {type: 'tool.reason-query', args: qArgs}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}]}]
      : [
        {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: t0Calls},
        {say: q, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
          {type: 'tool.reason-query', args: qArgs},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
        ]}
      ]
  } else {
    // Single named person + varied non-eval pronoun follow-up (Opus #2 fix!)
    const person = pick(NAMES), job = pick(JOBS), city = pick(CITIES)
    const pro = FEMALE_NAMES.has(person) ? 'she' : 'he'
    const say1 = pick([`${person} is ${art(job)} ${job} who lives in ${city}.`, `${person} works as ${art(job)} ${job} and stays in ${city}.`])
    const askCity = mcTries % 8 === 3
    qArgs = {op: 'rop.check', rel: askCity ? 'rel.at_loc' : 'rel.is_a', subject: person}
    const q = askCity ? pick(PRO_CITY_Q)(pro) : pick(PRO_JOB_Q)(pro)
    const t0Calls = [
      {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: person, object: job}},
      {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: person, object: city}}
    ]
    turns = singleMc
      ? [{say: `${say1} ${q}`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [...t0Calls, {type: 'tool.reason-query', args: qArgs}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}]}]
      : [
        {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: t0Calls},
        {say: q, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
          {type: 'tool.reason-query', args: qArgs},
          {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
        ]}
      ]
  }
  const sig = turns.map(t => t.say).join(' || ')
  if (seenMc.has(sig) || turns.some(t => leaksEval(t.say))) continue
  // Oracle-verify EVERY multiclause_and_person conversation through solveReasonQuery (Astra #7)
  let rsV = emptyReasonState()
  for (const c of turns[0].calls.filter(x => x.type === 'tool.reason-assert')) rsV = applyReasonAssert(rsV, c.args, {cs, turn: 0}).reason
  const qrV = solveReasonQuery(rsV, qArgs, {cs, isWhQuestion: qWh})
  if (qrV.verdict !== 'yes') continue
  seenMc.add(sig)
  reasonRows.push({id: `rv9-mc-${++rIdx}`, family: 'multiclause_and_person', turns})
  mcCount++
}
if (mcCount !== 720) throw Error(`multiclause_and_person fell short: ${mcCount}/720`)

// ---------- 4c3. Astra #8: Story facts overriding KB habitat/traits (360 convs) ----------
const STORY_ANIMALS = ['badger', 'otter', 'fox', 'wolf', 'bear', 'eagle', 'owl', 'rabbit', 'deer', 'crow', 'hawk', 'frog', 'robin', 'swan', 'seal', 'goat']
const STORY_HABS = ['cliffs', 'harbor', 'orchard', 'cellar', 'loft', 'meadow', 'quarry', 'lighthouse', 'canyon', 'attic', 'marsh', 'ridge']
const STORY_PARTS = ['silver collar', 'brass bell', 'blue band', 'copper tag', 'red scarf', 'iron ring', 'leather belt', 'painted stripe']
let ovMade = 0, ovTries = 0
const seenOv = new Set()
while (ovMade < 360 && ovTries < 8000) {
  ovTries++
  const animal = pick(STORY_ANIMALS), hab = pick(STORY_HABS), part = pick(STORY_PARTS)
  const s1 = pick([
    `In our story, the ${animal} lives in the ${hab} and wears a ${part}.`,
    `In this story, the ${animal} stays in the ${hab} and has a ${part}.`,
    `For the story, the ${animal} lives near the ${hab} and carries a ${part}.`
  ])
  const askLoc = ovMade % 2 === 0
  const q = askLoc ? `Where does the ${animal} live?` : `What does the ${animal} have?`
  const qRel = askLoc ? 'rel.at_loc' : 'rel.has_part'
  const sig = `${s1}||${q}`
  if (seenOv.has(sig) || leaksEval(s1) || leaksEval(q)) continue
  let rsOv = applyReasonAssert(emptyReasonState(), {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: animal, object: hab}, {cs, turn: 0}).reason
  rsOv = applyReasonAssert(rsOv, {rel: 'rel.has_part', polarity: 'mod.pos', weight: 'wt.all', subject: animal, object: part}, {cs, turn: 0}).reason
  const qrOv = solveReasonQuery(rsOv, {op: 'rop.check', rel: qRel, subject: animal, object: ''}, {cs, isWhQuestion: true})
  if (qrOv.verdict !== 'yes' || !qrOv.values?.includes(askLoc ? hab : part)) continue
  seenOv.add(sig)
  reasonRows.push({
    id: `rv9-ovkb-${++rIdx}`, family: 'story_entity_override_kb',
    turns: [
      {say: s1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: animal, object: hab}},
        {type: 'tool.reason-assert', args: {rel: 'rel.has_part', polarity: 'mod.pos', weight: 'wt.all', subject: animal, object: part}}
      ]},
      {say: q, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: qRel, subject: animal}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
      ]}
    ]
  })
  ovMade++
}

// ---------- 4c4. Astra #G: Location-based rules with explicit exception (300 convs) ----------
const G_PROPS = ['nocturnal', 'shy', 'hardy', 'swift', 'silent', 'rare', 'calm', 'tough', 'agile', 'alert']
let gLocMade = 0, gLocTries = 0
const seenGLoc = new Set()
while (gLocMade < 300 && gLocTries < 8000) {
  gLocTries++
  const hab = pick(STORY_HABS), prop = pick(G_PROPS)
  const exc = pick(STORY_ANIMALS), mem = pick(STORY_ANIMALS.filter(a => a !== exc))
  const isExc = gLocMade % 2 === 0
  const s1 = `Every creature in the ${hab} is ${prop}, except the ${exc}.`
  const s2 = isExc ? `The ${exc} lives in the ${hab}.` : `The ${mem} lives in the ${hab}.`
  const q = isExc ? `Is the ${exc} ${prop}?` : `Is the ${mem} ${prop}?`
  const exp = isExc ? 'no' : 'yes'
  const sig = `${s1}||${s2}||${q}`
  if (seenGLoc.has(sig) || leaksEval(s1) || leaksEval(s2) || leaksEval(q)) continue
  let rsG = applyReasonAssert(emptyReasonState(), {rel: 'rel.implies', polarity: 'mod.pos', weight: 'wt.all', subject: hab, object: prop}, {cs, turn: 0}).reason
  rsG = applyReasonAssert(rsG, {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: exc, object: prop}, {cs, turn: 0}).reason
  rsG = applyReasonAssert(rsG, {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: isExc ? exc : mem, object: hab}, {cs, turn: 1}).reason
  const qrG = solveReasonQuery(rsG, {op: 'rop.check', rel: 'rel.has_prop', subject: isExc ? exc : mem, object: prop}, {cs})
  if (qrG.verdict !== exp) continue
  seenGLoc.add(sig)
  reasonRows.push({
    id: `rv9-gloc-${++rIdx}`, family: 'location_rule_with_exception', verdict: exp,
    turns: [
      {say: s1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-assert', args: {rel: 'rel.implies', polarity: 'mod.pos', weight: 'wt.all', subject: hab, object: prop}},
        {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: exc, object: prop}}
      ]},
      {say: s2, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: isExc ? exc : mem, object: hab}}
      ]},
      {say: q, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: isExc ? exc : mem, object: prop}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
      ]}
    ]
  })
  gLocMade++
}

// ---------- 4c5. Astra #9: Unanswerable questions with NO prior quantities (240 convs -> abstain, no reason-calc!) ----------
const UNK_ITEMS = ['apples', 'coins', 'books', 'keys', 'pencils', 'letters', 'tickets', 'cups', 'bottles', 'plates', 'stamps', 'cards']
const UNK_PLACES = ['pantry', 'pocket', 'drawer', 'satchel', 'closet', 'jar', 'wallet', 'basket', 'garage', 'desk']
const UNK_TPL = [
  (x, p) => ({say: `How many ${x} remain in my ${p} right now?`, subj: x, rel: 'rel.at_loc', obj: p}),
  (x, p) => ({say: `How many ${x} are currently inside the ${p}?`, subj: x, rel: 'rel.at_loc', obj: p}),
  (x, p) => ({say: `Do you know the exact count of ${x} in the ${p}?`, subj: x, rel: 'rel.at_loc', obj: p}),
  (x, p) => ({say: `What is the weight of the ${x} left in my ${p}?`, subj: x, rel: 'rel.has_prop', obj: 'weight'}),
  (x, p) => ({say: `At what time did the ${p} lock close yesterday?`, subj: p, rel: 'rel.has_prop', obj: ''}),
  (x, p) => ({say: `How much did my neighbour pay for those ${x}?`, subj: x, rel: 'rel.has_prop', obj: ''})
]
let unkMade = 0, unkTries = 0
const seenUnk = new Set()
while (unkMade < 240 && unkTries < 4000) {
  unkTries++
  const x = pick(UNK_ITEMS), p = pick(UNK_PLACES)
  const item = UNK_TPL[unkTries % UNK_TPL.length](x, p)
  if (seenUnk.has(item.say) || leaksEval(item.say)) continue
  const qr = solveReasonQuery(emptyReasonState(), {op: 'rop.check', rel: item.rel, subject: item.subj, object: item.obj}, {cs, isWhQuestion: !item.obj})
  if (qr.verdict !== 'unknown') continue
  seenUnk.add(item.say)
  reasonRows.push({
    id: `rv9-unkq-${++rIdx}`, family: 'unanswerable_no_quantities', verdict: 'unknown',
    turns: [{
      say: item.say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
      calls: [
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: item.rel, subject: item.subj, ...(item.obj ? {object: item.obj} : {})}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
      ]
    }]
  })
  unkMade++
}

// ---------- 4d. Non-motion everyday story negatives for reasoning (Opus §2B: avoid spurious moves_to) ----------
const NON_MOTION_VERBS = ['fixed', 'painted', 'tuned', 'washed', 'repaired', 'cleaned', 'folded', 'sorted', 'checked', 'measured', 'helped', 'called', 'greeted', 'watched', 'praised', 'sketched']
const NON_MOTION_OBJS = ['tap', 'fence', 'guitar', 'jacket', 'clock', 'desk', 'sheet', 'notes', 'pump', 'board', 'frame', 'stove', 'gate', 'lamp', 'radio', 'shelf']
for (let i = 0; i < 180; i++) {
  const actor = pick(NAMES)
  const verb = NON_MOTION_VERBS[i % NON_MOTION_VERBS.length]
  const obj = NON_MOTION_OBJS[(i * 3) % NON_MOTION_OBJS.length]
  const say = i % 3 === 0
    ? `${actor} ${verb} the ${obj}.`
    : i % 3 === 1
      ? `Yesterday ${actor} ${verb} the ${obj} in the afternoon.`
      : `After lunch ${actor} ${verb} the ${obj} carefully.`
  if (leaksEval(say)) continue
  reasonRows.push({
    id: `rv9-nomot-${++rIdx}`, family: 'non_motion_story_negative',
    turns: [{say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: 'plain', topic: 'other', tone: 'neutral', move: 'none', field: null, kind: 'none', about: null}]
  })
}

// ---------- 4d2. Grammatical, oracle-verified modus ponens (Opus D fix) ----------
const MP_SPECS = [
  {cond: 'wings', rel1: 'rel.has_part', cons: 'fly', rel2: 'rel.capable_of',
    s1: s => `If ${s} has wings, then ${s} can fly.`, s2: s => `${s} has wings.`, q: s => `Can ${s} fly?`},
  {cond: 'ticket', rel1: 'rel.has_part', cons: 'board', rel2: 'rel.capable_of',
    s1: s => `If ${s} has a ticket, then ${s} can board.`, s2: s => `${s} has a ticket.`, q: s => `Can ${s} board?`},
  {cond: 'key', rel1: 'rel.has_part', cons: 'enter', rel2: 'rel.capable_of',
    s1: s => `If ${s} has a key, then ${s} can enter.`, s2: s => `${s} has a key.`, q: s => `Can ${s} enter?`},
  {cond: 'badge', rel1: 'rel.has_part', cons: 'enter', rel2: 'rel.capable_of',
    s1: s => `If ${s} has a badge, then ${s} can enter.`, s2: s => `${s} has a badge.`, q: s => `Can ${s} enter?`},
  {cond: 'permit', rel1: 'rel.has_part', cons: 'park', rel2: 'rel.capable_of',
    s1: s => `If ${s} has a permit, then ${s} can park.`, s2: s => `${s} has a permit.`, q: s => `Can ${s} park?`},
  {cond: 'gills', rel1: 'rel.has_part', cons: 'swim', rel2: 'rel.capable_of',
    s1: s => `If ${s} has gills, then ${s} can swim.`, s2: s => `${s} has gills.`, q: s => `Can ${s} swim?`},
  {cond: 'frost', rel1: 'rel.has_prop', cons: 'icy', rel2: 'rel.has_prop',
    s1: s => `If the ${s} has frost, then the ${s} is icy.`, s2: s => `The ${s} has frost.`, q: s => `Is the ${s} icy?`},
  {cond: 'rust', rel1: 'rel.has_prop', cons: 'brittle', rel2: 'rel.has_prop',
    s1: s => `If the ${s} has rust, then the ${s} is brittle.`, s2: s => `The ${s} has rust.`, q: s => `Is the ${s} brittle?`},
  {cond: 'moss', rel1: 'rel.has_prop', cons: 'damp', rel2: 'rel.has_prop',
    s1: s => `If the ${s} has moss, then the ${s} is damp.`, s2: s => `The ${s} has moss.`, q: s => `Is the ${s} damp?`},
  {cond: 'dust', rel1: 'rel.has_prop', cons: 'dirty', rel2: 'rel.has_prop',
    s1: s => `If the ${s} has dust, then the ${s} is dirty.`, s2: s => `The ${s} has dust.`, q: s => `Is the ${s} dirty?`},
  {cond: 'crack', rel1: 'rel.has_part', cons: 'fragile', rel2: 'rel.has_prop',
    s1: s => `If the ${s} has a crack, then the ${s} is fragile.`, s2: s => `The ${s} has a crack.`, q: s => `Is the ${s} fragile?`},
  {cond: 'insulation', rel1: 'rel.has_part', cons: 'warm', rel2: 'rel.has_prop',
    s1: s => `If the ${s} has insulation, then the ${s} is warm.`, s2: s => `The ${s} has insulation.`, q: s => `Is the ${s} warm?`}
]
const MP_OBJ_SUBJS = ['gate', 'roof', 'step', 'wall', 'shed', 'deck', 'rail', 'bench', 'pipe', 'path', 'crate', 'lamp']
const seenMp = new Set()
let mpMade = 0, mpTries = 0
while (mpMade < 200 && mpTries < 4000) {
  mpTries++
  const sp = MP_SPECS[mpTries % MP_SPECS.length]
  const subj = sp.rel2 === 'rel.capable_of' ? pick(NAMES) : pick(MP_OBJ_SUBJS)
  const say1 = sp.s1(subj), say2 = sp.s2(subj), say3 = sp.q(subj)
  const sig = `${say1}||${say2}||${say3}`
  if (seenMp.has(sig) || leaksEval(say1) || leaksEval(say2) || leaksEval(say3)) continue
  let rs = applyReasonAssert(emptyReasonState(), {rel: 'rel.implies', polarity: 'mod.pos', weight: 'wt.all', subject: sp.cond, object: sp.cons}, {cs, turn: 0}).reason
  rs = applyReasonAssert(rs, {rel: sp.rel1, polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: sp.cond}, {cs, turn: 1}).reason
  const qr = solveReasonQuery(rs, {op: 'rop.check', rel: sp.rel2, subject: subj, object: sp.cons}, {cs})
  if (qr.verdict !== 'yes') continue
  seenMp.add(sig)
  reasonRows.push({
    id: `rv9-imp-${++rIdx}`,
    family: 'modus_ponens',
    verdict: 'yes',
    turns: [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: 'rel.implies', polarity: 'mod.pos', weight: 'wt.all', subject: sp.cond, object: sp.cons}}]},
      {say: say2, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: sp.rel1, polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: sp.cond}}]},
      {say: say3, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: sp.rel2, subject: subj, object: sp.cons}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}
    ]
  })
  mpMade++
}

// Add 240 third-party role frame-lookup / frame-confirm rows into reasoning batch too!
const ROLE_SET_TPL = {
  name: [(r, v) => `My ${r}'s name is ${v}.`, (r, v) => `My ${r} is called ${v}.`, (r, v) => `We call my ${r} ${v}.`, (r, v) => `By the way, my ${r} goes by ${v}.`],
  city: [(r, v) => `My ${r} lives in ${v}.`, (r, v) => `My ${r} is based in ${v}.`, (r, v) => `My ${r} moved to ${v}.`, (r, v) => `My ${r} stays in ${v}.`],
  work: [(r, v) => `My ${r} works as ${art(v)} ${v}.`, (r, v) => `My ${r} is ${art(v)} ${v}.`, (r, v) => `My ${r}'s job is ${v}.`],
  hobby: [(r, v) => `My ${r} enjoys ${v}.`, (r, v) => `My ${r}'s hobby is ${v}.`, (r, v) => `On weekends my ${r} loves ${v}.`],
  likes: [(r, v) => `My ${r} likes ${v}.`, (r, v) => `My ${r} is really fond of ${v}.`, (r, v) => `My ${r} always picks ${v}.`]
}
const ROLE_ASK_TPL = {
  name: [r => `What is my ${r}'s name?`, r => `What is my ${r} called?`, r => `Remind me what my ${r}'s name is.`],
  city: [r => `Where does my ${r} live?`, r => `Which city is my ${r} in?`, r => `Tell me where my ${r} lives.`],
  work: [r => `What does my ${r} do?`, r => `What is my ${r}'s job?`, r => `Where does my ${r}'s work lie?`],
  hobby: [r => `What is my ${r}'s hobby?`, r => `What does my ${r} enjoy?`],
  likes: [r => `What does my ${r} like?`, r => `Remind me what my ${r} likes.`]
}
const USER_ASK_TPL = {
  name: ['What is my name?', 'Remind me of my name.', 'Do you remember what I am called?'],
  city: ['Where do I live?', 'Which city am I based in?', 'Do you remember my city?'],
  work: ['What is my job?', 'What do I do for work?'],
  hobby: ['What is my hobby?', 'What do I do for fun?'],
  likes: ['What do I like?', 'Remind me what I enjoy.']
}

const AGES = ['19', '22', '25', '28', '31', '34', '37', '41', '45', '49', '53', '58', '63', '68']
const FEELINGS_POOL = ['calm', 'focused', 'cheerful', 'curious', 'hopeful', 'restless', 'tired', 'relieved']
const GOALS_POOL = ['learn Italian', 'run a marathon', 'build a cabin', 'write a book', 'restore a boat', 'plant an orchard']
const ALL_KNOWN_FIELDS = ['name', 'age', 'city', 'work', 'hobby', 'likes', 'feeling', 'goal']
const valPool = {name: NAMES, age: AGES, city: CITIES, work: JOBS, hobby: HOBBIES, likes: LIKES, feeling: FEELINGS_POOL, goal: GOALS_POOL}
function seedDistractorFields(knownObj, exclude = [], minExtra = 2, maxExtra = 4) {
  const count = minExtra + Math.floor(rand() * (maxExtra - minExtra + 1))
  const avail = shuffle(ALL_KNOWN_FIELDS.filter(f => !exclude.includes(f) && !knownObj[f]))
  for (const f of avail.slice(0, count)) knownObj[f] = pick(valPool[f])
  return knownObj
}
const setUserTpl = {
  name: v => `My name is ${v}.`,
  city: v => `I live in ${v}.`,
  work: v => `I work as ${art(v)} ${v}.`,
  hobby: v => `My hobby is ${v}.`,
  likes: v => `I like ${v}.`
}

for (let i = 0; i < 240; i++) {
  const fld = pick(['name', 'city', 'work', 'hobby', 'likes'])
  const role = fld === 'name' ? pick(ROLES) : pick(HUMAN_ROLES)
  const uVal = pick(valPool[fld])
  const rVal = pick(valPool[fld].filter(v => v !== uVal))
  const otherRole = pick((fld === 'name' ? ROLES : HUMAN_ROLES).filter(x => x !== role))
  const t1 = {say: setUserTpl[fld](uVal), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [[fld, uVal]], traits: [], sketch: null, act: 'plain', topic: 'other', tone: 'neutral', move: 'none', field: null, kind: 'none', about: null}
  const t2 = {say: pick(ROLE_SET_TPL[fld])(role, rVal), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-set', args: {subject: 'party.user', field: 'field.' + fld, value: rVal, role}}]}
  const askKind = i % 3
  const t3 = askKind === 0
    ? {say: pick(ROLE_ASK_TPL[fld])(role), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fld, role}}]}
    : askKind === 1
      ? {say: pick(USER_ASK_TPL[fld]), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fld}}]}
      : {say: pick(ROLE_ASK_TPL[fld])(otherRole), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fld, role: otherRole}}]}
  if ([t1, t2, t3].some(t => leaksEval(t.say))) continue
  reasonRows.push({id: `rv9-role-${++rIdx}`, family: 'third_party_lookup', turns: [t1, t2, t3]})
}

// ---------- 4e. Opus §B1: 5x5 (told field X, asked DIFFERENT unknown field Y) + multi-known lookups ----------
const UNASKED_FIELDS = ['name', 'city', 'work', 'hobby', 'likes']
const UNASKED_ASK_TPL = {
  name: ['What is my name?', 'What am I called?', 'Do you know my name?', 'Remind me what my name is.', 'Can you tell me my name?', 'Who am I called?'],
  city: ['Where do I live?', 'Which city do I live in?', 'Do you know my hometown?', 'What city am I based in?', 'Where am I located?', 'Do you remember where I live?'],
  work: ['What is my job?', 'What is my occupation?', 'What do I do for a living?', 'What do I do for work?', 'Do you know my profession?', 'Where do I work?'],
  hobby: ['What is my hobby?', 'What are my hobbies?', 'What do I do for fun?', 'What do I enjoy doing in my free time?', 'Do you know my hobby?', 'What pastime do I have?'],
  likes: ['What do I like?', 'What are my favorite things?', 'Do you remember what I like?', 'What am I fond of?', 'Remind me what I enjoy.', 'What tastes do I have?']
}
for (let i = 0; i < 1500; i++) {
  const fAsked = UNASKED_FIELDS[i % 5]
  const others = ALL_KNOWN_FIELDS.filter(f => f !== fAsked)
  const kCount = 2 + (i % 3) // ALWAYS 2..4 distractor fields known, asked field ALWAYS unknown (breaks single-known shortcut!)
  const knownFields = shuffle(others).slice(0, kCount)
  const knownObj = blankKnown()
  const seedMode = i % 3
  const turns = []
  if (seedMode === 0) {
    // All 2..4 known distractor fields seeded directly in session state
    for (const f of knownFields) knownObj[f] = pick(valPool[f])
    turns.push({say: pick(UNASKED_ASK_TPL[fAsked]), drawn: 'nothing', known: knownObj, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fAsked}}]})
  } else {
    // Stated in Turn 0 + 1..3 additional distractor fields seeded so >=2 fields are known on Turn 1!
    const statedCandidates = knownFields.filter(f => setUserTpl[f])
    const stated = statedCandidates[0] ?? pick(UNASKED_FIELDS.filter(f => f !== fAsked))
    const statedVal = pick(valPool[stated])
    for (const f of knownFields.filter(x => x !== stated)) knownObj[f] = pick(valPool[f])
    if (Object.values(knownObj).filter(Boolean).length < 1) seedDistractorFields(knownObj, [fAsked, stated], 1, 3)
    turns.push({say: setUserTpl[stated](statedVal), drawn: 'nothing', known: knownObj, talk: 0, facts: [[stated, statedVal]], traits: [], sketch: null, act: 'plain', topic: stated === 'city' ? 'place' : stated === 'work' ? 'work' : 'other', tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null})
    turns.push({say: pick(UNASKED_ASK_TPL[fAsked]), drawn: 'nothing', known: null, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fAsked}}]})
  }
  if (turns.some(t => leaksEval(t.say))) continue
  reasonRows.push({id: `rv9-unask-${++rIdx}`, family: 'unasked_field_lookup', turns})
}
// 600 deduplicated multi-known A_visitor_memory / multi_known_lookup contrasts across ALL 8 fields (asked field + 2..4 distractors!)
const ALL_ASK_TPL = {
  ...UNASKED_ASK_TPL,
  age: ['How old am I?', 'What is my age?', 'Do you remember how old I am?', 'Remind me of my age.'],
  feeling: ['How am I feeling?', 'How did I say I feel?', 'Remind me of my mood.'],
  goal: ['What is my goal?', 'Remind me what I aim to do.', 'What goal did I mention?']
}
const seenMknown = new Set()
let mkMade = 0, mkTries = 0
while (mkMade < 600 && mkTries < 12000) {
  mkTries++
  const fAsked = ALL_KNOWN_FIELDS[mkTries % ALL_KNOWN_FIELDS.length]
  const knownObj = blankKnown()
  knownObj[fAsked] = pick(valPool[fAsked])
  seedDistractorFields(knownObj, [fAsked], 2, 4) // total 3..5 known fields
  const say = pick(ALL_ASK_TPL[fAsked])
  const sig = `${say}|${JSON.stringify(knownObj)}`
  if (seenMknown.has(sig) || leaksEval(say)) continue
  seenMknown.add(sig)
  reasonRows.push({
    id: `rv9-mknown-${++rIdx}`,
    family: mkMade % 2 === 0 ? 'multi_known_lookup' : 'A_visitor_memory',
    turns: [{say, drawn: 'nothing', known: knownObj, talk: pick([0, 1, 2, 4, 6]), facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fAsked}}]}]
  })
  mkMade++
}

// ---------- 4f. Current residence vs origin separation (Astra #5 — NEVER conflate origin/birthplace with field.city!) ----------
const ORIGIN_PLACES = ['Peru', 'Chile', 'Dublin', 'Canada', 'Spain', 'Poland', 'Japan', 'Brazil', 'Greece', 'Kenya', 'Norway', 'Mexico', 'Egypt', 'Turkey', 'Sweden', 'India', 'Italy', 'Wales', 'Vienna', 'Munich', 'Athens', 'Cairo', 'Seoul', 'Lima', 'Quito', 'Tunis']
const RESIDE_SET_TPL = [
  p => `I live in ${p}.`,
  p => `I am based in ${p}.`,
  p => `My home city is ${p}.`,
  p => `I currently live in ${p}.`,
  p => `I stay in ${p} these days.`,
  p => `My current home is ${p}.`,
  p => `I reside in ${p}.`,
  p => `Right now I live in ${p}.`,
  p => `Home for me right now is ${p}.`,
  p => `These days I am living in ${p}.`
]
const ORIGIN_ONLY_TPL = [
  p => `I come from ${p}.`,
  p => `I am originally from ${p}.`,
  p => `I grew up in ${p}.`,
  p => `I was born in ${p}.`,
  p => `I moved here from ${p}.`
]
const RESIDE_ASK_TPL = ['Where do I live?', 'Which city do I live in?', 'What is my home city?', 'Where am I based?']
let origMade = 0, origTries = 0
const seenOrig = new Set()
while (origMade < 400 && origTries < 8000) {
  origTries++
  const place = pick(ORIGIN_PLACES)
  const mode = origTries % 3
  let turns
  if (mode === 0) {
    // Current residence only -> sets field.city
    const say1 = pick(RESIDE_SET_TPL)(place)
    const say2 = pick(RESIDE_ASK_TPL)
    turns = [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [['city', place]], traits: [], sketch: null, act: 'plain', topic: 'place', tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null},
      {say: say2, drawn: 'nothing', known: null, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.city'}}]}
    ]
  } else if (mode === 1) {
    // Origin + current residence -> ONLY current residence goes into field.city!
    const curCity = pick(CITIES.filter(c => c !== place))
    const say1 = `${pick(ORIGIN_ONLY_TPL)(place).replace(/\.$/, '')} and now I live in ${curCity}.`
    const say2 = pick(RESIDE_ASK_TPL)
    turns = [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [['city', curCity]], traits: [], sketch: null, act: 'plain', topic: 'place', tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null},
      {say: say2, drawn: 'nothing', known: null, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.city'}}]}
    ]
  } else {
    // Origin only (no current residence given) -> field.city stays NULL, lookup returns "I don't know that yet."
    const say1 = pick(ORIGIN_ONLY_TPL)(place)
    const say2 = pick(RESIDE_ASK_TPL)
    turns = [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: 'interest', topic: 'place', tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null},
      {say: say2, drawn: 'nothing', known: null, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.city'}}]}
    ]
  }
  const sig = turns.map(t => t.say).join(' || ')
  if (seenOrig.has(sig) || turns.some(t => leaksEval(t.say))) continue
  seenOrig.add(sig)
  reasonRows.push({id: `rv9-orig-${++rIdx}`, family: 'origin_and_residence', turns})
  origMade++
}
if (origMade !== 400) throw Error(`origin_and_residence fell short: ${origMade}/400`)

// ---------- 4f2. Opus #1: rop.temporal movement stories (600 convs — carried + self-moving, 1-msg + multi-msg) ----------
const MOV_ITEMS = ['bike', 'lantern', 'parcel', 'helmet', 'kettle', 'satchel', 'crate', 'stool', 'bucket', 'compass', 'blanket', 'jacket', 'ladder', 'camera', 'violin', 'helmet', 'bottle', 'folder']
const MOV_PLACES = ['shed', 'garage', 'yard', 'porch', 'cellar', 'attic', 'hallway', 'kitchen', 'pantry', 'garden', 'studio', 'loft', 'balcony', 'closet', 'office', 'terrace', 'alcove', 'lobby']
const MOV_CARRY_VERBS = ['carries', 'brings', 'moves', 'takes', 'puts']
const MOV_SELF_VERBS = ['walks', 'goes', 'runs', 'drives', 'heads']
let movMade = 0, movTries = 0
const seenMov = new Set()
while (movMade < 600 && movTries < 12000) {
  movTries++
  const carried = movTries % 5 < 3 // 60% transitive person-carries-object
  const singleMov = movTries % 2 === 0 // 50% single-message!
  const nMoves = 1 + (movTries % 5) // 1..5 moves
  const locs = shuffle(MOV_PLACES).slice(0, nMoves + 1)
  const actor = pick(NAMES)
  const subj = carried ? pick(MOV_ITEMS) : actor
  const sents = [], allCalls = []
  let rs = emptyReasonState()
  const initSay = carried ? `The ${subj} is in the ${locs[0]}.` : `${subj} is in the ${locs[0]}.`
  const initCall = {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: locs[0]}}
  rs = applyReasonAssert(rs, initCall.args, {cs, turn: 0}).reason
  sents.push({say: initSay, calls: [initCall]})
  allCalls.push(initCall)
  for (let m = 1; m <= nMoves; m++) {
    const v = carried ? pick(MOV_CARRY_VERBS) : pick(MOV_SELF_VERBS)
    const mvSay = carried
      ? (v === 'puts' ? `${actor} puts the ${subj} in the ${locs[m]}.` : `${actor} ${v} the ${subj} to the ${locs[m]}.`)
      : `${subj} ${v} to the ${locs[m]}.`
    const mvCall = {type: 'tool.reason-assert', args: {rel: 'rel.moves_to', polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: locs[m]}}
    rs = applyReasonAssert(rs, mvCall.args, {cs, turn: m}).reason
    sents.push({say: mvSay, calls: [mvCall]})
    allCalls.push(mvCall)
  }
  const askYesNo = movTries % 4 === 3
  const qLoc = askYesNo ? (movTries % 8 === 3 ? locs.at(-1) : locs[0]) : ''
  const qSay = askYesNo
    ? (carried ? `Is the ${subj} in the ${qLoc} now?` : `Is ${subj} in the ${qLoc} now?`)
    : (carried ? `Where is the ${subj} now?` : `Where is ${subj} now?`)
  const qArgs = {op: 'rop.temporal', rel: 'rel.at_loc', subject: subj, ...(qLoc ? {object: qLoc} : {})}
  const qr = solveReasonQuery(rs, qArgs, {cs, isWhQuestion: !askYesNo})
  const wantV = askYesNo ? (qLoc === locs.at(-1) ? 'yes' : 'no') : 'yes'
  if (qr.verdict !== wantV) continue
  const turns = singleMov
    ? [{say: [...sents.map(x => x.say), qSay].join(' '), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [...allCalls, {type: 'tool.reason-query', args: qArgs}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: `verdict.${allCalls.length + 1}`}}]}]
    : [
      ...sents.map(x => ({say: x.say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: x.calls})),
      {say: qSay, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: qArgs}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}
    ]
  const sig = turns.map(t => t.say).join(' || ')
  if (seenMov.has(sig) || turns.some(t => leaksEval(t.say))) continue
  seenMov.add(sig)
  reasonRows.push({id: `rv9-mov-${++rIdx}`, family: 'temporal_movement_stories', turns})
  movMade++
}
if (movMade !== 600) throw Error(`temporal_movement_stories fell short: ${movMade}/600`)

// ---------- 4g. Milestone 5: kb_to_reason_followon (800 convs — 500 KF pronoun + 300 two-entity earlier-subject) ----------
const KB_ANIMAL_POOL = [
  {term: 'dolphin', pro: 'they', sg: 'dolphin', qTax: 'mammal', expTax: 'yes', qCap: 'swim', expCap: 'yes', qBad: 'fly', expBad: 'no', kbField: 'kb.habitat'},
  {term: 'penguin', pro: 'they', sg: 'penguin', qTax: 'bird', expTax: 'yes', qCap: 'swim', expCap: 'yes', qBad: 'fly', expBad: 'no', kbField: 'kb.eats'},
  {term: 'ostrich', pro: 'they', sg: 'ostrich', qTax: 'bird', expTax: 'yes', qCap: 'run', expCap: 'yes', qBad: 'fly', expBad: 'no', kbField: 'kb.legs'},
  {term: 'whale', pro: 'they', sg: 'whale', qTax: 'mammal', expTax: 'yes', qCap: 'swim', expCap: 'yes', qBad: 'breathe underwater', expBad: 'no', kbField: 'kb.habitat'},
  {term: 'bat', pro: 'they', sg: 'bat', qTax: 'mammal', expTax: 'yes', qCap: 'fly', expCap: 'yes', qBad: 'photosynthesize', expBad: 'no', kbField: 'kb.eats'},
  {term: 'salmon', pro: 'they', sg: 'salmon', qTax: 'fish', expTax: 'yes', qCap: 'swim', expCap: 'yes', qBad: 'photosynthesize', expBad: 'no', kbField: 'kb.habitat'},
  {term: 'eagle', pro: 'they', sg: 'eagle', qTax: 'bird', expTax: 'yes', qCap: 'fly', expCap: 'yes', qBad: 'photosynthesize', expBad: 'no', kbField: 'kb.sound'},
  {term: 'shark', pro: 'they', sg: 'shark', qTax: 'fish', expTax: 'yes', qCap: 'swim', expCap: 'yes', qBad: 'photosynthesize', expBad: 'no', kbField: 'kb.eats'},
  {term: 'robin', pro: 'they', sg: 'robin', qTax: 'bird', expTax: 'yes', qCap: 'fly', expCap: 'yes', qBad: 'photosynthesize', expBad: 'no', kbField: 'kb.sound'},
  {term: 'trout', pro: 'they', sg: 'trout', qTax: 'fish', expTax: 'yes', qCap: 'swim', expCap: 'yes', qBad: 'photosynthesize', expBad: 'no', kbField: 'kb.habitat'},
  {term: 'pig', pro: 'they', sg: 'pig', qTax: 'mammal', expTax: 'yes', qCap: 'swim', expCap: 'yes', qBad: 'fly', expBad: 'no', kbField: 'kb.baby'},
  {term: 'dog', pro: 'they', sg: 'dog', qTax: 'mammal', expTax: 'yes', qCap: 'run', expCap: 'yes', qBad: 'photosynthesize', expBad: 'no', kbField: 'kb.sound'}
]
const pluralAnimal = t => t === 'ostrich' ? 'ostriches' : (t === 'salmon' || t === 'trout' ? t : t + 's')
const KB_INTRO_TPL = [
  t => `Tell me about ${pluralAnimal(t)}.`,
  t => `What can you tell me about the ${t}?`,
  t => `Look up the ${t}.`,
  t => `Give me information about ${pluralAnimal(t)}.`,
  t => `Find facts about the ${t}.`,
  t => `Where do ${pluralAnimal(t)} live?`,
  t => `What do ${pluralAnimal(t)} eat?`
]
let kbfoMade = 0, kbfoTries = 0
const seenKbfo = new Set()
while (kbfoMade < 500 && kbfoTries < 12000) {
  kbfoTries++
  const item = KB_ANIMAL_POOL[kbfoTries % KB_ANIMAL_POOL.length]
  const intro = pick(KB_INTRO_TPL)(item.term)
  const pTerm = pluralAnimal(item.term)
  const usePluralIntro = pTerm !== item.term && intro.includes(pTerm)
  const qTerm = usePluralIntro ? pTerm : item.term
  const kbField = intro.startsWith('What do') ? 'kb.eats' : 'kb.habitat'
  const kbDir = kbField === 'kb.eats' ? 'direction.out' : 'direction.value'
  const t0Calls = [
    {type: 'tool.knowledge-find', args: {query: qTerm, source: 'knowledge.general'}},
    {type: 'tool.knowledge-get', args: {batch: 'batch.1', field: kbField, direction: kbDir}}
  ]
  const q1 = pick([`Are ${item.pro} ${item.qTax}s?`, `Is it ${art(item.qTax)} ${item.qTax}?`, `Do ${item.pro} count as ${item.qTax}s?`])
  const q1Obj = q1.includes(item.qTax + 's') ? item.qTax + 's' : item.qTax
  const r1 = solveReasonQuery(emptyReasonState(), {op: 'rop.check', rel: 'rel.is_a', subject: item.term, object: item.qTax}, {cs})
  if (r1.verdict !== item.expTax) continue
  const q2 = pick([`Can ${item.pro} ${item.qBad}?`, `Could it ${item.qBad}?`, `Are ${item.pro} able to ${item.qBad}?`])
  const r2 = solveReasonQuery(emptyReasonState(), {op: 'rop.check', rel: 'rel.capable_of', subject: item.term, object: item.qBad}, {cs})
  if (r2.verdict !== item.expBad) continue
  const sig = `${intro}||${q1}||${q2}`
  if (seenKbfo.has(sig) || leaksEval(intro) || leaksEval(q1) || leaksEval(q2)) continue
  seenKbfo.add(sig)
  reasonRows.push({
    id: `rv9-kbfo-${++rIdx}`, family: 'kb_to_reason_followon',
    turns: [
      {say: intro, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: t0Calls},
      {say: q1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-kb', args: {domain: 'kbdom.taxonomy', subject: item.term, rel: 'rel.is_a'}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.is_a', subject: item.term, object: q1Obj}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
      ]},
      {say: q2, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-kb', args: {domain: 'kbdom.taxonomy', subject: item.term, rel: 'rel.capable_of'}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.capable_of', subject: item.term, object: item.qBad}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
      ]}
    ]
  })
  kbfoMade++
}
if (kbfoMade !== 500) throw Error(`kb_to_reason_followon fell short: ${kbfoMade}/500`)
// 300 two-entity follow-ons asking about the EARLIER entity (Opus D: avoid "always last")
const TWO_ENT_MATS = [['gold', 'metal'], ['brass', 'metal'], ['steel', 'metal'], ['oak', 'wood'], ['pine', 'wood'], ['porcelain', 'ceramic'], ['granite', 'stone'], ['cotton', 'fabric']]
let twoEntMade = 0, twoEntTries = 0
const seenTwoEnt = new Set()
while (twoEntMade < 300 && twoEntTries < 5000) {
  twoEntTries++
  const o1 = pick(E_OBJECTS), o2 = pick(E_OBJECTS.filter(x => x !== o1))
  const [m1, sup1] = pick(TWO_ENT_MATS), [m2] = pick(TWO_ENT_MATS.filter(p => p[0] !== m1))
  const s1 = `The ${o1} is made of ${m1}.`
  const s2 = `The ${o2} is made of ${m2}.`
  const qEarlier = twoEntMade % 2 === 0
    ? {say: `Is the ${o1} made of ${sup1}?`, rel: 'rel.made_of', subj: o1, obj: sup1, exp: 'yes'}
    : {say: `What is the ${o1} made of?`, rel: 'rel.made_of', subj: o1, obj: '', exp: 'yes'}
  const sig = `${s1}||${s2}||${qEarlier.say}`
  if (seenTwoEnt.has(sig) || leaksEval(s1) || leaksEval(s2) || leaksEval(qEarlier.say)) continue
  let rs = applyReasonAssert(emptyReasonState(), {rel: 'rel.made_of', polarity: 'mod.pos', weight: 'wt.all', subject: o1, object: m1}, {cs, turn: 0}).reason
  rs = applyReasonAssert(rs, {rel: 'rel.made_of', polarity: 'mod.pos', weight: 'wt.all', subject: o2, object: m2}, {cs, turn: 1}).reason
  const qr = solveReasonQuery(rs, {op: 'rop.check', rel: qEarlier.rel, subject: qEarlier.subj, object: qEarlier.obj}, {cs, isWhQuestion: !qEarlier.obj})
  if (qr.verdict !== qEarlier.exp) continue
  seenTwoEnt.add(sig)
  reasonRows.push({
    id: `rv9-early-${++rIdx}`, family: 'kb_to_reason_followon',
    turns: [
      {say: s1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: 'rel.made_of', polarity: 'mod.pos', weight: 'wt.all', subject: o1, object: m1}}]},
      {say: s2, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: 'rel.made_of', polarity: 'mod.pos', weight: 'wt.all', subject: o2, object: m2}}]},
      {say: qEarlier.say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: qEarlier.rel, subject: qEarlier.subj, ...(qEarlier.obj ? {object: qEarlier.obj} : {})}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
      ]}
    ]
  })
  twoEntMade++
}

// ---------- 4h. Milestone 5: kb_single_turn_refresh (600 convs — protect knowledge163 >= 88%) ----------
const KB_PLACES_REFRESH = [
  ['Spain', 'Madrid'], ['Poland', 'Warsaw'], ['Sweden', 'Stockholm'], ['Finland', 'Helsinki'],
  ['Austria', 'Vienna'], ['Belgium', 'Brussels'], ['Ireland', 'Dublin'], ['Hungary', 'Budapest'],
  ['Czechia', 'Prague'], ['Romania', 'Bucharest'], ['Bulgaria', 'Sofia'], ['Croatia', 'Zagreb'],
  ['Serbia', 'Belgrade'], ['Ukraine', 'Kyiv'], ['Canada', 'Ottawa'], ['Mexico', 'Mexico City'],
  ['Brazil', 'Brasilia'], ['Chile', 'Santiago'], ['Colombia', 'Bogota'], ['Argentina', 'Buenos Aires'],
  ['Egypt', 'Cairo'], ['Kenya', 'Nairobi'], ['Morocco', 'Rabat'], ['Nigeria', 'Abuja'],
  ['India', 'New Delhi'], ['Thailand', 'Bangkok'], ['Vietnam', 'Hanoi'], ['Australia', 'Canberra'],
  ['Denmark', 'Copenhagen'], ['Switzerland', 'Bern'], ['Netherlands', 'Amsterdam'], ['Greece', 'Athens'],
  ['Slovakia', 'Bratislava'], ['Slovenia', 'Ljubljana'], ['Estonia', 'Tallinn'], ['Latvia', 'Riga'],
  ['Lithuania', 'Vilnius'], ['Iceland', 'Reykjavik'], ['Peru', 'Lima'], ['Ecuador', 'Quito'],
  ['Uruguay', 'Montevideo'], ['Paraguay', 'Asuncion'], ['Bolivia', 'Sucre'], ['Panama', 'Panama City'],
  ['Cuba', 'Havana'], ['Tunisia', 'Tunis'], ['Algeria', 'Algiers'], ['Ghana', 'Accra'],
  ['Ethiopia', 'Addis Ababa'], ['Senegal', 'Dakar'], ['Jordan', 'Amman'], ['Oman', 'Muscat'],
  ['Malaysia', 'Kuala Lumpur'], ['Indonesia', 'Jakarta'], ['Philippines', 'Manila'], ['Nepal', 'Kathmandu']
]
const KB_PLACE_Q = [
  (c, cap) => ({say: `What is the capital of ${c}?`, q: c, f: 'kb.capital', d: 'direction.out'}),
  (c, cap) => ({say: `Name the capital city of ${c}.`, q: c, f: 'kb.capital', d: 'direction.out'}),
  (c, cap) => ({say: `Which city serves as capital for ${c}?`, q: c, f: 'kb.capital', d: 'direction.out'}),
  (c, cap) => ({say: `Give me ${c}'s capital.`, q: c, f: 'kb.capital', d: 'direction.out'}),
  (c, cap) => ({say: `Which country is ${cap} in?`, q: cap, f: 'kb.country', d: 'direction.out'}),
  (c, cap) => ({say: `Where is ${cap} located?`, q: cap, f: 'kb.country', d: 'direction.out'}),
  (c, cap) => ({say: `What country contains ${cap}?`, q: cap, f: 'kb.country', d: 'direction.out'}),
  (c, cap) => ({say: `What is the population of ${c}?`, q: c, f: 'kb.population', d: 'direction.value'}),
  (c, cap) => ({say: `How many people live in ${c}?`, q: c, f: 'kb.population', d: 'direction.value'}),
  (c, cap) => ({say: `Tell me ${c}'s headcount.`, q: c, f: 'kb.population', d: 'direction.value'}),
  (c, cap) => ({say: `What is ${cap}?`, q: cap, f: 'kb.country', d: 'direction.out'}),
  (c, cap) => ({say: `What is ${c}?`, q: c, f: 'kb.capital', d: 'direction.out'}),
  (c, cap) => ({say: `Share facts about ${cap}.`, q: cap, f: 'kb.country', d: 'direction.out'}),
  (c, cap) => ({say: `Share details on ${c}.`, q: c, f: 'kb.capital', d: 'direction.out'}),
  (c, cap) => ({say: `${cap} belongs to which nation?`, q: cap, f: 'kb.country', d: 'direction.out'})
]
const KB_ANIMALS_REFRESH = ['lion', 'tiger', 'bear', 'wolf', 'fox', 'deer', 'horse', 'sheep', 'goat', 'rabbit', 'frog', 'duck', 'goose', 'owl', 'crow', 'zebra', 'giraffe', 'camel', 'otter', 'beaver', 'panda', 'koala', 'bison', 'moose', 'elk', 'badger', 'ferret', 'lynx', 'hyena', 'jackal', 'swan', 'hawk', 'falcon', 'eagle', 'robin', 'sparrow', 'pigeon', 'parrot', 'turkey', 'hen']
const KB_ANIMAL_Q = [
  a => ({say: `How many legs does ${art(a)} ${a} have?`, q: a, f: 'kb.legs'}),
  a => ({say: `Tell me how many legs ${art(a)} ${a} walks on.`, q: a, f: 'kb.legs'}),
  a => ({say: `What does ${art(a)} ${a} eat?`, q: a, f: 'kb.eats'}),
  a => ({say: `What is the diet of ${art(a)} ${a}?`, q: a, f: 'kb.eats'}),
  a => ({say: `Where does ${art(a)} ${a} live?`, q: a, f: 'kb.habitat'}),
  a => ({say: `What is the habitat of ${art(a)} ${a}?`, q: a, f: 'kb.habitat'}),
  a => ({say: `What sound does ${art(a)} ${a} make?`, q: a, f: 'kb.sound'}),
  a => ({say: `Which noise does ${art(a)} ${a} make?`, q: a, f: 'kb.sound'}),
  a => ({say: `What is a baby ${a} called?`, q: a, f: 'kb.baby'}),
  a => ({say: `What do you call the young of ${art(a)} ${a}?`, q: a, f: 'kb.baby'}),
  a => ({say: `What is ${art(a)} ${a}?`, q: a, f: 'kb.habitat'}),
  a => ({say: `Tell me about the ${a}.`, q: a, f: 'kb.habitat'})
]
const KB_UNKNOWN_ENTITIES = [
  'zorpin', 'bremel', 'quorix', 'trelon', 'pluvor', 'flintex', 'norvak', 'kestrelin',
  'veldron', 'marnok', 'solvex', 'drantor', 'kelvix', 'pruvan', 'torlin', 'zenvor',
  'brindlefox', 'glimvar', 'harvok', 'jeldor', 'lunvex', 'nelvor', 'ravlin', 'tarnex',
  'calvor', 'drelix', 'fenvar', 'golvex', 'haldorin', 'ivrex', 'korlin', 'malvex',
  'norlin', 'orvex', 'pelvor', 'quellin', 'sarvex', 'talvor', 'ulvex', 'vorlin'
]
const KB_UNKNOWN_Q = [
  u => `What is ${art(u)} ${u}?`,
  u => `What is ${u}?`,
  u => `Tell me about ${u}.`,
  u => `What do you know about ${art(u)} ${u}?`,
  u => `Share facts about ${u}.`,
  u => `Do you have information on ${u}?`,
  u => `Look up ${u}.`,
  u => `Describe ${art(u)} ${u} for me.`,
  u => `Could you tell me about ${u}?`,
  u => `Give me details on ${u}.`
]
let kbrMade = 0, kbrTries = 0
const seenKbr = new Set()
while (kbrMade < 960 && kbrTries < 20000) {
  kbrTries++
  let item, src
  if (kbrTries % 4 === 3) {
    // Unknown-entity factual lookups stay strictly on tool.knowledge-find (NOT tool.reason-kb!)
    const u = pick(KB_UNKNOWN_ENTITIES)
    item = {say: pick(KB_UNKNOWN_Q)(u), q: u, f: null, d: null}
    src = 'knowledge.general'
  } else if (kbrTries % 4 === 2) {
    const a = pick(KB_ANIMALS_REFRESH)
    item = pick(KB_ANIMAL_Q)(a)
    src = 'knowledge.general'
    item.d = item.f === 'kb.eats' ? 'direction.out' : 'direction.value'
  } else {
    const [co, ca] = pick(KB_PLACES_REFRESH)
    item = pick(KB_PLACE_Q)(co, ca)
    src = 'knowledge.places'
  }
  if (seenKbr.has(item.say) || leaksEval(item.say)) continue
  seenKbr.add(item.say)
  const calls = item.f
    ? [{type: 'tool.knowledge-find', args: {query: item.q, source: src}}, {type: 'tool.knowledge-get', args: {batch: 'batch.1', field: item.f, direction: item.d}}]
    : [{type: 'tool.knowledge-find', args: {query: item.q, source: src}}]
  reasonRows.push({
    id: `rv9-kbr-${++rIdx}`, family: 'kb_single_turn_refresh',
    turns: [{say: item.say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls}]
  })
  kbrMade++
}
if (kbrMade !== 960) throw Error(`kb_single_turn_refresh fell short: ${kbrMade}/960`)

// ---------- 4h2. Opus #5 & Q3: kb.other (350 convs) + kb.currency (250 convs) + 5x5 pet contrasts (150 convs) ----------
const KB_OTHER_ATTRS = ['anthem', 'official language', 'president', 'prime minister', 'climate', 'area', 'flag', 'motto', 'head of state', 'founded year', 'GDP', 'calling code']
const KB_OTHER_TPL = [
  (c, a) => `What is the ${a} of ${c}?`,
  (c, a) => `What ${a} do people use in ${c}?`,
  (c, a) => `Can you tell me ${c}'s ${a}?`,
  (c, a) => `What ${a} does ${c} have?`
]
const KB_OTHER_COUNTRIES = [...KB_PLACES_REFRESH.map(p => p[0]), 'France', 'Germany', 'Japan', 'Italy', 'Norway', 'Portugal', 'Greece', 'Finland']
let kboMade = 0, kboTries = 0
const seenKbo = new Set()
while (kboMade < 350 && kboTries < 6000) {
  kboTries++
  const co = pick(KB_OTHER_COUNTRIES), attr = pick(KB_OTHER_ATTRS)
  const say = pick(KB_OTHER_TPL)(co, attr)
  if (seenKbo.has(say) || leaksEval(say)) continue
  seenKbo.add(say)
  reasonRows.push({
    id: `rv9-kbo-${++rIdx}`, family: 'kb_other',
    turns: [{say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
      {type: 'tool.knowledge-find', args: {query: co, source: 'knowledge.places'}},
      {type: 'tool.knowledge-get', args: {batch: 'batch.1', field: 'kb.other', direction: 'direction.value'}}
    ]}]
  })
  kboMade++
}
if (kboMade !== 350) throw Error(`kb_other fell short: ${kboMade}/350`)

const CURRENCY_NAMES = ['euro', 'dollar', 'yen', 'pound', 'franc', 'krone', 'peso', 'rupee', 'real', 'lira', 'leu', 'zloty', 'forint', 'krona', 'won', 'dirham', 'dinar', 'shekel', 'baht', 'rand']
let kbcMade = 0, kbcTries = 0
const seenKbc = new Set()
while (kbcMade < 250 && kbcTries < 5000) {
  kbcTries++
  let say, calls
  if (kbcTries % 3 === 0) {
    const cur = pick(CURRENCY_NAMES)
    say = pick([`Which countries use the ${cur}?`, `Where is the ${cur} used?`, `What nations pay with the ${cur}?`, `Which places use ${cur}?`])
    calls = [
      {type: 'tool.knowledge-find', args: {query: cur, source: 'knowledge.basics'}},
      {type: 'tool.knowledge-get', args: {batch: 'batch.1', field: 'kb.currency', direction: 'direction.in'}}
    ]
  } else {
    const co = pick(KB_OTHER_COUNTRIES)
    say = pick([`What currency does ${co} use?`, `Which currency is used in ${co}?`, `What money do people use in ${co}?`, `What is ${co}'s currency?`])
    calls = [
      {type: 'tool.knowledge-find', args: {query: co, source: 'knowledge.places'}},
      {type: 'tool.knowledge-get', args: {batch: 'batch.1', field: 'kb.currency', direction: 'direction.out'}}
    ]
  }
  if (seenKbc.has(say) || leaksEval(say)) continue
  seenKbc.add(say)
  reasonRows.push({
    id: `rv9-kbc-${++rIdx}`, family: 'kb_currency',
    turns: [{say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls}]
  })
  kbcMade++
}
if (kbcMade !== 250) throw Error(`kb_currency fell short: ${kbcMade}/250`)

// 600 pet-question abstention contrasts (Astra #1: NEVER map pet questions to field.hobby!)
// Half 1-turn seeded across ALL 5 fields (+ multi-field states), half 2-turn live conversations!
const PET_Q_TPL = [
  'What pet do I have?', 'Which pet do I keep?', 'Do you know what animal I own?',
  'Remind me what pet I told you about.', 'What kind of pet do I have?',
  'Do I have a pet?', 'What is my pet named?', 'Tell me what pet I have.',
  'Did I mention a pet?', 'Which animal do I keep as a pet?'
]
const HOBBY_Q_TPL = [
  'What is my hobby?', 'Remind me what hobby I enjoy.', 'What pastime did I tell you about?',
  'Which hobby do I do?', 'What do I do for fun?', 'Do you remember my hobby?'
]
const PET_TELL_FIELDS = ['name', 'work', 'city', 'hobby', 'likes']
const PET_TELL_TPL = {
  name: v => pick([`My name is ${v}.`, `Hi, I am ${v}.`, `I'm ${v}.`, `Call me ${v}.`]),
  work: v => pick([`I work as ${art(v)} ${v}.`, `My job is ${v}.`, `I am ${art(v)} ${v}.`]),
  city: v => pick([`I live in ${v}.`, `I am based in ${v}.`, `My home city is ${v}.`]),
  hobby: v => pick([`My hobby is ${v}.`, `I enjoy ${v}.`, `I spend my free time ${v}.`]),
  likes: v => pick([`I like ${v}.`, `I love ${v}.`, `I am fond of ${v}.`])
}
let petMade = 0, petTries = 0
const seenPet = new Set()
while (petMade < 600 && petTries < 15000) {
  petTries++
  const sayQ = pick(PET_Q_TPL)
  let turns
  if (petTries % 2 === 0) {
    // 1-turn seeded with 2..4 known distractor fields across all 8 visitor fields
    const k = blankKnown()
    const f1 = PET_TELL_FIELDS[petTries % 5]
    k[f1] = pick(valPool[f1])
    if (petTries % 5 === 4) k.hobby = pick(HOBBIES)
    seedDistractorFields(k, [], 2, 3)
    turns = [{say: sayQ, drawn: 'nothing', known: k, talk: 0, facts: [], traits: [], sketch: null, act: 'no-answer', topic: 'pets', tone: 'neutral', move: 'none', field: null, kind: 'none', about: null, calls: []}]
  } else {
    // 2-turn live conversation (Turn 0 states told field + 2..3 prior known distractor fields, Turn 1 asks unknown pet!)
    const f1 = PET_TELL_FIELDS[petTries % 5]
    const v1 = pick(valPool[f1])
    const say0 = PET_TELL_TPL[f1](v1)
    const k = blankKnown()
    if (petTries % 4 === 1 && f1 !== 'hobby') k.hobby = pick(HOBBIES)
    seedDistractorFields(k, [f1], 2, 3)
    const t0Topic = f1 === 'city' ? 'place' : f1 === 'work' ? 'work' : 'other'
    turns = [
      {say: say0, drawn: 'nothing', known: k, talk: 0, facts: [[f1, v1]], traits: [], sketch: null, act: 'plain', topic: t0Topic, tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null},
      {say: sayQ, drawn: 'nothing', known: null, talk: 0, facts: [], traits: [], sketch: null, act: 'no-answer', topic: 'pets', tone: 'neutral', move: 'none', field: null, kind: 'none', about: null, calls: []}
    ]
  }
  const sig = JSON.stringify(turns.map(t => [t.say, t.known]))
  if (seenPet.has(sig) || turns.some(t => leaksEval(t.say))) continue
  seenPet.add(sig)
  reasonRows.push({id: `rv9-pet-${++rIdx}`, family: 'pet_unknown_contrast', turns})
  petMade++
}
if (petMade !== 600) throw Error(`pet_unknown_contrast fell short: ${petMade}/600`)

// 300 paired known-hobby lookups (100% seeded with 2..4 distractor known fields so frame-lookup must match 'hobby'!)
let hobbyContrastMade = 0, hobbyContrastTries = 0
const seenHobbyC = new Set()
while (hobbyContrastMade < 300 && hobbyContrastTries < 9000) {
  hobbyContrastTries++
  const hVal = pick(HOBBIES)
  const sayQ = pick(HOBBY_Q_TPL)
  let turns
  if (hobbyContrastTries % 2 === 0) {
    const k = blankKnown()
    k.hobby = hVal
    seedDistractorFields(k, ['hobby'], 2, 4)
    turns = [{say: sayQ, drawn: 'nothing', known: k, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.hobby'}}]}]
  } else {
    const say0 = PET_TELL_TPL.hobby(hVal)
    const k = blankKnown()
    seedDistractorFields(k, ['hobby'], 2, 4)
    turns = [
      {say: say0, drawn: 'nothing', known: k, talk: 0, facts: [['hobby', hVal]], traits: [], sketch: null, act: 'plain', topic: 'other', tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null},
      {say: sayQ, drawn: 'nothing', known: null, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.hobby'}}]}
    ]
  }
  const sig = JSON.stringify(turns.map(t => [t.say, t.known]))
  if (seenHobbyC.has(sig) || turns.some(t => leaksEval(t.say))) continue
  seenHobbyC.add(sig)
  reasonRows.push({id: `rv9-hobby-c-${++rIdx}`, family: 'hobby_known_contrast', turns})
  hobbyContrastMade++
}
if (hobbyContrastMade !== 300) throw Error(`hobby_known_contrast fell short: ${hobbyContrastMade}/300`)

// ---------- 4h3. Opus 2c: balanced TRUE/FALSE tag questions -> reason-kb + reason-query(rop.check) + reason-render ----------
const TAG_YES_POOL = [
  ['penguin', 'is_a', 'bird'], ['ostrich', 'is_a', 'bird'], ['robin', 'is_a', 'bird'],
  ['eagle', 'is_a', 'bird'], ['sparrow', 'is_a', 'bird'], ['dolphin', 'is_a', 'mammal'],
  ['whale', 'is_a', 'mammal'], ['bat', 'is_a', 'mammal'], ['pig', 'is_a', 'mammal'],
  ['dog', 'is_a', 'mammal'], ['cat', 'is_a', 'mammal'], ['lion', 'is_a', 'mammal'],
  ['tiger', 'is_a', 'mammal'], ['bear', 'is_a', 'mammal'], ['fox', 'is_a', 'mammal'],
  ['rabbit', 'is_a', 'mammal'], ['deer', 'is_a', 'mammal'], ['horse', 'is_a', 'mammal'],
  ['elephant', 'is_a', 'mammal'], ['shark', 'is_a', 'fish'], ['salmon', 'is_a', 'fish'],
  ['trout', 'is_a', 'fish'], ['gold', 'is_a', 'metal'], ['silver', 'is_a', 'metal'],
  ['copper', 'is_a', 'metal'], ['iron', 'is_a', 'metal'], ['brass', 'is_a', 'metal'],
  ['steel', 'is_a', 'metal'], ['oak', 'is_a', 'tree'], ['ant', 'is_a', 'insect'],
  ['dolphin', 'capable_of', 'swim'], ['whale', 'capable_of', 'swim'], ['penguin', 'capable_of', 'swim'],
  ['bat', 'capable_of', 'fly'], ['iron', 'capable_of', 'rust'], ['pine', 'is_a', 'plant'],
  ['spider', 'is_a', 'arachnid'], ['bee', 'is_a', 'insect'], ['fly', 'is_a', 'insect']
].filter(([s, r, o]) => solveReasonQuery(emptyReasonState(), {op: 'rop.check', rel: 'rel.' + r, subject: s, object: o}, {cs}).verdict === 'yes')

const TAG_NO_POOL = [
  ['pig', 'capable_of', 'fly'], ['penguin', 'capable_of', 'fly'], ['ostrich', 'capable_of', 'fly'],
  ['whale', 'capable_of', 'fly'], ['dolphin', 'capable_of', 'fly'], ['dog', 'capable_of', 'fly'],
  ['cat', 'capable_of', 'fly'], ['lion', 'capable_of', 'fly'], ['tiger', 'capable_of', 'fly'],
  ['bear', 'capable_of', 'fly'], ['fox', 'capable_of', 'fly'], ['rabbit', 'capable_of', 'fly'],
  ['deer', 'capable_of', 'fly'], ['horse', 'capable_of', 'fly'], ['elephant', 'capable_of', 'fly'],
  ['shark', 'capable_of', 'fly'], ['salmon', 'capable_of', 'fly'], ['trout', 'capable_of', 'fly'],
  ['whale', 'is_a', 'fish'], ['dolphin', 'is_a', 'fish'], ['whale', 'is_a', 'bird'],
  ['dolphin', 'is_a', 'bird'], ['bat', 'is_a', 'bird'], ['bat', 'is_a', 'fish'],
  ['shark', 'is_a', 'mammal'], ['eagle', 'is_a', 'mammal'], ['eagle', 'is_a', 'fish'],
  ['robin', 'is_a', 'mammal'], ['penguin', 'is_a', 'fish'], ['penguin', 'is_a', 'mammal'],
  ['ostrich', 'is_a', 'mammal'], ['ostrich', 'is_a', 'fish'], ['pig', 'is_a', 'bird'],
  ['pig', 'is_a', 'fish'], ['dog', 'is_a', 'bird'], ['dog', 'is_a', 'fish'],
  ['cat', 'is_a', 'bird'], ['cat', 'is_a', 'fish'], ['lion', 'is_a', 'bird'],
  ['tiger', 'is_a', 'bird'], ['horse', 'is_a', 'bird'], ['elephant', 'is_a', 'bird'],
  ['bear', 'is_a', 'bird'], ['fox', 'is_a', 'bird'], ['rabbit', 'is_a', 'bird'],
  ['deer', 'is_a', 'bird'], ['gold', 'capable_of', 'rust']
].filter(([s, r, o]) => solveReasonQuery(emptyReasonState(), {op: 'rop.check', rel: 'rel.' + r, subject: s, object: o}, {cs}).verdict === 'no')

const TAG_TAILS = ['right?', 'yes?', 'is that right?', 'no?', 'correct?', 'true?']
const buildTagSay = (s, r, o, tail) => {
  const capS = cap(s)
  if (r === 'is_a') {
    const isMaterial = ['gold', 'silver', 'copper', 'iron', 'brass', 'steel'].includes(s)
    return pick([
      isMaterial ? `${capS} is a ${o}, ${tail}` : `${cap(art(s))} ${s} is ${art(o)} ${o}, ${tail}`,
      isMaterial ? `${capS} counts as a ${o}, ${tail}` : `${cap(s)}s are ${o}s, ${tail}`,
      `${capS} is ${art(o)} ${o}, isn't it?`,
      isMaterial ? `${capS} is a kind of ${o}, ${tail}` : `A ${s} is a kind of ${o}, ${tail}`
    ])
  }
  return pick([
    `${capS}s can ${o}, ${tail}`,
    `${cap(art(s))} ${s} can ${o}, ${tail}`,
    `${capS}s are able to ${o}, ${tail}`,
    `${cap(art(s))} ${s} can ${o}, can't it?`
  ])
}
let tagYesMade = 0, tagNoMade = 0, tagTries = 0
const seenTag = new Set()
while ((tagYesMade < 200 || tagNoMade < 200) && tagTries < 8000) {
  tagTries++
  const wantYes = tagYesMade <= tagNoMade && tagYesMade < 200 ? true : (tagNoMade < 200 ? false : true)
  const pool = wantYes ? TAG_YES_POOL : TAG_NO_POOL
  const [s, r, o] = pick(pool)
  const tail = pick(TAG_TAILS)
  const say = buildTagSay(s, r, o, tail)
  if (seenTag.has(say) || leaksEval(say)) continue
  const sWire = say.toLowerCase().includes(s + 's') && !new RegExp(`\\b${s}\\b`, 'i').test(say) ? s + 's' : s
  const oWire = r === 'is_a' && say.toLowerCase().includes(o + 's') && !new RegExp(`\\b${o}\\b`, 'i').test(say) ? o + 's' : o
  if (!say.toLowerCase().includes(sWire) || !say.toLowerCase().includes(oWire)) continue
  seenTag.add(say)
  reasonRows.push({
    id: `rv9-tag-${wantYes ? 't' : 'f'}-${++rIdx}`, family: 'tag_question_check', expectedVerdict: wantYes ? 'yes' : 'no',
    turns: [{say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
      {type: 'tool.reason-kb', args: {domain: 'kbdom.taxonomy', subject: sWire, rel: 'rel.' + r}},
      {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.' + r, subject: sWire, object: oWire}},
      {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
    ]}]
  })
  if (wantYes) tagYesMade++; else tagNoMade++
}
if (tagYesMade !== 200 || tagNoMade !== 200) throw Error(`tag_question_check fell short: yes=${tagYesMade}, no=${tagNoMade}`)

// ---------- 4h4. Multi-sentence premise + tag question (500 convs: 250 TRUE / 250 FALSE/unentailed) ----------
// Teaches the model that "..., right?" after premises (incl. habitat "live in/on ...") is reason-query(rop.check),
// NOT reason-assert and NOT knowledge-find/get(kb.habitat)!
const TAG_SYL_SPECS = [
  {cls: 'mammal', clsPl: 'mammals', rel: 'at_loc', posPhrase: 'live on land', posObj: 'land', altPhrase: 'live in water', altObj: 'water', members: ['fox', 'wolf', 'bear', 'lion', 'tiger', 'deer', 'rabbit', 'horse', 'cat', 'dog']},
  {cls: 'fish', clsPl: 'fish', rel: 'at_loc', posPhrase: 'live in water', posObj: 'water', altPhrase: 'live in trees', altObj: 'trees', members: ['trout', 'salmon', 'cod', 'bass', 'carp', 'pike', 'perch', 'tuna']},
  {cls: 'bird', clsPl: 'birds', rel: 'has_part', posPhrase: 'have feathers', posObj: 'feathers', altPhrase: 'have scales', altObj: 'scales', members: ['sparrow', 'eagle', 'hawk', 'owl', 'crow', 'duck', 'swan', 'falcon']},
  {cls: 'reptile', clsPl: 'reptiles', rel: 'has_part', posPhrase: 'have scales', posObj: 'scales', altPhrase: 'have fur', altObj: 'fur', members: ['gecko', 'iguana', 'cobra', 'viper', 'skink', 'turtle']},
  {cls: 'tree', clsPl: 'trees', rel: 'has_part', posPhrase: 'have roots', posObj: 'roots', altPhrase: 'have wheels', altObj: 'wheels', members: ['oak', 'pine', 'birch', 'maple', 'cedar', 'elm', 'beech']},
  {cls: 'mammal', clsPl: 'mammals', rel: 'has_part', posPhrase: 'have fur', posObj: 'fur', altPhrase: 'have feathers', altObj: 'feathers', members: ['otter', 'badger', 'ferret', 'lynx', 'hyena', 'bison', 'moose', 'elk']},
  {cls: 'bird', clsPl: 'birds', rel: 'has_part', posPhrase: 'have wings', posObj: 'wings', altPhrase: 'have fins', altObj: 'fins', members: ['finch', 'heron', 'stork', 'wren', 'thrush', 'gull', 'magpie']},
  {cls: 'insect', clsPl: 'insects', rel: 'at_loc', posPhrase: 'live in soil', posObj: 'soil', altPhrase: 'live on glaciers', altObj: 'glaciers', members: ['ant', 'beetle', 'moth', 'wasp', 'cricket', 'locust']},
  {cls: 'bird', clsPl: 'birds', rel: 'capable_of', posPhrase: 'can glide', posObj: 'glide', altPhrase: 'can rust', altObj: 'rust', members: ['hawk', 'eagle', 'owl', 'gull', 'stork', 'falcon']},
  {cls: 'mammal', clsPl: 'mammals', rel: 'capable_of', posPhrase: 'can run', posObj: 'run', altPhrase: 'can fly', altObj: 'fly', members: ['deer', 'horse', 'fox', 'wolf', 'dog', 'cat', 'bear', 'rabbit']}
]
const TAG_SYL_TAILS = ['right?', 'yes?', 'correct?', 'true?', 'no?', 'is that right?']
let tagSylTrue = 0, tagSylFalse = 0, tagSylTries = 0
const seenTagSyl = new Set()
while ((tagSylTrue < 250 || tagSylFalse < 250) && tagSylTries < 15000) {
  tagSylTries++
  const wantTrue = tagSylTrue <= tagSylFalse && tagSylTrue < 250 ? true : (tagSylFalse < 250 ? false : true)
  const sp = pick(TAG_SYL_SPECS)
  const mem = pick(sp.members)
  const memPl = mem.endsWith('s') || mem.endsWith('ch') ? mem : mem + 's'
  const tail = pick(TAG_SYL_TAILS)
  const qPhrase = wantTrue ? sp.posPhrase : sp.altPhrase
  const qObj = wantTrue ? sp.posObj : sp.altObj
  const p1 = `All ${sp.clsPl} ${sp.posPhrase}.`
  const useSingularP2 = tagSylTries % 3 === 0
  const p2 = useSingularP2 ? `A ${mem} is ${art(sp.cls)} ${sp.cls}.` : `${cap(memPl)} are ${sp.clsPl}.`
  const p2Sub = useSingularP2 ? mem : memPl
  const p2Obj = useSingularP2 ? sp.cls : sp.clsPl
  const qSay = `${cap(memPl)} ${qPhrase}, ${tail}`
  const p1Calls = [
    {type: 'tool.reason-assert', args: {rel: 'rel.' + sp.rel, polarity: 'mod.pos', weight: 'wt.all', subject: sp.clsPl, object: sp.posObj}},
    {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: p2Sub, object: p2Obj}}
  ]
  const qCalls = [
    {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.' + sp.rel, subject: memPl, object: qObj}},
    {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
  ]
  // Oracle-verify verdict via solveReasonQuery
  let rsV = emptyReasonState()
  for (const c of p1Calls) rsV = applyReasonAssert(rsV, c.args, {cs, turn: 0}).reason
  const qrV = solveReasonQuery(rsV, qCalls[0].args, {cs})
  if (wantTrue && qrV.verdict !== 'yes') continue
  if (!wantTrue && qrV.verdict === 'yes') continue
  const isSingle = tagSylTries % 2 === 0
  const turns = isSingle
    ? [{say: `${p1} ${p2} ${qSay}`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [...p1Calls, {type: 'tool.reason-query', args: qCalls[0].args}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}]}]
    : [
      {say: `${p1} ${p2}`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: p1Calls},
      {say: qSay, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: qCalls}
    ]
  const sig = turns.map(t => t.say).join(' || ')
  if (seenTagSyl.has(sig) || turns.some(t => leaksEval(t.say))) continue
  seenTagSyl.add(sig)
  reasonRows.push({id: `rv9-tagsyl-${wantTrue ? 't' : 'f'}-${++rIdx}`, family: 'tag_question_syllogism', expectedVerdict: qrV.verdict, turns})
  if (wantTrue) tagSylTrue++; else tagSylFalse++
}
if (tagSylTrue !== 250 || tagSylFalse !== 250) throw Error(`tag_question_syllogism fell short: t=${tagSylTrue}, f=${tagSylFalse}`)

// ---------- 4h5. Identity + KB-anaphora refresh (600 convs) ----------
const ID_NAMES = ['Maren', 'Elio', 'Delia', 'Cyrus', 'Talia', 'Orin', 'Sora', 'Dario', 'Nadia', 'Bram', 'Klara', 'Viktor', 'Pietro', 'Ingrid', 'Lukas', 'Hana', 'Jonas', 'Mina', 'Alma', 'Zora', 'Rami', 'Sonia', 'Tariq', 'Lina']
let idRefMade = 0, idRefTries = 0
const seenIdRef = new Set()
while (idRefMade < 600 && idRefTries < 30000) {
  idRefTries++
  const bucket = idRefMade % 10
  let turns, sub
  if (bucket < 3) {
    // name_assistant (180)
    sub = 'name_assistant'
    const n = pick(ID_NAMES)
    const say = pick([
      `Let's call you ${n}.`,
      `I am naming you ${n}.`,
      `Going forward, I'll address you as ${n}.`,
      `Please go by ${n} here.`,
      `Let me call you ${n}.`,
      `I'd like to call you ${n}.`,
      `From today you are ${n}.`,
      `Suppose your name is ${n}.`,
      `You can be called ${n} here.`
    ])
    turns = [{say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-set', args: {subject: 'party.assistant', field: 'field.name', value: n}}]}]
  } else if (bucket < 5) {
    // ask_assistant_name (120)
    sub = 'ask_assistant_name'
    const say = pick([
      'What should I call you?', 'Remind me of your name.', 'Who am I speaking with?',
      'What name do you go by?', 'Tell me your name again.', 'May I ask your name?',
      'What name did I assign you?', 'Remind me what I call you.', 'Do I have a name for you yet?',
      'Which name are you using right now?', 'How should I address you?', 'What is your given name here?'
    ])
    const aName = idRefTries % 3 === 0 ? null : pick(ID_NAMES)
    const uKnown = blankKnown()
    if (idRefTries % 2 === 0) uKnown.name = pick(NAMES)
    if (idRefTries % 5 === 0) uKnown.city = pick(CITIES)
    turns = [{say, drawn: 'nothing', known: uKnown, assistantKnown: {...blankKnown(), name: aName}, talk: pick([0, 1, 2, 4]), facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.assistant', field: 'field.name'}}]}]
  } else if (bucket < 7) {
    // confirm_assistant_name (120)
    sub = 'confirm_assistant_name'
    const n = pick(ID_NAMES)
    const aName = idRefTries % 2 === 0 ? n : pick(ID_NAMES)
    const say = pick([
      `Is your name ${n}?`, `I think your name is ${n}?`,
      `Did I name you ${n}?`, `Are you called ${n}?`,
      `Am I right that your name is ${n}?`
    ])
    turns = [{say, drawn: 'nothing', known: blankKnown(), assistantKnown: {...blankKnown(), name: aName}, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-confirm', args: {subject: 'party.assistant', field: 'field.name', value: n}}]}]
  } else {
    // kf_anaphora (180 2-turn KB pronoun follow-ons)
    sub = 'kf_anaphora'
    const isPlace = idRefTries % 2 === 0
    if (isPlace) {
      const [co, ca] = pick(KB_PLACES_REFRESH)
      const askCity = idRefTries % 4 === 0
      const target = askCity ? ca : co
      const t0Field = askCity ? 'kb.country' : 'kb.capital'
      const t0 = {
        say: pick([`Tell me about ${target}.`, `What is ${target}?`, `Share facts about ${target}.`]),
        drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
        calls: [
          {type: 'tool.knowledge-find', args: {query: target, source: 'knowledge.places'}},
          {type: 'tool.knowledge-get', args: {batch: 'batch.1', field: t0Field, direction: 'direction.out'}}
        ]
      }
      const follow = askCity
        ? pick([
          {say: 'Which country is it in?', f: 'kb.country', d: 'direction.out'},
          {say: 'Where is it located?', f: 'kb.country', d: 'direction.out'},
          {say: 'What country contains it?', f: 'kb.country', d: 'direction.out'}
        ])
        : pick([
          {say: 'What about its population?', f: 'kb.population', d: 'direction.value'},
          {say: 'Tell me its population?', f: 'kb.population', d: 'direction.value'},
          {say: 'What is its capital?', f: 'kb.capital', d: 'direction.out'},
          {say: 'How many people live there?', f: 'kb.population', d: 'direction.value'}
        ])
      const t1 = {say: follow.say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.knowledge-find', args: {query: target, source: 'knowledge.places'}},
        {type: 'tool.knowledge-get', args: {batch: 'batch.1', field: follow.f, direction: follow.d}}
      ]}
      turns = [t0, t1]
    } else {
      const an = pick(KB_ANIMALS_REFRESH)
      const anPl = an === 'goose' ? 'geese' : an === 'moose' || an === 'sheep' || an === 'deer' || an === 'bison' || an === 'elk' ? an : an + 's'
      const usePl = idRefTries % 3 === 0
      const t0Say = usePl ? `Tell me about ${anPl}.` : pick([`What do you know about a ${an}?`, `Share facts about the ${an}.`])
      const t0Q = usePl ? anPl : an
      const t0 = {
        say: t0Say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
        calls: [
          {type: 'tool.knowledge-find', args: {query: t0Q, source: 'knowledge.general'}},
          {type: 'tool.knowledge-get', args: {batch: 'batch.1', field: 'kb.habitat', direction: 'direction.value'}}
        ]
      }
      const follow = pick([
        {say: 'What does it eat?', f: 'kb.eats', d: 'direction.out'},
        {say: 'Where does it live?', f: 'kb.habitat', d: 'direction.value'},
        {say: 'How many legs does it have?', f: 'kb.legs', d: 'direction.value'},
        {say: 'What sound does it make?', f: 'kb.sound', d: 'direction.value'},
        {say: 'What is its baby called?', f: 'kb.baby', d: 'direction.value'}
      ])
      const t1 = {say: follow.say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.knowledge-find', args: {query: an, source: 'knowledge.general'}},
        {type: 'tool.knowledge-get', args: {batch: 'batch.1', field: follow.f, direction: follow.d}}
      ]}
      turns = [t0, t1]
    }
  }
  const sig = JSON.stringify(turns.map(t => [t.say, t.assistantKnown?.name ?? null, t.known?.name ?? null, t.talk ?? 0]))
  if (seenIdRef.has(sig) || turns.some(t => leaksEval(t.say))) continue
  seenIdRef.add(sig)
  reasonRows.push({id: `rv9-idref-${sub}-${++rIdx}`, family: 'identity_and_kb_anaphora_refresh', sub, turns})
  idRefMade++
}
if (idRefMade !== 600) throw Error(`identity_and_kb_anaphora_refresh fell short: ${idRefMade}/600`)

// ---------- 4h6. Cold-knowledge refresh (240 oracle-verified YES/NO relational checks — NO unknown-entity lookups, NO "What is <Entity>?"!) ----------
const COLD_POOL = [
  ...TAG_YES_POOL.map(([s, r, o]) => [s, r, o, 'yes']),
  ...TAG_NO_POOL.map(([s, r, o]) => [s, r, o, 'no']),
  ['terrier', 'is_a', 'dog', 'yes'], ['poodle', 'is_a', 'dog', 'yes'], ['beagle', 'is_a', 'dog', 'yes'],
  ['dolphin', 'capable_of', 'breathe underwater', 'no'], ['whale', 'capable_of', 'breathe underwater', 'no'],
  ['mercury', 'has_prop', 'liquid', 'yes'], ['mercury', 'has_prop', 'solid', 'no'],
  ['fire', 'has_prop', 'cold', 'no'], ['ice', 'has_prop', 'cold', 'yes'],
  ['lead', 'is_a', 'metal', 'yes'], ['wood', 'is_a', 'metal', 'no']
].filter(([s, r, o, exp]) => solveReasonQuery(emptyReasonState(), {op: 'rop.check', rel: 'rel.' + r, subject: s, object: o}, {cs}).verdict === exp)
let coldMade = 0, coldTries = 0
const seenCold = new Set()
while (coldMade < 240 && coldTries < 18000) {
  coldTries++
  const [s, r, o, exp] = pick(COLD_POOL)
  let say
  if (r === 'capable_of') {
    say = pick([
      `Can ${art(s)} ${s} ${o}?`,
      `Quick question: can ${art(s)} ${s} ${o}?`,
      `Do you know if ${art(s)} ${s} can ${o}?`,
      `Does ${art(s)} ${s} normally ${o}?`,
      `Can ${art(s)} ${s} actually ${o}?`,
      `Are ${s}s able to ${o}?`,
      `Tell me if ${art(s)} ${s} can ${o}.`,
      `Is it possible for ${art(s)} ${s} to ${o}?`
    ])
  } else if (r === 'is_a') {
    say = pick([
      `Is ${art(s)} ${s} ${art(o)} ${o}?`,
      `Would ${art(s)} ${s} count as ${art(o)} ${o}?`,
      `Would you call ${s}s ${o}s?`,
      `Do ${s}s belong to ${o}s?`,
      `Quick question: is ${art(s)} ${s} ${art(o)} ${o}?`,
      `Tell me if ${art(s)} ${s} is ${art(o)} ${o}.`,
      `Is ${art(s)} ${s} considered ${art(o)} ${o}?`
    ])
  } else {
    say = pick([
      `Is ${s} ${o}?`,
      `Would you say ${s} is ${o}?`,
      `Quick question: is ${s} ${o}?`,
      `Is ${s} normally ${o}?`,
      `Tell me if ${s} is ${o}.`,
      `Generally speaking, is ${s} ${o}?`
    ])
  }
  const sWire = say.toLowerCase().includes(s + 's') && !new RegExp(`\\b${s}\\b`, 'i').test(say) ? s + 's' : s
  const oWire = r === 'is_a' && say.toLowerCase().includes(o + 's') && !new RegExp(`\\b${o}\\b`, 'i').test(say) ? o + 's' : o
  if (!say.toLowerCase().includes(sWire.toLowerCase()) || !say.toLowerCase().includes(oWire.toLowerCase())) continue
  if (seenCold.has(say) || leaksEval(say)) continue
  seenCold.add(say)
  reasonRows.push({
    id: `rv9-cold-${exp}-${++rIdx}`, family: 'cold_knowledge_refresh', expectedVerdict: exp,
    turns: [{say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
      {type: 'tool.reason-kb', args: {domain: 'kbdom.taxonomy', subject: sWire, rel: 'rel.' + r}},
      {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.' + r, subject: sWire, object: oWire}},
      {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
    ]}]
  })
  coldMade++
}
if (coldMade !== 240) throw Error(`cold_knowledge_refresh fell short: ${coldMade}/240`)

// ---------- 4i. Milestone 5: wh_object_property_memory (750 convs — B2/B3/B5 aligned + balanced has_part!) ----------
const ROOM_LIST = ['cellar', 'basement', 'attic', 'bedroom', 'bathroom', 'kitchen', 'pantry', 'hallway', 'lobby', 'office', 'study', 'nursery', 'garage']
const WH_SUBKIND_MAT = [['gold', 'metal'], ['brass', 'metal'], ['steel', 'metal'], ['silver', 'metal'], ['copper', 'metal'], ['oak', 'wood'], ['pine', 'wood'], ['cedar', 'wood'], ['porcelain', 'ceramic'], ['granite', 'stone'], ['marble', 'stone'], ['cotton', 'fabric'], ['wool', 'fabric']]
const WH_SUBKIND_COL = [['navy', 'blue'], ['indigo', 'blue'], ['crimson', 'red'], ['scarlet', 'red'], ['emerald', 'green'], ['olive', 'green'], ['violet', 'purple']]
let whmMade = 0, whmTries = 0
const seenWhm = new Set()
while (whmMade < 750 && whmTries < 12000) {
  whmTries++
  const subj = pick(E_OBJECTS)
  const kind = whmMade % 5
  let s1, qSay, aRel, aObj, qRel, qObj, exp, isWh = false
  if (kind === 0) {
    // Material WH
    const [m] = pick(WH_SUBKIND_MAT)
    aRel = 'rel.made_of'; aObj = m; qRel = 'rel.made_of'; qObj = ''; exp = 'yes'; isWh = true
    s1 = pick([`The ${subj} is made of ${m}.`, `Our ${subj} was crafted from ${m}.`, `That ${subj} is built of ${m}.`])
    qSay = pick([`What is the ${subj} made of?`, `Which material is the ${subj} made from?`, `What is it made of?`])
  } else if (kind === 1) {
    // Material subkind yes (e.g. ring made of gold -> metal?)
    const [m, sup] = pick(WH_SUBKIND_MAT)
    aRel = 'rel.made_of'; aObj = m; qRel = 'rel.made_of'; qObj = sup; exp = 'yes'
    s1 = pick([`The ${subj} is made of ${m}.`, `Our ${subj} is built from ${m}.`])
    qSay = pick([`Is the ${subj} made of ${sup}?`, `Is it made of ${sup}?`])
  } else if (kind === 2) {
    // Spatial WH & room-vs-room contrast
    const r1 = pick(ROOM_LIST), r2 = pick(ROOM_LIST.filter(x => x !== r1))
    aRel = 'rel.at_loc'; aObj = r1
    s1 = pick([`The ${subj} is in the ${r1}.`, `We placed the ${subj} in the ${r1}.`, `The ${subj} sits inside the ${r1}.`])
    if (whmMade % 10 === 2) {
      qRel = 'rel.at_loc'; qObj = ''; exp = 'yes'; isWh = true
      qSay = pick([`Where is the ${subj}?`, `Where did we put the ${subj}?`, `Where is it?`])
    } else {
      qRel = 'rel.at_loc'; qObj = r2; exp = 'no'
      qSay = pick([`Is the ${subj} in the ${r2}?`, `Is it in the ${r2}?`])
    }
  } else if (kind === 3) {
    // Colour shade yes (e.g. car is navy -> blue?)
    const [sh, base] = pick(WH_SUBKIND_COL)
    aRel = 'rel.has_prop'; aObj = sh; qRel = 'rel.has_prop'; qObj = base; exp = 'yes'
    s1 = pick([`The ${subj} is ${sh}.`, `Our ${subj} looks ${sh}.`])
    qSay = pick([`Is the ${subj} ${base}?`, `Is it ${base}?`])
  } else {
    // Part WH & yes/no (balancing rel.has_part!)
    const p1 = pick(E_PARTS), p2 = pick(E_PARTS.filter(x => x !== p1))
    aRel = 'rel.has_part'; aObj = p1; qRel = 'rel.has_part'
    s1 = pick([`The ${subj} has a ${p1}.`, `Our ${subj} comes with a ${p1}.`, `That ${subj} features a ${p1}.`])
    if (whmMade % 10 === 4) {
      qObj = ''; exp = 'yes'; isWh = true
      qSay = pick([`What part does the ${subj} have?`, `What does the ${subj} have?`, `Which feature does it have?`])
    } else {
      qObj = p1; exp = 'yes'
      qSay = pick([`Does the ${subj} have a ${p1}?`, `Does it have a ${p1}?`])
    }
  }
  const sig = `${s1}||${qSay}`
  if (seenWhm.has(sig) || leaksEval(s1) || leaksEval(qSay)) continue
  const rs = applyReasonAssert(emptyReasonState(), {rel: aRel, polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: aObj}, {cs, turn: 0}).reason
  const qr = solveReasonQuery(rs, {op: 'rop.check', rel: qRel, subject: subj, object: qObj}, {cs, isWhQuestion: isWh})
  if (qr.verdict !== exp) continue
  seenWhm.add(sig)
  reasonRows.push({
    id: `rv9-whm-${++rIdx}`, family: 'wh_object_property_memory', verdict: exp,
    turns: [
      {say: s1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: aRel, polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: aObj}}]},
      {say: qSay, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: qRel, subject: subj, ...(qObj ? {object: qObj} : {})}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
      ]}
    ]
  })
  whmMade++
}

// ---------- 5. Build smalltalk-v9-188/authored/train.jsonl ----------
const stRows = []
let sIdx = 0

// 5A. 800 multi-turn third-party + visitor facts conversations (human roles only for non-name; no duplicate frame-set!)
for (let i = 0; i < 800; i++) {
  const fld = pick(['name', 'city', 'work', 'hobby', 'likes'])
  const role = fld === 'name' ? pick(ROLES) : pick(HUMAN_ROLES)
  const uVal = pick(valPool[fld])
  const rVal = pick(valPool[fld].filter(v => v !== uVal))
  const t1 = {
    say: pick([setUserTpl[fld](uVal), `For the record, ${setUserTpl[fld](uVal).toLowerCase()}`, `I should mention ${setUserTpl[fld](uVal).toLowerCase()}`]),
    drawn: 'nothing', known: blankKnown(), talk: 0, facts: [[fld, uVal]], traits: [], sketch: null,
    act: 'plain', topic: fld === 'city' ? 'place' : fld === 'work' ? 'work' : 'other', tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null
  }
  const t2 = {
    say: pick(ROLE_SET_TPL[fld])(role, rVal),
    drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
    calls: [{type: 'tool.frame-set', args: {subject: 'party.user', field: 'field.' + fld, value: rVal, role}}]
  }
  const turns = [t1, t2]
  if (i % 2 === 0) {
    turns.push({
      say: pick(ROLE_ASK_TPL[fld])(role),
      drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
      calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fld, role}}]
    })
  } else if (i % 4 === 1) {
    turns.push({
      say: pick(USER_ASK_TPL[fld]),
      drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
      calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fld}}]
    })
  } else {
    turns.push({
      say: `Is my ${role}'s ${fld} ${rVal}?`,
      drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
      calls: [{type: 'tool.frame-confirm', args: {subject: 'party.user', field: 'field.' + fld, value: rVal, role}}]
    })
  }
  if (turns.some(t => leaksEval(t.say))) continue
  stRows.push({id: `stv9-role-${++sIdx}`, family: 'third_party_memory', turns})
}

// 5B. High-variety everyday conversation turns (Opus D: >= 800 distinct messages)
const GREETINGS = [
  'Hey, good morning!', 'Afternoon, ready to work?', 'Hi there, glad to be back.', 'Hello, hope your day is calm.',
  'Good evening, let us get started.', 'Hey again, short session today.', 'Morning, coffee in hand.',
  'Hello from the kitchen table.', 'Hi, just dropping in for five minutes.', 'Hey, quick check-in before lunch.',
  'Good morning, clear desk today.', 'Yo, got a minute to chat?', 'Hi friend, starting fresh.',
  'Hello there, nice quiet start.', 'Evening, winding down with a sketch.', 'Hey, back after a long commute.'
]
const GREET_LEAD = ['', 'Well, ', 'So, ', 'Okay, ']
const GREET_TAIL = ['', ' How are things?', ' Ready when you are.', ' Let us begin.', ' Hope all is well.']
const FAREWELLS = [
  'All done for today, bye!', 'I have to run now, talk later.', 'Thanks, heading out to catch the bus.',
  'Catch you tomorrow morning.', 'Logging off now, have a good evening.', 'Goodnight, picking this up tomorrow.',
  'That wraps it up for me, see you soon.', 'Time for dinner, bye for now.', 'Stepping away for the night, cheers.',
  'Heading to bed now, thanks for helping.', 'Closing my laptop, goodbye!', 'Speak to you next week.'
]
const FAREWELL_TAIL = ['', ' Appreciate the help.', ' See you again.', ' Take care.', ' Bye for now.']
const COMPLAINTS = [
  'Stop copying my words back at me.', 'Please quit repeating what I just said.', 'You keep parroting my exact line.',
  'Do not echo my sentences back.', 'That reply just repeated my message.', 'Stop mirroring every word I type.',
  'You are repeating yourself again.', 'I already said that, stop echoing it.', 'That sounded robotic, try answering plainly.',
  'Quit repeating my own phrasing.', 'No need to parrot what I wrote.', 'Please stop copying my sentences.'
]
const COMPLAINT_LEAD = ['', 'Honestly, ', 'Look, ', 'Please, ', 'Again, ']
const MISHAPS = [
  ['oven', 'home'], ['kettle', 'home'], ['bicycle', 'travel'], ['printer', 'work'], ['fridge', 'home'],
  ['heater', 'home'], ['umbrella', 'weather'], ['charger', 'work'], ['zipper', 'other'], ['latch', 'home'],
  ['toaster', 'home'], ['faucet', 'home'], ['watch', 'other'], ['headset', 'work'], ['modem', 'work'],
  ['shoe', 'other'], ['glasses', 'health'], ['mirror', 'home'], ['window', 'home'], ['hinge', 'home'],
  ['blender', 'home'], ['lamp', 'home'], ['radio', 'home'], ['router', 'work'], ['keyboard', 'work'],
  ['mower', 'outdoors'], ['lock', 'home'], ['zip', 'other'], ['fan', 'home'], ['boiler', 'home']
]
const MISHAP_TPL = [
  x => `My ${x} broke right before guests arrived.`,
  x => `The ${x} stopped working this morning.`,
  x => `I dropped my ${x} on the stairs today.`,
  x => `Looks like the ${x} gave up on me.`,
  x => `Had to fix a stubborn leak around the ${x}.`,
  x => `Spent an hour wrestling with the ${x}.`,
  x => `The ${x} made an awful rattling noise all afternoon.`,
  x => `Somehow the ${x} got jammed again.`,
  x => `The old ${x} finally cracked last night.`,
  x => `I cannot get the ${x} to start today.`
]
const SKETCH_PAIRS = [
  ['Nadia', 'drove to', 'station', 'Nadia'], ['Tomas', 'met', 'Elena', 'Tomas'], ['Bram', 'carried', 'parcel', 'Bram'],
  ['Nora', 'visited', 'harbour', 'Nora'], ['Iris', 'fed', 'sparrow', 'Iris'], ['Hugo', 'parked', 'wagon', 'Hugo'],
  ['Clara', 'painted', 'shed', 'Clara'], ['Owen', 'repaired', 'bridge', 'Owen'], ['Ruth', 'baked', 'loaf', 'Ruth'],
  ['Maya', 'climbed', 'ridge', 'Maya'], ['Leo', 'chased', 'ball', 'Leo'], ['Sonia', 'opened', 'gate', 'Sonia'],
  ['Freya', 'rowed to', 'island', 'Freya'], ['Jonas', 'locked', 'barn', 'Jonas'], ['Dina', 'swept', 'porch', 'Dina'],
  ['Marco', 'fixed', 'roof', 'Marco'], ['Emil', 'lit', 'lantern', 'Emil'], ['Tessa', 'planted', 'oak', 'Tessa']
]
const FOLLOWUP_AFTER_ANS = [
  {say: 'Good, that answers my question.', act: 'thanks', topic: 'other', tone: 'cheerful', move: 'none'},
  {say: 'Oh nice, I had forgotten that.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Helpful, thanks for checking.', act: 'thanks', topic: 'other', tone: 'cheerful', move: 'none'},
  {say: 'Makes sense now, appreciated.', act: 'thanks', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Fair enough, good to know.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Okay, I will keep that in mind.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Great, that clears it up completely.', act: 'thanks', topic: 'other', tone: 'cheerful', move: 'none'},
  {say: 'Thanks, I needed that reminder.', act: 'thanks', topic: 'other', tone: 'cheerful', move: 'none'}
]
const FOLLOWUP_AFTER_REF = [
  {say: 'No problem, skip that part.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Understood, we can leave it alone.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Okay, forget that request then.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Got it, I will phrase it differently.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Fine by me, let us move on.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Alright, no worries at all.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'}
]
const FOLLOWUP_LEAD = ['', 'Okay. ', 'Alright, ', 'Yes, ', 'Cool — ', 'Sure, ']
const SKETCH_TIME = ['Yesterday', 'On Sunday', 'This morning', 'Last Friday', 'Before noon', 'After dinner', 'Early today', 'Last week']
const SKETCH_END = ['before dusk.', 'and then headed home.', 'with a grin.', 'in the rain.', 'quite quickly.', 'before anyone noticed.']

const fillerCount = 1200
const seenFiller = new Set()
let fillerMade = 0, fillerTries = 0
while (fillerMade < fillerCount && fillerTries < 12000) {
  fillerTries++
  const bucket = fillerMade % 6
  let turn
  if (bucket === 0) {
    const say = (pick(GREET_LEAD) + pick(GREETINGS) + pick(GREET_TAIL)).trim()
    turn = {say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: 'greeting', topic: 'other', tone: 'cheerful', move: 'comment', field: null, kind: 'none', about: null}
  } else if (bucket === 1) {
    const say = (pick(FAREWELLS) + pick(FAREWELL_TAIL)).trim()
    turn = {say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: 'farewell', topic: 'other', tone: 'cheerful', move: 'close', field: null, kind: 'none', about: null}
  } else if (bucket === 2) {
    const say = (pick(COMPLAINT_LEAD) + pick(COMPLAINTS)).trim()
    turn = {say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: 'complaint', topic: 'assistant', tone: 'annoyed', move: 'comment', field: null, kind: 'none', about: null}
  } else if (bucket === 3) {
    const [item, topic] = pick(MISHAPS)
    const say = (pick(GREET_LEAD) + pick(MISHAP_TPL)(item)).trim()
    turn = {say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: 'sympathy', topic, tone: 'low', move: 'comment', field: null, kind: 'thing', about: item}
  } else if (bucket === 4) {
    const [s, v, o, sk] = pick(SKETCH_PAIRS)
    const say = `${pick(SKETCH_TIME)} ${s} ${v} the ${o} ${pick(SKETCH_END)}`
    turn = {say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: sk, act: 'plain', topic: 'other', tone: 'neutral', move: 'none', field: null, kind: 'none', about: null}
  } else {
    const fu = fillerMade % 12 < 6 ? pick(FOLLOWUP_AFTER_ANS) : pick(FOLLOWUP_AFTER_REF)
    const say = (pick(FOLLOWUP_LEAD) + fu.say).trim()
    turn = {say, drawn: fillerMade % 12 < 6 ? 'answered' : 'refused', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: fu.act, topic: fu.topic, tone: fu.tone, move: fu.move, field: null, kind: 'none', about: null}
  }
  if ((seenFiller.has(turn.say) && fillerTries < 4000) || leaksEval(turn.say)) continue
  seenFiller.add(turn.say)
  stRows.push({id: `stv9-conv-${++sIdx}`, family: 'diverse_conv', turns: [turn]})
  fillerMade++
}

// 5B2. Origin vs current-residence rows for smallTalk (600 convs — all party.user field.city writes live in smallTalk!)
let stOrigMade = 0, stOrigTries = 0
const seenStOrig = new Set()
while (stOrigMade < 600 && stOrigTries < 8000) {
  stOrigTries++
  const mode = stOrigTries % 3
  const place = pick(ORIGIN_PLACES)
  let say, facts, act, topic
  if (mode === 0) {
    // Current residence only -> sets field.city
    say = pick(RESIDE_SET_TPL)(place)
    facts = [['city', place]]
    act = 'interest'; topic = 'place'
  } else if (mode === 1) {
    // Origin / birthplace only -> field.city MUST stay unset!
    say = pick(ORIGIN_ONLY_TPL)(place)
    facts = []
    act = 'interest'; topic = 'place'
  } else {
    // Origin + current residence -> ONLY current residence written to field.city!
    const curCity = pick(CITIES.filter(c => c !== place))
    say = `${pick(ORIGIN_ONLY_TPL)(place).replace(/\.$/, '')} and now I live in ${curCity}.`
    facts = [['city', curCity]]
    act = 'plain'; topic = 'place'
  }
  if (seenStOrig.has(say) || leaksEval(say)) continue
  seenStOrig.add(say)
  stRows.push({id: `stv9-orig-${++sIdx}`, family: 'origin_and_residence', turns: [
    {say, drawn: 'nothing', known: blankKnown(), talk: 0, facts, traits: [], sketch: null, act, topic, tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null}
  ]})
  stOrigMade++
}
if (stOrigMade !== 600) throw Error(`smallTalk origin_and_residence fell short: ${stOrigMade}/600`)

const SKETCH_STORIES_VERBS = [
  ['lives near', 'harbour'], ['met', 'station'], ['carried', 'box'], ['visited', 'lighthouse'],
  ['watched', 'ferry'], ['repaired', 'roof'], ['lit', 'lantern'], ['crossed', 'bridge'],
  ['opened', 'gate'], ['painted', 'fence'], ['fed', 'goose'], ['rowed', 'boat'],
  ['found', 'key'], ['brought', 'rope'], ['built', 'shelf'], ['locked', 'shed']
]
// 5C. 600 multi-turn story-sketch conversations (with known visitor facts + talk>0 across Turns 0..3!)
for (let i = 0; i < 600; i++) {
  const speaker = pick(NAMES)
  const other1 = pick(NAMES.filter(n => n !== speaker))
  const other2 = pick(NAMES.filter(n => n !== speaker && n !== other1))
  const role1 = pick(HUMAN_ROLES)
  const [v1, o1] = pick(SKETCH_STORIES_VERBS)
  const [v2, o2] = pick(SKETCH_STORIES_VERBS.filter(p => p[1] !== o1))
  const [v3, o3] = pick(SKETCH_STORIES_VERBS.filter(p => p[1] !== o1 && p[1] !== o2))
  const city = pick(CITIES)
  const t0 = i % 2 === 0
    ? {say: `I'm ${speaker}.`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [['name', speaker]], traits: [], sketch: null, act: 'interest', topic: 'day', tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null}
    : {say: `My name is ${speaker} and I live in ${city}.`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [['name', speaker], ['city', city]], traits: [], sketch: null, act: 'interest', topic: 'place', tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null}
  const storyTopic = () => pick(['family', 'friends', 'place', 'work', 'outdoors', 'day'])
  const storyMove = () => pick(['more', 'offer', 'comment'])
  const t1 = {
    say: `My ${role1} ${other1} ${v1} the ${o1}. ${other1} ${v2} the ${o2}.`,
    drawn: 'nothing', known: null, talk: 1, facts: [], traits: [], sketches: [other1],
    act: 'interest', topic: storyTopic(), tone: 'neutral', move: storyMove(), field: null, kind: 'none', about: null
  }
  const t2 = {
    say: `${other2} ${v3} the ${o3}. ${other2} called ${other1}.`,
    drawn: 'nothing', known: null, talk: 2, facts: [], traits: [], sketches: [other2],
    act: 'interest', topic: storyTopic(), tone: 'neutral', move: storyMove(), field: null, kind: 'none', about: null
  }
  const t3 = {
    say: `I ${v2} the ${o1} with ${other1}.`,
    drawn: 'nothing', known: null, talk: 0, facts: [], traits: [], sketches: ['I'],
    act: 'interest', topic: storyTopic(), tone: 'neutral', move: storyMove(), field: null, kind: 'none', about: null
  }
  const turns = i % 3 === 0 ? [t0, t1, t2, t3] : [t0, t1, t2]
  if (turns.some(t => leaksEval(t.say))) continue
  stRows.push({id: `stv9-mstory-${++sIdx}`, family: 'multiturn_story_sketch', turns})
}

const statsOf = rows => {
  const msgs = []
  const pats = new Set()
  const mask = s => s.toLowerCase().replace(/\b\d+(?::\d+)?\b/g, 'N').replace(/\b[A-Z][a-z]+\b/g, 'NAME')
  for (const r of rows) for (const t of r.turns) {
    msgs.push(t.say)
    pats.add(t.say.replace(/\b\d+(?::\d+)?\b/g, 'N').replace(/\b[A-Z][a-z]{2,}\b/g, 'NAME').toLowerCase())
  }
  return {conversations: rows.length, turns: msgs.length, distinctMessages: new Set(msgs).size, distinctPatterns: pats.size}
}

// Validate every knowledge-find + knowledge-get tuple before writing (Astra #3)
const KB_VALID = {
  'kb.legs': {src: 'knowledge.general', dirs: ['direction.value']},
  'kb.eats': {src: 'knowledge.general', dirs: ['direction.out', 'direction.in']},
  'kb.habitat': {src: 'knowledge.general', dirs: ['direction.value', 'direction.in']},
  'kb.sound': {src: 'knowledge.general', dirs: ['direction.value']},
  'kb.baby': {src: 'knowledge.general', dirs: ['direction.value']},
  'kb.population': {src: 'knowledge.places', dirs: ['direction.value']},
  'kb.capital': {src: 'knowledge.places', dirs: ['direction.out', 'direction.in']},
  'kb.country': {src: 'knowledge.places', dirs: ['direction.out']},
  'kb.next': {src: 'knowledge.basics', dirs: ['direction.out']},
  'kb.currency': {src: null, dirs: ['direction.out', 'direction.in']},
  'kb.other': {src: null, dirs: ['direction.value']},
}
let badKb = 0
let badQFact = 0
let badDoubleAtLoc = 0
for (const r of [...reasonRows, ...stRows]) {
  for (const t of r.turns) {
    let curSrc = null
    const atLocSubjs = new Set()
    for (const c of (t.calls ?? [])) {
      if (c.type === 'tool.knowledge-find') curSrc = c.args?.source
      if (c.type === 'tool.knowledge-get') {
        const spec = KB_VALID[c.args?.field]
        if (!spec || !spec.dirs.includes(c.args?.direction) || (spec.src && curSrc !== spec.src)) badKb++
      }
      if (c.type === 'tool.frame-set' && String(t.say ?? '').includes('?')) badQFact++
      if (c.type === 'tool.reason-assert' && c.args?.rel === 'rel.at_loc' && c.args?.polarity !== 'mod.neg') {
        const sk = String(c.args?.subject ?? '').toLowerCase()
        if (atLocSubjs.has(sk)) badDoubleAtLoc++
        atLocSubjs.add(sk)
      }
    }
    if ((t.facts ?? []).length > 0 && String(t.say ?? '').includes('?')) badQFact++
  }
}
if (badKb > 0) throw Error(`Invalid KB tuples in gen-v9-188: ${badKb}`)
if (badQFact > 0) throw Error(`Interrogative fact writes in gen-v9-188: ${badQFact}`)
if (badDoubleAtLoc > 0) throw Error(`Conflicting same-turn double rel.at_loc on same subject in gen-v9-188: ${badDoubleAtLoc}`)

// Astra #10 §2: Assert ZERO Turn-0 (say, known, drawn) call-plan collisions in reasoning-v9-188
{
  const byTurn0 = new Map()
  const canonK = k => {
    const o = {...blankKnown(), ...(k ?? {})}
    return Object.fromEntries(Object.keys(blankKnown()).sort().map(f => [f, o[f] ?? null]))
  }
  const canonCall = c => {
    const a = {...(c.args ?? {})}
    if (c.type === 'tool.knowledge-get' && (!a.batch || a.batch === 'batch.t1')) a.batch = 'batch.1'
    return {type: c.type, args: Object.fromEntries(Object.keys(a).sort().map(k => [k, a[k]]))}
  }
  for (const r of reasonRows) {
    const t0 = r.turns[0]
    const key = JSON.stringify([t0.say, canonK(t0.known), t0.drawn ?? 'nothing'])
    const plan = JSON.stringify({
      calls: [...(t0.calls ?? []), ...(t0.reason ?? [])].map(canonCall),
      facts: t0.facts ?? [],
      act: t0.act ?? null
    })
    if (!byTurn0.has(key)) byTurn0.set(key, new Set())
    byTurn0.get(key).add(plan)
  }
  const collisions = [...byTurn0.entries()].filter(([, plans]) => plans.size > 1)
  if (collisions.length > 0) {
    throw Error(`Turn-0 (say, known, drawn) collisions in reasoning-v9-188: ${collisions.length} (first: ${collisions[0][0]})`)
  }
}

writeFileSync(join(BATCH_R, 'train.jsonl'), reasonRows.map(r => JSON.stringify(r)).join('\n') + '\n')
if (!ONLY_REASONING) writeFileSync(join(BATCH_S, 'train.jsonl'), stRows.map(r => JSON.stringify(r)).join('\n') + '\n')
console.log('reasoning-v9-188:', JSON.stringify(statsOf(reasonRows)))
if (!ONLY_REASONING) console.log('smalltalk-v9-188:', JSON.stringify(statsOf(stRows)))
const famR = {}, famS = {}
for (const r of reasonRows) famR[r.family] = (famR[r.family] ?? 0) + 1
for (const r of stRows) famS[r.family] = (famS[r.family] ?? 0) + 1
console.log('reasoning families:', JSON.stringify(famR))
if (!ONLY_REASONING) console.log('smalltalk families:', JSON.stringify(famS))
