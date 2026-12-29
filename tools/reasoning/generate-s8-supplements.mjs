#!/usr/bin/env node
// generate-s8-supplements.mjs: Generate oracle-verified S8 training supplements for smalltalk-v8
// -> sop-llm-dataset/datasets/common/simulation/batches/smalltalk-coherence186/authored/coherence-s8-supplements.jsonl
//
// Strictly ZERO evaluation case words shown; strictly ZERO overlap against all eligible
// nlu-demo/benchmarks/webmeet/cases/**/*.jsonl(.gz) (excluding context/independent/).
// Every Type F (calc), Type G (quantifier/exception/disjunctive), and Type D (chain) row
// is oracle-verified through wireVMTools/misc/reasoning/{calc,solver}.mjs before keeping.

import {readFileSync, writeFileSync, readdirSync, statSync} from 'node:fs'
import {join, resolve, relative} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {
  emptyReasonState, applyReasonAssert, solveReasonQuery, computeReasonCalc, loadCommonsense
} from '../../wireVMTools/misc/reasoning/index.mjs'

const ROOT = resolve(import.meta.dirname, '../..')
const WS = resolve(ROOT, '..')
const DS_ROOT = process.env.SOP_LLM_DATASET ? resolve(process.env.SOP_LLM_DATASET) : join(WS, 'sop-llm-dataset')
const CASES_DIR = process.env.CASES_DIR ? resolve(process.env.CASES_DIR) : join(WS, 'nlu-demo/benchmarks/webmeet/cases')
const OUT = join(DS_ROOT, 'datasets/common/simulation/batches/smalltalk-coherence186/authored/coherence-s8-supplements.jsonl')
const CS_PATH = join(ROOT, 'models/textVSA/weights/commonsense.json.gz')

let seed = 20261228
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}
const pick = arr => arr[Math.floor(rand() * arr.length)]
const randInt = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1))

const norm = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, '')

function collectCaseTexts() {
  const texts = new Set()
  const walk = dir => {
    const rel = relative(CASES_DIR, dir).replace(/\\/g, '/')
    if (rel === 'context/independent' || rel.startsWith('context/independent/')) return
    for (const ent of readdirSync(dir)) {
      const full = join(dir, ent)
      if (ent === 'sol' || ent === 'opus') continue
      if (rel === 'context' && ent === 'independent') continue
      const st = statSync(full)
      if (st.isDirectory()) walk(full)
      else if (ent.endsWith('.jsonl') || ent.endsWith('.jsonl.gz')) {
        const raw = ent.endsWith('.gz') ? gunzipSync(readFileSync(full)).toString('utf8') : readFileSync(full, 'utf8')
        for (const line of raw.split('\n')) {
          if (!line.trim()) continue
          let obj
          try { obj = JSON.parse(line) } catch { continue }
          for (const k of ['text', 'say', 'input', 'prompt', 'message']) {
            if (typeof obj[k] === 'string') texts.add(norm(obj[k]))
          }
          if (Array.isArray(obj.turns)) {
            for (const t of obj.turns) {
              if (typeof t === 'string') texts.add(norm(t))
              else if (t && typeof t.say === 'string') texts.add(norm(t.say))
            }
          }
        }
      }
    }
  }
  walk(CASES_DIR)
  texts.delete('')
  return texts
}

const emptyKnown = () => ({name: null, age: null, city: null, work: null, hobby: null, likes: null, feeling: null, goal: null})
const mkTurn = (say, extra = {}) => ({
  say, drawn: 'nothing', known: emptyKnown(), talk: 0, facts: [], traits: [], sketch: null,
  act: 'plain', topic: 'other', tone: 'neutral', move: 'none', field: null, kind: 'none', about: null,
  mentionsBoardNode: false, premiseCount: 0, reason: [], ...extra
})

const PEOPLE = [
  'Nora', 'Tomas', 'Elena', 'Marco', 'Priya', 'Owen', 'Daria', 'Hana', 'Tariq', 'Mateo',
  'Freya', 'Bram', 'Klara', 'Nadia', 'Sander', 'Marta', 'Ilias', 'Zoe', 'Rami', 'Ines',
  'Luka', 'Amina', 'Petra', 'Hugo', 'Mina', 'Felix', 'Rosa', 'Tessa', 'Caleb', 'Sora',
  'Yuki', 'Arjun', 'Eva', 'Jonas', 'Maya', 'Leo', 'Sam', 'Max', 'Ana', 'Ben'
]
const ASSISTANT_NAMES = ['MaxBot', 'Ada', 'Kira', 'Atlas', 'Milo', 'Nova', 'Pip', 'Echo', 'Boto', 'Lumen']
const CITIES = [
  'Lisbon', 'Prague', 'Vienna', 'Porto', 'Lyon', 'Munich', 'Zurich', 'Oslo', 'Warsaw', 'Dublin',
  'Madrid', 'Rome', 'Milan', 'Athens', 'Helsinki', 'Ghent', 'Turin', 'Krakow', 'Seville', 'Basel',
  'Bruges', 'Graz', 'Bologna', 'Gdansk', 'Malaga', 'Bern', 'Tallinn', 'Vilnius', 'Riga', 'Zagreb',
  'Sofia', 'Bucharest', 'Cluj', 'Timisoara', 'Split', 'Bergen', 'Aarhus', 'Malmo', 'Leeds', 'Bristol'
]
const COUNTRIES = [
  'France', 'Spain', 'Portugal', 'Germany', 'Italy', 'Poland', 'Norway', 'Sweden', 'Finland',
  'Austria', 'Belgium', 'Greece', 'Ireland', 'Canada', 'Japan', 'Brazil', 'Mexico', 'Egypt',
  'India', 'China', 'Kenya', 'Chile', 'Peru', 'Morocco', 'Turkey', 'Denmark', 'Hungary', 'Czechia',
  'Slovakia', 'Romania', 'Bulgaria', 'Croatia', 'Estonia', 'Latvia', 'Lithuania', 'Switzerland'
]
const JOBS = ['baker', 'carpenter', 'architect', 'teacher', 'nurse', 'pilot', 'dentist', 'librarian', 'chemist', 'plumber', 'gardener', 'chef', 'editor', 'farmer', 'tailor', 'musician', 'geologist', 'optician']
const HOBBIES = ['rowing', 'chess', 'pottery', 'cycling', 'sailing', 'knitting', 'baking', 'origami', 'gardening', 'photography', 'birdwatching', 'woodworking', 'swimming', 'calligraphy']
const LIKES = ['green tea', 'jazz', 'espresso', 'linen', 'rainy mornings', 'sourdough', 'cedar', 'citrus', 'cello music', 'mangoes', 'mountain trails', 'oatmeal']
const FEELINGS = ['restless', 'cheerful', 'focused', 'calm', 'tired', 'curious', 'hopeful', 'relieved', 'grateful', 'excited']
const GOALS = ['learn Italian', 'run a marathon', 'build a shed', 'write a novel', 'restore a bicycle', 'pass the exam', 'plant an orchard', 'paint a mural', 'swim across the bay']
const ANIMALS = ['penguin', 'spider', 'lion', 'horse', 'frog', 'elephant', 'tiger', 'zebra', 'dolphin', 'eagle', 'giraffe', 'whale', 'fox', 'owl', 'bear', 'rabbit', 'turtle', 'shark']
const UNKNOWN_TERMS = ['zorgon', 'vellux', 'brimstonefox', 'kestrelia', 'tarnik', 'quorba', 'dravel', 'mornax', 'plintor', 'selvix', 'brenock', 'torvex', 'caldonia', 'helvorn']

const NONCE_STEMS = [
  'vornik', 'taldor', 'mornia', 'brenva', 'kelmar', 'dorian', 'pelvik', 'surnak', 'grelvo',
  'havrik', 'jandor', 'korvel', 'londak', 'nartek', 'orvian', 'paltor', 'quenar', 'ravnik',
  'seltor', 'travin', 'ulvrik', 'vernak', 'waldor', 'zeltar', 'balvik', 'cormen', 'delvar',
  'fenrik', 'gandor', 'helvik', 'ilmar', 'kaldor', 'lorvek', 'marvik', 'neldor', 'ostrik'
]
const PROPS = [
  'elastic', 'magnetic', 'durable', 'hollow', 'opaque', 'glossy', 'brittle', 'compact',
  'flexible', 'dense', 'porous', 'shiny', 'silent', 'rugged', 'smooth', 'warm', 'heavy', 'light'
]
const HABITATS = ['ridge', 'marsh', 'basin', 'plateau', 'canyon', 'meadow', 'tundra', 'delta', 'glade', 'dune']
const SPECIMENS = ['badger', 'newt', 'finch', 'hare', 'lynx', 'viper', 'heron', 'otter', 'quail', 'gecko', 'mole', 'wren']

function buildTypeF(count = 6500) {
  const rows = []
  const units = ['boxes', 'tickets', 'liters', 'packs', 'coins', 'books', 'chairs', 'crates', 'apples', 'bottles', 'plates', 'pencils', 'miles', 'grams', 'jars', 'tokens']
  const items = ['Tower West', 'Gate North', 'Bridge East', 'Dock South', 'Hall East', 'Tower A', 'Tank Red', 'Plot Blue', 'Crate Two']
  const runners = ['Marco', 'Tomas', 'Sora', 'Priya', 'Owen', 'Daria', 'Hana', 'Tariq', 'Mateo', 'Freya']
  const meals = ['salad', 'pasta', 'soup', 'risotto', 'stew', 'broth', 'oatmeal', 'curry']
  const opBuckets = ['add', 'sub', 'mul', 'div', 'compare', 'time_diff', 'time_add']
  for (let i = 0; i < count; i++) {
    const op = opBuckets[i % opBuckets.length]
    const u = pick(units)
    let say, a, b
    if (op === 'add') {
      a = String(randInt(5, 180)); b = String(randInt(4, 150))
      const tmpl = pick([
        `We packed ${a} ${u} on Monday and ${b} ${u} on Tuesday. Total ${u} packed?`,
        `There are ${a} ${u} here and ${b} more ${u} arrive. How many ${u} in total?`,
        `I counted ${a} ${u} earlier and ${b} ${u} now. What is the combined count?`,
        `A bin held ${a} ${u} and we added ${b} ${u}. Total ${u}?`,
        `What is ${a} plus ${b}?`,
        `Add ${a} and ${b}.`,
        `Combine ${a} ${u} with ${b} ${u}. How many altogether?`
      ])
      say = tmpl
    } else if (op === 'sub') {
      const n1 = randInt(30, 220), n2 = randInt(5, n1 - 5)
      a = String(n1); b = String(n2)
      say = pick([
        `A crate holds ${a} ${u} and ${b} ${u} are removed. How many ${u} remain?`,
        `We started with ${a} ${u} and sold ${b} ${u}. How many ${u} are left?`,
        `A vessel contains ${a} ${u} and ${b} ${u} leak out. How many ${u} stay inside?`,
        `If you take ${b} ${u} away from ${a} ${u}, how many remain?`,
        `What is ${a} minus ${b}?`,
        `Subtract ${b} from ${a}.`
      ])
    } else if (op === 'mul') {
      a = String(randInt(3, 18)); b = String(randInt(3, 16))
      say = pick([
        `There are ${a} rows with ${b} ${u} on each row. How many ${u} in total?`,
        `We ordered ${a} crates holding ${b} ${u} each. Total ${u}?`,
        `Each shelf fits ${b} ${u} and there are ${a} shelves. How many ${u} altogether?`,
        `Multiply ${a} by ${b}.`,
        `What is ${a} times ${b}?`
      ])
    } else if (op === 'div') {
      const d = randInt(2, 12), q = randInt(3, 25)
      a = String(d * q); b = String(d)
      say = pick([
        `Split ${a} ${u} equally among ${b} teams. How many ${u} per team?`,
        `We divide ${a} ${u} into ${b} equal groups. How many in each group?`,
        `Share ${a} ${u} evenly across ${b} boxes. How many ${u} per box?`,
        `What is ${a} divided by ${b}?`,
        `Divide ${a} by ${b}.`
      ])
    } else if (op === 'compare') {
      const n1 = randInt(10, 140)
      let n2 = randInt(10, 140)
      if (n2 === n1) n2 += 7
      a = String(n1); b = String(n2)
      const p1 = pick(items)
      let p2 = pick(items); if (p2 === p1) p2 = 'Gate North'
      const r1 = pick(runners)
      let r2 = pick(runners); if (r2 === r1) r2 = 'Tomas'
      const m1 = pick(meals)
      let m2 = pick(meals); if (m2 === m1) m2 = 'pasta'
      const adj = pick(['taller', 'larger', 'heavier', 'longer', 'wider', 'bigger', 'greater'])
      say = pick([
        `${p1} measures ${a} meters and ${p2} measures ${b} meters. Which one is ${adj}?`,
        `${r1} ran ${a} km and ${r2} ran ${b} km. Who ran further?`,
        `The ${m1} has ${a} calories and the ${m2} has ${b} calories. Which meal is lighter?`,
        `Compare ${a} and ${b}. Which number is larger?`,
        `Tank One holds ${a} liters and Tank Two holds ${b} liters. Which holds more?`,
        `Is ${a} greater than or less than ${b}?`,
        `Between ${a} and ${b}, which value is higher?`
      ])
    } else if (op === 'time_diff') {
      const h1 = randInt(6, 17), m1 = pick([0, 10, 15, 20, 30, 40, 45, 50])
      const dur = pick([25, 35, 45, 50, 75, 90, 105, 120, 135, 150, 180])
      const tot2 = h1 * 60 + m1 + dur
      a = `${h1}:${String(m1).padStart(2, '0')}`
      b = `${Math.floor(tot2 / 60)}:${String(tot2 % 60).padStart(2, '0')}`
      say = pick([
        `How much time passes between ${a} and ${b}?`,
        `A shift starts at ${a} and ends at ${b}. How long is the shift?`,
        `How long is it from ${a} to ${b}?`,
        `Compute the duration from ${a} until ${b}.`,
        `The train leaves at ${a} and arrives at ${b}. Trip duration?`
      ])
    } else {
      const h1 = randInt(6, 20), m1 = pick([0, 10, 15, 20, 25, 30, 40, 45, 50])
      const durOpts = ['1 minute', '15 minutes', '20 minutes', '30 minutes', '45 minutes', '50 minutes', '75 minutes', '90 minutes', '1 hour', '2 hours', '3 hours']
      const durStr = pick(durOpts)
      a = `${h1}:${String(m1).padStart(2, '0')}`
      b = durStr
      const durFirst = i % 2 === 0
      say = durFirst
        ? pick([
            `In ${b}, what time will it be if it is ${a} now?`,
            `After ${b} starting at ${a}, what time is it?`,
            `${b} after ${a}, what is the clock time?`,
            `Add ${b} to ${a}.`,
            `${b} past ${a} is what time?`
          ])
        : pick([
            `The bus departs at ${a} and takes ${b}. Arrival time?`,
            `A ferry leaves at ${a} and takes ${b}. When does it arrive?`,
            `The meeting starts at ${a} and lasts ${b}. When does it end?`,
            `Starting at ${a}, what time is it ${b} later?`,
            `A film begins at ${a} and runs for ${b}. End time?`
          ])
    }
    const oracle = computeReasonCalc(op, a, b)
    if (!oracle.ok) continue
    rows.push({
      id: `s8-f-${op}-${i}`,
      family: 'F_calc_time_compare',
      entails: true,
      turns: [mkTurn(say, {
        topic: 'school',
        expectedAnswer: oracle.text,
        calls: [{type: 'tool.reason-calc', args: {op: `calcop.${op}`, a, b}}]
      })]
    })
  }
  return rows
}

function buildTypeG(cs, count = 4500) {
  const rows = []
  const subs = ['all_yes', 'some_unk', 'undistributed_mid', 'exception_no', 'exception_member_yes', 'either_elim_yes', 'either_open_unk']
  for (let i = 0; i < count; i++) {
    const sub = subs[i % subs.length]
    const person = pick(PEOPLE)
    const stem = `${pick(NONCE_STEMS)}${i % 7}`
    const stem2 = `${pick(NONCE_STEMS)}b${i % 5}`
    const prop = pick(PROPS)
    const hab = pick(HABITATS)
    const [exc, mem] = [pick(SPECIMENS), pick(SPECIMENS)]
    if (exc === mem) continue
    const c1 = pick(CITIES)
    let c2 = pick(CITIES)
    if (c1 === c2) c2 = 'Oslo'
    let say, reason, wantVerdict

    if (sub === 'all_yes') {
      say = pick([
        `All ${stem}s are ${prop}. ${person} is a ${stem}. Is ${person} ${prop}?`,
        `Every ${stem} is ${prop}. ${person} is a ${stem}. Is ${person} ${prop}?`
      ])
      reason = [
        {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.all', subject: stem, object: prop}},
        {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: person, object: stem}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: person, object: prop}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}
      ]
      wantVerdict = 'yes'
    } else if (sub === 'some_unk') {
      say = pick([
        `Some ${stem}s are ${prop}. ${person} is a ${stem}. Must ${person} be ${prop}?`,
        `A few ${stem}s are ${prop}. ${person} is a ${stem}. Is ${person} definitely ${prop}?`,
        `Certain ${stem}s are ${prop}. ${person} is a ${stem}. Does ${person} have to be ${prop}?`
      ])
      reason = [
        {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.some', subject: stem, object: prop}},
        {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: person, object: stem}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: person, object: prop}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}
      ]
      wantVerdict = 'unknown'
    } else if (sub === 'undistributed_mid') {
      say = pick([
        `All ${stem}s are ${stem2}s. Some ${stem2}s are ${prop}. Must ${person} the ${stem} be ${prop}?`,
        `Every ${stem} is a ${stem2}. Some ${stem2}s are ${prop}. Is every ${stem} guaranteed to be ${prop}?`
      ])
      const s2Wire = say.includes(`a ${stem2}.`) ? stem2 : `${stem2}s`
      reason = [
        {type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: stem, object: s2Wire}},
        {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.some', subject: `${stem2}s`, object: prop}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: stem, object: prop}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}
      ]
      wantVerdict = 'unknown'
    } else if (sub === 'exception_no') {
      say = pick([
        `Every creature in the ${hab} is ${prop}, except the ${exc}. The ${exc} lives in the ${hab}. Is the ${exc} ${prop}?`,
        `All animals in the ${hab} are ${prop}, except the ${exc}. The ${exc} is in the ${hab}. Is the ${exc} ${prop}?`
      ])
      reason = [
        {type: 'tool.reason-assert', args: {rel: 'rel.implies', polarity: 'mod.pos', weight: 'wt.all', subject: hab, object: prop}},
        {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: exc, object: hab}},
        {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: exc, object: prop}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: exc, object: prop}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.4'}}
      ]
      wantVerdict = 'no'
    } else if (sub === 'exception_member_yes') {
      say = pick([
        `Every creature in the ${hab} is ${prop}, except the ${exc}. The ${mem} lives in the ${hab}. Is the ${mem} ${prop}?`,
        `All animals in the ${hab} are ${prop}, except the ${exc}. The ${mem} is in the ${hab}. Is the ${mem} ${prop}?`
      ])
      reason = [
        {type: 'tool.reason-assert', args: {rel: 'rel.implies', polarity: 'mod.pos', weight: 'wt.all', subject: hab, object: prop}},
        {type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: exc, object: prop}},
        {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.pos', weight: 'wt.all', subject: mem, object: hab}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: mem, object: prop}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.4'}}
      ]
      wantVerdict = 'yes'
    } else if (sub === 'either_elim_yes') {
      const verbChoice = pick(['traveled to', 'went to', 'visited'])
      say = verbChoice === 'visited'
        ? `${person} visited either ${c1} or ${c2}, and not ${c1}. Did ${person} visit ${c2}?`
        : verbChoice === 'went to'
        ? `${person} went to either ${c1} or ${c2}, and did not go to ${c1}. Did ${person} go to ${c2}?`
        : `${person} traveled to either ${c1} or ${c2}, and not to ${c1}. Did ${person} travel to ${c2}?`
      reason = [
        {type: 'tool.reason-assert', args: {rel: 'rel.either_or', polarity: 'mod.pos', weight: 'wt.all', subject: c1, object: c2, prop: person}},
        {type: 'tool.reason-assert', args: {rel: 'rel.at_loc', polarity: 'mod.neg', weight: 'wt.all', subject: person, object: c1}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.at_loc', subject: person, object: c2}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.3'}}
      ]
      wantVerdict = 'yes'
    } else {
      say = pick([
        `${person} traveled to either ${c1} or ${c2}. Did ${person} definitely travel to ${c1}?`,
        `${person} went to either ${c1} or ${c2}. Can we be sure ${person} went to ${c1}?`,
        `${person} visited either ${c1} or ${c2}. Did ${person} definitely visit ${c1}?`
      ])
      reason = [
        {type: 'tool.reason-assert', args: {rel: 'rel.either_or', polarity: 'mod.pos', weight: 'wt.all', subject: c1, object: c2, prop: person}},
        {type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.at_loc', subject: person, object: c1}},
        {type: 'tool.reason-render', args: {format: 'rout.explain', verdict: 'verdict.2'}}
      ]
      wantVerdict = 'unknown'
    }

    // Oracle verify every single Type G row through solver.mjs v8!
    let rs = emptyReasonState()
    let verdict = null
    for (const c of reason) {
      if (c.type === 'tool.reason-assert') rs = applyReasonAssert(rs, c.args, {cs}).reason
      if (c.type === 'tool.reason-query') verdict = solveReasonQuery(rs, c.args, {cs})
    }
    if (!verdict || verdict.verdict !== wantVerdict) continue
    rows.push({
      id: `s8-g-${sub}-${i}`,
      family: 'G_quantifier_contrast',
      sub,
      entails: wantVerdict !== 'unknown',
      expectUnknown: wantVerdict === 'unknown',
      turns: [mkTurn(say, {topic: 'science', reason})]
    })
  }
  return rows
}

function buildTypeAAndIdentity(count = 5000) {
  const rows = []
  const fields = ['name', 'age', 'city', 'work', 'hobby', 'likes', 'feeling', 'goal']
  const valOf = {
    name: () => pick(PEOPLE),
    age: () => String(randInt(19, 76)),
    city: () => pick(CITIES),
    work: () => pick(JOBS),
    hobby: () => pick(HOBBIES),
    likes: () => pick(LIKES),
    feeling: () => pick(FEELINGS),
    goal: () => pick(GOALS)
  }
  const askTmpls = {
    name: ['What is my name?', 'Remind me of my name.', 'Which name did I give you?', 'What do I go by?'],
    age: ['How old am I?', 'What is my age?', 'Do you remember how old I am?', 'Remind me of my age.'],
    city: ['Where do I live?', 'Which city is my home?', 'What city am I in?', 'Remind me which city I live in.'],
    work: ['What do I do for work?', 'What is my job?', 'Remind me of my profession.', 'What field do I work in?'],
    hobby: ['What is my hobby?', 'What do I enjoy doing in my free time?', 'Remind me of my hobby.'],
    likes: ['What do I like?', 'Remind me what I enjoy.', 'What did I say I like?'],
    feeling: ['How am I feeling?', 'How did I say I feel?', 'Remind me of my mood.'],
    goal: ['What is my goal?', 'Remind me what I aim to do.', 'What goal did I mention?']
  }

  for (let i = 0; i < count; i++) {
    const mode = i % 10
    if (mode < 6) {
      // Multi-turn 8-field frame-lookup across talk=0..12 with 2..4 distractor known fields (breaks single-known shortcut!)
      const f = fields[i % fields.length]
      const v = valOf[f]()
      const k = emptyKnown(); k[f] = v
      const others = fields.filter(x => x !== f)
      const nDist = 2 + (i % 3) // 2..4 distractor known fields
      for (let d = 0; d < nDist; d++) {
        const df = others[(i + d * 3) % others.length]
        if (!k[df]) k[df] = valOf[df]()
      }
      const talk = pick([0, 1, 2, 4, 6, 9, 12])
      const say = pick(askTmpls[f])
      rows.push({
        id: `s8-a-lk-${f}-${i}`,
        family: 'A_visitor_memory',
        field: f,
        turns: [mkTurn(say, {
          known: k, talk, topic: 'day',
          calls: [{type: 'tool.frame-lookup', args: {subject: 'party.user', field: `field.${f}`}}]
        })]
      })
    } else if (mode < 8) {
      // Assistant naming & lookup
      const aName = pick(ASSISTANT_NAMES)
      const uName = pick(PEOPLE)
      if (i % 2 === 0) {
        const say = pick([
          `From now I will call you ${aName}.`,
          `Your name is ${aName} from now on.`,
          `Let me call you ${aName}.`,
          `I will call you ${aName}.`
        ])
        rows.push({
          id: `s8-id-aset-${i}`,
          family: 'identity-and-anaphora',
          turns: [mkTurn(say, {
            known: {...emptyKnown(), name: uName}, talk: randInt(0, 4), topic: 'assistant',
            calls: [{type: 'tool.frame-set', args: {subject: 'party.assistant', field: 'field.name', value: aName}}]
          })]
        })
      } else {
        const say = pick(['What is your name?', 'Who are you called?', 'What do I call you?', 'Remind me of your name.'])
        rows.push({
          id: `s8-id-alk-${i}`,
          family: 'identity-and-anaphora',
          turns: [mkTurn(say, {
            known: {...emptyKnown(), name: uName},
            assistantKnown: {...emptyKnown(), name: i % 4 === 1 ? aName : null},
            talk: randInt(0, 6), topic: 'assistant',
            calls: [{type: 'tool.frame-lookup', args: {subject: 'party.assistant', field: 'field.name'}}]
          })]
        })
      }
    } else {
      // 2-call frame-confirm ("We are both named X?")
      const uName = pick(PEOPLE)
      const aName = i % 4 === 0 ? uName : pick(ASSISTANT_NAMES)
      const say = pick([
        `We are both named ${uName}?`,
        `Are we both called ${uName}?`,
        `Do we share the name ${uName}?`,
        `Are you and I both named ${uName}?`
      ])
      rows.push({
        id: `s8-id-cf-${i}`,
        family: 'identity-and-anaphora',
        turns: [mkTurn(say, {
          known: {...emptyKnown(), name: uName},
          assistantKnown: {...emptyKnown(), name: aName},
          talk: randInt(0, 4), topic: 'assistant',
          calls: [
            {type: 'tool.frame-confirm', args: {subject: 'party.user', field: 'field.name', value: uName}},
            {type: 'tool.frame-confirm', args: {subject: 'party.assistant', field: 'field.name', value: uName}}
          ]
        })]
      })
    }
  }
  return rows
}

function buildTypeBCAndAbout(count = 5000) {
  const rows = []
  const offSchemaAttrs = [
    'mayor', 'president', 'prime minister', 'GDP', 'time zone', 'postal code', 'area code', 'airport code', 'national dish', 'anthem', 'official language', 'head of state', 'climate'
  ]
  const bFieldSpecs = [
    {src: 'knowledge.places', fld: 'kb.currency', dir: 'direction.out', pool: COUNTRIES, q1: x => pick([`What currency does ${x} use?`, `Which currency is used in ${x}?`])},
    {src: 'knowledge.places', fld: 'kb.capital', dir: 'direction.out', pool: COUNTRIES, q1: x => pick([`What is the capital of ${x}?`, `Which city is the capital of ${x}?`])},
    {src: 'knowledge.places', fld: 'kb.population', dir: 'direction.value', pool: COUNTRIES, q1: x => pick([`What is the population of ${x}?`, `How many people live in ${x}?`])},
    {src: 'knowledge.places', fld: 'kb.country', dir: 'direction.out', pool: CITIES, q1: x => pick([`Which country is ${x} in?`, `Where is ${x} located?`])},
    {src: 'knowledge.general', fld: 'kb.legs', dir: 'direction.value', pool: ANIMALS, q1: x => pick([`How many legs does a ${x} have?`, `Number of legs on a ${x}?`])},
    {src: 'knowledge.general', fld: 'kb.eats', dir: 'direction.out', pool: ANIMALS, q1: x => pick([`What does a ${x} eat?`, `What food does a ${x} eat?`])},
    {src: 'knowledge.general', fld: 'kb.habitat', dir: 'direction.value', pool: ANIMALS, q1: x => pick([`Where does a ${x} live?`, `What is the habitat of a ${x}?`])},
    {src: 'knowledge.general', fld: 'kb.sound', dir: 'direction.value', pool: ANIMALS, q1: x => pick([`What sound does a ${x} make?`, `How does a ${x} sound?`])},
    {src: 'knowledge.general', fld: 'kb.baby', dir: 'direction.value', pool: ANIMALS, q1: x => pick([`What is a baby ${x} called?`, `Name the young of a ${x}.`])}
  ]
  for (let i = 0; i < count; i++) {
    const mode = i % 10
    if (mode < 3) {
      // Type B: 2-turn elliptical follow-on across ALL 9 diverse fields (uses real Turn 1 lookup state!)
      const spec = bFieldSpecs[i % bFieldSpecs.length]
      const c1 = pick(spec.pool)
      let c2 = pick(spec.pool); if (c1 === c2) c2 = spec.pool[(spec.pool.indexOf(c1) + 1) % spec.pool.length]
      const q1 = spec.q1(c1)
      const q2 = pick([`Same for ${c2}?`, `And for ${c2}?`, `What about ${c2}?`, `How about ${c2}?`, `And ${c2}?`])
      const topic = spec.src === 'knowledge.places' ? 'place' : 'animals'
      rows.push({
        id: `s8-b-ell-${spec.fld.slice(3)}-${i}`,
        family: 'B_followon_register',
        field: spec.fld,
        turns: [
          mkTurn(q1, {
            topic,
            calls: [
              {type: 'tool.knowledge-find', args: {source: spec.src, query: c1}},
              {type: 'tool.knowledge-get', args: {field: spec.fld, direction: spec.dir}}
            ]
          }),
          mkTurn(q2, {
            topic,
            calls: [
              {type: 'tool.knowledge-find', args: {source: spec.src, query: c2}},
              {type: 'tool.knowledge-get', args: {field: spec.fld, direction: spec.dir}}
            ]
          })
        ]
      })
    } else if (mode < 5) {
      // Off-schema KB abstention (mayor/president/GDP/anthem -> knowledge-find + kb.other!)
      const c = pick(COUNTRIES)
      const attr = pick(offSchemaAttrs)
      const say = pick([
        `Which ${attr} is used in ${c}?`,
        `What is the ${attr} of ${c}?`,
        `Can you tell me the ${attr} for ${c}?`,
        `Do you know ${c}'s ${attr}?`
      ])
      rows.push({
        id: `s8-c-off-${i}`,
        family: 'C_unanswerable',
        sub: 'off_schema_kb',
        expectUnknown: true,
        turns: [mkTurn(say, {
          act: 'no-answer', topic: 'place', tone: 'neutral', move: 'none', kind: 'none',
          calls: [
            {type: 'tool.knowledge-find', args: {source: 'knowledge.places', query: c}},
            {type: 'tool.knowledge-get', args: {field: 'kb.other', direction: 'direction.value'}}
          ]
        })]
      })
    } else if (mode < 7) {
      // Type C interrogative unanswerables (personal/future/random private info -> no-answer, NOT Noted!)
      const p = pick(PEOPLE), c = pick(CITIES), year = randInt(2035, 2065)
      const say = pick([
        `What locker number did ${p} reserve at the station in ${c}?`,
        `How many keys are in ${p}'s coat pocket today?`,
        `Will it rain in ${c} on June ${randInt(1, 28)}, ${year}?`,
        `What pin code unlocks ${p}'s bike lock?`,
        `Which page did ${p} stop reading yesterday evening?`,
        `What serial number is printed on ${p}'s toaster?`,
        `How many coins are under ${p}'s sofa right now?`
      ])
      rows.push({
        id: `s8-c-unk-${i}`,
        family: 'C_unanswerable',
        sub: 'missing_info',
        expectUnknown: true,
        turns: [mkTurn(say, {act: 'no-answer', topic: 'other', tone: 'neutral', move: 'none', kind: 'none'})]
      })
    } else if (mode < 9) {
      // knowledge163 "about <place/animal>" multi-get patterns
      if (i % 2 === 0) {
        const isCity = i % 4 === 0
        const place = isCity ? pick(CITIES) : pick(COUNTRIES)
        const say = pick([
          `Could you describe ${place} for me?`,
          `Is there anything interesting to share about ${place}?`,
          `Tell me a bit about ${place}.`,
          `Need to know about ${place} quickly.`,
          `May I ask what you know of ${place}?`,
          `What is ${place}?`,
          `Somebody mentioned ${place} at lunch. Help?`
        ])
        rows.push({
          id: `s8-k-about-p-${i}`,
          family: 'E_property_contrast',
          sub: 'about_place',
          turns: [mkTurn(say, {
            topic: 'place',
            calls: isCity
              ? [
                  {type: 'tool.knowledge-find', args: {source: 'knowledge.places', query: place}},
                  {type: 'tool.knowledge-get', args: {field: 'kb.country', direction: 'direction.out'}}
                ]
              : [
                  {type: 'tool.knowledge-find', args: {source: 'knowledge.places', query: place}},
                  {type: 'tool.knowledge-get', args: {field: 'kb.capital', direction: 'direction.out'}}
                ]
          })]
        })
      } else {
        const an = pick(ANIMALS)
        const say = pick([
          `Fill me in on the ${an}.`,
          `What do you know about the ${an}?`,
          `Describe the ${an} briefly.`,
          `Tell me something about the ${an}.`
        ])
        rows.push({
          id: `s8-k-about-a-${i}`,
          family: 'E_property_contrast',
          sub: 'about_animal',
          turns: [mkTurn(say, {
            topic: 'science',
            calls: [
              {type: 'tool.knowledge-find', args: {source: 'knowledge.general', query: an}},
              {type: 'tool.knowledge-get', args: {field: 'kb.habitat', direction: 'direction.value'}}
            ]
          })]
        })
      }
    } else {
      // Find-only unknown KB term
      const term = pick(UNKNOWN_TERMS)
      const say = pick([`What is a ${term}?`, `Tell me about ${term}.`, `Do you have records on ${term}?`])
      rows.push({
        id: `s8-c-kf0-${i}`,
        family: 'C_unanswerable',
        sub: 'kb_empty',
        expectUnknown: true,
        turns: [mkTurn(say, {
          act: 'no-answer', topic: 'science',
          calls: [{type: 'tool.knowledge-find', args: {source: 'knowledge.general', query: term}}]
        })]
      })
    }
  }
  return rows
}

function buildTypeDChains(cs, count = 3000) {
  // Break the "All" = entails / "Every" = non-entails shortcut:
  // For the SAME deductive chains, emit BOTH "All" and "Every" across yes, unknown, and negated (no)!
  const rows = []
  const variants = [
    ['All', 'yes'], ['Every', 'yes'],
    ['All', 'unknown'], ['Every', 'unknown'],
    ['All', 'no'], ['Every', 'no']
  ]
  const chainCount = Math.floor(count / variants.length)
  for (let ci = 0; ci < chainCount; ci++) {
    const steps = 3 + (ci % 3) // 3, 4, or 5 steps
    const person = pick(PEOPLE)
    const prop = pick(PROPS)
    let otherProp = pick(PROPS); if (otherProp === prop) otherProp = PROPS[(PROPS.indexOf(prop) + 1) % PROPS.length]
    const classes = []
    for (let k = 0; k < steps; k++) classes.push(`${pick(NONCE_STEMS)}d${k}x${ci % 9}`)
    for (const [quant, wantVerdict] of variants) {
      const sents = [`${person} is a ${classes[0]}.`]
      const tok = k => (quant === 'All' ? (k === 0 ? classes[0] : `${classes[k]}s`) : classes[k])
      const reason = [{type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: person, object: quant === 'All' ? classes[0] : classes[0]}}]
      for (let k = 0; k < steps - 1; k++) {
        if (quant === 'All') {
          sents.push(`All ${classes[k]}s are ${classes[k + 1]}s.`)
          reason.push({type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: `${classes[k]}s`, object: `${classes[k + 1]}s`}})
        } else {
          sents.push(`Every ${classes[k]} is a ${classes[k + 1]}.`)
          reason.push({type: 'tool.reason-assert', args: {rel: 'rel.is_a', polarity: 'mod.pos', weight: 'wt.all', subject: classes[k], object: classes[k + 1]}})
        }
      }
      const lastSubj = tok(steps - 1)
      if (wantVerdict === 'no') {
        sents.push(quant === 'All' ? `All ${lastSubj} are not ${prop}.` : `Every ${lastSubj} is not ${prop}.`)
        reason.push({type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.neg', weight: 'wt.all', subject: lastSubj, object: prop}})
      } else {
        sents.push(quant === 'All' ? `All ${lastSubj} are ${prop}.` : `Every ${lastSubj} is ${prop}.`)
        reason.push({type: 'tool.reason-assert', args: {rel: 'rel.has_prop', polarity: 'mod.pos', weight: 'wt.all', subject: lastSubj, object: prop}})
      }
      const qProp = wantVerdict === 'unknown' ? otherProp : prop
      const qStep = reason.length + 1
      reason.push({type: 'tool.reason-query', args: {op: 'rop.check', rel: 'rel.has_prop', subject: person, object: qProp}})
      reason.push({type: 'tool.reason-render', args: {format: 'rout.explain', verdict: `verdict.${qStep}`}})
      sents.push(`Is ${person} ${qProp}?`)

      let rs = emptyReasonState(), v = null
      for (const c of reason) {
        if (c.type === 'tool.reason-assert') rs = applyReasonAssert(rs, c.args, {cs}).reason
        if (c.type === 'tool.reason-query') v = solveReasonQuery(rs, c.args, {cs})
      }
      if (!v || v.verdict !== wantVerdict) continue
      rows.push({
        id: `s8-d-${quant.toLowerCase()}-${wantVerdict}-s${steps}-${ci}`,
        family: 'D_deductive_chains',
        quantifier: quant,
        verdict: wantVerdict,
        steps,
        entails: wantVerdict !== 'unknown',
        expectUnknown: wantVerdict === 'unknown',
        turns: [mkTurn(sents.join(' '), {topic: 'science', reason})]
      })
    }
  }
  return rows
}

function buildBoardSafety(count = 1500) {
  const rows = []
  const labels = ['Alpha', 'Beta', 'Paris', 'Berlin', 'Leo', 'Fog', 'Hub', 'NodeA', 'Gateway', 'Client', 'Server', 'Cache']
  for (let i = 0; i < count; i++) {
    const lbl = pick(labels)
    const say = pick([
      `Add a box called ${lbl}.`,
      `Connect ${lbl} to ${pick(labels)}.`,
      `Rename ${lbl} to ${pick(labels)}.`,
      `Delete the node ${lbl}.`,
      `Color ${lbl} blue.`,
      `Move ${lbl} to the right.`,
      `Remove the arrow from ${lbl}.`
    ])
    rows.push({
      id: `s8-dbs-${i}`,
      family: 'dialogue-board-safety',
      turns: [mkTurn(say, {mentionsBoardNode: true, topic: 'drawing'})]
    })
  }
  return rows
}

async function main() {
  const cs = await loadCommonsense(readFileSync(CS_PATH))
  const forbidden = collectCaseTexts()
  console.log(`Loaded ${forbidden.size} forbidden normalized case texts (independent/ excluded)`)

  const all = [
    ...buildTypeF(6500),
    ...buildTypeG(cs, 4500),
    ...buildTypeAAndIdentity(5000),
    ...buildTypeBCAndAbout(5000),
    ...buildTypeDChains(cs, 3000),
    ...buildBoardSafety(1500)
  ]
  const clean = []
  let leaks = 0
  for (const r of all) {
    if (r.turns.some(t => forbidden.has(norm(t.say)))) { leaks++; continue }
    clean.push(r)
  }
  // Validate every knowledge-find + knowledge-get (source, field, direction) tuple (Astra #3).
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
    'kb.currency': {src: 'knowledge.places', dirs: ['direction.out', 'direction.in']},
    'kb.other': {src: null, dirs: ['direction.value']},
  }
  let badKb = 0
  for (const r of clean) {
    for (const t of r.turns) {
      let curSrc = null
      for (const c of (t.calls ?? [])) {
        if (c.type === 'tool.knowledge-find') curSrc = c.args?.source
        if (c.type === 'tool.knowledge-get') {
          const spec = KB_VALID[c.args?.field]
          if (!spec || !spec.dirs.includes(c.args?.direction) || (spec.src && curSrc !== spec.src)) badKb++
        }
      }
    }
  }
  if (badKb > 0) throw new Error(`Invalid knowledge tuples in s8 supplements: ${badKb}`)
  writeFileSync(OUT, clean.map(r => JSON.stringify(r)).join('\n') + '\n')
  const byFam = {}
  for (const r of clean) byFam[r.family] = (byFam[r.family] ?? 0) + 1
  console.log(`WROTE ${clean.length} oracle-verified convs to ${OUT} (leaks_dropped=${leaks}, bad_kb=${badKb})`)
  console.log('By family:', byFam)
}

main().catch(err => { console.error(err); process.exit(1) })
