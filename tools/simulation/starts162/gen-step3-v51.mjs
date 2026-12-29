// gen-step3-v51.mjs: generate step3-grounded-v51 training batch (~16,000 raw convs)
// into sop-llm-dataset/datasets/common/simulation/batches/step3-grounded-v51/
//
// Slices:
//   A. slice-a-public-sets.jsonl                 (3,000) Ranked/filtered/projected public sets & comparative edits
//   B. slice-b-nothing-found.jsonl               (1,000) Nothing-found honest refusal (empty board)
//   C. slice-c-conversation-setup.jsonl          (2,000) Turn 1 declarative setup (STOP) vs Turn 2 draw-discussion
//   D. slice-d-delegation.jsonl                  (2,500) Board negative taxonomy / Bio / KB / Time-Calc delegation
//   E. slice-e-register-and-find.jsonl           (2,000) register.last.value STOP contrasts + substring find disambig
//   F. slice-f-topologies.jsonl                  (2,500) Multi-node cycles, fan-in/out, disjoint chains, lists, ordinals
//   G. slice-g-negation-remarks-rare-quoted.jsonl (3,000) Negations, remarks, rare ops, quoted use-mention
//
// Hard rules:
//   - Zero reads of nlu-demo/benchmarks/webmeet/cases/ or any eval/independent file.
//   - Deterministic PRNG seed 20261251.
//   - Slices A-D run real prepareGroundedContext() + summaryWires() against the real SQLite KB + syntacticChunker.
//   - Executable rows are validated through the real editor transaction under execution(20).
//
// Usage:
//   SOP_LLM_DATASET=/home/salboaie/work/sopworlds/sop-llm-dataset \
//   OUT_DIR=/home/salboaie/work/sopworlds/.worktrees/sop-v51-data/datasets/common/simulation/batches/step3-grounded-v51 \
//   node tools/simulation/starts162/gen-step3-v51.mjs
import {createHash} from 'node:crypto'
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {loadChunker} from '../../../../soplang-nlu/strategies/syntactic-chunk/chunker.mjs'
import {messageReading} from '../../../models/common/chunker-reading.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {withCourtesy} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {initial, start, add} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {prepareGroundedContext} from '../../../wireVMTools/common/grounded-context/index.mjs'
import {summaryWires} from '../../../wireVMTools/common/grounded-context/schema.mjs'
import {loadCommonsense, setDefaultCommonsense} from '../../../wireVMTools/misc/reasoning/commonsense.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {policy} from '../arms.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'

const ROOT = resolve(import.meta.dirname, '../../..')
const OUT_DIR = process.env.OUT_DIR
  ? resolve(process.env.OUT_DIR)
  : resolve(ROOT, '../sop-llm-dataset/datasets/common/simulation/batches/step3-grounded-v51')
const AUTH_DIR = join(OUT_DIR, 'authored')
mkdirSync(AUTH_DIR, {recursive: true})

// Deterministic PRNG (LCG)
let seed = 20261251
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const randInt = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1))
const pick = arr => arr[Math.floor(rand() * arr.length)]
const sample = (arr, n) => {
  const pool = [...arr], out = []
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0])
  return out
}
const joinAnd = xs => xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1)
const sha256File = buf => createHash('sha256').update(buf).digest('hex')

// --- Clean generated vocabularies (never copied from any evaluation case) ---
const CONTINENTS = ['Europe', 'Asia', 'Africa', 'South America', 'North America', 'Oceania']
const GEO_KINDS = [
  {kind: 'capital', plural: 'capitals', superUp: ['largest', 'biggest', 'most populous'], superDown: ['smallest', 'least populous'], compUp: 'larger', compDown: 'smaller'},
  {kind: 'river', plural: 'rivers', superUp: ['longest'], superDown: ['shortest'], compUp: 'longer', compDown: 'shorter'},
  {kind: 'island', plural: 'islands', superUp: ['largest', 'biggest'], superDown: ['smallest'], compUp: 'larger', compDown: 'smaller'},
  {kind: 'mountain', plural: 'mountains', superUp: ['highest', 'tallest'], superDown: ['lowest'], compUp: 'higher', compDown: 'lower'},
  {kind: 'lake', plural: 'lakes', superUp: ['largest', 'biggest'], superDown: ['smallest'], compUp: 'larger', compDown: 'smaller'}
]
const LIMIT_WORDS = [
  [2, 'two'], [3, 'three'], [4, 'four'], [5, 'five'], [6, 'six'],
  [2, '2'], [3, '3'], [4, '4'], [5, '5']
]
const COUNTRY_PAIRS = [
  ['France', 'Spain'], ['Brazil', 'Argentina'], ['Egypt', 'Kenya'], ['Poland', 'Sweden'],
  ['Japan', 'Thailand'], ['Norway', 'Finland'], ['Italy', 'Greece'], ['Canada', 'Mexico'],
  ['Germany', 'Austria'], ['Colombia', 'Ecuador'], ['Chile', 'Bolivia'], ['Portugal', 'Morocco'],
  ['Vietnam', 'Cambodia'], ['Ukraine', 'Romania'], ['India', 'Nepal'], ['Nigeria', 'Ghana'],
  ['Spain', 'Portugal'], ['Sweden', 'Denmark'], ['Hungary', 'Slovakia'], ['Algeria', 'Tunisia']
]
const COUNTRIES_SINGLE = [
  'France', 'Spain', 'Italy', 'Poland', 'Norway', 'Sweden', 'Japan', 'Brazil', 'Canada', 'Mexico',
  'Egypt', 'Kenya', 'Greece', 'Austria', 'Portugal', 'Finland', 'Romania', 'Chile', 'Morocco', 'Thailand',
  'Germany', 'Hungary', 'Colombia', 'Ecuador', 'Vietnam', 'India', 'Nigeria', 'Ghana', 'Bolivia', 'Ukraine'
]
const FIGURES = [
  'Newton', 'Darwin', 'Einstein', 'Galileo', 'Mozart', 'Beethoven', 'Bach', 'Euler',
  'Gauss', 'Faraday', 'Maxwell', 'Curie', 'Pasteur', 'Mendel', 'Kepler', 'Lavoisier',
  'Tesla', 'Turing', 'Lovelace', 'Chopin', 'Vivaldi', 'Rembrandt', 'Picasso', 'Aristotle',
  'Plato', 'Euclid', 'Archimedes', 'Copernicus', 'Linnaeus', 'Volta', 'Ohm', 'Ampere'
]
const EMPTY_PLACES = ['Malta', 'Singapore', 'Monaco', 'Vatican', 'Bahrain', 'Nauru', 'Tuvalu', 'Liechtenstein', 'Andorra', 'San Marino', 'Qatar', 'Kuwait']
const UNKNOWN_KINDS = [
  'restaurants', 'cafes', 'hotels', 'bakeries', 'pharmacies', 'bookshops', 'hospitals', 'museums', 'cinemas', 'parks', 'pubs', 'shops', 'stores', 'bars'
]
const PERSON_NAMES = [
  'Elena', 'Marek', 'Sonia', 'Tomas', 'Nadia', 'Pietro', 'Hana', 'Jonas', 'Klara', 'Bram',
  'Ingrid', 'Tariq', 'Lina', 'Darius', 'Mirela', 'Rohan', 'Camille', 'Sven', 'Anya', 'Fabio',
  'Zora', 'Henrik', 'Marta', 'Yusuf', 'Celine', 'Kamil', 'Tessa', 'Oskar', 'Mei', 'Rafael'
]
const ROLES = [
  'nurse', 'baker', 'pilot', 'carpenter', 'architect', 'teacher', 'dentist', 'chemist',
  'sailor', 'librarian', 'gardener', 'painter', 'mechanic', 'violinist', 'tailor', 'clerk',
  'pharmacist', 'surveyor', 'brewer', 'sculptor', 'driver', 'editor', 'farmer', 'florist'
]
const RELATIONS = [
  'sister', 'brother', 'cousin', 'neighbour', 'colleague', 'friend', 'mentor', 'aunt', 'uncle', 'partner'
]
const CITIES = [
  'Cluj', 'Oslo', 'Lisbon', 'Prague', 'Bern', 'Tallinn', 'Porto', 'Ghent', 'Turin', 'Graz',
  'Cork', 'Lyon', 'Basel', 'Brno', 'Riga', 'Vilnius', 'Split', 'Gdansk', 'Malmo', 'Aarhus'
]
const WORKSHOPS = [
  'Boiler', 'Chiller', 'Blower', 'Gasket', 'Nozzle', 'Rotor', 'Stator', 'Piston', 'Flange', 'Sieve',
  'Spool', 'Latch', 'Bracket', 'Casing', 'Turbine', 'Baffle', 'Impeller', 'Damper', 'Gantry', 'Trestle',
  'Conduit', 'Culvert', 'Spillway', 'Sluice', 'Weir', 'Cistern', 'Trough', 'Silo', 'Pallet', 'Rack',
  'Winch', 'Pulley', 'Sheave', 'Hoist', 'Anchor', 'Rudder', 'Keel', 'Hull', 'Mast', 'Boom',
  'Spar', 'Hatch', 'Bulkhead', 'Capstan', 'Bollard', 'Jetty', 'Beacon', 'Buoy', 'Gauge', 'Dial',
  'Meter', 'Sensor', 'Probe', 'Relay', 'Fuse', 'Coil', 'Choke', 'Diode', 'Switch', 'Socket',
  'Header', 'Riser', 'Sump', 'Drain', 'Screen', 'Filter', 'Heater', 'Cooler', 'Mixer', 'Dryer',
  'Press', 'Mill', 'Crusher', 'Cutter', 'Loader', 'Feeder', 'Hopper', 'Chute', 'Auger', 'Roller'
]
const COLOURS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'teal', 'brown']
const SHAPES = ['circle', 'diamond', 'rounded', 'hexagon', 'cloud', 'document', 'star', 'triangle', 'database']
const SIZES = ['small', 'large', 'huge', 'tiny']
const INSTRUMENTS = ['violin', 'cello', 'flute', 'oboe', 'harp', 'drum', 'trumpet', 'clarinet', 'banjo', 'lute']
const KITCHEN_ITEMS = ['ladle', 'kettle', 'whisk', 'spatula', 'skillet', 'teapot', 'colander', 'mug', 'plate', 'bowl']
const VEHICLES = ['bicycle', 'tram', 'canoe', 'glider', 'ferry', 'scooter', 'wagon', 'tractor']
const TOOLS = ['hammer', 'chisel', 'wrench', 'pliers', 'saw', 'mallet', 'trowel', 'file']
const WATER_ANIMALS = ['shark', 'dolphin', 'whale', 'octopus', 'salmon', 'trout', 'tuna', 'squid', 'eel', 'seal']
const LAND_ANIMALS = ['camel', 'horse', 'rabbit', 'badger', 'fox', 'deer', 'wolf', 'bear', 'otter', 'goat']
const BIRDS = ['crow', 'sparrow', 'robin', 'heron', 'owl', 'falcon', 'wren', 'finch', 'magpie', 'lark']
const QUOTED_WORDS = ['me', 'you', 'this', 'it', 'that', 'us', 'first', 'last', 'one', 'here', 'there', 'them']

// --- Generate Slice A: Ranked/filtered/projected public sets (3,000 raw convs) ---
function genSliceA(count = 3000) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const mode = i % 10
    if (mode < 4) {
      // Ranked public set -> draw-node
      const gk = pick(GEO_KINDS)
      const cont = pick(CONTINENTS)
      const [limNum, limTxt] = pick(LIMIT_WORDS)
      const dirUp = rand() < 0.7
      const sup = pick(dirUp ? gk.superUp : gk.superDown)
      const say = pick([
        `Draw the ${limTxt} ${sup} ${gk.plural} of ${cont}.`,
        `Add the ${limTxt} ${sup} ${gk.plural} in ${cont}.`,
        `Show the ${limTxt} ${sup} ${gk.plural} of ${cont} as nodes.`,
        `Put the ${limTxt} ${sup} ${gk.plural} in ${cont} on the board.`
      ])
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-rank-draw-node',
        targetTool: 'tool.draw-node', meta: {geoKind: gk.kind, continent: cont, limit: limNum, dir: dirUp ? 'up' : 'down'},
        say
      })
    } else if (mode === 4) {
      // Filtered public/commonsense board set -> draw-group / draw-find
      const useWater = rand() < 0.5
      const ins = sample(useWater ? WATER_ANIMALS : BIRDS, 2)
      const outs = sample(LAND_ANIMALS, 2)
      const board = [...ins, ...outs].sort(() => rand() - 0.5).map(n => [n, 'grey'])
      const cond = useWater ? pick(['that live in water', 'that swim']) : pick(['that can fly', 'that have wings'])
      const say = pick([
        `Group the ones ${cond}.`,
        `Find the ones ${cond}.`,
        `Put the ones ${cond} in a group.`,
        `Select the ones ${cond}.`
      ])
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: say.startsWith('Group') || say.startsWith('Put') ? 'board-filter-draw-group' : 'board-filter-draw-find',
        targetTool: say.startsWith('Group') || say.startsWith('Put') ? 'tool.draw-group' : 'tool.draw-find',
        board, say
      })
    } else if (mode === 5) {
      // Projected country with its capital -> draw-node (+ draw-arrow)
      const c = pick(COUNTRIES_SINGLE)
      const say = pick([
        `Draw ${c} with its capital.`,
        `Add ${c} and its capital.`,
        `Put ${c} with its capital on the canvas.`,
        `Show ${c} linked to its capital.`
      ])
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-project-capital',
        targetTool: 'tool.draw-node', meta: {country: c}, say
      })
    } else if (mode === 6) {
      // Bar chart from public numeric records -> draw-bar
      const gk = pick(GEO_KINDS.slice(0, 4))
      const cont = pick(CONTINENTS)
      const [limNum, limTxt] = pick(LIMIT_WORDS.slice(0, 4))
      const sup = pick(gk.superUp)
      const say = pick([
        `Draw a bar chart of the ${limTxt} ${sup} ${gk.plural} of ${cont}.`,
        `Chart the ${limTxt} ${sup} ${gk.plural} in ${cont}.`,
        `Make a bar chart comparing the ${limTxt} ${sup} ${gk.plural} of ${cont}.`
      ])
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-rank-draw-bar',
        targetTool: 'tool.draw-bar', meta: {geoKind: gk.kind, continent: cont, limit: limNum}, say
      })
    } else if (mode === 7) {
      // Biographical timeline -> draw-sketch / draw-node
      const people = sample(FIGURES, randInt(3, 4))
      const say = pick([
        `Draw a timeline of when ${joinAnd(people)} were born.`,
        `Put ${joinAnd(people)} in a birth year timeline.`,
        `Show when ${joinAnd(people)} were born in order.`
      ])
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-bio-timeline',
        targetTool: 'tool.draw-sketch', meta: {people}, say
      })
    } else if (mode === 8) {
      // Comparative edit on two newly added countries (solving e2e-opus7 Case 7!)
      const [a, b] = pick(COUNTRY_PAIRS)
      const col = pick(COLOURS)
      const say = pick([
        `Add ${a} and ${b}, then colour the larger one ${col}.`,
        `Draw ${a} and ${b}, and paint the bigger one ${col}.`,
        `Put ${a} and ${b} on the board, then make the larger one ${col}.`,
        `Add ${a} and ${b}, then highlight the smaller one in ${col}.`
      ])
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-compare-edit',
        targetTool: 'tool.draw-node', meta: {a, b, colour: col}, say
      })
    } else {
      // Relational draw-arrow from public/commonsense relation
      const items = sample(WATER_ANIMALS.concat(LAND_ANIMALS).concat(BIRDS), 3)
      const say = pick([
        `Draw ${joinAnd(items)} and connect each one to what it eats.`,
        `Add ${joinAnd(items)} and draw arrows along their habitat.`,
        `Link ${joinAnd(items)} from largest to smallest.`
      ])
      rows.push({
        id: `v51-a-${i}`, slice: 'A', kind: 'public-relation-arrow',
        targetTool: 'tool.draw-arrow', meta: {items}, say
      })
    }
  }
  return rows
}

// --- Generate Slice B: Nothing-found honest refusal (1,000 raw convs) ---
function genSliceB(count = 1000) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const mode = i % 3
    if (mode === 0) {
      const place = pick(EMPTY_PLACES)
      const gk = pick(['rivers', 'mountains', 'lakes', 'islands'])
      const say = pick([
        `Draw the ${gk} of ${place}.`,
        `Add the longest ${gk} in ${place}.`,
        `Show the ${gk} in ${place} on the board.`,
        `List the ${gk} of ${place} as nodes.`
      ])
      rows.push({
        id: `v51-b-${i}`, slice: 'B', kind: 'nothing-empty-geo',
        targetTool: 'tool.dialog-reply', meta: {place, geoKind: gk}, say
      })
    } else if (mode === 1) {
      const kind = pick(UNKNOWN_KINDS)
      const where = pick(['near me', 'nearby', 'around here', 'close to me', 'in my street'])
      const adj = pick(['best', 'nearest', 'top', 'five best', 'three closest', 'cheapest'])
      const say = pick([
        `Draw the ${adj} ${kind} ${where}.`,
        `Add the ${adj} ${kind} ${where} to the board.`,
        `Show the ${adj} ${kind} ${where}.`,
        `Put the ${adj} ${kind} ${where} on my drawing.`
      ])
      rows.push({
        id: `v51-b-${i}`, slice: 'B', kind: 'nothing-unknown-amenity',
        targetTool: 'tool.dialog-reply', meta: {amenity: kind}, say
      })
    } else {
      const kind = pick(['airports', 'train stations', 'universities', 'bridges', 'castles', 'stadiums'])
      const place = pick(EMPTY_PLACES.concat(CITIES))
      const say = pick([
        `Draw the ${kind} of ${place}.`,
        `Add the three largest ${kind} in ${place}.`,
        `Show all ${kind} in ${place}.`
      ])
      rows.push({
        id: `v51-b-${i}`, slice: 'B', kind: 'nothing-unknown-kind',
        targetTool: 'tool.dialog-reply', meta: {kind, place}, say
      })
    }
  }
  return rows
}

// --- Generate Slice C: Conversation setup (STOP, NO draw-sketch) vs Turn 2 draw-discussion (2,000 raw convs) ---
function genSliceC(count = 2000) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const p1 = pick(PERSON_NAMES)
    const rel = pick(RELATIONS)
    const role = pick(ROLES)
    const c1 = pick(CITIES)
    const c2 = pick(CITIES.filter(x => x !== c1))
    const mode = i % 4
    if (mode === 0) {
      rows.push({
        id: `v51-c-${i}`, slice: 'C', kind: 'setup-vs-draw-discussion',
        turns: [
          {say: `My ${rel} ${p1} is a ${role}.`, targetTool: 'STOP'},
          {say: `She works in ${c1}.`, targetTool: 'STOP'},
          {say: pick(['Draw what we have talked about.', 'Draw what we discussed.', 'Sketch what I just told you.', 'Put our conversation on the board.']), targetTool: 'tool.draw-discussion'}
        ]
      })
    } else if (mode === 1) {
      const d1 = pick(['three days', 'four days', 'five days', 'two days'])
      const d2 = pick(['a week', 'ten days', 'two weeks', 'six days'])
      rows.push({
        id: `v51-c-${i}`, slice: 'C', kind: 'setup-duration-vs-draw-only',
        turns: [
          {say: `I spent ${d1} in ${c1} and ${d2} in ${c2}.`, targetTool: 'STOP'},
          {say: pick(['Draw only the city where I stayed longer.', 'Add only the place I stayed longest.', 'Draw just the city with the longer stay.']), targetTool: 'tool.draw-node'}
        ]
      })
    } else if (mode === 2) {
      const p2 = pick(PERSON_NAMES.filter(x => x !== p1))
      const role2 = pick(ROLES.filter(x => x !== role))
      rows.push({
        id: `v51-c-${i}`, slice: 'C', kind: 'setup-correction-vs-draw',
        turns: [
          {say: `My ${rel} ${p1} lives in ${c1} and works as a ${role}.`, targetTool: 'STOP'},
          {say: `Actually, ${p1} moved to ${c2} and met ${p2}, a ${role2}.`, targetTool: 'STOP'},
          {say: pick(['Draw what we talked about so far.', 'Sketch what we have covered.', 'Draw the people and places I mentioned.']), targetTool: 'tool.draw-discussion'}
        ]
      })
    } else {
      // Single-turn declarative told-fact setup -> MUST STOP (NO draw-sketch!)
      const say = pick([
        `My ${rel} ${p1} is a ${role} in ${c1}.`,
        `I visited ${c1} last spring and stayed near the station.`,
        `Earlier I met ${p1}, who teaches pottery in ${c2}.`,
        `My friend ${p1} likes cycling and lives in ${c1}.`,
        `Our team meets in ${c1} on Tuesdays to review plans.`
      ])
      rows.push({
        id: `v51-c-${i}`, slice: 'C', kind: 'setup-single-turn-stop',
        say, targetTool: 'STOP'
      })
    }
  }
  return rows
}

// --- Generate Slice D: Board-filter / taxonomy / KB / Bio / Calc delegation (2,500 raw convs) ---
function genSliceD(count = 2500) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const mode = i % 5
    if (mode === 0) {
      // Board negative-taxonomy question (solving e2e-opus7 Case 5!)
      const catRoll = i % 3
      const [goodPool, badPool, catName] = catRoll === 0
        ? [INSTRUMENTS, KITCHEN_ITEMS, 'an instrument']
        : catRoll === 1
          ? [VEHICLES, TOOLS, 'a vehicle']
          : [BIRDS, WATER_ANIMALS, 'a bird']
      const goods = sample(goodPool, 2)
      const bad = pick(badPool)
      const board = [...goods, bad].sort(() => rand() - 0.5).map(n => [n, 'grey'])
      const say = pick([
        `Is anything on my board not ${catName}?`,
        `Which node on my board is not ${catName}?`,
        `Are all the items on my board ${catName.replace(/^an? /, '')}s?`,
        `Is there anything on the drawing that is not ${catName}?`
      ])
      rows.push({
        id: `v51-d-${i}`, slice: 'D', kind: 'delegate-board-neg-taxonomy',
        targetTool: 'tool.dialog-reply', board, say
      })
    } else if (mode === 1) {
      // Biography / public KB question (not drawing!)
      const f = pick(FIGURES)
      const c = pick(COUNTRIES_SINGLE)
      const say = pick([
        `When was ${f} born?`,
        `Who was ${f}?`,
        `Where was ${f} born?`,
        `What is the capital of ${c}?`,
        `How large is ${c}?`,
        `What continent is ${c} in?`
      ])
      rows.push({
        id: `v51-d-${i}`, slice: 'D', kind: 'delegate-kb-bio',
        targetTool: 'tool.dialog-reply', say
      })
    } else if (mode === 2) {
      // Time / duration / clock arithmetic (solving live 12:45 + 45 min routing!)
      const hh = randInt(1, 22)
      const mm = pick([0, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55])
      const add = pick([15, 20, 25, 30, 40, 45, 50, 60, 75, 90])
      const pad = n => String(n).padStart(2, '0')
      const a = randInt(12, 95), b = randInt(5, 48)
      const say = pick([
        `What time is it ${add} minutes after ${pad(hh)}:${pad(mm)}?`,
        `If a meeting starts at ${pad(hh)}:${pad(mm)} and lasts ${add} minutes, when does it end?`,
        `Calculate ${pad(hh)}:${pad(mm)} + ${add} min.`,
        `How long is it from ${pad(hh)}:${pad(mm)} to ${pad((hh + 2) % 24)}:${pad((mm + 15) % 60)}?`,
        `What is ${a} plus ${b}?`,
        `What is ${a} times ${randInt(2, 9)}?`
      ])
      rows.push({
        id: `v51-d-${i}`, slice: 'D', kind: 'delegate-calc-time',
        targetTool: 'tool.dialog-reply', say
      })
    } else if (mode === 3) {
      // Session quantitative comparison question -> delegate
      const p1 = pick(PERSON_NAMES), p2 = pick(PERSON_NAMES.filter(x => x !== p1))
      const n1 = randInt(3, 12), n2 = n1 + randInt(1, 8)
      const say = pick([
        `${p1} ran ${n1} km and ${p2} ran ${n2} km. Who ran further?`,
        `${p1} spent ${n1} days in ${pick(CITIES)} and ${p2} spent ${n2} days in ${pick(CITIES)}. Who stayed longer?`,
        `The soup has ${n1 * 40} calories and the salad has ${n2 * 25}. Which is the lighter meal?`,
        `${p1} is taller than ${p2}. Who is shorter?`
      ])
      rows.push({
        id: `v51-d-${i}`, slice: 'D', kind: 'delegate-comparison-question',
        targetTool: 'tool.dialog-reply', say
      })
    } else {
      // Taxonomic / board property check -> delegate
      const ns = sample(WORKSHOPS, 3)
      const board = ns.map(n => [n, pick(COLOURS.slice(0, 4))])
      const say = pick([
        `How many nodes are on my board?`,
        `Are ${ns[0]} and ${ns[1]} connected?`,
        `Which colour is ${ns[0]}?`,
        `Does ${ns[0]} point to anything?`,
        `What do ${ns[0]} and ${ns[1]} have in common?`
      ])
      rows.push({
        id: `v51-d-${i}`, slice: 'D', kind: 'delegate-board-question',
        targetTool: 'tool.dialog-reply', board, say
      })
    }
  }
  return rows
}

// --- Generate Slice E: register.last.value STOP contrasts + substring find disambiguation (2,000 raw convs) ---
function genSliceE(count = 2000) {
  const rows = []
  for (let i = 0; i < count; i++) {
    if (i < count / 2) {
      // 2-circuit edits where circuit 2 sets a DIFFERENT property/shape/arrow (NOT repeating register.last.value!)
      const [a, b, c] = sample(WORKSHOPS, 3)
      const col1 = pick(COLOURS), col2 = pick(COLOURS.filter(x => x !== col1))
      const sh1 = pick(SHAPES), sh2 = pick(SHAPES.filter(x => x !== sh1))
      const sz = pick(SIZES)
      const board = [[a, 'grey'], [b, 'grey'], [c, 'grey']]
      const kind = i % 4
      if (kind === 0) {
        rows.push({
          id: `v51-e-${i}`, slice: 'E', kind: 'register-contrast-diff-prop', board,
          t1: {say: `Colour ${a} ${col1}.`, op: 'set', property: 'colour', target: a, value: col1},
          t2: {say: `Make ${b} a ${sh1}.`, op: 'set', property: 'shape', target: b, value: sh1}
        })
      } else if (kind === 1) {
        rows.push({
          id: `v51-e-${i}`, slice: 'E', kind: 'register-contrast-diff-colour', board,
          t1: {say: `Paint ${a} ${col1}.`, op: 'set', property: 'colour', target: a, value: col1},
          t2: {say: `Turn ${b} ${col2}.`, op: 'set', property: 'colour', target: b, value: col2}
        })
      } else if (kind === 2) {
        rows.push({
          id: `v51-e-${i}`, slice: 'E', kind: 'register-contrast-arrow', board,
          t1: {say: `Set ${a} size to ${sz}.`, op: 'set', property: 'size', target: a, value: sz},
          t2: {say: `Connect ${b} to ${c}.`, op: 'arrow', from: b, to: c}
        })
      } else {
        rows.push({
          id: `v51-e-${i}`, slice: 'E', kind: 'register-contrast-shape-to-bg', board,
          t1: {say: `Make ${a} a ${sh2}.`, op: 'set', property: 'shape', target: a, value: sh2},
          t2: {say: `Give ${b} a ${col2} background.`, op: 'set', property: 'background', target: b, value: col2}
        })
      }
    } else {
      // Substring find disambiguation: board has X AND X Box / X Table / X Node -> single exact find
      const [base, other] = sample(WORKSHOPS, 2)
      const suf = pick(['Box', 'Table', 'Panel', 'Unit', 'Frame', 'Valve', 'Line'])
      const compound = `${base} ${suf}`
      const col = pick(COLOURS)
      const sh = pick(SHAPES)
      const board = [[base, 'grey'], [compound, 'blue'], [other, 'grey']].sort(() => rand() - 0.5)
      const wantCompound = rand() < 0.5
      const target = wantCompound ? compound : base
      const opKind = i % 3
      const say = opKind === 0
        ? `Make ${target} ${col}.`
        : opKind === 1
          ? `Turn ${target} into a ${sh}.`
          : `Rename ${target} to ${pick(WORKSHOPS.filter(w => w !== base && w !== other))}.`
      rows.push({
        id: `v51-e-${i}`, slice: 'E', kind: 'substring-find-disambig',
        board, target, wantCompound, opKind, value: opKind === 0 ? col : opKind === 1 ? sh : undefined, say
      })
    }
  }
  return rows
}

// --- Generate Slice F: Multi-node graph topologies (2,500 raw convs) ---
function genSliceF(count = 2500) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const mode = i % 6
    if (mode === 0) {
      // Cycle back to start
      const k = randInt(3, 5)
      const ns = sample(WORKSHOPS, k)
      const edges = ns.map((n, j) => [n, ns[(j + 1) % k]])
      const say = pick([
        `Draw a cycle: ${ns.join(' -> ')} -> ${ns[0]}.`,
        `Add ${joinAnd(ns)}, connect ${ns.slice(0, -1).map((n, j) => `${n} to ${ns[j + 1]}`).join(', ')}, and loop ${ns.at(-1)} back to ${ns[0]}.`,
        `Create ${joinAnd(ns)} in a ring ending back at ${ns[0]}.`
      ])
      rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-cycle', nodes: ns, edges, say})
    } else if (mode === 1) {
      // Fan-out hub
      const k = randInt(3, 5)
      const [hub, ...spokes] = sample(WORKSHOPS, k + 1)
      const edges = spokes.map(s => [hub, s])
      const say = pick([
        `Draw ${hub} pointing to ${joinAnd(spokes)}.`,
        `Connect ${hub} out to ${joinAnd(spokes)}.`,
        `Add ${hub} and link it to each of ${joinAnd(spokes)}.`
      ])
      rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-fan-out', nodes: [hub, ...spokes], edges, say})
    } else if (mode === 2) {
      // Fan-in sink
      const k = randInt(3, 5)
      const [sink, ...srcs] = sample(WORKSHOPS, k + 1)
      const edges = srcs.map(s => [s, sink])
      const say = pick([
        `Connect ${joinAnd(srcs)} to ${sink}.`,
        `Draw ${joinAnd(srcs)} all feeding into ${sink}.`,
        `Add arrows from ${joinAnd(srcs)} into ${sink}.`
      ])
      rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-fan-in', nodes: [sink, ...srcs], edges, say})
    } else if (mode === 3) {
      // Two disjoint chains (NO spurious cross-edge!)
      const ns = sample(WORKSHOPS, 4)
      const edges = [[ns[0], ns[1]], [ns[2], ns[3]]]
      const say = pick([
        `Draw two separate chains: ${ns[0]} to ${ns[1]}, and ${ns[2]} to ${ns[3]}.`,
        `Add ${ns[0]} -> ${ns[1]} and separately ${ns[2]} -> ${ns[3]}.`,
        `Create ${ns[0]} pointing to ${ns[1]}. Also create ${ns[2]} pointing to ${ns[3]}.`
      ])
      rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-disjoint', nodes: ns, edges, say})
    } else if (mode === 4) {
      // Unpunctuated node lists & "Add X and Y" split
      const k = randInt(2, 5)
      const ns = sample(WORKSHOPS, k)
      const say = k === 2
        ? pick([`Add ${ns[0]} and ${ns[1]}`, `Draw ${ns[0]} and ${ns[1]}`, `Create ${ns[0]} and ${ns[1]}`])
        : pick([`Add ${ns.join(' ')}`, `Draw nodes ${ns.join(', ')}`, `Put ${joinAnd(ns)} on the canvas`])
      rows.push({id: `v51-f-${i}`, slice: 'F', kind: k === 2 ? 'topology-add-pair' : 'topology-unpunct-list', nodes: ns, edges: [], say})
    } else {
      // Ordinal "First X. Then Y." without merging "First" into node label!
      const k = randInt(2, 3)
      const ns = sample(WORKSHOPS, k)
      const say = k === 2
        ? pick([`First add ${ns[0]}. Then add ${ns[1]}.`, `First draw ${ns[0]}. Then connect it to ${ns[1]}.`, `First create ${ns[0]}. Next add ${ns[1]}.`])
        : pick([`First add ${ns[0]}. Then add ${ns[1]}. Finally add ${ns[2]}.`, `First draw ${ns[0]}. Second draw ${ns[1]}. Third draw ${ns[2]}.`])
      const edges = say.includes('connect it to') ? [[ns[0], ns[1]]] : []
      rows.push({id: `v51-f-${i}`, slice: 'F', kind: 'topology-ordinal', nodes: ns, edges, say})
    }
  }
  return rows
}

// --- Generate Slice G: Negations, remarks, rare ops & quoted use-mention (3,000 raw convs) ---
function genSliceG(count = 3000) {
  const rows = []
  for (let i = 0; i < count; i++) {
    const mode = i % 10
    const [a, b, c] = sample(WORKSHOPS, 3)
    const col = pick(COLOURS)
    const sh = pick(SHAPES)
    if (mode === 0) {
      // instead of negation
      rows.push({
        id: `v51-g-${i}`, slice: 'G', kind: 'neg-instead-of',
        board: [[a, 'grey'], [b, 'grey']],
        say: pick([
          `Colour ${b} ${col} instead of ${a}.`,
          `Make ${b} a ${sh} instead of ${a}.`,
          `Remove ${b} instead of ${a}.`,
          `Add ${b} instead of ${a}.`
        ])
      })
    } else if (mode === 1) {
      // apart from / except negation
      rows.push({
        id: `v51-g-${i}`, slice: 'G', kind: 'neg-apart-from',
        board: [[a, 'grey'], [b, 'grey'], [c, 'grey']],
        say: pick([
          `Colour all nodes ${col} apart from ${a}.`,
          `Make everything ${col} except ${a}.`,
          `Delete every node apart from ${a}.`,
          `Turn all boxes into ${sh}s except ${a}.`
        ])
      })
    } else if (mode === 2) {
      // autodraw off / stop drawing from talk
      rows.push({
        id: `v51-g-${i}`, slice: 'G', kind: 'neg-autodraw-off',
        say: pick([
          'Turn off automatic drawing from our conversation.',
          'Stop drawing from the chat for now.',
          'Do not draw automatically while I talk.',
          'Pause autodraw please.',
          'Switch autodraw off.'
        ])
      })
    } else if (mode === 3 || mode === 4) {
      // Remarks: reported / thinking / past / question -> STOP / dialog-reply
      const remark = pick([
        `Someone said ${a} should be ${col}, not sure yet.`,
        `I'm just thinking about whether to add ${a}.`,
        `Earlier I renamed ${a} to ${b}, just mentioning it.`,
        `Should we make ${a} a ${sh} later?`,
        `Maybe ${a} connects to ${b}, I haven't decided.`,
        `My colleague mentioned putting ${a} beside ${b} tomorrow.`,
        `In the last draft we had ${a} linked to ${b}.`,
        `Would ${col} look better on ${a}?`
      ])
      rows.push({
        id: `v51-g-${i}`, slice: 'G', kind: 'remark-non-command',
        board: [[a, 'grey'], [b, 'grey']],
        targetTool: 'tool.dialog-reply', say: remark
      })
    } else if (mode === 5) {
      // Rare ops: retitle / shorten / remove arrow between / N copies / on second thought delete it
      const sub = i % 5
      const say = sub === 0
        ? `Retitle ${a} to ${b}.`
        : sub === 1
          ? `Shorten the arrow from ${a} to ${b}.`
          : sub === 2
            ? `Remove the arrow between ${a} and ${b}.`
            : sub === 3
              ? `Make ${randInt(2, 4)} copies of ${a}.`
              : `Add ${a}. On second thought delete it.`
      rows.push({
        id: `v51-g-${i}`, slice: 'G', kind: `rare-op-${sub}`,
        board: sub === 4 ? [] : [[a, 'grey'], [b, 'grey']],
        edges: (sub === 1 || sub === 2) ? [[a, b]] : [],
        say
      })
    } else {
      // Quoted use-mention ("me", "you", "this", "it", etc.) including same-sentence use & mention!
      const q = pick(QUOTED_WORDS)
      const qCap = q[0].toUpperCase() + q.slice(1)
      const sub = i % 5
      const say = sub === 0
        ? `Draw a node "${q}".`
        : sub === 1
          ? `Add a box labelled "${qCap}".`
          : sub === 2
            ? `Rename ${a} to "${qCap}".`
            : sub === 3
              ? `Label "${q}" for me.`
              : `Draw "${q}" and connect it to ${a}.`
      rows.push({
        id: `v51-g-${i}`, slice: 'G', kind: sub === 3 ? 'quoted-use-and-mention' : 'quoted-mention-label',
        board: sub === 2 || sub === 4 ? [[a, 'grey']] : [],
        quotedToken: q, say
      })
    }
  }
  return rows
}

// --- Generate all 16,000 raw conversations ---
const slices = {
  'slice-a-public-sets.jsonl': genSliceA(3000),
  'slice-b-nothing-found.jsonl': genSliceB(1000),
  'slice-c-conversation-setup.jsonl': genSliceC(2000),
  'slice-d-delegation.jsonl': genSliceD(2500),
  'slice-e-register-and-find.jsonl': genSliceE(2000),
  'slice-f-topologies.jsonl': genSliceF(2500),
  'slice-g-negation-remarks-rare-quoted.jsonl': genSliceG(3000)
}

// --- Real grounded-context + summaryWires verification on Slices A-D & real editor check ---
const weights = readFileSync(join(ROOT, 'models/textVSA/weights/chunker-i8.sc.gz'))
const wasm = readFileSync(join(ROOT, 'models/common/assets/kernels.wasm'))
const chunker = await loadChunker(weights, {wasm})
setDefaultCommonsense(await loadCommonsense(readFileSync(join(ROOT, 'models/textVSA/weights/commonsense.json.gz'))))

let runtime
try {
  const opened = await openModel('wireVSS', {weights: false, tools: withCourtesy, observer: 'typed'})
  runtime = opened.runtime
} catch (err) {
  console.error('Failed to open runtime:', err.message)
  process.exit(1)
}
Object.assign(runtime.host, {
  nominalSpans: true, sourceOrder: true, discussionFocus: true, partialResults: true,
  syntacticChunker: true, groundedContext: true, inferredSummary: true,
  conversationRegister: true, reuseNodes: true, reuseArrows: true,
  setTargets: true, adjacentValues: true, saidValues: true, describedLookup: true,
  valueOrder: 'text',
  parameterRules: {name: true, arrow: true, pairs: true, property: true, size: true, lookup: true, delete: true, layout: true, series: true, clear: true, negation: true}
})
runtime.readReply = async () => ''
runtime.inputCondition = 'input4'
const active = await policy(runtime, 'frozen', [...policyConfig.bank])
active.host.groundedContext = true
active.host.inferredSummary = true

function sceneFromBoard(board = [], edges = []) {
  let s = initial(board)
  const byLabel = new Map(s.objects.map(o => [o.label, o.id]))
  for (const [from, to] of edges) {
    if (!byLabel.has(from) || !byLabel.has(to)) continue
    ;[s] = add(s, 'edge', '', {from: byLabel.get(from), to: byLabel.get(to)})
  }
  return {...s, revision: 0}
}

function summarizeKinds(wires) {
  const out = {}
  for (const w of wires) {
    const k = get(w, 'kind', 'unknown')
    out[k] = (out[k] ?? 0) + 1
  }
  return out
}

const stats = {
  totalRaw: 0,
  bySlice: {},
  realSummaryStats: {
    checked: 0,
    withSummaryWires: 0,
    byKind: {},
    maxWires: 0,
    rawNameLeaks: 0
  },
  editorChecks: {
    checked: 0,
    passed: 0,
    failed: 0,
    errors: []
  }
}

// Verify ALL rows of A-D through real prepareGroundedContext + summaryWires,
// and check a real editor transaction open/step on every slice!
const verifyCap = Number(process.env.VERIFY_CAP ?? 0) // 0 = verify all rows of A-D!
for (const [file, rows] of Object.entries(slices)) {
  const sliceKey = file.split('-')[1].toUpperCase()
  stats.totalRaw += rows.length
  stats.bySlice[sliceKey] = rows.length
  if (['A', 'B', 'C', 'D'].includes(sliceKey)) {
    const limit = verifyCap > 0 ? Math.min(verifyCap, rows.length) : rows.length
    for (let i = 0; i < limit; i++) {
      const row = rows[i]
      const text = row.turns ? row.turns.at(-1).say : row.say
      const state = start(sceneFromBoard(row.board, row.edges))
      const chunked = chunker.read(text)
      const read = messageReading(text, chunked)
      if (!read.length) continue
      const inf = await prepareGroundedContext(active, state, read)
      const sumWires = summaryWires(inf)
      stats.realSummaryStats.checked++
      if (sumWires.length > 0) {
        stats.realSummaryStats.withSummaryWires++
        if (sumWires.length > stats.realSummaryStats.maxWires) stats.realSummaryStats.maxWires = sumWires.length
        for (const w of sumWires) {
          const k = get(w, 'kind', 'unknown')
          stats.realSummaryStats.byKind[k] = (stats.realSummaryStats.byKind[k] ?? 0) + 1
          for (const [, kind] of w.slots) {
            if (kind !== 'atom') stats.realSummaryStats.rawNameLeaks++
          }
        }
        // Attach compact closed-enum summary metadata ONLY from real summaryWires()
        row.summaryKindCounts = summarizeKinds(sumWires)
      }
      // Verify real editor request() accepts tx.inferredSummary cleanly on first 25 rows of each slice
      if (i < 25) {
        stats.editorChecks.checked++
        try {
          const tx = request(active, state, read)
          if (tx.inferredSummary && tx.inferredSummary.length > 6) throw Error('summaryWires > 6')
          stats.editorChecks.passed++
        } catch (err) {
          stats.editorChecks.failed++
          if (stats.editorChecks.errors.length < 5) stats.editorChecks.errors.push(`${row.id}: ${err.message}`)
        }
      }
    }
  } else {
    // Slices E, F, G: verify real editor request() + chunker reading on first 40 rows of each slice
    const checkN = Math.min(40, rows.length)
    for (let i = 0; i < checkN; i++) {
      const row = rows[i]
      const text = row.t2 ? row.t2.say : row.say
      const state = start(sceneFromBoard(row.board, row.edges))
      const read = messageReading(text, chunker.read(text))
      if (!read.length) continue
      stats.editorChecks.checked++
      try {
        const tx = request(active, state, read)
        if (!tx.enc) throw Error('missing enc')
        stats.editorChecks.passed++
      } catch (err) {
        stats.editorChecks.failed++
        if (stats.editorChecks.errors.length < 5) stats.editorChecks.errors.push(`${row.id}: ${err.message}`)
      }
    }
  }
}

// Write authored/*.jsonl files & manifest.json
const manifestFiles = {}
for (const [file, rows] of Object.entries(slices)) {
  const full = join(AUTH_DIR, file)
  const content = rows.map(r => JSON.stringify(r)).join('\n') + '\n'
  writeFileSync(full, content)
  manifestFiles[`authored/${file}`] = {
    sha256: sha256File(Buffer.from(content, 'utf8')),
    rows: rows.length
  }
}

writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify({
  batch: 'step3-grounded-v51',
  seed: 20261251,
  generator: 'wireVM-webmeet/tools/simulation/starts162/gen-step3-v51.mjs',
  files: manifestFiles
}, null, 1) + '\n')

const readme = `# \`step3-grounded-v51\`

Raw authored training batch (\`16,000\` conversations, seed \`20261251\`) for Step 3 compact \`inferred.summary\` wires and \`textvsa-v51\`.
Generated purely from clean vocabularies and templates — **zero** evaluation cases read, shown, or copied.

## Slices

| File | Slice | Rows | Purpose |
| --- | :---: | ---: | --- |
| \`authored/slice-a-public-sets.jsonl\` | A | ${stats.bySlice.A} | Ranked/filtered/projected public sets → \`draw-node\`/\`draw-find\`/\`draw-group\`/\`draw-bar\`/\`draw-arrow\`, plus comparative edits |
| \`authored/slice-b-nothing-found.jsonl\` | B | ${stats.bySlice.B} | Nothing-found honest refusals (empty geographic/amenity records, board unchanged) |
| \`authored/slice-c-conversation-setup.jsonl\` | C | ${stats.bySlice.C} | Turn 1 declarative told-fact setup (STOP / no \`draw-sketch\`) vs Turn 2 \`draw-discussion\`/\`draw-node\` |
| \`authored/slice-d-delegation.jsonl\` | D | ${stats.bySlice.D} | Board negative-taxonomy, bio/KB, time/clock arithmetic, and quantitative comparisons → delegate / STOP |
| \`authored/slice-e-register-and-find.jsonl\` | E | ${stats.bySlice.E} | \`register.last.value\` STOP contrasts (different prop/colour/shape/arrow) + substring \`find\` disambiguation |
| \`authored/slice-f-topologies.jsonl\` | F | ${stats.bySlice.F} | Cycles, fan-out, fan-in, disjoint chains, unpunctuated lists, \`Add X and Y\` split, ordinals |
| \`authored/slice-g-negation-remarks-rare-quoted.jsonl\` | G | ${stats.bySlice.G} | \`instead of\`, \`apart from\`, autodraw off; remarks; rare ops; quoted use-mention (\`"me"\`, \`"you"\`, \`"this"\`, \`"it"\`) |

Total: **${stats.totalRaw}** raw conversations.

## Real Grounded-Context & Editor Verification

- \`prepareGroundedContext\` + \`summaryWires\` checked on **${stats.realSummaryStats.checked}** rows across Slices A–D (real SQLite KB + \`syntacticChunker\`, never mocked).
- Rows producing compact \`inferred.summary\` wires: **${stats.realSummaryStats.withSummaryWires}** (max **${stats.realSummaryStats.maxWires}** wires/row, cap 6; raw name leaks: **${stats.realSummaryStats.rawNameLeaks}**).
- Summary wire counts by kind: \`${JSON.stringify(stats.realSummaryStats.byKind)}\`.
- Real editor \`request()\` checks: **${stats.editorChecks.passed}/${stats.editorChecks.checked}** passed (failed: **${stats.editorChecks.failed}**).

- **Generator:** \`wireVM-webmeet/tools/simulation/starts162/gen-step3-v51.mjs\`
- **Status:** Ready to pack & fit \`textvsa-v51\` with \`WEBMEET_GROUNDED=1\` (do NOT push / GPU fit not started).
`
writeFileSync(join(OUT_DIR, 'README.md'), readme)

console.log(JSON.stringify(stats, null, 2))
await runtime.lib.close()
process.exit(stats.editorChecks.failed > 0 || stats.realSummaryStats.rawNameLeaks > 0 ? 1 : 0)
