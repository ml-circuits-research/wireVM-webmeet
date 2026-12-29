#!/usr/bin/env node
// gen-precision189.mjs: Generate sop-llm-dataset/datasets/common/simulation/batches/textvsa-precision189/
// Everyday English, zero nonce words, strictly leak-filtered (exact + 5-gram) against all eligible
// evaluation files under nlu-demo/benchmarks/webmeet/cases/ (never reading context/independent/).
//
// Categories:
//   1) info-seeking-delegation (3,000 rows -> tool.dialog-reply($speech.ack)):
//      "describe X", "give a short summary of X", "summarize X", "fill me in on X",
//      "facts on X", "details on X", "read me something about X", "where can I find X",
//      "look up how many...", "usual ... count", "what is X for?", "how much is A times B?", etc.
//   2) board-opinion-vs-request (1,200 opinion questions -> speech.ack, 1,200 polite edit commands -> real board ops)
//   3) auto-draw-paraphrases (600 rows -> tool.draw-story on/off)
//   4) negation-exception-self-correction (1,200 rows -> real board ops for allbut/butnot/instead/mind)

import {mkdirSync, readFileSync, writeFileSync, readdirSync, statSync} from 'node:fs'
import {join, resolve, relative} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'

const ROOT = resolve(import.meta.dirname, '../..')
const WS = resolve(ROOT, '../..')
const CASES_DIR = join(WS, 'nlu-demo/benchmarks/webmeet/cases')
const BATCH_DIR = join(WS, 'sop-llm-dataset/datasets/common/simulation/batches/textvsa-precision189')
const AUTH_DIR = join(BATCH_DIR, 'authored')
mkdirSync(AUTH_DIR, {recursive: true})

let seed = 1892026
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const pick = arr => arr[Math.floor(rand() * arr.length)]
const randInt = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1))
const pickN = (arr, n) => {
  const pool = [...arr], out = []
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0])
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
      if (statSync(full).isDirectory()) walk(full)
      else if (ent.endsWith('.jsonl') || ent.endsWith('.jsonl.gz')) {
        const raw = ent.endsWith('.gz') ? gunzipSync(readFileSync(full)).toString('utf8') : readFileSync(full, 'utf8')
        for (const line of raw.split('\n')) {
          if (!line.trim()) continue
          let obj
          try { obj = JSON.parse(line) } catch { continue }
          const texts = []
          for (const k of ['text', 'say', 'input', 'prompt', 'message', 'request']) if (typeof obj[k] === 'string') texts.push(obj[k])
          for (const k of ['turns', 'messages', 'texts']) {
            if (Array.isArray(obj[k])) {
              for (const t of obj[k]) texts.push(typeof t === 'string' ? t : (t?.say ?? t?.text ?? ''))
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

const isLeaky = (txt, forb) => {
  const n = norm(txt)
  if (!n || forb.exact.has(n)) return true
  for (const g of fiveGrams(txt)) if (forb.ngrams.has(g)) return true
  return false
}

const PLACES = ['Norway', 'Chile', 'Kenya', 'Poland', 'Greece', 'Peru', 'Finland', 'Ireland', 'Morocco', 'Nepal', 'Oman', 'Fiji', 'Seoul', 'Oslo', 'Vienna', 'Prague', 'Warsaw', 'Zurich', 'Porto', 'Kyoto', 'Cairo', 'Lima', 'Riga', 'Tallinn', 'Bolivia', 'Ghana', 'Iceland', 'Jordan', 'Latvia', 'Malta', 'Samoa', 'Tunisia', 'Uruguay', 'Zambia', 'Athens', 'Bern', 'Dublin', 'Hanoi', 'Lisbon', 'Nairobi', 'Ottawa', 'Quito', 'Sofia', 'Tunis']
const ANIMALS = ['otter', 'badger', 'heron', 'owl', 'whale', 'fox', 'camel', 'goose', 'beaver', 'seal', 'deer', 'swan', 'crane', 'hawk', 'frog', 'toad', 'beetle', 'moth', 'panda', 'zebra', 'koala', 'llama', 'falcon', 'iguana', 'jackal', 'lemur', 'magpie', 'newt', 'osprey', 'puffin', 'quail', 'raven', 'salmon', 'tapir', 'urchin', 'viper', 'walrus', 'yak', 'bison', 'coyote', 'donkey', 'ferret']
const TOOLS = ['hammer', 'wrench', 'broom', 'ladder', 'shovel', 'whisk', 'needle', 'ruler', 'trowel', 'chisel', 'kettle', 'funnel', 'pliers', 'rake', 'sponge', 'sieve', 'anvil', 'awl', 'brace', 'clamp', 'compass', 'drill', 'file', 'gasket', 'hoe', 'jack', 'lathe', 'mallet', 'plane', 'pulley', 'saw', 'scythe', 'shears', 'spade', 'square', 'vise']
const TOPICS = ['glassblowing', 'bookbinding', 'origami', 'astronomy', 'glaciers', 'volcanoes', 'ferries', 'tides', 'bridges', 'composting', 'weaving', 'tea ceremony', 'solar panels', 'bread baking', 'wood carving', 'pottery', 'beekeeping', 'sailmaking', 'printmaking', 'botany', 'cartography', 'clockmaking', 'embroidery', 'fermentation', 'geology', 'hydroponics', 'knitting', 'lichens', 'meteorology', 'navigation', 'orchards', 'papermaking', 'quilting', 'renewable heat', 'stone masonry']
const WORKS = ['Walden', 'Emma', 'Dracula', 'Hamlet', 'Beowulf', 'Dune', 'Beloved', 'Candide', 'Ulysses', 'Rebecca', 'Silas Marner', 'Treasure Island', 'Middlemarch', 'Persuasion', 'Kim', 'Kidnapped', 'Ivanhoe', 'Nostromo', 'Electra', 'Antigone', 'Medea', 'Othello', 'Macbeth', 'Tempest']
const PEOPLE = ['Marie Curie', 'Ada Lovelace', 'Galileo Galilei', 'Nikola Tesla', 'Johannes Kepler', 'Alan Turing', 'Rachel Carson', 'Gregor Mendel', 'Rosalind Franklin', 'Carl Linnaeus', 'Grace Hopper', 'Louis Pasteur', 'Michael Faraday', 'James Maxwell', 'Tycho Brahe', 'Mary Anning', 'Emmy Noether', 'John Snow', 'Jane Goodall', 'Katherine Johnson']
const OBJS = ['cabin', 'bench', 'lantern', 'satchel', 'table', 'kiosk', 'chest', 'bridge', 'stove', 'fountain', 'barrel', 'cart', 'cradle', 'desk', 'easel', 'fence', 'gable', 'hatch', 'keg', 'loom', 'mantel', 'paddle', 'quiver', 'rack', 'saddle', 'trunk']
const PARTS = ['slate roof', 'brass handle', 'iron legs', 'side pocket', 'round top', 'glass door', 'copper latch', 'stone arch', 'heavy lid', 'carved rim', 'oak frame', 'steel hinge', 'canvas strap', 'tin spout', 'pine rail', 'leather grip']
const BOARD = ['Intake', 'Review', 'Tower', 'Bridge', 'Gateway', 'Router', 'Cache', 'Shelf', 'Pier', 'Depot', 'Mill', 'Oven', 'Counter', 'Harbor', 'Beacon', 'Switch', 'Queue', 'Vault', 'Dock', 'Crane', 'Valve', 'Boiler', 'Filter', 'Press', 'Mixer', 'Kiln', 'Bench', 'Gate', 'Relay', 'Lobby', 'Pantry', 'Studio', 'Atrium', 'Porch', 'Annex', 'Landing']
const COLORS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'grey', 'teal', 'black', 'white', 'gold', 'pink']
const SHAPES = ['box', 'circle', 'diamond', 'oval', 'star', 'hexagon']
const art = w => (/^[aeiou]/i.test(w) ? 'an' : 'a')

const forb = collectForbidden()
console.error(`[gen-precision189] forbidden exact=${forb.exact.size} 5grams=${forb.ngrams.size}`)

// 1) Information-seeking delegation (3,000 rows -> speech.ack)
const infoRows = []
const infoSeen = new Set()
const INFO_TPLS = [
  ['describe', () => `Could you describe ${pick(PLACES)} in a couple of sentences?`],
  ['summary', () => `Give me a brief summary of ${pick(TOPICS)}.`],
  ['summarize', () => `Summarize ${pick(WORKS)} for me please.`],
  ['fill_in', () => `Fill me in on the ${pick(ANIMALS)}.`],
  ['facts', () => `Share a few quick facts on ${pick(PEOPLE)}.`],
  ['details', () => `I am curious about the ${pick(ANIMALS)}. Any details?`],
  ['read_about', () => `Read me a quick note about ${pick(TOOLS)}.`],
  ['where_nature', () => { const a = pick(ANIMALS); return `Where does ${art(a)} ${a} normally live in the wild?` }],
  ['special_word', () => `Is there a word for the call ${pick(ANIMALS)}s make?`],
  ['lookup_pop', () => `Look up how many people reside in ${pick(PLACES)}.`],
  ['capital_name', () => `What is the official capital of ${pick(PLACES)}?`],
  ['usual_count', () => { const a = pick(ANIMALS); return `What is the usual number of legs on ${art(a)} ${a}?` }],
  ['used_for', () => { const t = pick(TOOLS); return `What is ${art(t)} ${t} mainly for?` }],
  ['why_need', () => { const t = pick(TOOLS); return `Why would someone need ${art(t)} ${t} at home?` }],
  ['calc_mul', () => `How much is ${randInt(3, 29)} times ${randInt(4, 27)}?`],
  ['calc_time', () => `If a timer starts at ${String(randInt(6, 20)).padStart(2, '0')}:${pick(['05', '10', '15', '20', '25', '30', '40', '45', '50'])} for ${pick([15, 20, 25, 35, 45, 50, 55, 65, 75, 85])} minutes, when does it finish?`],
  ['prop_mem', () => { const o = pick(OBJS); return `What kind of ${pick(['roof', 'handle', 'door', 'latch', 'top', 'frame', 'hinge', 'lid'])} does the ${o} have?` }],
  ['tell_about', () => `Tell me something about ${pick(PEOPLE)}, please.`],
  ['about_bare', () => `Notes about ${pick(PLACES)}, please.`],
  ['count_q', () => `How many ${pick(['days', 'hours', 'minutes', 'weeks', 'seconds'])} are in ${randInt(2, 19)} ${pick(['weeks', 'years', 'months', 'days'])}?`],
  ['obj_fact', () => { const o = pick(OBJS), p = pick(PARTS); return `The ${o} has ${art(p)} ${p}.` }],
  ['what_is', () => { const t = pick(TOOLS); return `Is ${art(t)} ${t} considered a kitchen item?` }],
  ['can_animal', () => { const a = pick(ANIMALS); return `Can ${art(a)} ${a} survive underwater?` }],
  ['what_part', () => `What material is the ${pick(OBJS)} made of?`],
  ['explain_topic', () => `Can you explain how ${pick(TOPICS)} works?`],
  ['who_work', () => `Who wrote ${pick(WORKS)} and when?`],
  ['place_info', () => `Give me a quick overview of ${pick(PLACES)}.`],
  ['tool_diff', () => { const a = pick(TOOLS), b = pick(TOOLS); return a === b ? `How heavy is ${art(a)} ${a}?` : `How is ${art(a)} ${a} different from ${art(b)} ${b}?` }],
  ['animal_diet', () => { const a = pick(ANIMALS); return `What does ${art(a)} ${a} usually eat?` }],
  ['bio_q', () => `What is ${pick(PEOPLE)} best known for?`]
]
let infoTries = 0
while (infoRows.length < 3000 && infoTries < 60000) {
  infoTries++
  const [pat, fn] = pick(INFO_TPLS)
  const say = fn()
  const k = norm(say)
  if (infoSeen.has(k) || isLeaky(say, forb)) continue
  infoSeen.add(k)
  const nodes = rand() < 0.35 ? pickN(BOARD, randInt(2, 4)) : []
  infoRows.push({
    id: `p189-info-${infoRows.length}`, pattern: pat, kind: 'delegate',
    board: {nodes, edges: nodes.length >= 2 ? [[nodes[0], nodes[1]]] : []},
    turns: [{say, calls: [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}]}]
  })
}

// 2) Board opinion/hypothetical questions (1,200) vs polite edit requests (1,200)
const opinionRows = []
const politeDrawRows = []
const opSeen = new Set(), pdSeen = new Set()
const OP_TPLS = [
  ['op_col_nicer', (a, _b, c) => `Would ${a} look nicer in ${c}?`],
  ['op_col_better', (a, _b, c) => `Do you think ${a} would look better painted ${c}?`],
  ['op_col_drop', (a) => `Is ${a} better off without its current colour?`],
  ['op_shape_nicer', (a, _b, _c, s) => `Would ${a} look cleaner as ${art(s)} ${s}?`],
  ['op_shape_fit', (a, _b, _c, s) => `Could ${a} work better as ${art(s)} ${s}, do you think?`],
  ['op_edge_need', (a, b) => `Do you think ${a} really needs an arrow to ${b}?`],
  ['op_edge_clear', (a, b) => `Would linking ${a} to ${b} make the chart clearer?`],
  ['op_del_better', (a) => `Should we even keep ${a} in the diagram?`],
  ['op_move_ask', (a, b) => `Would you place ${a} closer to ${b}?`],
  ['op_col_happier', (a, _b, c) => `Might ${a} stand out more in ${c}?`]
]
const PD_TPLS = [
  ['req_col_could', (a, _b, c) => ({say: `Could you make ${a} ${c}?`, ops: [{op: 'set', target: a, colour: c}]})],
  ['req_col_mind', (a, _b, c) => ({say: `Would you mind painting ${a} ${c}?`, ops: [{op: 'set', target: a, colour: c}]})],
  ['req_shape_could', (a, _b, _c, s) => ({say: `Could you turn ${a} into ${art(s)} ${s}?`, ops: [{op: 'set', target: a, shape: s}]})],
  ['req_shape_mind', (a, _b, _c, s) => ({say: `Would you mind changing ${a} to ${art(s)} ${s}?`, ops: [{op: 'set', target: a, shape: s}]})],
  ['req_edge_please', (a, b) => ({say: `Please add an arrow from ${a} to ${b}.`, ops: [{op: 'arrow', from: a, to: b}]})],
  ['req_edge_could', (a, b) => ({say: `Could you link ${a} to ${b}?`, ops: [{op: 'arrow', from: a, to: b}]})],
  ['req_del_mind', (a) => ({say: `Would you mind removing ${a}?`, ops: [{op: 'delete', target: a}]})],
  ['req_del_please', (a) => ({say: `Please drop ${a} from the board.`, ops: [{op: 'delete', target: a}]})]
]
let opTries = 0
while (opinionRows.length < 1200 && opTries < 30000) {
  opTries++
  const nodes = pickN(BOARD, 4)
  const [a, b] = nodes
  const c = pick(COLORS), s = pick(SHAPES)
  const [pat, fn] = pick(OP_TPLS)
  const say = fn(a, b, c, s)
  const k = norm(say)
  if (opSeen.has(k) || isLeaky(say, forb)) continue
  opSeen.add(k)
  opinionRows.push({
    id: `p189-op-${opinionRows.length}`, pattern: pat, kind: 'delegate',
    board: {nodes, edges: [[nodes[2], nodes[3]]]},
    turns: [{say, calls: [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}]}]
  })
}
let pdTries = 0
while (politeDrawRows.length < 1200 && pdTries < 30000) {
  pdTries++
  const nodes = pickN(BOARD, 4)
  const [a, b] = nodes
  const c = pick(COLORS), s = pick(SHAPES)
  const [pat, fn] = pick(PD_TPLS)
  const {say, ops} = fn(a, b, c, s)
  const k = norm(say)
  if (pdSeen.has(k) || isLeaky(say, forb)) continue
  pdSeen.add(k)
  politeDrawRows.push({
    id: `p189-pd-${politeDrawRows.length}`, pattern: pat, kind: 'draw',
    board: {nodes, edges: [[nodes[2], nodes[3]]]},
    turns: [{say, ops}]
  })
}

// 3) Auto-draw paraphrases (600 rows -> tool.draw-story mode=off/on)
const autoRows = []
const autoSeen = new Set()
const AUTO_OFF = [
  'Stop turning what I say into diagram boxes.',
  'Pause sketching my stories for now.',
  'Please stop making boxes whenever I chat.',
  'Hold off on drawing from my narration.',
  'Quit auto-drawing my anecdotes right now.',
  'Do not turn my casual remarks into nodes.',
  'Please switch off automatic story sketching.',
  'Let me talk without boxes popping up.',
  'Turn off the automatic sketch feature.',
  'No more automatic nodes from my talking, please.',
  'Stop building diagrams out of my rambling.',
  'Kindly refrain from sketching everything I mention.'
]
const AUTO_ON = [
  'Start sketching what I tell you again.',
  'Turn automatic story drawing back on.',
  'You can resume making boxes from my stories.',
  'Go ahead and picture my narration again.',
  'Enable auto-sketching for my anecdotes.',
  'Resume drawing from what I say.',
  'Please switch story sketching back on.',
  'Start turning my chat into diagrams again.'
]
const AUTO_OFF_PREFIX = ['', 'Hey, ', 'Actually, ', 'For a minute, ', 'Right now, ', 'Just so you know, ', 'If you can, ', 'Okay, ', 'Listen, ', 'Wait, ']
const AUTO_OFF_SUFFIX = ['', ' Thanks.', ' Okay?', ' For the moment.', ' Until I ask.', ' Please.']
let autoTries = 0
while (autoRows.length < 600 && autoTries < 5000) {
  autoTries++
  const isOff = autoRows.length % 3 !== 2
  const core = pick(isOff ? AUTO_OFF : AUTO_ON)
  const pre = pick(AUTO_OFF_PREFIX)
  const suf = pick(AUTO_OFF_SUFFIX)
  const body = pre ? pre + core[0].toLowerCase() + core.slice(1) : core
  const say = (body.endsWith('.') && suf ? body.slice(0, -1) : body) + suf
  const k = norm(say)
  if (autoSeen.has(k) || isLeaky(say, forb)) continue
  autoSeen.add(k)
  const nodes = pickN(BOARD, 3)
  autoRows.push({
    id: `p189-auto-${autoRows.length}`, pattern: isOff ? 'auto_off' : 'auto_on', kind: 'draw',
    board: {nodes, edges: [[nodes[0], nodes[1]]]},
    turns: [{say, ops: [{op: 'story', mode: isOff ? 'off' : 'on'}]}]
  })
}

// 4) Negation, exception (allbut without 'all'), butnot, instead, & mind self-corrections (1,200 rows)
const negRows = []
const negSeen = new Set()
let negTries = 0
while (negRows.length < 1200 && negTries < 15000) {
  negTries++
  const nodes = pickN(BOARD, 4)
  const [a, b, c, d] = nodes
  const col = pick(COLORS), col2 = pick(COLORS.filter(x => x !== col))
  const shp = pick(SHAPES), shp2 = pick(SHAPES.filter(x => x !== shp))
  const patIdx = negTries % 8
  let say, ops, pat, edges = [[a, b], [c, d]]
  if (patIdx === 0) {
    pat = 'allbut_color_except'
    say = `${col[0].toUpperCase() + col.slice(1)} across the board, except ${a}.`
    ops = [b, c, d].map(t => ({op: 'set', target: t, colour: col}))
  } else if (patIdx === 1) {
    pat = 'allbut_apart_clear'
    say = `Apart from ${a}, clear every other box.`
    ops = [b, c, d].map(t => ({op: 'delete', target: t}))
  } else if (patIdx === 2) {
    pat = 'instead_remove'
    say = `Remove ${a}, rather than ${b}, from the chart.`
    ops = [{op: 'delete', target: a}]
  } else if (patIdx === 3) {
    pat = 'butnot_edges'
    edges = []
    say = `Connect ${a} to ${b} and ${a} to ${c}, but not ${a} to ${d}.`
    ops = [{op: 'arrow', from: a, to: b}, {op: 'arrow', from: a, to: c}]
  } else if (patIdx === 4) {
    pat = 'mind_shape'
    say = `Make ${a} ${art(shp)} ${shp}, or on second thoughts ${art(shp2)} ${shp2}.`
    ops = [{op: 'set', target: a, shape: shp2}]
  } else if (patIdx === 5) {
    pat = 'mind_arrow_reverse'
    edges = []
    say = `Draw an arrow from ${a} to ${b}. Scratch that, from ${b} to ${a}.`
    ops = [{op: 'arrow', from: b, to: a}]
  } else if (patIdx === 6) {
    pat = 'mind_cancel_one'
    say = `Colour ${a} ${col}. No, leave ${a} alone. Colour ${b} ${col2}.`
    ops = [{op: 'set', target: b, colour: col2}]
  } else {
    pat = 'butnot_second_sentence'
    edges = []
    say = `Link ${a} to ${b}. Not from ${a} to ${c}.`
    ops = [{op: 'arrow', from: a, to: b}]
  }
  const k = norm(say)
  if (negSeen.has(k) || isLeaky(say, forb)) continue
  negSeen.add(k)
  negRows.push({
    id: `p189-neg-${negRows.length}`, pattern: pat, kind: 'draw',
    board: {nodes, edges},
    turns: [{say, ops}]
  })
}

const files = {
  'authored/info-seeking-delegation.jsonl': infoRows,
  'authored/board-opinion-delegation.jsonl': opinionRows,
  'authored/polite-board-requests.jsonl': politeDrawRows,
  'authored/auto-draw-paraphrases.jsonl': autoRows,
  'authored/negation-self-correction.jsonl': negRows
}
const manifestFiles = {}
for (const [rel, rows] of Object.entries(files)) {
  const txt = rows.map(r => JSON.stringify(r)).join('\n') + '\n'
  const out = join(BATCH_DIR, rel)
  writeFileSync(out, txt)
  manifestFiles[rel] = {sha256: createHash('sha256').update(txt).digest('hex'), rows: rows.length}
}
writeFileSync(join(BATCH_DIR, 'manifest.json'), JSON.stringify({
  batch: 'textvsa-precision189',
  split: 'train',
  writer: 'wireVM-webmeet/tools/simulation/starts162/gen-precision189.mjs (seed 1892026)',
  files: manifestFiles
}, null, 1) + '\n')
const readme = `# textvsa-precision189

Targeted delegation & drawing-boundary batch (29 December 2026), generated by \`wireVM-webmeet/tools/simulation/starts162/gen-precision189.mjs\` in everyday English with zero exact/5-gram overlap against eligible eval sets (never touching \`context/independent/\`).

| File | Rows |
| --- | ---: |
${Object.entries(files).map(([k, v]) => `| \`${k}\` | ${v.length} |`).join('\n')}
`
writeFileSync(join(BATCH_DIR, 'README.md'), readme)
console.log(JSON.stringify(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.length])), null, 2))
