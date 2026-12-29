#!/usr/bin/env node
// gen-precision189.mjs (v2 — post Review #4 Astra §3 + Opus §C1-C4):
//   1) info-seeking-delegation (3,000 rows -> speech.ack)
//   2) comparison-superlative-delegation (600 rows -> speech.ack, empty & non-empty boards)
//   3) board-opinion-delegation (1,080 rows -> speech.ack, 36 shapes, NO op_move_ask!)
//   4) polite-board-requests (1,200 rows -> real board ops, 32 shapes, INDEPENDENTLY SHUFFLED board order!)
//   5) auto-draw-paraphrases (600 rows -> tool.draw-discussion, clean joiner, NO glued periods/double please!)
//   6) negation-self-correction (1,200 rows -> real board ops incl. all-except & "Link A to B. Not from A to C.")
// Strictly leak-filtered (exact + 5-gram) against eligible eval sets (never reading context/independent/).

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

let seed = 1892027
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const pick = arr => arr[Math.floor(rand() * arr.length)]
const randInt = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1))
const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
const pickN = (arr, n) => shuffle(arr).slice(0, n)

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
const ADJ_CMP = ['heavier', 'lighter', 'larger', 'smaller', 'taller', 'shorter', 'older', 'newer', 'faster', 'slower', 'warmer', 'cooler', 'deeper', 'wider', 'longer', 'stronger']
const ADJ_SUP = ['smallest', 'largest', 'heaviest', 'lightest', 'tallest', 'shortest', 'fastest', 'slowest', 'oldest', 'newest', 'warmest', 'coldest', 'deepest', 'widest', 'longest', 'loudest']
const CATEGORIES = ['ocean', 'planet', 'river', 'mountain', 'mammal', 'bird', 'metal', 'instrument', 'desert', 'lake', 'continent', 'fruit', 'vegetable', 'tool', 'tree', 'island']
const art = w => (/^[aeiou]/i.test(w) ? 'an' : 'a')

// Build a board with randomized initial node colours and return an independently shuffled target order!
const mkBoard = (minN = 3, maxN = 6) => {
  const count = randInt(minN, maxN)
  const nodes = pickN(BOARD, count).map(label => ({label, colour: pick(COLORS)}))
  const targets = shuffle(nodes)
  const edgeNodes = shuffle(nodes)
  const edges = count >= 2 ? [[edgeNodes[0].label, edgeNodes[1].label]] : []
  return {nodes, targets, edges}
}

const forb = collectForbidden()
console.error(`[gen-precision189 v2] forbidden exact=${forb.exact.size} 5grams=${forb.ngrams.size}`)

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
  const b = rand() < 0.35 ? mkBoard(2, 4) : {nodes: [], edges: []}
  infoRows.push({
    id: `p189-info-${infoRows.length}`, pattern: pat, kind: 'delegate',
    board: {nodes: b.nodes, edges: b.edges},
    turns: [{say, calls: [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}]}]
  })
}

// 1b) Opus §C4: Empty-board & non-empty-board comparisons, superlatives, & commonsense yes/no (600 rows -> speech.ack)
const cmpRows = []
const cmpSeen = new Set()
const CMP_TPLS = [
  ['which_adj', () => { const [a, b] = pickN(TOOLS, 2); return `Which is ${pick(ADJ_CMP)}, ${art(a)} ${a} or ${art(b)} ${b}?` }],
  ['which_animal', () => { const [a, b] = pickN(ANIMALS, 2); return `Which is ${pick(ADJ_CMP)}, ${art(a)} ${a} or ${art(b)} ${b}?` }],
  ['which_weighs', () => { const [a, b] = pickN([...TOOLS, ...OBJS], 2); return `Which weighs more, ${art(a)} ${a} or ${art(b)} ${b}?` }],
  ['what_super', () => `What is the ${pick(ADJ_SUP)} ${pick(CATEGORIES)}?`],
  ['which_super', () => `Which ${pick(CATEGORIES)} is the ${pick(ADJ_SUP)} one?`],
  ['can_weird', () => { const a = pick(ANIMALS); return `Can ${art(a)} ${a} ${pick(['digest wood', 'breathe space vacuum', 'photosynthesize', 'melt steel', 'speak Latin', 'rust'])}?` }],
  ['is_animal_cat', () => { const a = pick(ANIMALS); return `Is ${art(a)} ${a} a ${pick(['person', 'fish', 'plant', 'machine', 'bird', 'vegetable', 'tool'])}?` }],
  ['cmp_num', () => { const x = randInt(5, 95), y = randInt(5, 95); return `Which number is ${pick(['larger', 'smaller', 'closer to fifty'])}, ${x} or ${y}?` }],
  ['tall_super', () => { const [a, b, c] = pickN(['Oak', 'Pine', 'Birch', 'Elm', 'Cedar', 'Maple'], 3); return `If ${a} is taller than ${b} and ${b} is taller than ${c}, which is the tallest?` }],
  ['cheap_cmp', () => { const [a, b] = pickN(OBJS, 2); return `Which costs more on average, ${art(a)} ${a} or ${art(b)} ${b}?` }]
]
let cmpTries = 0
while (cmpRows.length < 600 && cmpTries < 15000) {
  cmpTries++
  const [pat, fn] = pick(CMP_TPLS)
  const say = fn()
  const k = norm(say)
  if (cmpSeen.has(k) || isLeaky(say, forb)) continue
  cmpSeen.add(k)
  const b = rand() < 0.25 ? mkBoard(2, 4) : {nodes: [], edges: []}
  cmpRows.push({
    id: `p189-cmp-${cmpRows.length}`, pattern: pat, kind: 'delegate',
    board: {nodes: b.nodes, edges: b.edges},
    turns: [{say, calls: [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}]}]
  })
}

// 2) Board opinion/hypothetical questions (1,080 rows -> speech.ack, 36 distinct shapes, NO op_move_ask!)
const opinionRows = []
const opSeen = new Set()
const OP_TPLS = [
  ['op_col_01', (a, _b, c) => `Would ${a} look nicer in ${c}?`],
  ['op_col_02', (a, _b, c) => `Do you think ${a} would look better painted ${c}?`],
  ['op_col_03', (a, _b, c) => `Might ${a} stand out more in ${c}?`],
  ['op_col_04', (a, _b, c) => `Does ${c} feel like a good colour for ${a}?`],
  ['op_col_05', (a, _b, c) => `Would ${c} clash with the rest if used on ${a}?`],
  ['op_col_06', (a, _b, c) => `Do you prefer ${a} in ${c} or as it is?`],
  ['op_col_07', (a, _b, c) => `In your opinion, would ${c} suit ${a}?`],
  ['op_col_08', (a, _b, c) => `Is ${c} too bright for ${a}?`],
  ['op_col_09', (a, _b, c) => `Would ${a} read more clearly in ${c}?`],
  ['op_col_10', (a) => `Is ${a} better off without its current colour?`],
  ['op_col_11', (a, _b, c) => `What do you think about ${c} for ${a}?`],
  ['op_col_12', (a, _b, c) => `Could ${c} make ${a} harder to spot?`],
  ['op_shp_01', (a, _b, _c, s) => `Would ${a} look cleaner as ${art(s)} ${s}?`],
  ['op_shp_02', (a, _b, _c, s) => `Could ${a} work better as ${art(s)} ${s}, do you think?`],
  ['op_shp_03', (a, _b, _c, s) => `Does ${art(s)} ${s} shape fit ${a}?`],
  ['op_shp_04', (a, _b, _c, s) => `Do you think ${a} feels right as ${art(s)} ${s}?`],
  ['op_shp_05', (a, _b, _c, s) => `Is ${art(s)} ${s} too busy for ${a}?`],
  ['op_shp_06', (a, _b, _c, s) => `What is your take on making ${a} ${art(s)} ${s}?`],
  ['op_shp_07', (a, _b, _c, s) => `Would turning ${a} into ${art(s)} ${s} help readability?`],
  ['op_shp_08', (a, _b, _c, s) => `Should ${a} stay different or resemble ${art(s)} ${s}?`],
  ['op_edg_01', (a, b) => `Do you think ${a} really needs an arrow to ${b}?`],
  ['op_edg_02', (a, b) => `Would linking ${a} to ${b} make the chart clearer?`],
  ['op_edg_03', (a, b) => `Is an arrow between ${a} and ${b} actually helpful?`],
  ['op_edg_04', (a, b) => `Does ${a} logically connect to ${b} here?`],
  ['op_edg_05', (a, b) => `Could an edge from ${a} to ${b} clutter the layout?`],
  ['op_edg_06', (a, b) => `In your view, should ${a} point toward ${b}?`],
  ['op_edg_07', (a, b) => `Do we lose clarity if there is no link from ${a} to ${b}?`],
  ['op_edg_08', (a, b) => `Would the flow read better without ${a} pointing to ${b}?`],
  ['op_del_01', (a) => `Should we even keep ${a} in the diagram?`],
  ['op_del_02', (a) => `Do you think ${a} is redundant on this chart?`],
  ['op_del_03', (a) => `Is ${a} still necessary here, in your opinion?`],
  ['op_del_04', (a) => `Would dropping ${a} simplify the diagram too much?`],
  ['op_lay_01', (a, b) => `Do you think ${a} and ${b} look balanced right now?`],
  ['op_lay_02', (a, b) => `Are ${a} and ${b} too close together visually?`],
  ['op_lay_03', (a) => `Does ${a} feel like the central node of this flow?`],
  ['op_lay_04', (a) => `Is the label on ${a} easy to understand?`]
]
let opTries = 0
while (opinionRows.length < 1080 && opTries < 40000) {
  opTries++
  const b = mkBoard(3, 6)
  const a = b.targets[0].label, bNode = b.targets[1].label
  const c = pick(COLORS.filter(x => x !== b.targets[0].colour)), s = pick(SHAPES)
  const [pat, fn] = OP_TPLS[opTries % OP_TPLS.length]
  const say = fn(a, bNode, c, s)
  const k = norm(say)
  if (opSeen.has(k) || isLeaky(say, forb)) continue
  opSeen.add(k)
  opinionRows.push({
    id: `p189-op-${opinionRows.length}`, pattern: pat, kind: 'delegate',
    board: {nodes: b.nodes, edges: b.edges},
    turns: [{say, calls: [{type: 'tool.dialog-reply', args: {choice: 'speech.ack', source: 'user'}}]}]
  })
}

// 3) Polite board edit requests (1,200 rows, 32 shapes, INDEPENDENTLY SHUFFLED board order — Astra §3!)
const politeDrawRows = []
const pdSeen = new Set()
const PD_TPLS = [
  ['pd_col_01', (a, _b, c) => ({say: `Could you make ${a} ${c}?`, ops: [{op: 'set', target: a, colour: c}]})],
  ['pd_col_02', (a, _b, c) => ({say: `Would you mind painting ${a} ${c}?`, ops: [{op: 'set', target: a, colour: c}]})],
  ['pd_col_03', (a, _b, c) => ({say: `Please set ${a} to ${c}.`, ops: [{op: 'set', target: a, colour: c}]})],
  ['pd_col_04', (a, _b, c) => ({say: `Can we colour ${a} ${c}, please?`, ops: [{op: 'set', target: a, colour: c}]})],
  ['pd_col_05', (a, _b, c) => ({say: `Go ahead and tint ${a} ${c}.`, ops: [{op: 'set', target: a, colour: c}]})],
  ['pd_col_06', (a, _b, c) => ({say: `If you can, turn ${a} ${c}.`, ops: [{op: 'set', target: a, colour: c}]})],
  ['pd_col_07', (a, _b, c) => ({say: `Kindly switch ${a} to ${c}.`, ops: [{op: 'set', target: a, colour: c}]})],
  ['pd_col_08', (a, _b, c) => ({say: `Let's colour ${a} ${c}.`, ops: [{op: 'set', target: a, colour: c}]})],
  ['pd_col_09', (a, _b, c) => ({say: `I'd like ${a} painted ${c}.`, ops: [{op: 'set', target: a, colour: c}]})],
  ['pd_col_10', (a, _b, c) => ({say: `Change ${a}'s colour to ${c}, please.`, ops: [{op: 'set', target: a, colour: c}]})],
  ['pd_shp_01', (a, _b, _c, s) => ({say: `Could you turn ${a} into ${art(s)} ${s}?`, ops: [{op: 'set', target: a, shape: s}]})],
  ['pd_shp_02', (a, _b, _c, s) => ({say: `Would you mind changing ${a} to ${art(s)} ${s}?`, ops: [{op: 'set', target: a, shape: s}]})],
  ['pd_shp_03', (a, _b, _c, s) => ({say: `Please reshape ${a} as ${art(s)} ${s}.`, ops: [{op: 'set', target: a, shape: s}]})],
  ['pd_shp_04', (a, _b, _c, s) => ({say: `Can you make ${a} ${art(s)} ${s}?`, ops: [{op: 'set', target: a, shape: s}]})],
  ['pd_shp_05', (a, _b, _c, s) => ({say: `Switch ${a} over to ${art(s)} ${s}, please.`, ops: [{op: 'set', target: a, shape: s}]})],
  ['pd_shp_06', (a, _b, _c, s) => ({say: `Let's draw ${a} as ${art(s)} ${s}.`, ops: [{op: 'set', target: a, shape: s}]})],
  ['pd_shp_07', (a, _b, _c, s) => ({say: `I'd prefer ${a} shaped like ${art(s)} ${s}.`, ops: [{op: 'set', target: a, shape: s}]})],
  ['pd_shp_08', (a, _b, _c, s) => ({say: `Give ${a} ${art(s)} ${s} shape, please.`, ops: [{op: 'set', target: a, shape: s}]})],
  ['pd_edg_01', (a, b) => ({say: `Please add an arrow from ${a} to ${b}.`, ops: [{op: 'arrow', from: a, to: b}]})],
  ['pd_edg_02', (a, b) => ({say: `Could you link ${a} to ${b}?`, ops: [{op: 'arrow', from: a, to: b}]})],
  ['pd_edg_03', (a, b) => ({say: `Would you mind connecting ${a} to ${b}?`, ops: [{op: 'arrow', from: a, to: b}]})],
  ['pd_edg_04', (a, b) => ({say: `Can you point ${a} toward ${b}?`, ops: [{op: 'arrow', from: a, to: b}]})],
  ['pd_edg_05', (a, b) => ({say: `Go ahead and draw an arrow from ${a} to ${b}.`, ops: [{op: 'arrow', from: a, to: b}]})],
  ['pd_edg_06', (a, b) => ({say: `Let's tie ${a} to ${b} with an arrow.`, ops: [{op: 'arrow', from: a, to: b}]})],
  ['pd_edg_07', (a, b) => ({say: `Join ${a} into ${b}, please.`, ops: [{op: 'arrow', from: a, to: b}]})],
  ['pd_del_01', (a) => ({say: `Would you mind removing ${a}?`, ops: [{op: 'delete', target: a}]})],
  ['pd_del_02', (a) => ({say: `Please drop ${a} from the board.`, ops: [{op: 'delete', target: a}]})],
  ['pd_del_03', (a) => ({say: `Could you delete ${a} for me?`, ops: [{op: 'delete', target: a}]})],
  ['pd_del_04', (a) => ({say: `Can we take ${a} off the diagram?`, ops: [{op: 'delete', target: a}]})],
  ['pd_del_05', (a) => ({say: `Go ahead and erase ${a}.`, ops: [{op: 'delete', target: a}]})],
  ['pd_del_06', (a) => ({say: `Kindly clear out ${a}.`, ops: [{op: 'delete', target: a}]})],
  ['pd_del_07', (a) => ({say: `I'd like ${a} removed from here.`, ops: [{op: 'delete', target: a}]})]
]
let pdTries = 0
while (politeDrawRows.length < 1200 && pdTries < 40000) {
  pdTries++
  const b = mkBoard(3, 6)
  const a = b.targets[0].label, bNode = b.targets[1].label
  const c = pick(COLORS.filter(x => x !== b.targets[0].colour)), s = pick(SHAPES)
  const [pat, fn] = PD_TPLS[pdTries % PD_TPLS.length]
  const {say, ops} = fn(a, bNode, c, s)
  const k = norm(say)
  if (pdSeen.has(k) || isLeaky(say, forb)) continue
  pdSeen.add(k)
  politeDrawRows.push({
    id: `p189-pd-${politeDrawRows.length}`, pattern: pat, kind: 'draw',
    board: {nodes: b.nodes, edges: b.edges},
    turns: [{say, ops}]
  })
}

// 4) Auto-draw paraphrases (600 rows, clean joiner — Opus §C3!)
const autoRows = []
const autoSeen = new Set()
const AUTO_OFF = [
  'Stop turning what I say into diagram boxes.',
  'Pause sketching my stories for now.',
  'Stop making boxes whenever I chat.',
  'Hold off on drawing from my narration.',
  'Quit auto-drawing my anecdotes right now.',
  'Do not turn my casual remarks into nodes.',
  'Switch off automatic story sketching.',
  'Let me talk without boxes popping up.',
  'Turn off the automatic sketch feature.',
  'No more automatic nodes from my talking.',
  'Stop building diagrams out of my rambling.',
  'Disable auto-sketching from conversation.'
]
const AUTO_ON = [
  'Start sketching what I tell you again.',
  'Turn automatic story drawing back on.',
  'Resume making boxes from my stories.',
  'Go ahead and picture my narration again.',
  'Enable auto-sketching for my anecdotes.',
  'Resume drawing from what I say.',
  'Switch story sketching back on.',
  'Start turning my chat into diagrams again.'
]
const AUTO_PRE = ['', 'Hey, ', 'Actually, ', 'For a minute, ', 'Right now, ', 'Just so you know, ', 'If you can, ', 'Okay, ', 'Listen, ', 'Wait, ']
const AUTO_SUF = ['', ' Thanks.', ' Okay?', ' Just for a bit.', ' Until I ask.', ' Please.']
const joinAuto = (pre, core, suf) => {
  const cleanCore = core.trim().replace(/[.!?]+$/, '')
  const body = pre ? pre + cleanCore[0].toLowerCase() + cleanCore.slice(1) : cleanCore
  if (!suf) return body + '.'
  if (suf.trim() === 'Please.') return body + ', please.'
  if (suf.trim() === 'Thanks.') return body + '. Thanks.'
  if (suf.trim() === 'Okay?') return body + '. Okay?'
  return body + suf.trimStart()[0].toLowerCase().replace(/^/, ', ') + suf.trimStart().slice(1)
}
let autoTries = 0
while (autoRows.length < 600 && autoTries < 8000) {
  autoTries++
  const isOff = autoRows.length % 3 !== 2
  const say = joinAuto(pick(AUTO_PRE), pick(isOff ? AUTO_OFF : AUTO_ON), pick(AUTO_SUF))
  const k = norm(say)
  if (autoSeen.has(k) || isLeaky(say, forb)) continue
  autoSeen.add(k)
  const b = mkBoard(3, 5)
  autoRows.push({
    id: `p189-auto-${autoRows.length}`, pattern: isOff ? 'auto_off' : 'auto_on', kind: 'draw',
    board: {nodes: b.nodes, edges: b.edges},
    turns: [{say, ops: [{op: 'story', mode: isOff ? 'off' : 'on'}]}]
  })
}

// 5) Negation, exception (all-except via group find), butnot, instead, & mind self-corrections (1,200 rows)
const negRows = []
const negSeen = new Set()
let negTries = 0
while (negRows.length < 1200 && negTries < 20000) {
  negTries++
  const b = mkBoard(4, 6)
  const [a, bn, c, d] = b.targets.map(x => x.label)
  const col = pick(COLORS.filter(x => x !== b.targets[0].colour && x !== b.targets[1].colour))
  const col2 = pick(COLORS.filter(x => x !== col && x !== b.targets[1].colour))
  const shp = pick(SHAPES), shp2 = pick(SHAPES.filter(x => x !== shp))
  const patIdx = negTries % 12
  let say, ops, pat, edges = b.edges
  if (patIdx === 0) {
    pat = 'allbut_color_except'
    say = `Turn everything ${col}, except ${a}.`
    ops = [{op: 'all-except', groupQuery: 'everything', except: a, act: 'set', colour: col}]
  } else if (patIdx === 1) {
    pat = 'allbut_other_than'
    say = `Paint all nodes ${col} other than ${a}.`
    ops = [{op: 'all-except', groupQuery: 'all nodes', except: a, act: 'set', colour: col}]
  } else if (patIdx === 2) {
    pat = 'allbut_apart_delete'
    say = `Apart from ${a}, delete every node.`
    ops = [{op: 'all-except', groupQuery: 'every node', except: a, act: 'delete'}]
  } else if (patIdx === 3) {
    pat = 'instead_remove'
    say = `Remove ${a}, rather than ${bn}, from the chart.`
    ops = [{op: 'delete', target: a}]
  } else if (patIdx === 4) {
    pat = 'instead_color'
    say = `Colour ${a} ${col}, instead of ${bn}.`
    ops = [{op: 'set', target: a, colour: col}]
  } else if (patIdx === 5) {
    pat = 'butnot_edges'
    edges = []
    say = `Connect ${a} to ${bn} and ${a} to ${c}, but not ${a} to ${d}.`
    ops = [{op: 'arrow', from: a, to: bn}, {op: 'arrow', from: a, to: c}]
  } else if (patIdx === 6) {
    pat = 'butnot_second_sentence'
    edges = []
    say = `Link ${a} to ${bn}. Not from ${a} to ${c}.`
    ops = [{op: 'arrow', from: a, to: bn}]
  } else if (patIdx === 7) {
    pat = 'mind_shape'
    say = `Make ${a} ${art(shp)} ${shp}, or on second thoughts ${art(shp2)} ${shp2}.`
    ops = [{op: 'set', target: a, shape: shp2}]
  } else if (patIdx === 8) {
    pat = 'mind_color'
    say = `Paint ${a} ${col} — actually, make it ${col2}.`
    ops = [{op: 'set', target: a, colour: col2}]
  } else if (patIdx === 9) {
    pat = 'mind_arrow_reverse'
    edges = []
    say = `Draw an arrow from ${a} to ${bn}. Scratch that, from ${bn} to ${a}.`
    ops = [{op: 'arrow', from: bn, to: a}]
  } else if (patIdx === 10) {
    pat = 'mind_cancel_one'
    say = `Colour ${a} ${col}. No, leave ${a} alone. Colour ${bn} ${col2}.`
    ops = [{op: 'set', target: bn, colour: col2}]
  } else {
    pat = 'not_that_target'
    say = `Drop ${a}, not ${bn}.`
    ops = [{op: 'delete', target: a}]
  }
  const k = norm(say)
  if (negSeen.has(k) || isLeaky(say, forb)) continue
  negSeen.add(k)
  negRows.push({
    id: `p189-neg-${negRows.length}`, pattern: pat, kind: 'draw',
    board: {nodes: b.nodes, edges},
    turns: [{say, ops}]
  })
}

const files = {
  'authored/info-seeking-delegation.jsonl': infoRows,
  'authored/comparison-superlative-delegation.jsonl': cmpRows,
  'authored/board-opinion-delegation.jsonl': opinionRows,
  'authored/polite-board-requests.jsonl': politeDrawRows,
  'authored/auto-draw-paraphrases.jsonl': autoRows,
  'authored/negation-self-correction.jsonl': negRows
}
const manifestFiles = {}
for (const [rel, rows] of Object.entries(files)) {
  const txt = rows.map(r => JSON.stringify(r)).join('\n') + '\n'
  writeFileSync(join(BATCH_DIR, rel), txt)
  manifestFiles[rel] = {sha256: createHash('sha256').update(txt).digest('hex'), rows: rows.length}
}
writeFileSync(join(BATCH_DIR, 'manifest.json'), JSON.stringify({
  batch: 'textvsa-precision189',
  split: 'train',
  writer: 'wireVM-webmeet/tools/simulation/starts162/gen-precision189.mjs (v2, seed 1892027)',
  files: manifestFiles
}, null, 1) + '\n')
const readme = `# textvsa-precision189 (v2)

Targeted delegation & drawing-boundary batch (29 December 2026, Review #4 fixes: shuffled board positions, 36 opinion / 32 polite / 12 negation templates, clean auto-draw joiner, no \`op_move_ask\`, comparison/superlative delegation). Zero exact/5-gram overlap against eligible eval sets (never touching \`context/independent/\`).

| File | Rows |
| --- | ---: |
${Object.entries(files).map(([k, v]) => `| \`${k}\` | ${v.length} |`).join('\n')}
`
writeFileSync(join(BATCH_DIR, 'README.md'), readme)
console.log(JSON.stringify(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.length])), null, 2))
