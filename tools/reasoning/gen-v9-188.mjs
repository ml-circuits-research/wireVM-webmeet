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
  const tok = s => String(s).toLowerCase().replace(/[^a-z0-9']+/g, ' ').trim().split(/\s+/).filter(Boolean)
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
    const isOpen = (rel === 'rel.used_for' && tplIdx === 0) || (rel === 'rel.at_loc' && (tplIdx === 0 || tplIdx === 5))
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

// ---------- 2. Transitive comparative chains (more_than / less_than with prop) ----------
const COMP_SPECS = [
  {pos: 'taller', neg: 'shorter', items: ['Nora', 'Felix', 'Leo', 'Maya', 'Owen', 'Clara', 'Hugo', 'Iris', 'Bram', 'Tessa', 'Ruth', 'Jules', 'Mina', 'Theo']},
  {pos: 'older', neg: 'younger', items: ['Elena', 'Victor', 'Soren', 'Talia', 'Gideon', 'Priya', 'Caleb', 'Dina', 'Arthur', 'Lina', 'Pietro', 'Hana']},
  {pos: 'bigger', neg: 'smaller', items: ['crate', 'box', 'trunk', 'parcel', 'basket', 'hamper', 'satchel', 'folder', 'bin', 'carton', 'chest', 'pouch']},
  {pos: 'larger', neg: 'smaller', items: ['hall', 'loft', 'study', 'pantry', 'studio', 'garage', 'cellar', 'porch', 'den', 'annex']},
  {pos: 'heavier', neg: 'lighter', items: ['anvil', 'stone', 'beam', 'plank', 'kettle', 'mug', 'bottle', 'jar', 'plate', 'brick', 'spool']},
  {pos: 'quicker', neg: 'slower', items: ['red van', 'blue van', 'tram', 'ferry', 'barge', 'cart', 'glider', 'bike', 'moped', 'shuttle']},
  {pos: 'faster', neg: 'slower', items: ['coupe', 'sedan', 'rover', 'skiff', 'yacht', 'canoe', 'train', 'bus', 'coach', 'sprint']},
  {pos: 'warmer', neg: 'colder', items: ['attic', 'kitchen', 'lobby', 'foyer', 'vault', 'tunnel', 'balcony', 'terrace', 'shed', 'cabin']},
  {pos: 'hotter', neg: 'cooler', items: ['broth', 'tea', 'cocoa', 'cider', 'coffee', 'soup', 'gravy', 'milk', 'syrup']},
  {pos: 'cheaper', neg: 'expensive', items: ['pencil', 'pen', 'brush', 'tape', 'glue', 'chalk', 'string', 'clip', 'pin', 'pad']},
  {pos: 'wider', neg: 'narrower', items: ['lane', 'path', 'alley', 'bridge', 'ramp', 'deck', 'aisle', 'trail', 'road', 'arch']},
  {pos: 'stronger', neg: 'weaker', items: ['cable', 'rope', 'chain', 'strap', 'cord', 'wire', 'belt', 'band', 'thread', 'twine']},
  {pos: 'deeper', neg: 'shallower', items: ['canal', 'pond', 'well', 'trench', 'basin', 'pool', 'creek', 'lake', 'harbour', 'cove']},
  {pos: 'louder', neg: 'quieter', items: ['horn', 'bell', 'drum', 'gong', 'chime', 'flute', 'whistle', 'siren', 'alarm', 'buzzer']},
  {pos: 'earlier', neg: 'later', items: ['shift', 'ferry', 'flight', 'session', 'lesson', 'call', 'meetup', 'bus', 'check', 'audit']}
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
  const chosen = shuffle(spec.items).slice(0, k + (i % 5 === 0 ? 1 : 0))
  const chain = chosen.slice(0, k)
  const turns = []
  let rs = emptyReasonState()
  for (let j = 0; j < chain.length - 1; j++) {
    const a = chain[j], b = chain[j + 1]
    const useLess = (j + i) % 7 === 0 && spec.neg !== 'expensive'
    const pWord = useLess ? spec.neg : spec.pos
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
  else if (mode === 3) { qa = chain[k - 1]; qb = chain[0]; qRel = 'rel.less_than'; qProp = spec.pos; expVerdict = 'yes' }
  else { qa = chain[0]; qb = chosen[k]; qRel = 'rel.more_than'; qProp = spec.pos; expVerdict = 'unknown' }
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

// ---------- 4. Matching-verb either_or + if...then + third-party frame-lookup/confirm ----------
const ROLES = ['aunt', 'uncle', 'boss', 'sister', 'brother', 'cousin', 'friend', 'colleague', 'partner', 'mother', 'father', 'wife', 'husband', 'neighbour', 'dog', 'cat']
const NAMES = ['Beatrix', 'Viktor', 'Nadia', 'Marco', 'Tessa', 'Owen', 'Freya', 'Rami', 'Sonia', 'Tariq', 'Bram', 'Klara', 'Pietro', 'Ingrid', 'Lukas', 'Dina', 'Emil', 'Hana', 'Jonas', 'Mina']
const CITIES = ['Oslo', 'Lisbon', 'Prague', 'Bern', 'Tallinn', 'Porto', 'Ghent', 'Turin', 'Graz', 'Cork', 'Lyon', 'Basel', 'Split', 'Bruges', 'Leeds', 'Riga']
const JOBS = ['carpenter', 'chemist', 'pilot', 'florist', 'nurse', 'baker', 'lawyer', 'tailor', 'editor', 'coach', 'vet', 'welder']
const HOBBIES = ['rowing', 'pottery', 'cycling', 'baking', 'sailing', 'sketching', 'chess', 'gardening', 'hiking', 'knitting']
const LIKES = ['jazz', 'espresso', 'history', 'mountains', 'tea', 'cinema', 'pasta', 'woodwork', 'poetry', 'running']

// Add 200 either_or (matching verbs) + 200 if...then rows
for (let i = 0; i < 200; i++) {
  const person = pick(NAMES)
  const [optA, optB] = pick([['tea', 'coffee'], ['bus', 'train'], ['jazz', 'rock'], ['blue', 'green'], ['soup', 'salad'], ['cash', 'card'], ['walk', 'cycle'], ['stay', 'leave']])
  const elimA = i % 2 === 0
  const ask = elimA ? optB : optA
  const neg = elimA ? optA : optB
  const say1 = `For ${person}, it is either ${optA} or ${optB}.`
  const say2 = `${person} did not choose ${neg}.`
  const say3 = `Did ${person} choose ${ask}?`
  if (leaksEval(say1) || leaksEval(say2) || leaksEval(say3)) continue
  reasonRows.push({
    id: `rv9-eo-${++rIdx}`,
    family: 'either_or_scoped',
    turns: [
      {say: say1, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: 'rel.either_or', polarity: 'mod.pos', weight: 'wt.all', subject: optA, object: optB}}]},
      {say: say2, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: person, object: neg}}]},
      {say: say3, drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: person, object: ask}}, {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.1'}}]}
    ]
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
  const role = pick(ROLES)
  const uVal = pick(valPool[fld])
  const rVal = pick(valPool[fld].filter(v => v !== uVal))
  const otherRole = pick(ROLES.filter(x => x !== role))
  const t1 = {say: setUserTpl[fld](uVal), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [[fld, uVal]], traits: [], sketch: null, act: 'plain', topic: 'other', tone: 'neutral', move: 'none', field: null, kind: 'none', about: null}
  const t2 = {say: pick(ROLE_SET_TPL[fld])(role, rVal), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [[fld, rVal, role]], traits: [], sketch: null, calls: [{type: 'tool.frame-set', args: {subject: 'party.user', field: 'field.' + fld, value: rVal, role}}]}
  const askKind = i % 3
  const t3 = askKind === 0
    ? {say: pick(ROLE_ASK_TPL[fld])(role), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fld, role}}]}
    : askKind === 1
      ? {say: pick(USER_ASK_TPL[fld]), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fld}}]}
      : {say: pick(ROLE_ASK_TPL[fld])(otherRole), drawn: 'nothing', known: blankKnown(), talk: 0, facts: [], traits: [], sketch: null, calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: 'field.' + fld, role: otherRole}}]}
  if ([t1, t2, t3].some(t => leaksEval(t.say))) continue
  reasonRows.push({id: `rv9-role-${++rIdx}`, family: 'third_party_lookup', turns: [t1, t2, t3]})
}

// ---------- 5. Build smalltalk-v9-188/authored/train.jsonl ----------
const stRows = []
let sIdx = 0

// 5A. 800 multi-turn third-party + visitor facts conversations
for (let i = 0; i < 800; i++) {
  const fld = pick(['name', 'city', 'work', 'hobby', 'likes'])
  const role = pick(ROLES)
  const uVal = pick(valPool[fld])
  const rVal = pick(valPool[fld].filter(v => v !== uVal))
  const t1 = {
    say: pick([setUserTpl[fld](uVal), `For the record, ${setUserTpl[fld](uVal).toLowerCase()}`, `I should mention ${setUserTpl[fld](uVal).toLowerCase()}`]),
    drawn: 'nothing', known: blankKnown(), talk: 0, facts: [[fld, uVal]], traits: [], sketch: null,
    act: 'plain', topic: fld === 'city' ? 'place' : fld === 'work' ? 'work' : 'other', tone: 'neutral', move: 'comment', field: null, kind: 'none', about: null
  }
  const t2 = {
    say: pick(ROLE_SET_TPL[fld])(role, rVal),
    drawn: 'nothing', known: blankKnown(), talk: 0, facts: [[fld, rVal, role]], traits: [], sketch: null,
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
