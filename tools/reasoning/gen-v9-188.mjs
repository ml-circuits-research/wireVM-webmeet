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
const BATCH_R = join(WS, 'sop-llm-dataset/datasets/common/simulation/batches/reasoning-v9-188/authored')
const BATCH_S = join(WS, 'sop-llm-dataset/datasets/common/simulation/batches/smalltalk-v9-188/authored')
mkdirSync(BATCH_R, {recursive: true})
mkdirSync(BATCH_S, {recursive: true})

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
  walk(join(WS, 'nlu-demo/benchmarks/webmeet/cases'))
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

const reasonRows = []
let rIdx = 0

// Emit 300 used_for + 300 at_loc rows verified by solver
const seenPairs = new Set()
for (const [pool, rel, tpls, capN] of [
  [usedForFacts, 'rel.used_for', USED_FOR_YES_TPL, 320],
  [atLocFacts, 'rel.at_loc', AT_LOC_TPL, 320]
]) {
  let made = 0
  for (const [subj, , obj] of pool) {
    if (made >= capN) break
    const key = `${rel}|${subj}|${obj}`
    if (seenPairs.has(key)) continue
    const tplIdx = made % tpls.length
    const isOpen = (rel === 'rel.used_for' && tplIdx <= 3) || (rel === 'rel.at_loc' && (tplIdx === 0 || tplIdx === 5))
    const say = tpls[tplIdx](subj, obj)
    if (leaksEval(say)) continue
    // Verify with real solver (both open WH and closed yes/no queries!)
    const res = solveReasonQuery(emptyReasonState(), {op: 'rop.check', rel, subject: subj, object: isOpen ? '' : obj}, {cs})
    if (res.verdict !== 'yes') continue
    seenPairs.add(key)
    const calls = [
      {type: 'tool.reason-kb', args: {domain: 'kbdom.general', subject: subj, rel}},
      {type: 'tool.reason-query', args: {op: 'rop.check', rel, subject: subj, ...(isOpen ? {} : {object: obj})}},
      {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
    ]
    reasonRows.push({
      id: `rv9-kb-${++rIdx}`,
      family: rel === 'rel.used_for' ? 'commonsense_used_for' : 'commonsense_at_loc',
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
  turns.push({
    say: qSay, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null,
    calls: [
      {type: 'tool.reason-query', args: {op: 'rop.check', rel: qRel, subject: qa, object: qb, prop: qProp}},
      {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
    ]
  })
  reasonRows.push({id: `rv9-comp-${++rIdx}`, family: 'comparative_transitive', verdict: expVerdict, turns})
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
    return {say, calls: [{type: 'tool.reason-calc', args: {op: 'calcop.time_add', a: `${hh}:${mm}`, b: `${dur} min`}}]}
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
  reasonRows.push({
    id: `rv9-eo-${++rIdx}`,
    family: twoPerson ? 'either_or_two_person' : 'either_or_scoped',
    verdict: exp,
    turns: [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: 'rel.either_or', polarity: 'mod.pos', weight: 'wt.all', subject: optA, object: optB, prop: person}}]},
      {say: say2, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: actor, object: neg}}]},
      {say: say3, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: actor, object: ask}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}
    ]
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
  const singleTurn = i % 6 === 5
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
  reasonRows.push({
    id: `rv9-qprop-${++rIdx}`, family: `quant_prop_${qm.quant.toLowerCase()}`, verdict: qm.exp,
    turns: [
      {say: sRule, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [ruleCall]},
      {say: sInst, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [instCall]},
      {say: sQ, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: label, object: adj}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}
    ]
  })
}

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

// ---------- 4c2. Multi-clause & named-person facts (360 distinct convs, Opus §Q1 / §B2) ----------
let mcCount = 0, mcTries = 0
const seenMc = new Set()
while (mcCount < 360 && mcTries < 10000) {
  mcTries++
  let turns
  const kind = mcCount % 3
  if (kind === 0) {
    // 2 facts in one sentence about an object
    const obj = pick(E_OBJECTS), mat = pick(E_MATS), part = pick(E_PARTS)
    const say1 = `The ${obj} is made of ${mat} and has a ${part}.`
    const askPart = mcCount % 2 === 0
    const q = askPart ? `What part does the ${obj} have?` : `What is the ${obj} made of?`
    turns = [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-assert', args: {rel: 'rel.made_of', polarity: 'mod.pos', weight: 'wt.all', subject: obj, object: mat}},
        {type: 'tool.reason-assert', args: {rel: 'rel.has_part', polarity: 'mod.pos', weight: 'wt.all', subject: obj, object: part}}
      ]},
      {say: q, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: askPart ? 'rel.has_part' : 'rel.made_of', subject: obj}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
      ]}
    ]
  } else if (kind === 1) {
    // Named person job + city
    const person = pick(NAMES), job = pick(JOBS), city = pick(CITIES)
    const say1 = pick([`${person} is ${art(job)} ${job} based in ${city}.`, `${person} works as ${art(job)} ${job} and lives in ${city}.`])
    const askCity = mcCount % 2 === 0
    const q = askCity ? `Where does ${person} live?` : `What is ${person}?`
    turns = [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: person, object: job}},
        {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: person, object: city}}
      ]},
      {say: q, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: askCity ? 'rel.at_loc' : 'rel.is_a', subject: person}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
      ]}
    ]
  } else {
    // Two named people in one turn
    const p1 = pick(NAMES), p2 = pick(NAMES.filter(n => n !== p1))
    const c1 = pick(CITIES), c2 = pick(CITIES.filter(c => c !== c1))
    const say1 = `${p1} lives in ${c1} and ${p2} lives in ${c2}.`
    const askP = mcCount % 2 === 0 ? p1 : p2
    turns = [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: p1, object: c1}},
        {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: p2, object: c2}}
      ]},
      {say: `Where does ${askP} live?`, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.at_loc', subject: askP}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}
      ]}
    ]
  }
  const sig = turns.map(t => t.say).join(' || ')
  if (seenMc.has(sig) || turns.some(t => leaksEval(t.say))) continue
  seenMc.add(sig)
  reasonRows.push({id: `rv9-mc-${++rIdx}`, family: 'multiclause_and_person', turns})
  mcCount++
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

for (let i = 0; i < 200; i++) {
  const subj = pick(NAMES)
  const [cond, cons] = pick([
    ['rain', 'slippery'], ['snow', 'cold'], ['late', 'hurry'], ['tired', 'rest'],
    ['wings', 'fly'], ['rust', 'brittle'], ['frost', 'icy'], ['smoke', 'fire']
  ])
  const say1 = `If ${subj} has ${cond}, then ${subj} is ${cons}.`
  const say2 = `${subj} has ${cond}.`
  const say3 = `Is ${subj} ${cons}?`
  if (leaksEval(say1) || leaksEval(say2) || leaksEval(say3)) continue
  reasonRows.push({
    id: `rv9-imp-${++rIdx}`,
    family: 'modus_ponens',
    turns: [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: 'rel.implies', polarity: 'mod.pos', weight: 'wt.all', subject: cond, object: cons}}]},
      {say: say2, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.all', subject: subj, object: cond}}]},
      {say: say3, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: subj, object: cons}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}
    ]
  })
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

const valPool = {name: NAMES, city: CITIES, work: JOBS, hobby: HOBBIES, likes: LIKES}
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
  const others = UNASKED_FIELDS.filter(f => f !== fAsked)
  const kCount = 1 + (i % 4) // 1..4 fields known, asked field ALWAYS unknown
  const knownFields = shuffle(others).slice(0, kCount)
  const knownObj = blankKnown()
  const seedMode = i % 3
  const turns = []
  if (seedMode === 0) {
    // All known fields seeded directly in session state
    for (const f of knownFields) knownObj[f] = pick(valPool[f])
    turns.push({say: pick(UNASKED_ASK_TPL[fAsked]), drawn: 'nothing', known: knownObj, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fAsked}}]})
  } else {
    // Stated in Turn 0 (remaining fields seeded if kCount > 1)
    const stated = knownFields[0]
    const statedVal = pick(valPool[stated])
    for (const f of knownFields.slice(1)) knownObj[f] = pick(valPool[f])
    turns.push({say: setUserTpl[stated](statedVal), drawn: 'nothing', known: knownObj, talk: 0, facts: [[stated, statedVal]], traits: [], sketch: null, act: 'plain', topic: stated === 'city' ? 'place' : stated === 'work' ? 'work' : 'other', tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null})
    turns.push({say: pick(UNASKED_ASK_TPL[fAsked]), drawn: 'nothing', known: null, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fAsked}}]})
  }
  if (turns.some(t => leaksEval(t.say))) continue
  reasonRows.push({id: `rv9-unask-${++rIdx}`, family: 'unasked_field_lookup', turns})
}
// 300 multi-known asked-KNOWN contrasts (2..4 fields known, asked field IS known)
for (let i = 0; i < 300; i++) {
  const fAsked = UNASKED_FIELDS[i % 5]
  const kCount = 2 + (i % 3)
  const knownFields = [fAsked, ...shuffle(UNASKED_FIELDS.filter(f => f !== fAsked)).slice(0, kCount - 1)]
  const knownObj = blankKnown()
  for (const f of knownFields) knownObj[f] = pick(valPool[f])
  const say = pick(UNASKED_ASK_TPL[fAsked])
  if (leaksEval(say)) continue
  reasonRows.push({id: `rv9-mknown-${++rIdx}`, family: 'multi_known_lookup', turns: [{say, drawn: 'nothing', known: knownObj, talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fAsked}}]}]})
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

// 5B. 1,200 high-variety everyday conversation turns (greetings, farewells, complaints, mishaps, follow-ups, declarative sketches)
const GREETINGS = [
  'Hey, good morning!', 'Afternoon, ready to work?', 'Hi there, glad to be back.', 'Hello, hope your day is calm.',
  'Good evening, let us get started.', 'Hey again, short session today.', 'Morning, coffee in hand.',
  'Hello from the kitchen table.', 'Hi, just dropping in for five minutes.', 'Hey, quick check-in before lunch.',
  'Good morning, clear desk today.', 'Yo, got a minute to chat?', 'Hi friend, starting fresh.',
  'Hello there, nice quiet start.', 'Evening, winding down with a sketch.', 'Hey, back after a long commute.'
]
const FAREWELLS = [
  'All done for today, bye!', 'I have to run now, talk later.', 'Thanks, heading out to catch the bus.',
  'Catch you tomorrow morning.', 'Logging off now, have a good evening.', 'Goodnight, picking this up tomorrow.',
  'That wraps it up for me, see you soon.', 'Time for dinner, bye for now.', 'Stepping away for the night, cheers.',
  'Heading to bed now, thanks for helping.', 'Closing my laptop, goodbye!', 'Speak to you next week.'
]
const COMPLAINTS = [
  'Stop copying my words back at me.', 'Please quit repeating what I just said.', 'You keep parroting my exact line.',
  'Do not echo my sentences back.', 'That reply just repeated my message.', 'Stop mirroring every word I type.',
  'You are repeating yourself again.', 'I already said that, stop echoing it.', 'That sounded robotic, try answering plainly.',
  'Quit repeating my own phrasing.', 'No need to parrot what I wrote.', 'Please stop copying my sentences.'
]
const MISHAPS = [
  ['oven', 'home'], ['kettle', 'home'], ['bicycle', 'travel'], ['printer', 'work'], ['fridge', 'home'],
  ['heater', 'home'], ['umbrella', 'weather'], ['charger', 'work'], ['zipper', 'other'], ['latch', 'home'],
  ['toaster', 'home'], ['faucet', 'home'], ['watch', 'other'], ['headset', 'work'], ['modem', 'work'],
  ['shoe', 'other'], ['glasses', 'health'], ['mirror', 'home'], ['window', 'home'], ['hinge', 'home']
]
const MISHAP_TPL = [
  x => `My ${x} broke right before guests arrived.`,
  x => `The ${x} stopped working this morning.`,
  x => `I dropped my ${x} on the stairs today.`,
  x => `Looks like the ${x} gave up on me.`,
  x => `Had to fix a stubborn leak around the ${x}.`,
  x => `Spent an hour wrestling with the ${x}.`,
  x => `The ${x} made an awful rattling noise all afternoon.`,
  x => `Somehow the ${x} got jammed again.`
]
const SKETCH_PAIRS = [
  ['Nadia', 'drove to', 'station', 'Nadia'], ['Tomas', 'met', 'Elena', 'Tomas'], ['Bram', 'carried', 'parcel', 'Bram'],
  ['Nora', 'visited', 'harbour', 'Nora'], ['Iris', 'fed', 'sparrow', 'Iris'], ['Hugo', 'parked', 'wagon', 'Hugo'],
  ['Clara', 'painted', 'shed', 'Clara'], ['Owen', 'repaired', 'bridge', 'Owen'], ['Ruth', 'baked', 'loaf', 'Ruth'],
  ['Maya', 'climbed', 'ridge', 'Maya'], ['Leo', 'chased', 'ball', 'Leo'], ['Sonia', 'opened', 'gate', 'Sonia']
]
const FOLLOWUP_AFTER_ANS = [
  {say: 'Good, that answers my question.', act: 'thanks', topic: 'other', tone: 'cheerful', move: 'none'},
  {say: 'Oh nice, I had forgotten that.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Helpful, thanks for checking.', act: 'thanks', topic: 'other', tone: 'cheerful', move: 'none'},
  {say: 'Makes sense now, appreciated.', act: 'thanks', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Fair enough, good to know.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Okay, I will keep that in mind.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'}
]
const FOLLOWUP_AFTER_REF = [
  {say: 'No problem, skip that part.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Understood, we can leave it alone.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Okay, forget that request then.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'},
  {say: 'Got it, I will phrase it differently.', act: 'agreement', topic: 'other', tone: 'neutral', move: 'none'}
]

const fillerCount = 1200
for (let i = 0; i < fillerCount; i++) {
  const bucket = i % 6
  let turn
  if (bucket === 0) {
    turn = {say: pick(GREETINGS), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: 'greeting', topic: 'other', tone: 'cheerful', move: 'comment', field: null, kind: 'none', about: null}
  } else if (bucket === 1) {
    turn = {say: pick(FAREWELLS), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: 'farewell', topic: 'other', tone: 'cheerful', move: 'close', field: null, kind: 'none', about: null}
  } else if (bucket === 2) {
    turn = {say: pick(COMPLAINTS), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: 'complaint', topic: 'assistant', tone: 'annoyed', move: 'comment', field: null, kind: 'none', about: null}
  } else if (bucket === 3) {
    const [item, topic] = pick(MISHAPS)
    turn = {say: pick(MISHAP_TPL)(item), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: 'sympathy', topic, tone: 'low', move: 'comment', field: null, kind: 'thing', about: item}
  } else if (bucket === 4) {
    const [s, v, o, sk] = pick(SKETCH_PAIRS)
    const say = pick([
      `${s} ${v} the ${o}.`,
      `Yesterday ${s} ${v} the ${o} before dusk.`,
      `On Sunday ${s} ${v} the ${o} and then headed home.`
    ])
    turn = {say, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: sk, act: 'plain', topic: 'other', tone: 'neutral', move: 'none', field: null, kind: 'none', about: null}
  } else {
    const fu = i % 12 < 6 ? pick(FOLLOWUP_AFTER_ANS) : pick(FOLLOWUP_AFTER_REF)
    turn = {say: fu.say, drawn: i % 12 < 6 ? 'answered' : 'refused', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, act: fu.act, topic: fu.topic, tone: fu.tone, move: fu.move, field: null, kind: 'none', about: null}
  }
  if (leaksEval(turn.say)) continue
  stRows.push({id: `stv9-conv-${++sIdx}`, family: 'diverse_conv', turns: [turn]})
}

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

writeFileSync(join(BATCH_R, 'train.jsonl'), reasonRows.map(r => JSON.stringify(r)).join('\n') + '\n')
writeFileSync(join(BATCH_S, 'train.jsonl'), stRows.map(r => JSON.stringify(r)).join('\n') + '\n')
console.log('reasoning-v9-188:', JSON.stringify(statsOf(reasonRows)))
console.log('smalltalk-v9-188:', JSON.stringify(statsOf(stRows)))
