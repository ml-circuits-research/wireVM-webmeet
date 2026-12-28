#!/usr/bin/env node
// gen-delegation187.mjs: Generate sop-llm-dataset/datasets/common/simulation/batches/textvsa-delegation187/
// Opus §2B + §3.2 + Astra §1: Pure everyday English (ZERO nonce/invented words!) teaching textVSA
// the general boundary between:
//   (1) multi-statement (2..6 declarative premises + question) non-drawing turns -> tool.dialog-reply($speech.ack)
//       (deductive chains, comparisons, conditionals/exceptions/choices, moved objects, arithmetic/time/percentages,
//        personal & 3rd-party facts, general knowledge/summary/unanswerable)
//   (2) opinion, aesthetic, hypothetical, & inspection questions mentioning LIVE board nodes -> tool.dialog-reply($speech.ack)
//   (3) near-twin multi-sentence requests that EXPLICITLY ask to draw -> real editor drawing (for build.mjs!)
//
// Strictly ZERO evaluation case words shown; strictly strips exact AND 5-gram overlaps against ALL eligible
// nlu-demo/benchmarks/webmeet/cases/**/*.jsonl(.gz) (excluding context/independent/).
// Reports rows, DISTINCT messages, and DISTINCT pattern counts (Opus 2E).

import {mkdirSync, readFileSync, writeFileSync, readdirSync, statSync} from 'node:fs'
import {join, resolve, relative} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'

const ROOT = resolve(import.meta.dirname, '../..')
const WS = resolve(ROOT, '../..')
const CASES_DIR = join(WS, 'nlu-demo/benchmarks/webmeet/cases')
const BATCH_DIR = join(WS, 'sop-llm-dataset/datasets/common/simulation/batches/textvsa-delegation187')
const AUTH_DIR = join(BATCH_DIR, 'authored')
mkdirSync(AUTH_DIR, {recursive: true})

let seed = 1872026
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const pick = arr => arr[Math.floor(rand() * arr.length)]
const randInt = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1))
const pickN = (arr, n) => {
  const pool = [...arr], out = []
  while (out.length < n && pool.length) {
    const idx = Math.floor(rand() * pool.length)
    out.push(pool.splice(idx, 1)[0])
  }
  return out
}

const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim()
const fiveGrams = s => {
  const w = norm(s).split(' ').filter(Boolean)
  const out = []
  for (let i = 0; i + 5 <= w.length; i++) out.push(w.slice(i, i + 5).join(' '))
  return out
}

function collectForbidden() {
  const exact = new Set(), ngrams = new Set()
  const walk = dir => {
    const rel = relative(CASES_DIR, dir).replace(/\\/g, '/')
    if (rel === 'context/independent' || rel.startsWith('context/independent/')) return
    for (const ent of readdirSync(dir)) {
      if (ent === 'sol' || ent === 'opus') continue
      if (rel === 'context' && ent === 'independent') continue
      const full = join(dir, ent)
      const st = statSync(full)
      if (st.isDirectory()) walk(full)
      else if (ent.endsWith('.jsonl') || ent.endsWith('.jsonl.gz')) {
        const raw = ent.endsWith('.gz') ? gunzipSync(readFileSync(full)).toString('utf8') : readFileSync(full, 'utf8')
        for (const line of raw.split('\n')) {
          if (!line.trim()) continue
          let obj
          try { obj = JSON.parse(line) } catch { continue }
          const texts = []
          for (const k of ['text', 'say', 'input', 'prompt', 'message']) if (typeof obj[k] === 'string') texts.push(obj[k])
          if (Array.isArray(obj.turns)) {
            for (const t of obj.turns) {
              if (typeof t === 'string') texts.push(t)
              else if (t && typeof t.say === 'string') texts.push(t.say)
            }
          }
          for (const t of texts) {
            const n = norm(t)
            if (!n) continue
            exact.add(n)
            for (const g of fiveGrams(t)) ngrams.add(g)
          }
        }
      }
    }
  }
  walk(CASES_DIR)
  return {exact, ngrams}
}

const isLeaky = (text, forb) => {
  const n = norm(text)
  if (!n || forb.exact.has(n)) return true
  for (const g of fiveGrams(text)) if (forb.ngrams.has(g)) return true
  return false
}

// Everyday English vocabularies (ZERO nonce/invented words!)
const NAMES = [
  'Alice', 'Martin', 'Sofia', 'Daniel', 'Claire', 'Victor', 'Hannah', 'George', 'Nadia', 'Peter',
  'Mina', 'Arthur', 'Lydia', 'Omar', 'Grace', 'Simon', 'Helena', 'Isaac', 'Tessa', 'Robert',
  'Karin', 'Felix', 'Diana', 'Lucas', 'Miriam', 'Henry', 'Olivia', 'Adam', 'Julia', 'Sam',
  'Beatrix', 'Caleb', 'Evelyn', 'Jacob', 'Leila', 'Noah', 'Paula', 'Rafael', 'Sarah', 'Thomas'
]
const CATEGORIES = [
  'baker', 'carpenter', 'nurse', 'pilot', 'violinist', 'gardener', 'teacher', 'dentist', 'sailor',
  'florist', 'chemist', 'painter', 'plumber', 'tailor', 'clerk', 'brewer', 'sculptor', 'farmer',
  'member', 'runner', 'cyclist', 'swimmer', 'volunteer', 'driver', 'chef', 'editor', 'guide', 'host'
]
const GROUPS = [
  'guild members', 'night guards', 'orchard workers', 'choir singers', 'ferry captains', 'club stewards',
  'local divers', 'ridge climbers', 'bookbinders', 'canal inspectors', 'park rangers', 'town archivists',
  'bakery apprentices', 'studio interns', 'harbor pilots', 'winter cyclists', 'greenhouse helpers', 'dock clerks'
]
const OBJECTS = [
  'sparrow', 'robin', 'oak tree', 'maple', 'copper pipe', 'cedar chest', 'violin', 'lantern', 'kettle',
  'compass', 'leather bag', 'glass jar', 'brass bell', 'wool coat', 'wooden boat', 'silver ring',
  'canvas tent', 'steel ladder', 'ceramic bowl', 'iron gate', 'pine bench', 'bicycle', 'toolbox', 'notebook'
]
const PROPS = [
  'licensed', 'insured', 'registered', 'punctual', 'reliable', 'certified', 'exempt', 'eligible',
  'waterproof', 'fireproof', 'hollow', 'fragile', 'portable', 'reusable', 'heavy', 'quiet',
  'warm', 'durable', 'affordable', 'available', 'scheduled', 'approved', 'local', 'trained'
]
const PLACES = [
  'harbor', 'library', 'orchard', 'cellar', 'attic', 'workshop', 'market', 'greenhouse', 'courtyard',
  'gallery', 'bakery', 'depot', 'station', 'balcony', 'pantry', 'studio', 'boathouse', 'shed', 'porch', 'hall'
]
const CITIES = [
  'Lisbon', 'Vienna', 'Prague', 'Dublin', 'Oslo', 'Warsaw', 'Lyon', 'Porto', 'Munich', 'Turin',
  'Ghent', 'Bologna', 'Basel', 'Split', 'Bergen', 'Krakow', 'Seville', 'Bruges', 'Zurich', 'Graz',
  'Bristol', 'Leeds', 'Riga', 'Tallinn', 'Vilnius', 'Zagreb', 'Malmo', 'Aarhus', 'Gdansk', 'Malaga'
]
const RELATIONS = ['aunt', 'uncle', 'sister', 'brother', 'cousin', 'neighbor', 'mentor', 'dog', 'cat', 'grandmother', 'partner', 'boss']
const BOOKS = [
  'Moby-Dick', 'Frankenstein', 'Jane Eyre', 'The Odyssey', 'Great Expectations', 'Don Quixote',
  'Middlemarch', 'Wuthering Heights', 'The Trial', 'Invisible Cities', 'Middle Passage', 'Persuasion'
]
const TOPICS = [
  'photosynthesis', 'plate tectonics', 'roman aqueducts', 'coffee roasting', 'sourdough fermentation',
  'solar eclipses', 'bamboo architecture', 'jazz harmony', 'beekeeping', 'watercolor washes',
  'ocean tides', 'wind turbines', 'ceramic glazes', 'compass navigation', 'winter pruning'
]
const BOARD_NODES = [
  'Intake', 'Review', 'Tower', 'Bridge', 'Gateway', 'Router', 'Cache', 'Shelf', 'Pier', 'Depot',
  'Mill', 'Oven', 'Counter', 'Harbor', 'Beacon', 'Switch', 'Queue', 'Vault', 'Dock', 'Crane',
  'Sensor', 'Valve', 'Boiler', 'Filter', 'Press', 'Mixer', 'Kiln', 'Bench', 'Gate', 'Relay'
]
const COLORS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'grey', 'teal', 'black', 'white']
const SHAPES = ['box', 'circle', 'diamond', 'oval', 'rounded box']

const makeBoardNodes = (count) => pickN(BOARD_NODES, count)
const makeDelegateRow = (id, pat, text, boardNodes) => ({
  id, pattern: pat, kind: 'delegate',
  board: {nodes: boardNodes, edges: boardNodes.length >= 2 ? [[boardNodes[0], boardNodes[1]]] : []},
  turns: [{say: text, calls: [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}]}]
})

function buildMultiStatement(forb, target = 7500) {
  const rows = [], seen = new Set()
  const add = (pat, text, boardNodes) => {
    if (rows.length >= target) return false
    const k = norm(text)
    if (seen.has(k) || isLeaky(text, forb)) return false
    seen.add(k)
    rows.push(makeDelegateRow(`d187-ms-${rows.length}`, pat, text, boardNodes))
    return true
  }

  let guard = 0
  while (rows.length < target && guard < target * 8) {
    guard++
    const board = rand() < 0.4 ? makeBoardNodes(randInt(2, 6)) : []
    const bucket = guard % 8
    const p1 = pick(NAMES), p2 = pick(NAMES.filter(x => x !== p1))
    const p3 = pick(NAMES.filter(x => x !== p1 && x !== p2))
    const p4 = pick(NAMES.filter(x => x !== p1 && x !== p2 && x !== p3))

    if (bucket === 0) {
      // Multi-statement deductive/property chains (2..6 premises + question)
      const depth = randInt(2, 5)
      const gs = pickN(GROUPS, depth)
      const prop = pick(PROPS)
      const sents = [`${p1} belongs to the ${gs[0]}.`]
      for (let i = 0; i < depth - 1; i++) {
        sents.push(pick([
          `All ${gs[i]} count as ${gs[i + 1]}.`,
          `Every member of the ${gs[i]} also joins the ${gs[i + 1]}.`,
          `Anyone among the ${gs[i]} is part of the ${gs[i + 1]}.`
        ]))
      }
      sents.push(pick([
        `Every person in the ${gs.at(-1)} is ${prop}.`,
        `All ${gs.at(-1)} are strictly ${prop}.`,
        `None of the ${gs.at(-1)} fail to be ${prop}.`
      ]))
      const q = pick([
        `Is ${p1} ${prop}?`,
        `Does that mean ${p1} is ${prop}?`,
        `Can we conclude that ${p1} is ${prop}?`,
        `Must ${p1} be ${prop}?`
      ])
      add(`chain-d${depth}`, [...sents, q].join(' '), board)
    } else if (bucket === 1) {
      // Transitive comparative chains (taller/older/heavier/faster/earlier/cheaper)
      const [adj, inv] = pick([
        ['taller', 'shorter'], ['older', 'younger'], ['heavier', 'lighter'],
        ['faster', 'slower'], ['earlier', 'later'], ['braver', 'shyer']
      ])
      const len = randInt(2, 4)
      const people = pickN(NAMES, len + 1)
      const sents = []
      for (let i = 0; i < len; i++) {
        sents.push(rand() < 0.7 ? `${people[i]} is ${adj} than ${people[i + 1]}.` : `${people[i + 1]} is ${inv} than ${people[i]}.`)
      }
      const q = pick([
        `Is ${people[0]} ${adj} than ${people.at(-1)}?`,
        `Who is the ${adj.replace(/er$/, 'est')} among them?`,
        `Is ${people.at(-1)} ${adj} than ${people[0]}?`,
        `Between ${people[0]} and ${people.at(-1)}, who is ${inv}?`
      ])
      add(`cmp-${adj}-d${len}`, [...sents, q].join(' '), board)
    } else if (bucket === 2) {
      // Conditional if...then, exceptions, & either...or choices
      const style = randInt(0, 2)
      const [g1] = pickN(GROUPS, 1)
      const [c1, c2] = pickN(CITIES, 2)
      const prop = pick(PROPS)
      if (style === 0) {
        const text = pick([
          `If it rains today, the ${pick(PLACES)} stays closed. Rain just started outside. Will the ${pick(PLACES)} remain open?`,
          `Whenever the bell rings twice, every ${pick(CATEGORIES)} checks the log. The bell just rang twice. Should ${p1}, a ${pick(CATEGORIES)}, check the log?`,
          `Only ${g1} may enter after sunset. ${p1} is not among the ${g1}. May ${p1} enter after sunset?`
        ])
        add('cond-if', text, board)
      } else if (style === 1) {
        const text = pick([
          `Every item on the upper shelf is ${prop}, except the ${pick(OBJECTS)}. Is that ${pick(OBJECTS)} ${prop}?`,
          `All visitors received blue badges, except ${p1} who arrived late. What badge does ${p1} have?`,
          `Most ${g1} prefer tea, though ${p2} always drinks coffee. Can we assume ${p1} drinks tea?`
        ])
        add('except-quant', text, board)
      } else {
        const text = pick([
          `${p1} took a train to either ${c1} or ${c2}, and definitely did not go to ${c1}. Where did ${p1} end up?`,
          `${p1} chose either the ${pick(OBJECTS)} or the ${pick(OBJECTS)}. ${p1} did not choose the first one. Which item did ${p1} pick?`,
          `Either ${p2} or ${p3} locked the ${pick(PLACES)}. ${p2} was away all evening. Who locked the ${pick(PLACES)}?`
        ])
        add('either-or', text, board)
      }
    } else if (bucket === 3) {
      // Moved objects / spatial tracking (2..4 moves + "Where is ...?")
      const item = pick(OBJECTS)
      const [l1, l2, l3] = pickN(PLACES, 3)
      const nMoves = randInt(2, 3)
      const sents = [`${p1} placed the ${item} in the ${l1}.`, `${p2} picked up the ${item} and carried it to the ${l2}.`]
      if (nMoves === 3) sents.push(`Later ${p3} moved the ${item} into the ${l3}.`)
      const q = pick([
        `Where is the ${item} now?`,
        `Which room holds the ${item}?`,
        `Is the ${item} still in the ${l1}?`
      ])
      add(`move-m${nMoves}`, [...sents, q].join(' '), board)
    } else if (bucket === 4) {
      // Arithmetic, percentages, quantities & clock-time word problems (NOT draw-cancel!)
      const kind = randInt(0, 4)
      if (kind === 0) {
        const a = randInt(12, 95), b = randInt(8, 70)
        add('math-add', `Our stall sold ${a} loaves before noon and ${b} loaves in the afternoon. How many loaves sold altogether?`, board)
      } else if (kind === 1) {
        const total = randInt(40, 180), lost = randInt(5, total - 10)
        add('math-sub', `A basket held ${total} pears. We gave away ${lost} pears to neighbors. How many pears are left?`, board)
      } else if (kind === 2) {
        const rows = randInt(3, 12), each = randInt(4, 15)
        add('math-mul', `We arranged ${rows} tables with ${each} chairs around each table. Total chairs needed?`, board)
      } else if (kind === 3) {
        const h = randInt(7, 19), m = pick([0, 10, 15, 20, 30, 40, 45]), d = pick([25, 35, 45, 70, 90])
        add('time-word', `The ferry departs at ${h}:${String(m).padStart(2, '0')}. The crossing takes ${d} minutes. What time does it reach shore?`, board)
      } else {
        const pct = pick([10, 20, 25, 50]), base = pick([40, 60, 80, 100, 120, 200])
        add('pct-word', `A jacket costs ${base} dollars and drops by ${pct}% during the sale. How much is the discount?`, board)
      }
    } else if (bucket === 5) {
      // Personal & 3rd-party facts + recall question
      const rel = pick(RELATIONS)
      const [c1, c2] = pickN(CITIES, 2)
      const job = pick(CATEGORIES)
      const text = pick([
        `My name is ${p1}. My ${rel} is called ${p2}. What is my ${rel}'s name?`,
        `I live in ${c1}, and my ${rel} lives in ${c2}. Where does my ${rel} live?`,
        `I am ${randInt(21, 68)} years old and work as a ${job}. What job did I mention?`,
        `Today ${p1} introduced ${p2}, who works as a ${job} in ${c1}. Remember that for a moment. What is ${p2}'s city?`
      ])
      add('facts-recall', text, board)
    } else if (bucket === 6) {
      // Knowledge, summary, author, property & unanswerable questions
      const book = pick(BOOKS), topic = pick(TOPICS), c1 = pick(CITIES)
      const text = pick([
        `Who wrote ${book}?`,
        `Summarize ${book} for me in two sentences.`,
        `Explain how ${topic} works in simple terms.`,
        `What is the currency and official language of ${pick(['Portugal', 'Sweden', 'Greece', 'Japan', 'Brazil', 'Norway'])}?`,
        `What locker number did ${p1} rent near the station in ${c1}?`,
        `How many marbles are hidden inside ${p2}'s wooden box right now?`,
        `What is the boiling point of liquid nitrogen compared to water?`,
        `Can penguins fly across open oceans, or do they only swim?`
      ])
      add('kb-summary-unk', text, board)
    } else {
      // Negated/existential multi-sentence reasoning
      const g1 = pick(GROUPS), g2 = pick(GROUPS.filter(x => x !== g1)), prop = pick(PROPS)
      const text = pick([
        `Some ${g1} are ${prop}. ${p1} works with the ${g1}. Must ${p1} be ${prop}?`,
        `All ${g1} are ${g2}. Some ${g2} are ${prop}. Does every member of the ${g1} have to be ${prop}?`,
        `No ${g1} are allowed in the archive. ${p1} is in the ${g1}. Can ${p1} enter the archive?`,
        `Some boats stay docked all winter. Our ferry is a boat. Is it certain our ferry stays docked all winter?`
      ])
      add('quant-neg', text, board)
    }
  }
  return rows
}

function buildBoardOpinions(forb, target = 2500) {
  const rows = [], seen = new Set()
  let guard = 0
  while (rows.length < target && guard < target * 10) {
    guard++
    const board = makeBoardNodes(randInt(2, 7))
    const n1 = board[0], n2 = board[1]
    const col = pick(COLORS), col2 = pick(COLORS.filter(c => c !== col))
    const shp = pick(SHAPES)
    const [pat, text] = pick([
      ['opinion-color', `Do you think ${col} would suit ${n1}?`],
      ['opinion-color2', `Would ${col} look better than ${col2} on ${n1}?`],
      ['opinion-color3', `Should I consider painting ${n1} ${col}, or leave it as is?`],
      ['opinion-shape', `Do you feel a ${shp} would fit ${n1} better?`],
      ['opinion-delete', `Would it be wise to remove ${n1} from this sketch?`],
      ['opinion-keep', `Should we keep ${n1} or drop ${n2}?`],
      ['opinion-connect', `Does connecting ${n1} to ${n2} make sense here?`],
      ['inspect-edge', `Is ${n1} already pointing to ${n2}?`],
      ['inspect-why', `Why does ${n1} connect to ${n2} in this layout?`],
      ['inspect-count', `How many nodes sit next to ${n1} right now?`],
      ['hypo-color', `What if ${n1} were ${col} instead of its current color?`],
      ['hypo-rename', `Do you think renaming ${n1} to ${pick(BOARD_NODES)} would be clearer?`],
      ['discuss-node', `I was thinking about ${n1} during the meeting today. What do you think about it?`],
      ['discuss-pair', `Between ${n1} and ${n2}, which one deserves more attention?`],
      ['ask-advice', `Can you explain how ${n1} relates to ${n2} before we edit anything?`]
    ])
    const k = norm(text)
    if (seen.has(k) || isLeaky(text, forb)) continue
    seen.add(k)
    rows.push(makeDelegateRow(`d187-op-${rows.length}`, pat, text, board))
  }
  return rows
}

// Near-twin multi-sentence requests that EXPLICITLY ask to draw (raw text + declared drawing intent for real editor execution)
function buildNearTwinDraw(forb, target = 3500) {
  const rows = [], seen = new Set()
  let guard = 0
  while (rows.length < target && guard < target * 10) {
    guard++
    const [a, b, c] = pickN(BOARD_NODES, 3)
    const col = pick(COLORS)
    const [pat, text, ops] = pick([
      ['twin-chain-draw', `${a} sends data to ${b}. ${b} sends data to ${c}. Draw it.`, [
        {op: 'draw-node', label: a}, {op: 'draw-node', label: b}, {op: 'draw-node', label: c},
        {op: 'draw-arrow', from: a, to: b}, {op: 'draw-arrow', from: b, to: c}
      ]],
      ['twin-report-draw', `${a} reports to ${b}. ${b} reports to ${c}. Put that on the board.`, [
        {op: 'draw-node', label: a}, {op: 'draw-node', label: b}, {op: 'draw-node', label: c},
        {op: 'draw-arrow', from: a, to: b}, {op: 'draw-arrow', from: b, to: c}
      ]],
      ['twin-three-box', `Add three boxes for ${a}, ${b}, and ${c}, and connect ${a} to ${b}.`, [
        {op: 'draw-node', label: a}, {op: 'draw-node', label: b}, {op: 'draw-node', label: c},
        {op: 'draw-arrow', from: a, to: b}
      ]],
      ['twin-color-imp', `Paint ${a} ${col}.`, [{op: 'draw-color', label: a, colour: col}]],
      ['twin-pair-color', `Connect ${a} to ${b} and color ${a} ${col}.`, [
        {op: 'draw-node', label: a}, {op: 'draw-node', label: b},
        {op: 'draw-arrow', from: a, to: b}, {op: 'draw-color', label: a, colour: col}
      ]],
      ['twin-pair-create', `Create ${a} and ${b} as ${col} nodes, then link ${a} to ${b}.`, [
        {op: 'draw-node', label: a, colour: col}, {op: 'draw-node', label: b, colour: col},
        {op: 'draw-arrow', from: a, to: b}
      ]]
    ])
    const k = norm(text)
    if (seen.has(k) || isLeaky(text, forb)) continue
    seen.add(k)
    rows.push({
      id: `d187-tw-${rows.length}`, pattern: pat, kind: 'draw-twin',
      board: {nodes: pat === 'twin-color-imp' ? [a, b] : [], edges: []},
      turns: [{say: text, ops}]
    })
  }
  return rows
}

function stats(rows) {
  const uniqMsg = new Set(rows.map(r => norm(r.turns[0].say))).size
  const uniqPat = new Set(rows.map(r => r.pattern)).size
  return {rows: rows.length, distinctMessages: uniqMsg, distinctPatterns: uniqPat}
}

const forb = collectForbidden()
const ms = buildMultiStatement(forb, 7500)
const op = buildBoardOpinions(forb, 2500)
const tw = buildNearTwinDraw(forb, 3500)

const filesMeta = {}
for (const [fn, rows] of [
  ['authored/multi-statement-delegation.jsonl', ms],
  ['authored/opinion-and-question-on-board.jsonl', op],
  ['authored/near-twin-draw-requests.jsonl', tw]
]) {
  const outPath = join(BATCH_DIR, fn)
  const content = rows.map(r => JSON.stringify(r)).join('\n') + '\n'
  writeFileSync(outPath, content, 'utf8')
  const sha = createHash('sha256').update(content).digest('hex')
  filesMeta[fn] = {sha256: sha, ...stats(rows)}
}

writeFileSync(join(BATCH_DIR, 'manifest.json'), JSON.stringify({
  batch: 'textvsa-delegation187',
  created: '2026-12-28',
  files: filesMeta
}, null, 1) + '\n')

writeFileSync(join(BATCH_DIR, 'README.md'), `# textvsa-delegation187: Multi-Statement Delegation & Board Opinion Boundary

28 December 2026. Generated by \`wireVM-webmeet/tools/simulation/starts162/gen-delegation187.mjs\` using **100% everyday English** (zero nonce/invented words) to teach \`textVSA\` the general boundary between multi-sentence non-drawing turns (Opus 2B, 3.2; Astra §1) and explicit drawing requests.

## Diversity Report (Opus 2E)

| File | Rows | Distinct Messages | Distinct Patterns |
| --- | ---: | ---: | ---: |
| \`authored/multi-statement-delegation.jsonl\` | ${filesMeta['authored/multi-statement-delegation.jsonl'].rows} | ${filesMeta['authored/multi-statement-delegation.jsonl'].distinctMessages} | ${filesMeta['authored/multi-statement-delegation.jsonl'].distinctPatterns} |
| \`authored/opinion-and-question-on-board.jsonl\` | ${filesMeta['authored/opinion-and-question-on-board.jsonl'].rows} | ${filesMeta['authored/opinion-and-question-on-board.jsonl'].distinctMessages} | ${filesMeta['authored/opinion-and-question-on-board.jsonl'].distinctPatterns} |
| \`authored/near-twin-draw-requests.jsonl\` | ${filesMeta['authored/near-twin-draw-requests.jsonl'].rows} | ${filesMeta['authored/near-twin-draw-requests.jsonl'].distinctMessages} | ${filesMeta['authored/near-twin-draw-requests.jsonl'].distinctPatterns} |

## Leakage & Integrity

- Exact + 5-gram leak filter run against all eligible \`nlu-demo/benchmarks/webmeet/cases/**/*.jsonl(.gz)\` (strictly excluding \`cases/context/independent/\`).
- Every delegation row calls \`tool.dialog-reply(choice=$speech.ack, source=$user)\` with zero board edits.
- Status: Ready for \`textvsa-v48\` pack & fit.
`)

console.log('Generated textvsa-delegation187:', filesMeta)
